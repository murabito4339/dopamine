import type { PointConstraint } from './constraints';
import type { JointSolver } from './joints';
import type { EntityIndex } from './links';
import type { Breakable, WorldState } from './types';

/** かかっている力と、耐えられる力の比。1 を超えると壊れる */
export function loadRatio(link: Breakable): number {
  if (link.breakForce === undefined || link.load === undefined) return 0;
  return link.load / Math.max(link.breakForce, 1e-9);
}

/**
 * 力を記録する。最初の 1 フレームは位置合わせの反動が混ざって大きめに出るので、
 * 耐えられる力までに抑えて、壊れる判定には使わない。
 */
function recordLoad(link: Breakable, load: number): void {
  const isFirst = link.load === undefined;
  link.load = isFirst ? Math.min(load, link.breakForce ?? load) : load;
}

/**
 * 接続にかかった力を求め、耐えられる力を超えたものを取り除く。
 * 1 本切れると残りの力のつり合いが変わるので、1 フレームに切るのは最も無理のかかった 1 本だけ。
 * 棒・紐・回転軸の力は 1 フレームの平均なので、一瞬の衝撃はならして評価される。
 */
export function breakOverloadedLinks(
  world: WorldState,
  entities: EntityIndex,
  constraints: PointConstraint[],
  joints: JointSolver,
  dt: number,
  subDt: number
): void {
  let needsCheck = false;

  for (const c of constraints) {
    if (c.link?.breakForce === undefined) continue;
    // λ / subDt が力積。フレーム全体の力積を dt で割ると平均の力になる
    recordLoad(c.link, Math.abs(c.lambdaSum) / (subDt * dt));
    needsCheck = true;
  }
  world.hinges.forEach((h, i) => {
    if (h.breakForce === undefined) return;
    const { x, y } = joints.hingeImpulses[i];
    recordLoad(h, Math.hypot(x, y) / dt);
    needsCheck = true;
  });
  for (const s of world.springs) {
    if (s.breakForce === undefined) continue;
    const a = entities.anchor(s.aId, s.aLocal);
    const b = entities.anchor(s.bId, s.bLocal);
    if (!a || !b) continue;
    recordLoad(s, Math.abs(s.k * (Math.hypot(b.x - a.x, b.y - a.y) - s.restLength)));
    needsCheck = true;
  }

  if (!needsCheck) return;
  let weakest: Breakable | null = null;
  for (const link of [...world.rods, ...world.ropes, ...world.springs, ...world.hinges]) {
    if (loadRatio(link) > (weakest ? loadRatio(weakest) : 1)) weakest = link;
  }
  if (!weakest) return;
  const isIntact = (link: Breakable) => link !== weakest;
  world.rods = world.rods.filter(isIntact);
  world.ropes = world.ropes.filter(isIntact);
  world.springs = world.springs.filter(isIntact);
  const brokenHinge = world.hinges.find((h) => h === weakest);
  world.hinges = world.hinges.filter(isIntact);
  if (brokenHinge) {
    // 軸が折れて支えを失った円盤からは、ベルトも外れる
    const freed = [brokenHinge.bodyAId, brokenHinge.bodyBId].filter(
      (id) => !world.hinges.some((h) => h.bodyAId === id || h.bodyBId === id)
    );
    world.gears = world.gears.filter(
      (g) => g.kind !== 'belt' || !(freed.includes(g.bodyAId) || freed.includes(g.bodyBId))
    );
  }
}

/** 壊れる設定の接続があるか（壊れるとエネルギーは保存しない） */
export function hasBreakableLinks(world: WorldState): boolean {
  return [world.rods, world.ropes, world.springs, world.hinges].some((links) =>
    links.some((link: Breakable) => link.breakForce !== undefined)
  );
}
