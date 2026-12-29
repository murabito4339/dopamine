import type { WorldState } from './types';

/** 物体の温度の記録。「解析」の温度のグラフに使う */

const KEPT_SECONDS = 60;
const SAMPLE_INTERVAL = 1 / 20;

export interface HeatSample {
  t: number;
  /** 物体の ID ごとの温度 (K) */
  temperatures: Record<string, number>;
}

export class HeatMonitor {
  samples: HeatSample[] = [];

  reset(): void {
    this.samples = [];
  }

  record(world: WorldState): void {
    const last = this.samples.at(-1);
    if (last && world.time - last.t < SAMPLE_INTERVAL * 0.9) return;
    const heated = world.bodies.flatMap((b) => (b.heat ? [[b.id, b.heat.temperature] as const] : []));
    if (heated.length === 0) return;
    this.samples.push({ t: world.time, temperatures: Object.fromEntries(heated) });
    while (world.time - this.samples[0].t > KEPT_SECONDS) this.samples.shift();
  }
}
