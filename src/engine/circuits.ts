import type { ForceBuffer } from './forces';
import { refreshAnchor, type Anchor, type EntityIndex } from './links';
import type { Circuit, Conductor, Particle, RigidBody, Vec2, WorldState } from './types';

/**
 * 回路と、磁場の中を動く導線。
 *
 *   L dI/dt = E − RI − Q/C − Σ Bℓv     導線が受ける力 F = BℓI
 *
 * 電流は導線の速度で決まり、速度は電流が受ける力で変わる。順番に計算すると、抵抗が小さいときに
 * 発散するので、ほかの力による速度の変化も見込んで、電流と速度をまとめて解く。
 */

/** 1 フレームでの、回路のエネルギーの出入り (J) */
export interface CircuitWork {
  /** 抵抗で出た熱 */
  heat: number;
  /** 電源がした仕事 */
  source: number;
  /** 動きの決まった剛体が、導線を動かすためにした仕事 */
  driven: number;
}

/** コイルがない回路の、抵抗の下限 (Ω)。0 では電流が決まらない */
const MIN_RESISTANCE = 1e-3;

/** 起電力と速度、力と電流を結ぶ比 Bℓ (T·m)。コイルでは 2πNrB */
export function conductorCoupling(world: WorldState, c: Conductor): number {
  if (c.shape.kind === 'coil') {
    return 2 * Math.PI * c.shape.turns * c.shape.radius * (c.field ?? 0);
  }
  return (c.field ?? world.settings.magneticField) * c.shape.length;
}

/** コイルとコンデンサーにたまったエネルギー (J) */
export function circuitEnergy(c: Circuit): number {
  const magnetic = c.closed ? 0.5 * c.inductance * c.current * c.current : 0;
  return magnetic + (c.capacitance ? (c.charge * c.charge) / (2 * c.capacitance) : 0);
}

/** 導線の向きに測った位置 */
export function positionAlong(c: Conductor, point: Vec2): number {
  return point.x * Math.cos(c.angle) + point.y * Math.sin(c.angle);
}

function sourceVoltage(circuit: Circuit, entities: EntityIndex, time: number): number {
  const { source } = circuit;
  switch (source.kind) {
    case 'none':
      return 0;
    case 'dc':
      return source.voltage;
    case 'ac':
      return source.amplitude * Math.sin(2 * Math.PI * source.frequency * time);
    case 'position': {
      const c = circuit.conductors[0];
      const anchor = c && entities.anchor(c.targetId, c.targetLocal);
      if (!anchor) return 0;
      return -source.maxVoltage * Math.sin(source.k * (positionAlong(c, anchor) - source.origin));
    }
  }
}

const capacitorVoltage = (c: Circuit) => (c.capacitance ? c.charge / c.capacitance : 0);

const effectiveResistance = (c: Circuit) =>
  c.inductance > 0 ? c.resistance : Math.max(c.resistance, MIN_RESISTANCE);

/** 計器の読み。スイッチが開いているときも、起電力は測れる */
export interface CircuitReading {
  current: number;
  sourceVoltage: number;
  /** 導線に生じる起電力の合計 (V)。正の電流を流す向きが正 */
  emf: number;
  resistorVoltage: number;
  capacitorVoltage: number;
  /** 導線ごとの、angle の向きに受ける力 (N) */
  forces: number[];
}

export function readCircuit(
  world: WorldState,
  entities: EntityIndex,
  circuit: Circuit
): CircuitReading {
  const source = sourceVoltage(circuit, entities, world.time);
  const couplings = circuit.conductors.map((c) => conductorCoupling(world, c));
  let emf = 0;
  circuit.conductors.forEach((c, i) => {
    const a = entities.anchor(c.targetId, c.targetLocal);
    if (a) emf -= couplings[i] * (a.vx * Math.cos(c.angle) + a.vy * Math.sin(c.angle));
  });

  let current = 0;
  if (circuit.closed) {
    current =
      circuit.inductance > 0
        ? circuit.current
        : (source + emf - capacitorVoltage(circuit)) / effectiveResistance(circuit);
  }
  return {
    current,
    sourceVoltage: source,
    emf,
    resistorVoltage: circuit.resistance * current,
    capacitorVoltage: capacitorVoltage(circuit),
    forces: couplings.map((k) => k * current),
  };
}

/** 計算用に解決した導線 */
interface Wire {
  conductor: Conductor;
  anchor: Anchor;
  /** Bℓ */
  coupling: number;
  /** 正の電流が受ける力の向き */
  ex: number;
  ey: number;
  /** 動ける物体に付いているか */
  isFree: boolean;
  /** 重心から取り付け点へのベクトルと、力の向きの外積 */
  lever: number;
  invMass: number;
  invInertia: number;
  /** このサブステップの始めの速さ */
  startSpeed: number;
  /** 支えがなければ、このサブステップの終わりになるはずの速さ */
  expectedSpeed: number;
}

interface Loop {
  circuit: Circuit;
  wires: Wire[];
  /** 起電力を決める速さで、終わりの速さが占める割合。残りは始めの速さ */
  weight: number;
}

export class CircuitSolver {
  /** このフレームでの、エネルギーの出入りの合計 */
  readonly work: CircuitWork = { heat: 0, source: 0, driven: 0 };
  private readonly loops: Loop[];

  constructor(
    world: WorldState,
    private readonly entities: EntityIndex,
    invInertias: number[],
    private readonly dt: number
  ) {
    this.loops = world.circuits.map((circuit) => ({
      circuit,
      weight: 1,
      wires: circuit.conductors.flatMap((conductor): Wire[] => {
        const anchor = entities.anchor(conductor.targetId, conductor.targetLocal);
        if (!anchor) return [];
        const { target } = anchor;
        const isFree =
          target.mass > 0 &&
          (anchor.kind === 'particle'
            ? !(target as Particle).isFixed
            : (target as RigidBody).motionType === 'dynamic');
        return [
          {
            conductor,
            anchor,
            coupling: conductorCoupling(world, conductor),
            ex: Math.cos(conductor.angle),
            ey: Math.sin(conductor.angle),
            isFree,
            lever: 0,
            invMass: isFree ? 1 / target.mass : 0,
            invInertia: isFree && anchor.kind === 'body' ? invInertias[anchor.index] : 0,
            startSpeed: 0,
            expectedSpeed: 0,
          },
        ];
      }),
    }));
  }

  /** ほかの力の合計 forces のもとで流れる電流を決める。まだ物体は動かさない */
  solveCurrents(forces: ForceBuffer, time: number): void {
    const { dt } = this;
    for (const loop of this.loops) {
      const { circuit, wires } = loop;
      const kicks: number[] = [];
      for (const w of wires) {
        this.refresh(w);
        w.startSpeed = this.speed(w);
        kicks.push(this.acceleration(w, forces) * dt);
      }

      if (!circuit.closed) {
        circuit.current = 0;
      } else if (circuit.inductance <= 0) {
        const r = effectiveResistance(circuit);
        const load = this.selfCoupling(wires);
        // 平均の速さ (weight = 1/2) で解くとエネルギーの収支が合う。
        // 抵抗がとても小さいときは、振動しないように、終わりの速さに近づける
        const weight = Math.max(0.5, 1 - r / Math.max(dt * load, 1e-12));
        loop.weight = weight;
        let emf = 0;
        wires.forEach((w, i) => {
          // 床や紐に支えられていれば、力がかかっても速さは変わらない。直前の支えの分を見込む。
          // はね返りのような急な変化は続かないので、力の分を超えては見込まない
          const limit = Math.abs(kicks[i]);
          const support = Math.max(-limit, Math.min(limit, w.conductor.reaction ?? 0));
          emf -= w.coupling * (w.startSpeed + weight * (kicks[i] + support));
        });
        circuit.current =
          (sourceVoltage(circuit, this.entities, time + dt / 2) + emf - capacitorVoltage(circuit)) /
          (r + weight * dt * (load + (circuit.capacitance ? 1 / circuit.capacitance : 0)));
      }

      wires.forEach((w, i) => {
        w.expectedSpeed = w.startSpeed + kicks[i] + this.response(wires, i) * circuit.current * dt;
      });
    }
  }

  /** コイルのある回路の電流を、物体が実際に動いた距離の分だけ進める。衝突の処理の前に呼ぶ */
  advance(time: number): void {
    const { dt } = this;
    for (const { circuit, wires } of this.loops) {
      if (!circuit.closed || circuit.inductance <= 0) continue;
      // 見込みの速さを使うと、電流が少しずつずれていく
      for (const w of wires) this.refresh(w);
      const speeds = wires.map((w) => this.speed(w));
      const source = sourceVoltage(circuit, this.entities, time + dt / 2);
      const inductance = Math.max(circuit.inductance, dt * dt * this.selfCoupling(wires));
      const previous = circuit.current;
      const current =
        (source +
          this.emf(wires, speeds) -
          capacitorVoltage(circuit) +
          (2 * inductance * previous) / dt) /
        (circuit.resistance +
          (2 * inductance) / dt +
          (circuit.capacitance ? dt / (2 * circuit.capacitance) : 0));
      circuit.current = 2 * current - previous;
      this.record(circuit, wires, speeds, source, current);
    }
  }

  /** サブステップの終わり。衝突や拘束も済んだ速さで、熱と電気量を決め、支えの分を覚えておく */
  finish(time: number): void {
    const { dt } = this;
    for (const { circuit, wires, weight } of this.loops) {
      for (const w of wires) {
        this.refresh(w);
        // 力だけなら変わるはずだった速さとの差が、支え（拘束と接触）の分
        w.conductor.reaction = this.speed(w) - w.expectedSpeed;
      }
      if (!circuit.closed || circuit.inductance > 0) continue;
      // 床に当たるなどして見込みと違う速さになったときも、実際の動きに合わせる
      const speeds = wires.map((w) => w.startSpeed + weight * (this.speed(w) - w.startSpeed));
      const source = sourceVoltage(circuit, this.entities, time + dt / 2);
      const current =
        (source + this.emf(wires, speeds) - capacitorVoltage(circuit)) /
        (effectiveResistance(circuit) +
          (circuit.capacitance ? (weight * dt) / circuit.capacitance : 0));
      this.record(circuit, wires, speeds, source, current);
    }
  }

  /** 電流 current が dt のあいだ流れた分の、電気量とエネルギーの出入り */
  private record(
    circuit: Circuit,
    wires: Wire[],
    speeds: number[],
    source: number,
    current: number
  ): void {
    const { dt, work } = this;
    if (circuit.capacitance) circuit.charge += current * dt;
    work.heat += effectiveResistance(circuit) * current * current * dt;
    work.source += source * current * dt;
    wires.forEach((w, i) => {
      if (!w.isFree) work.driven -= w.coupling * current * speeds[i] * dt;
    });
  }

  private emf(wires: Wire[], speeds: number[]): number {
    return wires.reduce((sum, w, i) => sum - w.coupling * speeds[i], 0);
  }

  private refresh(w: Wire): void {
    refreshAnchor(w.anchor);
    w.lever = w.anchor.rx * w.ey - w.anchor.ry * w.ex;
  }

  private speed(w: Wire): number {
    return w.anchor.vx * w.ex + w.anchor.vy * w.ey;
  }

  /** forces だけで生じる、導線の向きの加速度 */
  private acceleration(w: Wire, forces: ForceBuffer): number {
    if (!w.isFree) return 0;
    const i = w.anchor.index;
    if (w.anchor.kind === 'particle') {
      return (forces.particleFx[i] * w.ex + forces.particleFy[i] * w.ey) * w.invMass;
    }
    return (
      (forces.bodyFx[i] * w.ex + forces.bodyFy[i] * w.ey) * w.invMass +
      forces.bodyTorque[i] * w.invInertia * w.lever
    );
  }

  /** 1 A 流したときの、i 番目の導線の加速度。同じ物体に付いた導線の力も合わせる */
  private response(wires: Wire[], i: number): number {
    const self = wires[i];
    let sum = 0;
    for (const w of wires) {
      if (w.anchor.target !== self.anchor.target) continue;
      sum +=
        w.coupling *
        ((w.ex * self.ex + w.ey * self.ey) * self.invMass +
          w.lever * self.lever * self.invInertia);
    }
    return sum;
  }

  /** Σ (Bℓ)²/m。1 A の電流が受ける力で、起電力が変わる速さ */
  private selfCoupling(wires: Wire[]): number {
    return wires.reduce((sum, w, i) => sum + w.coupling * this.response(wires, i), 0);
  }
}

/** 導線をつないだ、標準の回路 */
export function createCircuit(id: string, x: number, y: number, conductors: Conductor[]): Circuit {
  return {
    id,
    x,
    y,
    conductors,
    resistance: 1,
    inductance: 0,
    source: { kind: 'none' },
    closed: true,
    current: 0,
    charge: 0,
  };
}
