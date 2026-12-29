import { allSliders, detachPiston, findCylinderOf, settlePistons } from './cylinders';
import type {
  HeatEnd,
  LinkEnds,
  Particle,
  Pulley,
  RigidBody,
  Slider,
  Vec2,
  WorldState,
} from './types';

/**
 * 接続点（バネ・棒・紐・滑車の端点）の共通処理。
 * 端点は「質点」または「剛体上の一点」。ローカル座標 (aLocal など) を持つ端点が剛体側になる。
 */

export type EntityKind = 'particle' | 'body';

/** 接続点の指定。local があれば剛体、なければ質点 */
export interface LinkEnd {
  id: string;
  local?: Vec2;
}

/** 計算用に解決した接続点。位置・速度は refreshAnchor で更新する */
export interface Anchor {
  kind: EntityKind;
  /** world.particles または world.bodies での添字 */
  index: number;
  target: Particle | RigidBody;
  local: Vec2;
  /** ワールド座標での位置と速度 */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 剛体の重心から接続点へのベクトル（質点では 0） */
  rx: number;
  ry: number;
}

const ORIGIN: Vec2 = { x: 0, y: 0 };

export function localToWorld(body: RigidBody, local: Vec2): Vec2 {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: body.x + local.x * cos - local.y * sin,
    y: body.y + local.x * sin + local.y * cos,
  };
}

export function worldToLocal(body: RigidBody, point: Vec2): Vec2 {
  const dx = point.x - body.x;
  const dy = point.y - body.y;
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

export function refreshAnchor(anchor: Anchor): void {
  const t = anchor.target;
  if (anchor.kind === 'particle') {
    anchor.x = t.x;
    anchor.y = t.y;
    anchor.vx = t.vx;
    anchor.vy = t.vy;
    return;
  }
  const b = t as RigidBody;
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  anchor.rx = anchor.local.x * cos - anchor.local.y * sin;
  anchor.ry = anchor.local.x * sin + anchor.local.y * cos;
  anchor.x = b.x + anchor.rx;
  anchor.y = b.y + anchor.ry;
  anchor.vx = b.vx - b.omega * anchor.ry;
  anchor.vy = b.vy + b.omega * anchor.rx;
}

/** ID から質点・剛体を引くための索引 */
export class EntityIndex {
  readonly particleIndex = new Map<string, number>();
  readonly bodyIndex = new Map<string, number>();

  constructor(readonly world: WorldState) {
    world.particles.forEach((p, i) => this.particleIndex.set(p.id, i));
    world.bodies.forEach((b, i) => this.bodyIndex.set(b.id, i));
  }

  particle(id: string): Particle | null {
    const i = this.particleIndex.get(id);
    return i === undefined ? null : this.world.particles[i];
  }

  body(id: string): RigidBody | null {
    const i = this.bodyIndex.get(id);
    return i === undefined ? null : this.world.bodies[i];
  }

  /** 端点を解決する。接続先が存在しなければ null */
  anchor(id: string, local?: Vec2): Anchor | null {
    const kind: EntityKind = local ? 'body' : 'particle';
    const index = (local ? this.bodyIndex : this.particleIndex).get(id);
    if (index === undefined) return null;
    const anchor: Anchor = {
      kind,
      index,
      target: local ? this.world.bodies[index] : this.world.particles[index],
      local: local ?? ORIGIN,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rx: 0,
      ry: 0,
    };
    refreshAnchor(anchor);
    return anchor;
  }
}

/** 端点の表示名（P1 / B2） */
export function linkEndLabel(world: WorldState, id: string, local?: Vec2): string {
  return local
    ? `B${world.bodies.find((b) => b.id === id)?.label ?? '?'}`
    : `P${world.particles.find((p) => p.id === id)?.label ?? '?'}`;
}

function endIs(kind: EntityKind, id: string, endId: string, endLocal?: Vec2): boolean {
  return endId === id && (endLocal ? 'body' : 'particle') === kind;
}

/** 接続 (バネ・棒・紐) が指定した要素につながっているか */
export function linkTouches(link: LinkEnds, kind: EntityKind, id: string): boolean {
  return endIs(kind, id, link.aId, link.aLocal) || endIs(kind, id, link.bId, link.bLocal);
}

export function pulleyTouches(pl: Pulley, kind: EntityKind, id: string): boolean {
  return linkTouches(pl, kind, id) || endIs(kind, id, pl.pulleyId, pl.pulleyLocal);
}

/** 質点または剛体を、つながっている接続・駆動ごと取り除く */
export function removeEntity(world: WorldState, kind: EntityKind, id: string): void {
  world.springs = world.springs.filter((s) => !linkTouches(s, kind, id));
  world.rods = world.rods.filter((r) => !linkTouches(r, kind, id));
  world.ropes = world.ropes.filter((rp) => !linkTouches(rp, kind, id));
  world.pulleys = world.pulleys.filter((pl) => !pulleyTouches(pl, kind, id));
  world.thrusters = world.thrusters.filter(
    (th) => !(th.targetKind === kind && th.targetId === id)
  );
  world.sliders = world.sliders.filter((sl) => !endIs(kind, id, sl.targetId, sl.targetLocal));
  // 導線がすべてなくなった回路も取り除く（はじめから導線のない回路は残す）
  world.circuits = world.circuits.filter((circuit) => {
    const count = circuit.conductors.length;
    circuit.conductors = circuit.conductors.filter(
      (c) => !endIs(kind, id, c.targetId, c.targetLocal)
    );
    return count === 0 || circuit.conductors.length > 0;
  });
  world.circuitParts = world.circuitParts.filter(
    (p) => p.kind !== 'conductor' || !endIs(kind, id, p.conductor.targetId, p.conductor.targetLocal)
  );

  if (kind === 'particle') {
    world.particles = world.particles.filter((p) => p.id !== id);
    world.torsionSprings = world.torsionSprings.filter(
      (ts) => ts.aId !== id && ts.bId !== id && ts.centerId !== id
    );
  } else {
    detachPiston(world, id);
    const isOnBody = (end: HeatEnd) => 'bodyId' in end && end.bodyId === id;
    world.heatLinks = world.heatLinks.filter(({ a, b }) => !isOnBody(a) && !isOnBody(b));
    world.bodies = world.bodies.filter((b) => b.id !== id);
    world.hinges = world.hinges.filter((h) => h.bodyAId !== id && h.bodyBId !== id);
    world.gears = world.gears.filter((g) => g.bodyAId !== id && g.bodyBId !== id);
  }
}

/** スライダーの基準点から測った、直線に沿う位置と直線からのずれ */
export function sliderOffsets(slider: Slider, point: Vec2): { along: number; across: number } {
  const dx = point.x - slider.x;
  const dy = point.y - slider.y;
  const cos = Math.cos(slider.angle);
  const sin = Math.sin(slider.angle);
  return { along: dx * cos + dy * sin, across: -dx * sin + dy * cos };
}

/** 再生中につまんで動かす要素を、スライダーの直線と可動範囲の上へ戻す */
export function keepOnSliders(world: WorldState, kind: EntityKind, id: string): void {
  const entities = new EntityIndex(world);
  for (const sl of allSliders(world)) {
    if (!endIs(kind, id, sl.targetId, sl.targetLocal)) continue;
    const a = entities.anchor(sl.targetId, sl.targetLocal);
    if (!a) continue;
    const { along, across } = sliderOffsets(sl, a);
    const kept = sl.limitEnabled
      ? Math.max(sl.minOffset, Math.min(sl.maxOffset, along))
      : along;
    const cos = Math.cos(sl.angle);
    const sin = Math.sin(sl.angle);
    a.target.x += (kept - along) * cos + across * sin;
    a.target.y += (kept - along) * sin - across * cos;
  }
}

/** 停止中に要素を動かしたとき、接続の長さや基準位置を新しい配置に合わせる */
export function refitConnections(world: WorldState, kind: EntityKind, id: string): void {
  const cylinder = kind === 'body' ? findCylinderOf(world, id) : undefined;
  if (cylinder) settlePistons(world, cylinder);
  const entities = new EntityIndex(world);
  const span = (link: LinkEnds): number | null => {
    const a = entities.anchor(link.aId, link.aLocal);
    const b = entities.anchor(link.bId, link.bLocal);
    return a && b ? Math.hypot(b.x - a.x, b.y - a.y) : null;
  };

  for (const r of world.rods) {
    if (!linkTouches(r, kind, id)) continue;
    const dist = span(r);
    if (dist !== null) r.length = Math.max(0.05, dist);
  }
  for (const rp of world.ropes) {
    if (!linkTouches(rp, kind, id)) continue;
    const dist = span(rp);
    if (dist !== null && dist > rp.length) rp.length = dist;
  }
  for (const sl of world.sliders) {
    if (!endIs(kind, id, sl.targetId, sl.targetLocal)) continue;
    const a = entities.anchor(sl.targetId, sl.targetLocal);
    if (!a) continue;
    const { across } = sliderOffsets(sl, a);
    sl.x -= across * Math.sin(sl.angle);
    sl.y += across * Math.cos(sl.angle);
    if (a.kind === 'body') sl.restAngle = (a.target as RigidBody).angle;
  }
  for (const g of world.gears) {
    if (g.bodyAId !== id && g.bodyBId !== id) continue;
    g.phase = undefined;
    g.centerAngle = undefined;
  }
}
