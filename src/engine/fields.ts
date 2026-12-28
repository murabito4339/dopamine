import type { FieldRegion, Vec2, WorldState } from './types';

/** 場所によって変わる電場・磁場。全体にかかる一様な場と、区切った場 (FieldRegion) を扱う */

export const DEFAULT_REGION_MAGNETIC = 1;
export const MIN_REGION_SIZE = 0.05;

export function createFieldRegion(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number
): FieldRegion {
  return {
    id,
    x,
    y,
    shape: { kind: 'rect', width, height },
    electricX: 0,
    electricY: 0,
    magnetic: DEFAULT_REGION_MAGNETIC,
  };
}

export function isInRegion(region: FieldRegion, p: Vec2): boolean {
  const dx = p.x - region.x;
  const dy = p.y - region.y;
  const { shape } = region;
  return shape.kind === 'rect'
    ? Math.abs(dx) <= shape.width / 2 && Math.abs(dy) <= shape.height / 2
    : dx * dx + dy * dy <= shape.radius * shape.radius;
}

/**
 * 線分 from→to のうち、範囲の中にある割合 (0〜1)。
 * サブステップの途中で範囲を出入りする分を、正しく数えるために使う。
 */
export function fractionInRegion(region: FieldRegion, from: Vec2, to: Vec2): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx * dx + dy * dy < 1e-18) return isInRegion(region, from) ? 1 : 0;
  const px = from.x - region.x;
  const py = from.y - region.y;
  let enter = 0;
  let leave = 1;

  if (region.shape.kind === 'circle') {
    const a = dx * dx + dy * dy;
    const b = px * dx + py * dy;
    const c = px * px + py * py - region.shape.radius ** 2;
    const root = b * b - a * c;
    if (root <= 0) return 0;
    enter = Math.max(enter, (-b - Math.sqrt(root)) / a);
    leave = Math.min(leave, (-b + Math.sqrt(root)) / a);
  } else {
    for (const [p, d, half] of [
      [px, dx, region.shape.width / 2],
      [py, dy, region.shape.height / 2],
    ]) {
      if (Math.abs(d) < 1e-12) {
        if (Math.abs(p) > half) return 0;
        continue;
      }
      const [t1, t2] = [(-half - p) / d, (half - p) / d];
      enter = Math.max(enter, Math.min(t1, t2));
      leave = Math.min(leave, Math.max(t1, t2));
    }
  }
  return Math.max(0, leave - enter);
}

/** 線分 from→to で平均した磁場 (T)。手前向きが正 */
export function averageMagneticField(world: WorldState, from: Vec2, to: Vec2): number {
  let field = world.settings.magneticField;
  for (const r of world.fieldRegions) {
    if (r.magnetic !== 0) field += r.magnetic * fractionInRegion(r, from, to);
  }
  return field;
}

/** 交流なら、時刻 time での電場の倍率 */
export const electricPhase = (r: FieldRegion, time: number): number =>
  r.electricFrequency ? Math.cos(2 * Math.PI * r.electricFrequency * time) : 1;

/** 区切った電場を、線分 from→to で平均したもの (V/m)。全体の一様な電場は含まない */
export function averageRegionElectricField(
  world: WorldState,
  from: Vec2,
  to: Vec2,
  time: number
): Vec2 {
  const field = { x: 0, y: 0 };
  for (const r of world.fieldRegions) {
    if (r.electricX === 0 && r.electricY === 0) continue;
    const share = fractionInRegion(r, from, to) * electricPhase(r, time);
    field.x += r.electricX * share;
    field.y += r.electricY * share;
  }
  return field;
}
