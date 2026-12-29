import { chamberVolumes, pistonsOf, pressureOf } from './cylinders';
import type { GasChamber, WorldState } from './types';

/** シリンダーの気体の記録。p–V 図と、熱機関の 1 周ごとの熱と仕事に使う */

/** グラフに残す長さ (s) と、記録の間隔 (s) */
const KEPT_SECONDS = 30;
const SAMPLE_INTERVAL = 1 / 60;

export interface ChamberSample {
  t: number;
  volume: number;
  pressure: number;
  temperature: number;
}

/** 1 周で出入りした熱と、した仕事 (J) */
export interface GasLap {
  heatIn: number;
  heatOut: number;
  work: number;
  from: number;
  to: number;
}

export interface ChamberRecord {
  samples: ChamberSample[];
  /** 直前の 1 周。まだ回り終えていないか、熱機関でなければ null */
  lap: GasLap | null;
}

interface Track extends ChamberRecord {
  lapStart: Omit<GasLap, 'to'> | null;
  laps: number;
  wasShrinking: boolean;
}

const EMPTY: ChamberRecord = { samples: [], lap: null };
const keyOf = (cylinderId: string, chamber: number) => `${cylinderId}|${chamber}`;

export class CylinderMonitor {
  private readonly tracks = new Map<string, Track>();
  private lastTime = -Infinity;

  reset(): void {
    this.tracks.clear();
    this.lastTime = -Infinity;
  }

  record(world: WorldState): void {
    if (world.cylinders.length === 0) return;
    if (world.time - this.lastTime < SAMPLE_INTERVAL * 0.9) return;
    this.lastTime = world.time;
    for (const c of world.cylinders) {
      const volumes = chamberVolumes(c, pistonsOf(world, c));
      c.chambers.forEach((g, k) => {
        const key = keyOf(c.id, k);
        let track = this.tracks.get(key);
        if (!track) {
          track = { samples: [], lap: null, lapStart: null, laps: c.cycle?.laps ?? 0, wasShrinking: false };
          // サイクルは、始めから 1 周目に入っている
          if (c.cycle) track.lapStart = { heatIn: 0, heatOut: 0, work: 0, from: 0 };
          this.tracks.set(key, track);
        }
        const last = track.samples.at(-1);
        track.samples.push({
          t: world.time,
          volume: volumes[k],
          pressure: pressureOf(g, volumes[k]),
          temperature: g.temperature,
        });
        while (world.time - track.samples[0].t > KEPT_SECONDS) track.samples.shift();

        const isShrinking = last !== undefined && volumes[k] < last.volume;
        const isLapDone = c.cycle
          ? c.cycle.laps !== track.laps
          : g.bath?.coolingTemperature !== undefined && track.wasShrinking && !isShrinking;
        track.wasShrinking = isShrinking;
        track.laps = c.cycle?.laps ?? 0;
        // コマの終わりの値で区切ると、次の周の分が混ざり、熱効率が上限を超えることがある
        if (isLapDone) finishLap(track, c.cycle?.lapEnd ?? g, world.time);
      });
    }
  }

  read(cylinderId: string, chamber: number): ChamberRecord {
    return this.tracks.get(keyOf(cylinderId, chamber)) ?? EMPTY;
  }
}

function finishLap(
  track: Track,
  g: Pick<GasChamber, 'heatIn' | 'heatOut' | 'work'>,
  time: number
): void {
  const start = track.lapStart;
  if (start) {
    track.lap = {
      heatIn: g.heatIn - start.heatIn,
      heatOut: g.heatOut - start.heatOut,
      work: g.work - start.work,
      from: start.from,
      to: time,
    };
  }
  track.lapStart = { heatIn: g.heatIn, heatOut: g.heatOut, work: g.work, from: time };
}

/** 始めからの、内部エネルギーの変化。熱力学第 1 法則 ΔU = Q − W に、管から入った気体の分を足す */
export const energyChange = (g: GasChamber): number =>
  g.heatIn - g.heatOut - g.work + (g.inflow ?? 0);

