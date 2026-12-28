import { averageMagneticField } from './fields';
import type { ForceBuffer } from './forces';
import { refreshAnchor, type Anchor, type EntityIndex } from './links';
import type { Conductor, Particle, RigidBody, Vec2, WorldState } from './types';

/** 磁場の中を動く導線。起電力 −Bℓv と力 BℓI の計算に使う。回路 (circuits.ts, networkSolver.ts) に共通 */

/** 導線がいま力を受ける向き (rad)。anchor は取り付け点 */
export function conductorAngle(c: Conductor, anchor: Anchor): number {
  return c.turnsWithBody && anchor.kind === 'body'
    ? c.angle + (anchor.target as RigidBody).angle
    : c.angle;
}

/** 導体棒の両端。正の電流は start から end へ流れる（磁場が手前向きのとき、力は angle の向き） */
export function getBarEnds(c: Conductor, anchor: Anchor): { start: Vec2; end: Vec2 } {
  const half = c.shape.kind === 'bar' ? c.shape.length / 2 : 0;
  const angle = conductorAngle(c, anchor);
  const dx = -Math.sin(angle) * half;
  const dy = Math.cos(angle) * half;
  return {
    start: { x: anchor.x - dx, y: anchor.y - dy },
    end: { x: anchor.x + dx, y: anchor.y + dy },
  };
}

/**
 * 起電力と速度、力と電流を結ぶ比 Bℓ (T·m)。コイルでは 2πNrB。
 * 導体棒の一部だけが区切った磁場に入っているときは、棒に沿って平均した磁場を使う
 * （力は、入っている部分ではなく棒の中心にかかるものとする）。
 */
export function conductorCoupling(world: WorldState, c: Conductor, anchor: Anchor): number {
  if (c.shape.kind === 'coil') {
    return 2 * Math.PI * c.shape.turns * c.shape.radius * (c.field ?? 0);
  }
  // 紙面に垂直な導線にかかる磁場は紙面に平行なので、紙面に垂直な磁場は使わない
  if (c.shape.kind === 'wire') return (c.field ?? 0) * c.shape.length;
  if (c.field !== undefined) return c.field * c.shape.length;
  const { start, end } = getBarEnds(c, anchor);
  return averageMagneticField(world, start, end) * c.shape.length;
}

/** 導線の向きに測った位置 */
export function positionAlong(c: Conductor, point: Vec2): number {
  return point.x * Math.cos(c.angle) + point.y * Math.sin(c.angle);
}

/** 計算用に解決した導線 */
export interface MovingWire {
  conductor: Conductor;
  anchor: Anchor;
  /** Bℓ。サブステップの始めの位置で決める */
  coupling: number;
  /** 正の電流が受ける力の向き */
  ex: number;
  ey: number;
  /** 動ける物体に付いているか */
  isFree: boolean;
  /** 重心から取り付け点へのベクトルと、力の向きの外積 */
  lever: number;
  invMass: number;
  invInertia: number;
  /** このサブステップの始めの速さ */
  startSpeed: number;
  /** 支えがなければ、このサブステップの終わりになるはずの速さ */
  expectedSpeed: number;
}

/** 取り付け先がなければ null */
export function resolveWire(
  conductor: Conductor,
  entities: EntityIndex,
  invInertias: readonly number[]
): MovingWire | null {
  const anchor = entities.anchor(conductor.targetId, conductor.targetLocal);
  if (!anchor) return null;
  const { target } = anchor;
  const isFree =
    target.mass > 0 &&
    (anchor.kind === 'particle'
      ? !(target as Particle).isFixed
      : (target as RigidBody).motionType === 'dynamic');
  return {
    conductor,
    anchor,
    coupling: 0,
    ex: 0,
    ey: 0,
    isFree,
    lever: 0,
    invMass: isFree ? 1 / target.mass : 0,
    invInertia: isFree && anchor.kind === 'body' ? invInertias[anchor.index] : 0,
    startSpeed: 0,
    expectedSpeed: 0,
  };
}

export function refreshWire(w: MovingWire): void {
  refreshAnchor(w.anchor);
  const angle = conductorAngle(w.conductor, w.anchor);
  w.ex = Math.cos(angle);
  w.ey = Math.sin(angle);
  w.lever = w.anchor.rx * w.ey - w.anchor.ry * w.ex;
}

/** 力を受ける向きの速さ */
export const wireSpeed = (w: MovingWire): number => w.anchor.vx * w.ex + w.anchor.vy * w.ey;

/** forces だけで生じる、導線の向きの加速度 */
export function wireAcceleration(w: MovingWire, forces: ForceBuffer): number {
  if (!w.isFree) return 0;
  const i = w.anchor.index;
  if (w.anchor.kind === 'particle') {
    return (forces.particleFx[i] * w.ex + forces.particleFy[i] * w.ey) * w.invMass;
  }
  return (
    (forces.bodyFx[i] * w.ex + forces.bodyFy[i] * w.ey) * w.invMass +
    forces.bodyTorque[i] * w.invInertia * w.lever
  );
}

/** w に 1 A 流したときの、同じ物体に付いた self の加速度。別の物体なら 0 */
export function wireResponse(self: MovingWire, w: MovingWire): number {
  if (w.anchor.target !== self.anchor.target) return 0;
  return (
    w.coupling *
    ((w.ex * self.ex + w.ey * self.ey) * self.invMass + w.lever * self.lever * self.invInertia)
  );
}

/**
 * 床や紐に支えられていれば、力がかかっても速さは変わらない。直前の支えの分を見込む。
 * はね返りのような急な変化は続かないので、力の分 kick を超えては見込まない
 */
export function expectedSupport(w: MovingWire, kick: number): number {
  const limit = Math.abs(kick);
  return Math.max(-limit, Math.min(limit, w.conductor.reaction ?? 0));
}
