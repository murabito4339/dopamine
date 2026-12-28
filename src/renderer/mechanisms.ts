import { areDiscsTouching } from '../engine/joints';
import { EntityIndex, sliderOffsets } from '../engine/links';
import type { GearLink, RigidBody, Slider, Vec2, WorldState } from '../engine/types';

/** 歯車・ベルト・スライダーの形（ワールド座標） */

/** 歯と歯の間隔 (m)。どの歯車も同じなので、必ずかみ合う */
const TOOTH_PITCH = 0.105;
const TOOTH_HEIGHT = 0.032;
/** 可動範囲を決めていないスライダーの溝を、対象の前後に描く長さ (m) */
const RAIL_REACH = 1.5;

const discRadius = (b: RigidBody) => (b.shape.kind === 'circle' ? b.shape.radius : 0);
const toothCount = (radius: number) =>
  Math.max(8, Math.round((2 * Math.PI * radius) / TOOTH_PITCH));

export interface ToothedDisc {
  teeth: number;
  /** 歯の 1 つが向いている角度 (rad) */
  phase: number;
}

/**
 * かみ合っている円盤の歯の数と向き。
 * つながっている歯車を順にたどり、相手の歯が必ずすき間に入る向きを決める。
 */
export function getToothedDiscs(world: WorldState): Map<string, ToothedDisc> {
  const bodies = new Map(world.bodies.map((b) => [b.id, b]));
  const discs = new Map<string, ToothedDisc>();
  const meshes = world.gears.filter((g) => g.kind === 'mesh' && isTouching(g, bodies));

  for (const { bodyAId } of meshes) {
    if (discs.has(bodyAId)) continue;
    const root = bodies.get(bodyAId)!;
    discs.set(bodyAId, { teeth: toothCount(discRadius(root)), phase: root.angle });
    const queue = [root];
    for (let a = queue.shift(); a; a = queue.shift()) {
      const parent = discs.get(a.id)!;
      for (const g of meshes) {
        const otherId = g.bodyAId === a.id ? g.bodyBId : g.bodyBId === a.id ? g.bodyAId : null;
        if (!otherId || discs.has(otherId)) continue;
        const b = bodies.get(otherId)!;
        const teeth = toothCount(discRadius(b));
        const direction = Math.atan2(b.y - a.y, b.x - a.x);
        // 接点で、a の歯の位相と b の歯の位相が半周期ずれるようにする
        const phase =
          direction + Math.PI - (Math.PI - parent.teeth * (direction - parent.phase)) / teeth;
        discs.set(otherId, { teeth, phase });
        queue.push(b);
      }
    }
  }
  return discs;
}

export function getGearOutline(b: RigidBody, { teeth, phase }: ToothedDisc): Vec2[] {
  const radius = discRadius(b);
  const step = (2 * Math.PI) / teeth;
  const points: Vec2[] = [];
  for (let i = 0; i < teeth; i++) {
    for (const [offset, height] of [
      [-0.3, -1],
      [-0.17, 1],
      [0.17, 1],
      [0.3, -1],
    ]) {
      const angle = phase + (i + offset) * step;
      const r = radius + height * TOOTH_HEIGHT;
      points.push({ x: b.x + r * Math.cos(angle), y: b.y + r * Math.sin(angle) });
    }
  }
  return points;
}

function isTouching(g: GearLink, bodies: Map<string, RigidBody>): boolean {
  const a = bodies.get(g.bodyAId);
  const b = bodies.get(g.bodyBId);
  return a !== undefined && b !== undefined && areDiscsTouching(a, b);
}

export interface GearShape {
  /** 歯のかみ合う点。ベルトや、離れた歯車では null */
  contact: Vec2 | null;
  /** ベルトの 2 本の線。離れた歯車では中心を結ぶ 1 本 */
  lines: [Vec2, Vec2][];
}

/** 歯車のかみ合う点、またはベルトの線 */
export function getGearShape(g: GearLink, entities: EntityIndex): GearShape | null {
  const a = entities.body(g.bodyAId);
  const b = entities.body(g.bodyBId);
  if (a?.shape.kind !== 'circle' || b?.shape.kind !== 'circle') return null;
  const rA = a.shape.radius;
  const rB = b.shape.radius;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const direction = Math.atan2(b.y - a.y, b.x - a.x);

  if (g.kind === 'mesh') {
    return areDiscsTouching(a, b)
      ? {
          contact: { x: a.x + rA * Math.cos(direction), y: a.y + rA * Math.sin(direction) },
          lines: [],
        }
      : { contact: null, lines: [[{ x: a.x, y: a.y }, { x: b.x, y: b.y }]] };
  }
  const spread = Math.acos(Math.max(-1, Math.min(1, (rA - rB) / Math.max(dist, 1e-6))));
  const lines = [1, -1].map((side): [Vec2, Vec2] => {
    const angle = direction + side * spread;
    return [
      { x: a.x + rA * Math.cos(angle), y: a.y + rA * Math.sin(angle) },
      { x: b.x + rB * Math.cos(angle), y: b.y + rB * Math.sin(angle) },
    ];
  });
  return { contact: null, lines };
}

/** スライダーの溝の両端 */
export function getSliderRail(slider: Slider, entities: EntityIndex): [Vec2, Vec2] | null {
  const anchor = entities.anchor(slider.targetId, slider.targetLocal);
  if (!anchor) return null;
  const { along } = sliderOffsets(slider, anchor);
  const [from, to] = slider.limitEnabled
    ? [slider.minOffset, slider.maxOffset]
    : [along - RAIL_REACH, along + RAIL_REACH];
  const at = (offset: number): Vec2 => ({
    x: slider.x + offset * Math.cos(slider.angle),
    y: slider.y + offset * Math.sin(slider.angle),
  });
  return [at(from), at(to)];
}
