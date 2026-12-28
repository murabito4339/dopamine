import { isInGasBox, meanKineticEnergy } from './gas';
import type { ForceProbe } from './probe';
import type { GasBox, Particle, WorldState } from './types';

/** 気体の統計: 速さの分布・温度・圧力。平均をとって、粒子の少なさによるばらつきを抑える */

/** 記録の間隔 (s) と、グラフに残す長さ (s) */
const SAMPLE_INTERVAL = 0.1;
const HISTORY_SECONDS = 60;
/** 圧力と速さの分布を平均する長さ (s) */
const AVERAGE_SECONDS = 5;

export interface GasSample {
  t: number;
  count: number;
  kT: number;
  /** 記録の間隔で平均した圧力 (N/m)。箱がなければ 0 */
  pressure: number;
  /** 同じときの理想気体の圧力 NkT/A */
  idealPressure: number;
  /** 質量ごとの平均の運動エネルギー */
  groups: GasGroup[];
}

export interface GasGroup {
  mass: number;
  color: string;
  count: number;
  kT: number;
}

export interface SpeedBin {
  from: number;
  to: number;
  /** この範囲の速さをもつ粒子の割合 */
  measured: number;
  /** マクスウェル分布から求めた割合 */
  expected: number;
}

export interface GasReport {
  box: GasBox | null;
  count: number;
  /** 直近の平均。まだ測れていなければ、いまの値 */
  kT: number;
  /** 質量ごとの内訳。1 種類だけなら空 */
  groups: GasGroup[];
  /** 直近の平均。まだ測れていなければ null */
  pressure: number | null;
  idealPressure: number | null;
  bins: SpeedBin[];
  /** 平均に使えた長さ (s) */
  averagedSeconds: number;
  samples: readonly GasSample[];
}

interface Series {
  samples: GasSample[];
  /** 直近の記録での、全粒子の速さ */
  speeds: Float32Array[];
  impulse: number;
  elapsed: number;
}

const createSeries = (): Series => ({ samples: [], speeds: [], impulse: 0, elapsed: 0 });
const WHOLE_WORLD = '';

/** 箱があればその中の粒子、なければすべての動ける粒子 */
function membersOf(world: WorldState, box: GasBox | null): Particle[] {
  return world.particles.filter((p) => !p.isFixed && p.mass > 0 && (!box || isInGasBox(box, p)));
}

/**
 * 粒子の集まりの温度 kT (J)。箱があれば箱に対する動き、なければ重心に対する動きで決める
 * （全体がそろって動いていても、温度が高いわけではない）。
 */
function measureTemperature(members: readonly Particle[], box: GasBox | null): number {
  if (box) return meanKineticEnergy(members);
  if (members.length < 2) return 0;
  let [mass, px, py] = [0, 0, 0];
  for (const p of members) {
    mass += p.mass;
    px += p.mass * p.vx;
    py += p.mass * p.vy;
  }
  const bulk = (px * px + py * py) / (2 * mass);
  return (meanKineticEnergy(members) * members.length - bulk) / (members.length - 1);
}

function groupByMass(members: readonly Particle[]): GasGroup[] {
  const byMass = new Map<number, Particle[]>();
  for (const p of members) {
    const list = byMass.get(p.mass);
    if (list) list.push(p);
    else byMass.set(p.mass, [p]);
  }
  return [...byMass]
    .sort(([a], [b]) => a - b)
    .map(([mass, list]) => ({
      mass,
      color: list[0].color,
      count: list.length,
      kT: meanKineticEnergy(list),
    }));
}

export class GasMonitor {
  private series = new Map<string, Series>();

  reset(): void {
    this.series.clear();
  }

  record(world: WorldState, probe: ForceProbe, dt: number): void {
    const scopes = world.gasBoxes.length > 0 ? world.gasBoxes : [null];
    for (const box of scopes) {
      const id = box?.id ?? WHOLE_WORLD;
      const s = this.series.get(id) ?? createSeries();
      this.series.set(id, s);
      s.impulse += probe.boxImpulses.get(id) ?? 0;
      s.elapsed += dt;
      if (s.elapsed < SAMPLE_INTERVAL - 1e-9) continue;

      const members = membersOf(world, box);
      const kT = measureTemperature(members, box);
      s.samples.push({
        t: world.time,
        count: members.length,
        kT,
        pressure: box ? s.impulse / s.elapsed / (2 * (box.width + box.height)) : 0,
        idealPressure: box ? (members.length * kT) / (box.width * box.height) : 0,
        groups: groupByMass(members),
      });
      s.speeds.push(Float32Array.from(members, (p) => Math.hypot(p.vx, p.vy)));
      if (s.samples.length > HISTORY_SECONDS / SAMPLE_INTERVAL) s.samples.shift();
      if (s.speeds.length > AVERAGE_SECONDS / SAMPLE_INTERVAL) s.speeds.shift();
      s.impulse = 0;
      s.elapsed = 0;
    }
  }

  report(world: WorldState, boxId: string | null): GasReport {
    const box = world.gasBoxes.find((b) => b.id === boxId) ?? world.gasBoxes[0] ?? null;
    const members = membersOf(world, box);
    const s = this.series.get(box?.id ?? WHOLE_WORLD) ?? createSeries();
    const recent = s.samples.slice(-s.speeds.length);
    const average = (read: (q: GasSample) => number) =>
      recent.reduce((sum, q) => sum + read(q), 0) / recent.length;
    const kT = recent.length > 0 ? average((q) => q.kT) : measureTemperature(members, box);
    const groups = groupByMass(members).map((g) => {
      const past = recent.flatMap((q) => q.groups.filter((h) => h.mass === g.mass));
      if (past.length === 0) return g;
      return { ...g, kT: past.reduce((sum, h) => sum + h.kT, 0) / past.length };
    });

    const speeds = s.speeds.length > 0 ? s.speeds : [speedsOf(members)];
    return {
      box,
      count: members.length,
      kT,
      groups: groups.length > 1 ? groups : [],
      pressure: box && recent.length > 0 ? average((q) => q.pressure) : null,
      idealPressure: box && recent.length > 0 ? average((q) => q.idealPressure) : null,
      bins: binSpeeds(speeds, groups, kT),
      averagedSeconds: recent.length * SAMPLE_INTERVAL,
      samples: s.samples,
    };
  }
}

const speedsOf = (particles: readonly Particle[]) =>
  Float32Array.from(particles, (p) => Math.hypot(p.vx, p.vy));

const BIN_COUNT = 18;

/** 速さを区切って数え、2 次元のマクスウェル分布 1 − exp(−mv²/2kT) から求めた割合と並べる */
function binSpeeds(
  speeds: readonly Float32Array[],
  groups: readonly { mass: number; count: number }[],
  kT: number
): SpeedBin[] {
  const total = speeds.reduce((sum, list) => sum + list.length, 0);
  const count = groups.reduce((sum, g) => sum + g.count, 0);
  if (total === 0 || kT <= 0) return [];
  // 区切りは温度だけで決め、1 個の速い粒子で横軸が伸び縮みしないようにする
  const top = 3.4 * Math.sqrt(kT / groups[0].mass);
  const unit = 10 ** Math.floor(Math.log10(top / BIN_COUNT));
  const width = unit * Math.ceil(top / BIN_COUNT / unit);

  const slower = (v: number) =>
    groups.reduce((sum, g) => sum + g.count * (1 - Math.exp((-g.mass * v * v) / (2 * kT))), 0) /
    count;
  const bins = Array.from({ length: BIN_COUNT }, (_, i) => ({
    from: i * width,
    to: (i + 1) * width,
    measured: 0,
    expected: slower((i + 1) * width) - slower(i * width),
  }));
  for (const list of speeds) {
    for (const v of list) {
      const bin = bins[Math.floor(v / width)];
      if (bin) bin.measured += 1 / total;
    }
  }
  return bins;
}
