import {
  axisOf,
  chamberVolumes,
  cylinderWalls,
  describeCycle,
  GAS_CONSTANT,
  heatCapacity,
  isCyclePossible,
  MIN_TEMPERATURE,
  pistonsOf,
  pressureOf,
  type CycleStage,
} from './cylinders';
import { effectiveDamping } from './forces/thermodynamics';
import { flowThroughPipes } from './gasPipes';
import type { EnergyFlow, SolidWall, Subsystem } from './subsystems';
import type { Cylinder, GasChamber, RigidBody, WorldState } from './types';

/**
 * シリンダーの気体。体積は、サブステップの終わりのピストンの位置で決める。
 * 断熱変化では温度を、等温変化では仕事を、体積から厳密な式で求める。力 × 距離を足し合わせて
 * 温度を決めると、計算の誤差で断熱線からずれていく。
 */
export class CylinderSolver implements Subsystem {
  private readonly units: CylinderUnit[];

  constructor(
    private readonly world: WorldState,
    private readonly dt: number
  ) {
    this.units = world.cylinders.map((c) => new CylinderUnit(c, pistonsOf(world, c), dt));
  }

  solidWalls(): SolidWall[] {
    return cylinderWalls(this.world);
  }

  beforeKick(): void {
    for (const unit of this.units) unit.beforeMove();
  }

  finish(): void {
    for (const unit of this.units) unit.finish();
    flowThroughPipes(this.world, this.dt);
  }

  energyFlows(): EnergyFlow[] {
    const sum = (read: (u: CylinderUnit) => number) => this.units.reduce((t, u) => t + read(u), 0);
    for (const unit of this.units) unit.storeHeatRates();
    return [
      { label: '気体に入った熱', amount: sum((u) => u.heatIn) },
      { label: '気体から出た熱', amount: -sum((u) => u.heatOut) },
      { label: 'ピストンを動かす仕事', amount: sum((u) => u.driverWork) },
    ];
  }
}

class CylinderUnit {
  heatIn = 0;
  heatOut = 0;
  /** 動きの決まったピストンを通して、外から気体と大気にした仕事 (J) */
  driverWork = 0;

  private readonly volumes: number[];
  private readonly velocities: number[];
  private readonly netHeat: number[];
  private elapsed = 0;
  private readonly stages: CycleStage[];

  constructor(
    private readonly c: Cylinder,
    private readonly pistons: RigidBody[],
    private readonly dt: number
  ) {
    this.volumes = chamberVolumes(c, pistons);
    this.velocities = pistons.map(() => 0);
    this.netHeat = c.chambers.map(() => 0);
    const { cycle } = c;
    const g = c.chambers[0];
    this.stages =
      cycle && g && pistons[0] && isCyclePossible(cycle, g) ? describeCycle(cycle, g).stages : [];

    // 再生中に手でピストンを動かした分。ふつうの圧縮・膨張として扱う
    c.chambers.forEach((chamber, k) => {
      if (chamber.volume !== undefined && chamber.volume !== this.volumes[k]) {
        this.changeVolume(chamber, k, chamber.volume, this.volumes[k]);
      }
      chamber.volume = this.volumes[k];
    });
    // 手で動かした分は、このフレームの出入りに数えない
    this.heatIn = this.heatOut = 0;
  }

  /** サイクルのピストンの速さを決め、動く前の速さを覚える */
  beforeMove(): void {
    const { x: ux, y: uy } = axisOf(this.c);
    const stage = this.stages[this.c.cycle?.stage ?? 0];
    if (stage) {
      const speed = (stage.volume - this.volumes[0]) / this.c.area / this.remainingTime();
      this.pistons[0].vx = speed * ux;
      this.pistons[0].vy = speed * uy;
    }
    this.pistons.forEach((b, i) => (this.velocities[i] = b.vx * ux + b.vy * uy));
  }

  /** いまの過程の残り時間 (s) */
  private remainingTime(): number {
    const { period, stageTime } = this.c.cycle!;
    const rest = period / this.stages.length - stageTime;
    // 最後のサブステップで、過程の終わりの体積にちょうど届かせる
    return rest < this.dt * 1.5 ? this.dt : rest;
  }

  finish(): void {
    const { c, pistons, dt } = this;
    const before = this.volumes.slice();
    chamberVolumes(c, pistons).forEach((v, k) => (this.volumes[k] = v));
    this.elapsed += dt;

    // 1. 体積の変化と仕事
    const pressures = c.chambers.map((g, k) => {
      const change = this.volumes[k] - before[k];
      const startPressure = pressureOf(g, before[k]);
      const work = this.changeVolume(g, k, before[k], this.volumes[k]);
      g.volume = this.volumes[k];
      return Math.abs(change) > 1e-15 ? work / change : startPressure;
    });
    if (!c.isClosed) pressures.push(c.outsidePressure);

    const { x: ux, y: uy } = axisOf(c);
    pistons.forEach((b, i) => {
      const speed = b.vx * ux + b.vy * uy;
      if (b.motionType !== 'dynamic') {
        this.driverWork += (pressures[i + 1] - pressures[i]) * c.area * speed * dt;
        return;
      }
      // 2. ピストンの抵抗で失われた運動エネルギーは、両側の気体を温める
      const start = this.velocities[i];
      const lost = effectiveDamping(c, b, dt) * start * ((start + speed) / 2) * dt;
      const sides = [c.chambers[i], c.chambers[i + 1]].filter((g) => g && g.amount > 0);
      for (const g of sides) {
        g.temperature += lost / sides.length / heatCapacity(g);
        g.work -= lost / sides.length;
      }
      if (sides.length === 0) this.driverWork -= lost;
    });

    // 3. 熱の出入り
    if (this.stages.length > 0) {
      this.advanceCycle();
      return;
    }
    c.chambers.forEach((g, k) => this.exchangeHeat(g, k, this.volumes[k] < before[k]));
    this.conductThroughPistons();
  }

  /** 体積を変え、気体がした仕事を返す */
  private changeVolume(g: GasChamber, k: number, from: number, to: number): number {
    if (g.amount <= 0) return 0;
    const stage = this.stages[this.c.cycle?.stage ?? 0];
    let work: number;
    if (stage?.kind === 'linear') {
      // 圧力は体積と一緒に、まっすぐ変わる
      const start = pressureOf(g, from);
      const end = start + ((stage.pressure - start) * this.dt) / this.remainingTime();
      work = ((start + end) / 2) * (to - from);
      const energy = (g.freedom / 2) * (end * to - start * from);
      g.temperature += energy / heatCapacity(g);
      this.countHeat(g, k, energy + work);
    } else if (stage ? stage.kind === 'isothermal' : isIsothermal(g)) {
      work = g.amount * GAS_CONSTANT * g.temperature * Math.log(to / from);
      this.countHeat(g, k, work);
    } else {
      const start = g.temperature;
      g.temperature = start * (from / to) ** (2 / g.freedom);
      work = heatCapacity(g) * (start - g.temperature);
    }
    g.work += work;
    return work;
  }

  private advanceCycle(): void {
    const cycle = this.c.cycle!;
    const g = this.c.chambers[0];
    const stage = this.stages[cycle.stage];
    if (stage.kind === 'isothermal') this.setTemperature(g, 0, stage.temperature);
    cycle.stageTime += this.dt;
    const length = cycle.period / this.stages.length;
    if (cycle.stageTime < length - this.dt / 2) return;
    cycle.stageTime = 0;
    cycle.stage = (cycle.stage + 1) % this.stages.length;
    if (cycle.stage === 0) {
      cycle.laps++;
      cycle.lapEnd = { heatIn: g.heatIn, heatOut: g.heatOut, work: g.work };
    }
  }

  private exchangeHeat(g: GasChamber, k: number, isShrinking: boolean): void {
    const capacity = heatCapacity(g);
    if (capacity <= 0) return;
    if (g.heaterPower !== 0) {
      this.setTemperature(g, k, g.temperature + (g.heaterPower * this.dt) / capacity);
    }
    if (!g.bath) return;
    const { temperature, coolingTemperature, conductance } = g.bath;
    const target = isShrinking ? (coolingTemperature ?? temperature) : temperature;
    const share = conductance === undefined ? 1 : 1 - Math.exp((-conductance * this.dt) / capacity);
    this.setTemperature(g, k, g.temperature + (target - g.temperature) * share);
  }

  /** 熱を通すピストンをはさんだ、2 つの部屋の熱のやりとり */
  private conductThroughPistons(): void {
    const { chambers, partitionConductance } = this.c;
    if (partitionConductance <= 0) return;
    for (let k = 1; k < chambers.length; k++) {
      const [a, b] = [chambers[k - 1], chambers[k]];
      const [ca, cb] = [heatCapacity(a), heatCapacity(b)];
      if (ca <= 0 || cb <= 0) continue;
      const shared = (ca * cb) / (ca + cb);
      const heat =
        (b.temperature - a.temperature) *
        shared *
        (1 - Math.exp((-partitionConductance * this.dt) / shared));
      a.temperature += heat / ca;
      b.temperature -= heat / cb;
      // 筒全体では差し引き 0 なので、部屋の記録だけに入れる
      this.recordHeat(a, k - 1, heat);
      this.recordHeat(b, k, -heat);
    }
  }

  private setTemperature(g: GasChamber, k: number, temperature: number): void {
    const next = Math.max(MIN_TEMPERATURE, temperature);
    this.countHeat(g, k, heatCapacity(g) * (next - g.temperature));
    g.temperature = next;
  }

  /** 外から気体に入った熱 */
  private countHeat(g: GasChamber, k: number, heat: number): void {
    if (heat > 0) this.heatIn += heat;
    else this.heatOut -= heat;
    this.recordHeat(g, k, heat);
  }

  private recordHeat(g: GasChamber, k: number, heat: number): void {
    if (heat > 0) g.heatIn += heat;
    else g.heatOut -= heat;
    this.netHeat[k] += heat;
  }

  /** 図の矢印に使う、このフレームで平均した熱の流れ (W) */
  storeHeatRates(): void {
    if (this.elapsed <= 0) return;
    this.c.chambers.forEach((g, k) => (g.heatRate = this.netHeat[k] / this.elapsed));
  }
}

const isIsothermal = ({ bath }: GasChamber) => bath !== undefined && bath.conductance === undefined;
