import { readCircuit, type CircuitReading } from './circuits';
import { EntityIndex } from './links';
import { shownVoltage } from './networks';
import { readNetwork } from './networkSolver';
import type { WorldState } from './types';

/** 回路の計器の記録。グラフに使う */

/** グラフに残す長さ (s) と、記録の間隔 (s) */
const KEPT_SECONDS = 10;
const SAMPLE_INTERVAL = 1 / 60;

export interface CircuitSample extends Omit<CircuitReading, 'forces'> {
  t: number;
}

/** 枝分かれのある回路の、部品ごとの記録 */
export interface PartSample {
  t: number;
  current: number;
  voltage: number;
  charge: number;
}

export class CircuitMonitor {
  private readonly samples = new Map<string, CircuitSample[]>();
  private readonly partSamples = new Map<string, PartSample[]>();
  private lastTime = -Infinity;

  reset(): void {
    this.samples.clear();
    this.partSamples.clear();
    this.lastTime = -Infinity;
  }

  record(world: WorldState): void {
    if (world.circuits.length + world.circuitParts.length === 0) return;
    if (world.time - this.lastTime < SAMPLE_INTERVAL * 0.9) return;
    this.lastTime = world.time;
    const entities = new EntityIndex(world);
    for (const circuit of world.circuits) {
      const { forces: _, ...reading } = readCircuit(world, entities, circuit);
      append(this.samples, circuit.id, { t: world.time, ...reading });
    }
    if (world.circuitParts.length === 0) return;
    const { parts } = readNetwork(world, entities);
    for (const part of world.circuitParts) {
      const { current, voltage } = parts.get(part.id)!;
      append(this.partSamples, part.id, {
        t: world.time,
        current,
        voltage: shownVoltage(part, voltage ?? 0),
        charge: part.kind === 'capacitor' ? part.charge : 0,
      });
    }
  }

  readPart(partId: string): readonly PartSample[] {
    return this.partSamples.get(partId) ?? [];
  }

  read(circuitId: string): readonly CircuitSample[] {
    return this.samples.get(circuitId) ?? [];
  }
}

function append<T extends { t: number }>(samples: Map<string, T[]>, id: string, sample: T): void {
  const list = samples.get(id) ?? [];
  list.push(sample);
  while (sample.t - list[0].t > KEPT_SECONDS) list.shift();
  samples.set(id, list);
}
