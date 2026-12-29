import { CircuitMonitor } from './circuitMonitor';
import { CylinderMonitor } from './cylinderMonitor';
import { fireDueEvents, secondsToNextEvent } from './events';
import type { ForceContext } from './forces';
import { GasMonitor } from './gasMonitor';
import { HeatMonitor } from './heatMonitor';
import { EntityIndex } from './links';
import { exchangesEnergy, FORCE_CAUSES, ForceProbe, type ForceReading } from './probe';
import { MAX_FRAME_SECONDS, stepPhysics } from './solver';
import { StateHistory } from './stateHistory';
import { measureTotals, type WorldTotals } from './totals';
import type { WorldState } from './types';
import { advanceWaves } from './waves';

/**
 * 実験の記録係。ワールドを進めながら、力・保存量・動きを記録する。
 * 保存量は、基準の時刻からの変化を「何が変えたか」に分けて積み上げる。
 */

/** 動きの記録に残すフレーム数（60 fps で 40 秒） */
const HISTORY_FRAMES = 2400;
/** これより短い時間 (s) には刻まない。短すぎると、拘束の誤差が速度に大きく効く */
const MIN_STEP_SECONDS = 1e-3;
/** 変化がこの割合より小さければ、一定とみなす */
const CONSERVED_TOLERANCE = 0.01;

export type QuantityKey = 'energy' | 'momentumX' | 'momentumY' | 'angularMomentum';
const QUANTITY_KEYS: readonly QuantityKey[] = [
  'energy',
  'momentumX',
  'momentumY',
  'angularMomentum',
];

export interface QuantityReport {
  key: QuantityKey;
  start: number;
  now: number;
  /** その量の典型的な大きさ */
  scale: number;
  isConserved: boolean;
  /** 変化の内訳。影響の大きい順 */
  causes: { label: string; amount: number }[];
}

type Changes = Record<QuantityKey, number>;
const noChanges = (): Changes => ({ energy: 0, momentumX: 0, momentumY: 0, angularMomentum: 0 });

export class RunRecorder {
  readonly history = new StateHistory(HISTORY_FRAMES);
  readonly gas = new GasMonitor();
  readonly circuits = new CircuitMonitor();
  readonly cylinders = new CylinderMonitor();
  readonly heat = new HeatMonitor();
  private readonly probe = new ForceProbe();
  private start: WorldTotals;
  private latest: WorldTotals;
  private startTime = 0;
  /** 各原因が、基準の時刻からいままでに変えた量 */
  private byCause: Changes[] = [];
  /** 力ではない原因（破断・ジュール熱・分裂など）が変えた量。名前ごと */
  private byLabel = new Map<string, Changes>();
  private byHand = noChanges();
  /** 変化の大きさを測る物差し（記録した中での最大値） */
  private scale = noChanges();
  private forces: ForceReading[] = [];

  constructor(world: WorldState) {
    this.start = this.latest = measureTotals(contextOf(world));
    this.reset(world);
  }

  /** 別のワールドになった。記録をすべて捨てる */
  reset(world: WorldState): void {
    this.history.clear();
    this.gas.reset();
    this.circuits.reset();
    this.cylinders.reset();
    this.heat.reset();
    this.rebase(world);
  }

  /** いまの状態を、保存量を比べる基準にする */
  rebase(world: WorldState): void {
    this.start = this.latest = measureTotals(contextOf(world));
    this.startTime = world.time;
    this.byCause = FORCE_CAUSES.map(noChanges);
    this.byLabel.clear();
    this.byHand = noChanges();
    this.scale = noChanges();
    this.updateScale();
    this.previewForces(world);
  }

  /** 止まっているあいだに、物体を動かしたり設定を変えたりした */
  noteEdit(world: WorldState): void {
    if (world.time === this.startTime) {
      this.rebase(world);
    } else {
      const edited = measureTotals(contextOf(world));
      for (const key of QUANTITY_KEYS) this.byHand[key] += edited[key] - this.latest[key];
      this.latest = edited;
      this.updateScale();
      this.previewForces(world);
    }
    this.history.breakLine();
  }

  /** 止まっているときに力を求める。複製を 1 フレームだけ進めて測る */
  private previewForces(world: WorldState): void {
    const copy = structuredClone({
      ...world,
      particles: world.particles.map((p) => ({ ...p, trail: [] })),
      bodies: world.bodies.map((b) => ({ ...b, trail: [] })),
    });
    const probe = new ForceProbe();
    stepPhysics(copy, 1 / 60, probe);
    this.forces = probe.readForces();
  }

  /**
   * 画面の 1 コマ分、speed 倍の速さで進める。
   * 速めるときは刻みを粗くせず、回数を増やす。粗くすると計算の誤差が増える
   */
  advance(world: WorldState, dt: number, speed: number): void {
    const steps = Math.max(1, Math.ceil(speed));
    const stepDt = (Math.min(dt, MAX_FRAME_SECONDS) * speed) / steps;
    for (let i = 0; i < steps; i++) this.step(world, stepDt);
  }

  /** ワールドを進めて記録する。途中でイベントが起きるときは、その時刻で区切る */
  step(world: WorldState, dt: number): void {
    let rest = Math.min(dt, MAX_FRAME_SECONDS);
    while (rest > 0) {
      this.fireEvents(world);
      const wait = secondsToNextEvent(world);
      const part = wait < rest - MIN_STEP_SECONDS ? Math.max(wait, MIN_STEP_SECONDS) : rest;
      this.stepPart(world, part);
      rest -= part;
    }
  }

  private fireEvents(world: WorldState): void {
    for (const label of fireDueEvents(world, MIN_STEP_SECONDS)) {
      const changed = measureTotals(contextOf(world));
      const total = this.changesOf(label);
      for (const key of QUANTITY_KEYS) total[key] += changed[key] - this.latest[key];
      this.latest = changed;
    }
  }

  private changesOf(label: string): Changes {
    let total = this.byLabel.get(label);
    if (!total) this.byLabel.set(label, (total = noChanges()));
    return total;
  }

  private stepPart(world: WorldState, dt: number): void {
    const { probe } = this;
    stepPhysics(world, dt, probe);
    advanceWaves(world, dt);
    this.forces = probe.readForces();
    this.history.record(world);
    this.gas.record(world, probe, dt);
    this.circuits.record(world);
    this.cylinders.record(world);
    this.heat.record(world);

    const ctx = contextOf(world);
    for (const key of QUANTITY_KEYS) {
      // 前のフレームの終わりとの食い違いは、手で動かしたか、設定を変えた分
      this.byHand[key] += probe.before[key] - this.latest[key];
    }
    probe.changes.forEach((change, cause) => {
      const total = this.byCause[cause];
      if (exchangesEnergy(cause, ctx)) total.energy += change.energy;
      total.momentumX += change.momentumX;
      total.momentumY += change.momentumY;
      total.angularMomentum += change.angularMomentum;
    });
    for (const { label, amount } of [
      { label: '破断', amount: probe.breakageEnergy },
      ...probe.energyFlows,
    ]) {
      if (amount !== 0) this.changesOf(label).energy += amount;
    }
    this.latest = probe.after;
    this.updateScale();
  }

  getForces(): readonly ForceReading[] {
    return this.forces;
  }

  /** 基準にした時刻 (s) */
  get baselineTime(): number {
    return this.startTime;
  }

  report(): QuantityReport[] {
    return QUANTITY_KEYS.map((key) => {
      const start = this.start[key];
      const now = this.latest[key];
      const limit = Math.max(this.scale[key] * CONSERVED_TOLERANCE, 1e-6);

      const causes = this.byCause.map((c, i) => ({ label: FORCE_CAUSES[i].label, amount: c[key] }));
      for (const [label, changes] of this.byLabel) {
        const same = causes.find((c) => c.label === label);
        if (same) same.amount += changes[key];
        else causes.push({ label, amount: changes[key] });
      }
      causes.push({ label: '手で動かした・設定を変えた', amount: this.byHand[key] });
      const explained = causes.reduce((sum, c) => sum + c.amount, 0);
      causes.push({ label: '計算の誤差', amount: now - start - explained });

      return {
        key,
        start,
        now,
        scale: this.scale[key],
        isConserved: Math.abs(now - start) <= limit,
        causes: causes
          .filter((c) => Math.abs(c.amount) > limit)
          .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)),
      };
    });
  }

  private updateScale(): void {
    const { start, latest, scale } = this;
    scale.energy = Math.max(
      scale.energy,
      latest.kinetic,
      Math.abs(latest.potential - start.potential),
      // 気体の仕事のように、位置エネルギーの中で移り変わる分も、大きさの目安に入れる
      Math.abs(latest.internal - start.internal),
      Math.abs(latest.bodyHeat - start.bodyHeat)
    );
    scale.momentumX = scale.momentumY = Math.max(scale.momentumX, latest.momentumScale);
    scale.angularMomentum = Math.max(scale.angularMomentum, latest.angularScale);
  }
}

function contextOf(world: WorldState): ForceContext {
  return { world, entities: new EntityIndex(world), time: world.time };
}
