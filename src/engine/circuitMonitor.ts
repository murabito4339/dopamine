import { readCircuit, type CircuitReading } from './circuits';
import { EntityIndex } from './links';
import type { WorldState } from './types';

/** 回路の計器の記録。グラフに使う */

/** グラフに残す長さ (s) と、記録の間隔 (s) */
const KEPT_SECONDS = 10;
const SAMPLE_INTERVAL = 1 / 60;

export interface CircuitSample extends Omit<CircuitReading, 'forces'> {
  t: number;
}

export class CircuitMonitor {
  private readonly samples = new Map<string, CircuitSample[]>();
  private lastTime = -Infinity;

  reset(): void {
    this.samples.clear();
    this.lastTime = -Infinity;
  }

  record(world: WorldState): void {
    if (world.circuits.length === 0) return;
    if (world.time - this.lastTime < SAMPLE_INTERVAL * 0.9) return;
    this.lastTime = world.time;
    const entities = new EntityIndex(world);
    for (const circuit of world.circuits) {
      const { forces: _, ...reading } = readCircuit(world, entities, circuit);
      const list = this.samples.get(circuit.id) ?? [];
      list.push({ t: world.time, ...reading });
      while (world.time - list[0].t > KEPT_SECONDS) list.shift();
      this.samples.set(circuit.id, list);
    }
  }

  read(circuitId: string): readonly CircuitSample[] {
    return this.samples.get(circuitId) ?? [];
  }
}
