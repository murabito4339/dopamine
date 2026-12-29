import { getParticlePhysicalRadius } from './collision';
import type { Particle, WorldState } from './types';

/**
 * 分子間力（レナード＝ジョーンズ型）。質点を分子とみなし、
 *   V(r) = 4ε {(σ/r)¹² − (σ/r)⁶}
 * の力をかける。σ は 2 つの質点の半径の和で、ちょうど触れ合う距離。離れると引き合い、
 * 近づきすぎると反発する。いちばん安定なのは r = 2^(1/6) σ で、そこでのエネルギーが −ε。
 */

export const DEFAULT_MOLECULAR_ENERGY = 0.2;

/** 力が届く距離 (σ の何倍か)。SWITCH から CUTOFF まで、なめらかに 0 へ近づける */
const SWITCH = 2.5;
export const CUTOFF = 3;
/** これより近い所では、力を一定にする。重ねて置いたときに計算が壊れるのを防ぐ */
const CORE = 0.75;
/** いちばん安定な距離 (σ の何倍か) */
export const REST_DISTANCE = 2 ** (1 / 6);

/** 1 回の計算で動いてよい距離の目安 (σ の何倍か) と、計算の回数の上限 */
const MAX_TRAVEL = 0.03;
const MAX_SUBSTEPS = 200;

function lennardJones(s: number): { energy: number; force: number } {
  const c6 = s ** -6;
  return { energy: 4 * c6 * (c6 - 1), force: (24 * c6 * (2 * c6 - 1)) / s };
}

const CORE_VALUE = lennardJones(CORE);

/** 距離 s (σ の何倍か) での、位置エネルギー (ε が単位) と力 (ε/σ が単位で、反発が正) */
export function molecularPotential(s: number): { energy: number; force: number } {
  if (s >= CUTOFF) return { energy: 0, force: 0 };
  if (s <= CORE) {
    return { energy: CORE_VALUE.energy + CORE_VALUE.force * (CORE - s), force: CORE_VALUE.force };
  }
  const v = lennardJones(s);
  if (s <= SWITCH) return v;
  const u = (s - SWITCH) / (CUTOFF - SWITCH);
  const weight = 1 - u * u * u * (10 - 15 * u + 6 * u * u);
  const slope = (-30 * u * u * (1 - u) * (1 - u)) / (CUTOFF - SWITCH);
  return { energy: v.energy * weight, force: v.force * weight - v.energy * slope };
}

export const hasMolecularForce = ({ settings, particles }: WorldState): boolean =>
  settings.molecularForceEnabled && settings.molecularEnergy > 0 && particles.length > 1;

/** 2 つの質点のあいだに分子間力が働くか。別々の箱の粒子は、壁を隔てているので引き合わない */
export function isMolecularPair(world: WorldState, a: Particle, b: Particle): boolean {
  if (!hasMolecularForce(world)) return false;
  return !a.gasBoxId || !b.gasBoxId || a.gasBoxId === b.gasBoxId;
}

/** 触れ合う距離 σ (m) */
export const contactDistance = (a: Particle, b: Particle) =>
  getParticlePhysicalRadius(a) + getParticlePhysicalRadius(b);

/** 分子ごとの力 (N) と、位置エネルギーの合計 (J) */
interface MolecularForces {
  fx: Float64Array;
  fy: Float64Array;
  energy: number;
}

interface Snapshot extends MolecularForces {
  depth: number;
  /** 計算したときの配置。同じ配置なら、計算し直さない */
  particles: Pick<Particle, 'x' | 'y' | 'radius' | 'isFixed' | 'gasBoxId'>[];
}

const snapshots = new WeakMap<WorldState, Snapshot>();

function isSameLayout(world: WorldState, last: Snapshot): boolean {
  const { particles, settings } = world;
  return (
    last.depth === settings.molecularEnergy &&
    last.particles.length === particles.length &&
    last.particles.every((q, i) => {
      const p = particles[i];
      return (
        q.x === p.x &&
        q.y === p.y &&
        q.radius === p.radius &&
        q.isFixed === p.isFixed &&
        q.gasBoxId === p.gasBoxId
      );
    })
  );
}

/** 分子間力をまとめて計算する。力の測定やエネルギーの計算でも呼ばれるので、直前の結果を使い回す */
export function molecularForces(world: WorldState): MolecularForces {
  const last = snapshots.get(world);
  if (last && isSameLayout(world, last)) return last;

  const { particles } = world;
  const depth = world.settings.molecularEnergy;
  const count = particles.length;
  const out: Snapshot = {
    fx: new Float64Array(count),
    fy: new Float64Array(count),
    energy: 0,
    depth,
    particles: particles.map(({ x, y, radius, isFixed, gasBoxId }) => ({
      x,
      y,
      radius,
      isFixed,
      gasBoxId,
    })),
  };
  const radii = particles.map(getParticlePhysicalRadius);
  const largest = radii.reduce((max, r) => Math.max(max, r), 0);
  // 横の位置の順に並べ、力の届く範囲だけを調べる
  const order = particles.map((_, i) => i).sort((a, b) => particles[a].x - particles[b].x || a - b);
  for (let m = 0; m < count; m++) {
    const i = order[m];
    const a = particles[i];
    const reach = CUTOFF * (radii[i] + largest);
    for (let n = m + 1; n < count; n++) {
      const j = order[n];
      const b = particles[j];
      const dx = b.x - a.x;
      if (dx > reach) break;
      const dy = b.y - a.y;
      const sigma = radii[i] + radii[j];
      const distSq = dx * dx + dy * dy;
      if (distSq >= (CUTOFF * sigma) ** 2) continue;
      if ((a.isFixed && b.isFixed) || !isMolecularPair(world, a, b)) continue;
      const r = Math.sqrt(distSq);
      const v = molecularPotential(r / sigma);
      const f = (depth / sigma) * v.force;
      // ちょうど重なっているときは、横へ引き離す
      const fx = r > 1e-9 ? (f * dx) / r : f;
      const fy = r > 1e-9 ? (f * dy) / r : 0;
      out.fx[i] -= fx;
      out.fy[i] -= fy;
      out.fx[j] += fx;
      out.fy[j] += fy;
      out.energy += depth * v.energy;
    }
  }
  snapshots.set(world, out);
  return out;
}

/** p にいちばん近い分子と、その距離 (m)、触れ合う距離 (m) */
export function nearestMolecule(
  world: WorldState,
  p: Particle
): { other: Particle; distance: number; sigma: number } | null {
  let best: { other: Particle; distance: number; sigma: number } | null = null;
  for (const other of world.particles) {
    if (other === p || !isMolecularPair(world, p, other)) continue;
    const distance = Math.hypot(other.x - p.x, other.y - p.y);
    if (best && distance >= best.distance) continue;
    best = { other, distance, sigma: contactDistance(p, other) };
  }
  return best;
}

/** 分子間力を正しく追うのに要る、1 フレームの計算の回数。働いていなければ 1 */
export function molecularSubsteps(world: WorldState, dt: number): number {
  if (!hasMolecularForce(world)) return 1;
  const depth = world.settings.molecularEnergy;
  let speed = 0;
  let lightest = Infinity;
  let smallest = Infinity;
  for (const p of world.particles) {
    smallest = Math.min(smallest, getParticlePhysicalRadius(p));
    if (p.isFixed || p.mass <= 0) continue;
    speed = Math.max(speed, Math.hypot(p.vx, p.vy));
    lightest = Math.min(lightest, p.mass);
  }
  if (lightest === Infinity) return 1;
  const travel = (speed + Math.sqrt(depth / lightest)) * dt;
  return Math.min(MAX_SUBSTEPS, Math.ceil(travel / (MAX_TRAVEL * 2 * smallest)));
}
