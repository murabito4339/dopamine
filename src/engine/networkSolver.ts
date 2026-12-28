import {
  conductorCoupling,
  expectedSupport,
  refreshWire,
  resolveWire,
  wireAcceleration,
  wireResponse,
  wireSpeed,
  type MovingWire,
} from './conductors';
import type { ForceBuffer } from './forces';
import type { EntityIndex } from './links';
import { invertMatrix, solveLinear } from './matrix';
import {
  connectParts,
  coupledCoils,
  groupPoints,
  isLead,
  isOpen,
  networkEnergy,
  type Lead,
  type PartOf,
  type Topology,
} from './networks';
import type { EnergyFlow, Subsystem } from './subsystems';
import type { CircuitPart, WorldState } from './types';

/**
 * 枝分かれのある回路の計算。
 *
 * 部品の電流 i を電圧の降下 v の 1 次式で表し、「節点に出入りする電流の合計は 0」から
 * 全節点の電位を連立方程式で求める（節点解析）。電球とダイオードは、1 次式を直しながら繰り返す。
 *
 * 時間は、2 段の陰的ルンゲ・クッタ法 (SDIRK2) で進める。抵抗 0 で一瞬に終わる放電でも振動せず、
 * コイルとコンデンサーの電気振動も、ほとんど弱まらない。
 */
const GAMMA = 1 - Math.SQRT1_2;
/** 段ごとの、1 段目と 2 段目の割合と時刻。最後の段が、そのまま刻みの終わりになる */
const STAGES = [
  { first: 0, at: GAMMA },
  { first: 1 - GAMMA, at: 1 },
] as const;
const WEIGHTS = [1 - GAMMA, GAMMA] as const;

/** 抵抗の下限 (Ω)。電源どうしを直接つないでも、答えが決まるようにする */
const MIN_RESISTANCE = 1e-6;
/** 動く導線の抵抗の下限 (Ω)。小さすぎると、速さのわずかな誤差で大きな電流になる */
const MIN_WIRE_RESISTANCE = 1e-3;
const DIODE_RESISTANCE = 1e-5;
/** 逆向きの電圧をかけたダイオードの、流れやすさ (1/Ω) */
const DIODE_LEAK = 1e-9;
const MIN_INDUCTANCE = 1e-6;
const MAX_ITERATIONS = 60;
/** 計器の読みに使う、ごく短い刻み (s)。電気量とコイルの電流が変わらないとみなせる */
const INSTANT = 1e-6;
/** 1 刻みで、たまったエネルギーのこの割合より多くが消えたら、一瞬の放電とみなす */
const SUDDEN_LOSS = 1e-4;

interface Branch {
  part: CircuitPart;
  /** 端 1 と端 2 の節点 */
  a: number;
  b: number;
}

/** 1 つの段で決まっている値。並びは caps, coils, wires と同じ */
interface StageInput {
  /** 段の刻み (s) */
  step: number;
  time: number;
  /** この段より前の分だけを足した、電気量・磁束・導線の速さ */
  charges: number[];
  fluxes: number[];
  speeds: number[];
  /** 1/C */
  elastances: number[];
  /** 電流が受ける力で、導線の速さが変わることを見込むか */
  isFollowing: boolean;
}

/** 部品ごとの電流と電圧の降下。並びは branches と同じ */
interface Solution {
  current: number[];
  drop: number[];
}

/** 電球の電圧と、電流で微分した値。熱くなると電流は電圧の 0.6 乗に比例する（放射で冷えるフィラメント） */
export function bulbVoltage(p: PartOf<'bulb'>, current: number): { voltage: number; slope: number } {
  const x = (current / p.warmCurrent) ** 2;
  const heat = Math.cbrt(1 + x);
  return {
    voltage: p.resistance * current * heat,
    slope: p.resistance * (heat + (2 * x) / (3 * heat * heat)),
  };
}

/** 回路の部品を、連立方程式を立てられる形にしたもの */
class NetworkModel {
  readonly topology: Topology;
  readonly branches: Branch[] = [];
  readonly caps: { part: PartOf<'capacitor'>; index: number }[] = [];
  readonly coils: { part: PartOf<'inductor'>; index: number }[] = [];
  readonly wires: { part: PartOf<'conductor'>; index: number; wire: MovingWire }[] = [];
  /** 節点が、電流の通る部品でつながったまとまりのどれに入るか */
  readonly islandOf: number[];
  /** 部品の抵抗。電圧の降下のうち、熱になる分 */
  readonly resistances: number[];
  private readonly nodeCount: number;
  private readonly grounds: number[] = [];
  private readonly inductance: number[][];
  /** 前の答え。繰り返しの初めの見当に使う */
  private readonly isOn: boolean[] = [];
  private readonly guess: number[] = [];

  constructor(world: WorldState, entities: EntityIndex, invInertias: readonly number[]) {
    this.topology = connectParts(world.circuitParts);
    const { ends, nodeOf, nodeCount } = this.topology;
    this.nodeCount = nodeCount;
    for (const part of world.circuitParts) {
      if (isLead(part) || isOpen(part)) continue;
      const [a, b] = ends.get(part)!.map((point) => nodeOf[point]);
      const index = this.branches.length;
      if (part.kind === 'capacitor') this.caps.push({ part, index });
      if (part.kind === 'inductor') this.coils.push({ part, index });
      if (part.kind === 'conductor') {
        const wire = resolveWire(part.conductor, entities, invInertias);
        if (!wire) continue;
        this.wires.push({ part, index, wire });
      }
      this.branches.push({ part, a, b });
      this.isOn.push(false);
      this.guess.push(0);
    }
    this.resistances = this.branches.map(({ part }) => resistanceOf(part));

    const islands = groupPoints(
      nodeCount,
      this.branches.map(({ a, b }) => ({ from: a, to: b }))
    );
    this.islandOf = islands.groupOf;
    // 電位の基準を、まとまりごとに 1 つ決める
    const seen = new Set<number>();
    islands.groupOf.forEach((island, node) => {
      if (!seen.has(island)) this.grounds.push(node);
      seen.add(island);
    });

    this.inductance = this.coils.map((_, i) => this.coils.map((__, j) => (i === j ? 1 : 0)));
    this.coils.forEach(({ part }, i) => {
      this.inductance[i][i] = Math.max(part.inductance, MIN_INDUCTANCE);
    });
    for (const { a, b, mutual } of coupledCoils(world.circuitParts)) {
      const [i, j] = [a, b].map((p) => this.coils.findIndex((c) => c.part === p));
      this.inductance[i][j] = this.inductance[j][i] = mutual;
    }
  }

  /** いまの電流でコイルを貫く磁束 */
  fluxes(): number[] {
    return this.inductance.map((row) =>
      row.reduce((sum, l, j) => sum + l * this.coils[j].part.current, 0)
    );
  }

  solve(input: StageInput): Solution {
    const { branches, nodeCount } = this;
    const { step, time } = input;
    const base = Array.from({ length: nodeCount }, () => new Array<number>(nodeCount).fill(0));
    const load = new Array<number>(nodeCount).fill(0);
    const slope = new Array<number>(branches.length).fill(0);
    const offset = new Array<number>(branches.length).fill(0);

    // i = slope·v + offset の部品
    const stamp = (matrix: number[][], rhs: number[], n: number) => {
      const { a, b } = branches[n];
      matrix[a][a] += slope[n];
      matrix[b][b] += slope[n];
      matrix[a][b] -= slope[n];
      matrix[b][a] -= slope[n];
      rhs[a] -= offset[n];
      rhs[b] += offset[n];
    };
    const nonlinear: number[] = [];
    branches.forEach(({ part }, n) => {
      const conductance = 1 / this.resistances[n];
      if (part.kind === 'resistor') slope[n] = conductance;
      else if (part.kind === 'battery') {
        slope[n] = conductance;
        offset[n] = part.voltage * conductance;
      } else if (part.kind === 'ac') {
        slope[n] = conductance;
        offset[n] = acVoltage(part, time) * conductance;
      } else if (part.kind === 'bulb' || part.kind === 'diode') {
        nonlinear.push(n);
        return;
      } else return;
      stamp(base, load, n);
    });
    this.caps.forEach(({ index }, i) => {
      slope[index] = 1 / (input.elastances[i] * step);
      offset[index] = -input.charges[i] / step;
      stamp(base, load, index);
    });

    // 互いに影響するコイルと導線は、Z i = v + e の形でまとめて解いておく
    const blocks = [this.coilBlock(input), this.wireBlock(input)].filter((k) => k !== null);
    for (const { members, admittance, source } of blocks) {
      members.forEach((p, i) => {
        offset[p] = 0;
        members.forEach((q, j) => {
          const y = admittance[i][j];
          offset[p] += y * source[j];
          base[branches[p].a][branches[q].a] += y;
          base[branches[p].a][branches[q].b] -= y;
          base[branches[p].b][branches[q].a] -= y;
          base[branches[p].b][branches[q].b] += y;
        });
        load[branches[p].a] -= offset[p];
        load[branches[p].b] += offset[p];
      });
    }

    let potential: number[] = [];
    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
      const matrix = nonlinear.length > 0 ? base.map((row) => [...row]) : base;
      const rhs = [...load];
      for (const n of nonlinear) {
        this.linearize(n, slope, offset);
        stamp(matrix, rhs, n);
      }
      for (const g of this.grounds) {
        matrix[g].fill(0);
        matrix[g][g] = 1;
        rhs[g] = 0;
      }
      potential = solveLinear(matrix, rhs);
      if (this.accept(nonlinear, potential, slope, offset, iteration)) break;
    }

    const drop = branches.map(({ a, b }) => potential[a] - potential[b]);
    const current = drop.map((v, n) => slope[n] * v + offset[n]);
    for (const { members, admittance, source } of blocks) {
      members.forEach((p, i) => {
        current[p] = members.reduce((sum, q, j) => sum + admittance[i][j] * (drop[q] + source[j]), 0);
      });
    }
    return { current, drop };
  }

  private linearize(n: number, slope: number[], offset: number[]): void {
    const { part } = this.branches[n];
    if (part.kind === 'diode') {
      slope[n] = this.isOn[n] ? 1 / DIODE_RESISTANCE : DIODE_LEAK;
      offset[n] = this.isOn[n] ? -part.forwardVoltage / DIODE_RESISTANCE : 0;
    } else if (part.kind === 'bulb') {
      const at = bulbVoltage(part, this.guess[n]);
      slope[n] = 1 / at.slope;
      offset[n] = this.guess[n] - at.voltage / at.slope;
    }
  }

  /** 電球とダイオードの見当が合っていれば true。違えば直す */
  private accept(
    nonlinear: readonly number[],
    potential: readonly number[],
    slope: readonly number[],
    offset: readonly number[],
    iteration: number
  ): boolean {
    let isSettled = true;
    let hasFlipped = false;
    for (const n of nonlinear) {
      const { part, a, b } = this.branches[n];
      const drop = potential[a] - potential[b];
      const current = slope[n] * drop + offset[n];
      if (part.kind === 'bulb') {
        if (Math.abs(current - this.guess[n]) > 1e-10 * (1 + Math.abs(current))) isSettled = false;
        this.guess[n] = current;
      } else if (part.kind === 'diode') {
        const isWrong = this.isOn[n] ? current < -1e-9 : drop > part.forwardVoltage + 1e-9;
        if (!isWrong) continue;
        isSettled = false;
        // 全部を同時に直すと、行ったり来たりすることがある。続くときは 1 つずつ直す
        if (iteration >= 6 && hasFlipped) continue;
        this.isOn[n] = !this.isOn[n];
        hasFlipped = true;
      }
    }
    return isSettled;
  }

  private coilBlock({ step, fluxes }: StageInput) {
    if (this.coils.length === 0) return null;
    const impedance = this.inductance.map((row, i) =>
      row.map((l, j) => l / step + (i === j ? this.resistances[this.coils[i].index] : 0))
    );
    return {
      members: this.coils.map((c) => c.index),
      admittance: invertMatrix(impedance),
      source: fluxes.map((flux) => flux / step),
    };
  }

  private wireBlock({ step, speeds, isFollowing }: StageInput) {
    if (this.wires.length === 0) return null;
    const impedance = this.wires.map(({ wire, index }, i) =>
      this.wires.map(
        (other, j) =>
          (i === j ? this.resistances[index] : 0) +
          (isFollowing ? wire.coupling * step * wireResponse(wire, other.wire) : 0)
      )
    );
    return {
      members: this.wires.map((w) => w.index),
      admittance: invertMatrix(impedance),
      source: this.wires.map(({ wire }, i) => -wire.coupling * speeds[i]),
    };
  }
}

function resistanceOf(part: CircuitPart): number {
  switch (part.kind) {
    case 'resistor':
    case 'battery':
      return Math.max(part.resistance, MIN_RESISTANCE);
    case 'ac':
      return MIN_RESISTANCE;
    case 'inductor':
      return part.resistance;
    case 'conductor':
      return Math.max(part.resistance, MIN_WIRE_RESISTANCE);
    default:
      return 0;
  }
}

const acVoltage = (p: PartOf<'ac'>, time: number) =>
  p.amplitude * Math.sin(2 * Math.PI * p.frequency * time);

/** dt 秒後の極板の間隔 */
function separationAfter(p: PartOf<'capacitor'>, dt: number): number {
  const rest = p.targetSeparation - p.separation;
  return p.separation + Math.sign(rest) * Math.min(Math.abs(rest), p.separationSpeed * dt);
}

export class NetworkSolver implements Subsystem {
  private readonly model: NetworkModel;
  /** このフレームでの、エネルギーの出入りの合計 */
  private readonly work = { heat: 0, source: 0, driven: 0, plates: 0, sudden: 0 };
  /** 支えを含めた見込みの速さ。段ごと、導線ごと */
  private expected: number[][] = [[], []];

  constructor(
    private readonly world: WorldState,
    entities: EntityIndex,
    invInertias: readonly number[],
    private readonly dt: number
  ) {
    this.model = new NetworkModel(world, entities, invInertias);
  }

  /** 動く導線の電流を、導線の速さの変化とまとめて決める */
  beforeKick(forces: ForceBuffer, time: number): void {
    const { dt, model } = this;
    const { wires } = model;
    if (wires.length === 0) return;
    const supports: number[] = [];
    const kicks = wires.map(({ wire }) => {
      refreshWire(wire);
      wire.coupling = conductorCoupling(this.world, wire.conductor, wire.anchor);
      wire.startSpeed = wireSpeed(wire);
      const kick = wireAcceleration(wire, forces) * dt;
      const support = expectedSupport(wire, kick);
      supports.push(support);
      return kick + support;
    });

    const { solutions, speeds } = this.stages(time, kicks, null);
    this.expected = speeds;
    wires.forEach(({ part, index, wire }, i) => {
      part.current =
        WEIGHTS[0] * solutions[0].current[index] + WEIGHTS[1] * solutions[1].current[index];
      wire.expectedSpeed = speeds[1][i] - supports[i];
    });
  }

  /** サブステップの終わり。衝突や拘束も済んだ速さで解き直し、電気量・電流・熱を決める */
  finish(time: number): void {
    const { dt, model } = this;
    const { wires } = model;
    const speeds = this.expected.map((atStage, s) =>
      wires.map(({ wire }, i) => {
        if (s === 0) refreshWire(wire);
        const error = wireSpeed(wire) - this.expected[1][i];
        return atStage[i] + STAGES[s].at * error;
      })
    );
    for (const { wire } of wires) wire.conductor.reaction = wireSpeed(wire) - wire.expectedSpeed;
    this.commit(this.stages(time, null, speeds), speeds, time, dt);
  }

  energyFlows(): EnergyFlow[] {
    const { heat, source, driven, plates, sudden } = this.work;
    return [
      { label: 'ジュール熱', amount: -heat },
      { label: '電源の仕事', amount: source },
      { label: '導線を動かす仕事', amount: driven },
      { label: '極板を動かす仕事', amount: plates },
      { label: '一瞬の放電で出た熱', amount: -sudden },
    ];
  }

  /**
   * 2 つの段を順に解く。導線の速さは、kicks があれば電流の力とまとめて決め、
   * なければ speeds の値を使う
   */
  private stages(time: number, kicks: number[] | null, given: number[][] | null) {
    const { dt, model } = this;
    const { caps, coils, wires } = model;
    const step = GAMMA * dt;
    const startFluxes = model.fluxes();
    const solutions: Solution[] = [];
    const charges: number[][] = [];
    const speeds: number[][] = [];

    STAGES.forEach(({ first, at }, s) => {
      const before = solutions[0];
      const carry = first * dt;
      const history = caps.map(
        ({ part, index }) => part.charge + (before ? carry * before.current[index] : 0)
      );
      const fluxes = coils.map(({ index }, i) => {
        if (!before) return startFluxes[i];
        const pushed = before.drop[index] - model.resistances[index] * before.current[index];
        return startFluxes[i] + carry * pushed;
      });
      const response = (solution: Solution, i: number) =>
        wires.reduce(
          (sum, other) => sum + wireResponse(wires[i].wire, other.wire) * solution.current[other.index],
          0
        );
      const known = given
        ? given[s]
        : wires.map(
            ({ wire }, i) =>
              wire.startSpeed + at * kicks![i] + (before ? carry * response(before, i) : 0)
          );
      const solution = model.solve({
        step,
        time: time + at * dt,
        charges: history,
        fluxes,
        speeds: known,
        elastances: caps.map(({ part }) => separationAfter(part, at * dt) / part.capacitance),
        isFollowing: given === null,
      });
      solutions.push(solution);
      charges.push(caps.map(({ index }, i) => history[i] + step * solution.current[index]));
      speeds.push(given ? known : known.map((v, i) => v + step * response(solution, i)));
    });
    return { solutions, charges, speeds };
  }

  private commit(
    { solutions, charges }: { solutions: Solution[]; charges: number[][] },
    speeds: number[][],
    time: number,
    dt: number
  ): void {
    const { model, work } = this;
    const { branches, caps, coils, wires } = model;
    const before = networkEnergy(this.world.circuitParts);
    /** コンデンサーとコイルに入ったエネルギー */
    let stored = 0;
    solutions.forEach(({ current, drop }, s) => {
      const h = WEIGHTS[s] * dt;
      branches.forEach(({ part }, n) => {
        const i = current[n];
        const lost = model.resistances[n] * i * i * h;
        switch (part.kind) {
          case 'bulb':
          case 'diode':
            work.heat += drop[n] * i * h;
            break;
          case 'battery':
            work.source += part.voltage * i * h;
            break;
          case 'ac':
            work.source += acVoltage(part, time + STAGES[s].at * dt) * i * h;
            break;
          case 'capacitor':
            stored += drop[n] * i * h;
            break;
          case 'inductor':
            stored += (drop[n] - model.resistances[n] * i) * i * h;
            break;
        }
        work.heat += lost;
      });
      wires.forEach(({ index, wire }, i) => {
        if (!wire.isFree) work.driven -= wire.coupling * current[index] * speeds[s][i] * h;
      });
      caps.forEach(({ part }, i) => {
        const change = (separationAfter(part, dt) - part.separation) / part.capacitance;
        const pull = 0.5 * charges[s][i] ** 2 * change * WEIGHTS[s];
        work.plates += pull;
        stored += pull;
      });
    });

    const last = solutions[1];
    caps.forEach(({ part }, i) => {
      part.charge = charges[1][i];
      part.separation = separationAfter(part, dt);
    });
    for (const { part, index } of coils) part.current = last.current[index];

    // 抵抗のない所での充電や、スイッチを切ったときの火花。どこかで熱になる
    const after = networkEnergy(this.world.circuitParts);
    const lost = stored - (after - before);
    if (lost > SUDDEN_LOSS * (before + after)) work.sudden += lost;
  }
}

/** いまの電流 (端 1 から端 2 へ) と、電圧の降下 */
export interface PartReading {
  current: number;
  /** つながっていない所を測る電圧計では null */
  voltage: number | null;
}

export interface NetworkReading {
  topology: Topology;
  parts: Map<string, PartReading>;
  /** 導線の区間ごとの、from から to への電流 */
  leads: { lead: Lead; current: number }[];
}

/** 計器の読み。ワールドは変えない */
export function readNetwork(world: WorldState, entities: EntityIndex): NetworkReading {
  const model = new NetworkModel(world, entities, []);
  const { topology, branches, caps, wires } = model;
  for (const { wire } of wires) {
    refreshWire(wire);
    wire.coupling = conductorCoupling(world, wire.conductor, wire.anchor);
  }
  const solution = model.solve({
    step: INSTANT,
    time: world.time,
    charges: caps.map(({ part }) => part.charge),
    fluxes: model.fluxes(),
    speeds: wires.map(({ wire }) => wireSpeed(wire)),
    elastances: caps.map(({ part }) => part.separation / part.capacitance),
    isFollowing: false,
  });

  const potential = nodePotentials(model, solution);
  const parts = new Map<string, PartReading>();
  branches.forEach(({ part }, n) => {
    parts.set(part.id, { current: solution.current[n], voltage: solution.drop[n] });
  });

  const outflow = new Array<number>(topology.points.length).fill(0);
  branches.forEach(({ part }, n) => {
    const [a, b] = topology.ends.get(part)!;
    outflow[a] += solution.current[n];
    outflow[b] -= solution.current[n];
  });
  const leads = leadCurrents(topology, outflow);
  for (const { lead, current } of leads) {
    // 導線は途中で分かれると、区間ごとに電流が違う。端 1 の側の値を代表にする
    if (!parts.has(lead.part.id)) parts.set(lead.part.id, { current, voltage: 0 });
  }
  for (const part of world.circuitParts) {
    if (parts.has(part.id)) continue;
    const [a, b] = topology.ends.get(part)!.map((point) => topology.nodeOf[point]);
    const isComparable = model.islandOf[a] === model.islandOf[b];
    parts.set(part.id, { current: 0, voltage: isComparable ? potential[a] - potential[b] : null });
  }
  return { topology, parts, leads };
}

/** 部品の電圧の降下をたどって、節点の電位を求める */
function nodePotentials(model: NetworkModel, { drop }: Solution): number[] {
  const potential = new Array<number>(model.topology.nodeCount).fill(NaN);
  const neighbors = new Map<number, { node: number; rise: number }[]>();
  const link = (from: number, node: number, rise: number) => {
    neighbors.set(from, [...(neighbors.get(from) ?? []), { node, rise }]);
  };
  model.branches.forEach(({ a, b }, n) => {
    link(a, b, -drop[n]);
    link(b, a, drop[n]);
  });
  for (let start = 0; start < potential.length; start++) {
    if (!Number.isNaN(potential[start])) continue;
    potential[start] = 0;
    const queue = [start];
    for (const node of queue) {
      for (const next of neighbors.get(node) ?? []) {
        if (!Number.isNaN(potential[next.node])) continue;
        potential[next.node] = potential[node] + next.rise;
        queue.push(next.node);
      }
    }
  }
  return potential;
}

/**
 * 抵抗のない線を流れる電流。outflow は、点から部品へ出ていく電流。
 * 輪になっていて決まらないときは、短い道ほど多く流れるものとする
 */
function leadCurrents(topology: Topology, outflow: readonly number[]) {
  const { points, leads, nodeOf } = topology;
  const size = points.length;
  const matrix = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const rhs = outflow.map((i) => -i);
  const conductance = leads.map(({ from, to }) => {
    const g = 1 / Math.hypot(points[from].x - points[to].x, points[from].y - points[to].y);
    matrix[from][from] += g;
    matrix[to][to] += g;
    matrix[from][to] -= g;
    matrix[to][from] -= g;
    return g;
  });
  const seen = new Set<number>();
  nodeOf.forEach((node, point) => {
    if (seen.has(node)) return;
    seen.add(node);
    matrix[point].fill(0);
    matrix[point][point] = 1;
    rhs[point] = 0;
  });
  const level = leads.length > 0 ? solveLinear(matrix, rhs) : [];
  return leads.map((lead, i) => ({
    lead,
    current: conductance[i] * (level[lead.from] - level[lead.to]),
  }));
}
