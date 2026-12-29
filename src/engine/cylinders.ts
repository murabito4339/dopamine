import { INKS } from './palette';
import type {
  Cylinder,
  GasChamber,
  GasCycle,
  HeatEnd,
  RigidBody,
  Slider,
  Vec2,
  WallLine,
  WorldState,
} from './types';

/**
 * シリンダー: 気体を、粒子ではなく状態量（物質量 n・温度 T・体積 V）で扱う。
 * ピストンはふつうの剛体で、筒の中を軸に沿ってだけ動く。気体は圧力 p = nRT/V で押す。
 */

/** 気体定数 (J/(mol·K))。入試でよく使う値 */
export const GAS_CONSTANT = 8.31;
/** 大気圧の標準の値 (Pa) */
export const ATMOSPHERE = 1e5;
export const ROOM_TEMPERATURE = 300;
export const MIN_TEMPERATURE = 1;
/** ピストンどうしや、ふたとのすき間の最小値 (m)。体積が 0 になるのを防ぐ */
export const MIN_GAP = 0.02;
export const PISTON_THICKNESS = 0.1;

export const axisOf = ({ angle }: Cylinder): Vec2 => ({ x: Math.cos(angle), y: Math.sin(angle) });

/** 底から軸に沿って s、軸から時計回りの側へ side だけ離れた点 */
export function cylinderPoint(c: Cylinder, s: number, side = 0): Vec2 {
  const { x: ux, y: uy } = axisOf(c);
  return { x: c.x + s * ux + side * uy, y: c.y + s * uy - side * ux };
}

/** 底から測った、軸に沿う位置 */
export function positionOn(c: Cylinder, point: Vec2): number {
  const { x: ux, y: uy } = axisOf(c);
  return (point.x - c.x) * ux + (point.y - c.y) * uy;
}

export const thicknessOf = (b: RigidBody | undefined): number =>
  b?.shape.kind === 'rect' ? b.shape.height : 0;

export function pistonsOf(world: WorldState, c: Cylinder): RigidBody[] {
  return c.pistonIds.flatMap((id) => world.bodies.find((b) => b.id === id) ?? []);
}

export const findCylinderOf = (world: WorldState, bodyId: string): Cylinder | undefined =>
  world.cylinders.find((c) => c.pistonIds.includes(bodyId));

/** 部屋ごとの、底から測った下端と上端 (m) */
export function chamberSpans(c: Cylinder, pistons: readonly RigidBody[]): [number, number][] {
  return c.chambers.map((_, k) => {
    const [below, above] = [pistons[k - 1], pistons[k]];
    const from = below ? positionOn(c, below) + thicknessOf(below) / 2 : 0;
    const to = above ? positionOn(c, above) - thicknessOf(above) / 2 : c.length;
    return [from, Math.max(from + 1e-3, to)];
  });
}

export const chamberVolumes = (c: Cylinder, pistons: readonly RigidBody[]): number[] =>
  chamberSpans(c, pistons).map(([from, to]) => (to - from) * c.area);

export const pressureOf = (g: GasChamber, volume: number): number =>
  (g.amount * GAS_CONSTANT * g.temperature) / volume;

/** 部屋の気体全体の定積熱容量 nCv (J/K) */
export const heatCapacity = (g: GasChamber): number => (g.freedom / 2) * g.amount * GAS_CONSTANT;

export const internalEnergy = (g: GasChamber): number => heatCapacity(g) * g.temperature;

/** 比熱比 γ = Cp / Cv */
export const heatRatio = (g: GasChamber): number => (g.freedom + 2) / g.freedom;

/** 部屋の右隣（底から遠い側）の圧力。口の開いた筒のいちばん外は大気圧 */
export function pressuresOf(c: Cylinder, pistons: readonly RigidBody[]): number[] {
  const volumes = chamberVolumes(c, pistons);
  const inside = c.chambers.map((g, k) => pressureOf(g, volumes[k]));
  return c.isClosed ? inside : [...inside, c.outsidePressure];
}

/** 熱の出入りがない部屋か */
export const isInsulated = (c: Cylinder, g: GasChamber): boolean =>
  !c.cycle && !g.bath && g.heaterPower === 0;

/** 筒に沿ってだけ動かす拘束。底・ストッパー・ふた・隣のピストンの手前で止める */
export function guideSliders(world: WorldState): Slider[] {
  return world.cylinders.flatMap((c) => {
    const pistons = pistonsOf(world, c);
    const thicknesses = pistons.map(thicknessOf);
    const last = pistons.length - 1;
    const top = c.length - (thicknesses[last] ?? 0) - (c.isClosed ? MIN_GAP : 0);
    const lowest = Math.max(MIN_GAP, c.minStop ?? 0);
    const highest = Math.max(lowest, Math.min(top, c.maxStop ?? top));
    return pistons.map((b, i): Slider => {
      const sum = (from: number, to: number) =>
        thicknesses.slice(from, to).reduce((total, t) => total + t + MIN_GAP, 0);
      const half = thicknesses[i] / 2;
      return {
        id: `${c.id}_guide${i}`,
        targetId: b.id,
        targetLocal: { x: 0, y: 0 },
        x: c.x,
        y: c.y,
        angle: c.angle,
        limitEnabled: true,
        minOffset: lowest + sum(0, i) + half,
        maxOffset: highest - sum(i, last) + half,
        lockRotation: true,
        restAngle: c.angle - Math.PI / 2,
      };
    });
  });
}

/** 置いたスライダーと、ピストンの拘束 */
export const allSliders = (world: WorldState): Slider[] =>
  world.cylinders.length === 0 ? world.sliders : [...world.sliders, ...guideSliders(world)];

/** ピストンを筒の中の正しい向きと範囲に戻し、いまの位置を気体の状態の基準にし直す */
export function settlePistons(world: WorldState, c: Cylinder): void {
  for (const guide of guideSliders({ ...world, cylinders: [c] })) {
    const b = world.bodies.find((item) => item.id === guide.targetId)!;
    const s = Math.max(guide.minOffset, Math.min(guide.maxOffset, positionOn(c, b)));
    Object.assign(b, cylinderPoint(c, s), { angle: guide.restAngle });
  }
  forgetVolumes(c);
}

/** 次に進めるとき、体積の変化を圧縮や膨張とみなさないようにする */
export function forgetVolumes(c: Cylinder): void {
  for (const g of c.chambers) delete g.volume;
}

/** 筒の壁。ピストンは壁に触れずに動くので、ぶつからないようにする */
export function cylinderWalls(world: WorldState): (WallLine & { ignoredIds: string[] })[] {
  return world.cylinders.flatMap((c) => {
    const w = c.width / 2;
    const corners = [
      cylinderPoint(c, c.length, -w),
      cylinderPoint(c, 0, -w),
      cylinderPoint(c, 0, w),
      cylinderPoint(c, c.length, w),
    ];
    if (c.isClosed) corners.push(corners[0]);
    return corners.slice(1).map((b, i) => ({
      id: `${c.id}_wall${i}`,
      x1: corners[i].x,
      y1: corners[i].y,
      x2: b.x,
      y2: b.y,
      restitution: 0,
      friction: 0,
      color: INKS.charcoal,
      ignoredIds: c.pistonIds,
    }));
  });
}

export function createChamber(amount: number, temperature = ROOM_TEMPERATURE): GasChamber {
  return { amount, temperature, freedom: 3, heaterPower: 0, heatIn: 0, heatOut: 0, work: 0, heatRate: 0 };
}

export function createCylinder(
  id: string,
  x: number,
  y: number,
  opt: Partial<Cylinder> = {}
): Cylinder {
  return {
    id,
    x,
    y,
    angle: Math.PI / 2,
    length: 1.2,
    width: 0.65,
    area: 0.01,
    isClosed: false,
    outsidePressure: ATMOSPHERE,
    damping: 100,
    partitionConductance: 0,
    pistonIds: [],
    chambers: [],
    ...opt,
  };
}

/** 筒の中の、底から position の所（ピストンの底側の面）に置くピストン */
export function createPiston(id: string, c: Cylinder, position: number, mass: number): RigidBody {
  return {
    id,
    label: '',
    shape: { kind: 'rect', width: c.width, height: PISTON_THICKNESS },
    motionType: 'dynamic',
    ...cylinderPoint(c, position + PISTON_THICKNESS / 2),
    angle: c.angle - Math.PI / 2,
    vx: 0,
    vy: 0,
    omega: 0,
    mass,
    restitution: 0,
    friction: 0.5,
    color: INKS.slate,
    kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
    trail: [],
  };
}

/** ピストンの外側の圧力 (Pa)。ピストンにかかる重力の分も足した、つり合いの圧力 */
export const balancedPressure = (c: Cylinder, mass: number, gravity: number): number =>
  c.outsidePressure + (mass * gravity * Math.sin(c.angle)) / c.area;

/** 筒を、中のピストンごと取り除く */
export function removeCylinder(world: WorldState, id: string, removeBody: (id: string) => void): void {
  const cylinder = world.cylinders.find((c) => c.id === id);
  world.cylinders = world.cylinders.filter((c) => c.id !== id);
  renumberChambers(world, id, () => null);
  cylinder?.pistonIds.forEach(removeBody);
}

/** ピストンが取り除かれた。両側の気体を混ぜ、外とつながった気体は逃がす */
export function detachPiston(world: WorldState, bodyId: string): void {
  const c = findCylinderOf(world, bodyId);
  if (!c) return;
  const i = c.pistonIds.indexOf(bodyId);
  const [below, above] = [c.chambers[i], c.chambers[i + 1]];
  c.pistonIds = c.pistonIds.filter((id) => id !== bodyId);
  delete c.cycle;
  if (above) {
    const capacity = heatCapacity(below) + heatCapacity(above);
    if (capacity > 0) {
      below.temperature = (internalEnergy(below) + internalEnergy(above)) / capacity;
    }
    // 種類の違う気体が混ざると、自由度は物質量で重みを付けた平均になる
    const amount = below.amount + above.amount;
    if (amount > 0) {
      below.freedom = (below.freedom * below.amount + above.freedom * above.amount) / amount;
    }
    below.amount = amount;
    c.chambers.splice(i + 1, 1);
    renumberChambers(world, c.id, (k) => (k > i ? k - 1 : k));
  } else {
    c.chambers.splice(i, 1);
    renumberChambers(world, c.id, (k) => (k === i ? null : k));
  }
  forgetVolumes(c);
}

/** 部屋の番号が変わった。管と熱の通り道を付け直し、つなぐ相手のなくなったものを取り除く */
function renumberChambers(
  world: WorldState,
  cylinderId: string,
  renumber: (chamber: number) => number | null
): void {
  const isKept = (link: { a: HeatEnd; b: HeatEnd }): boolean => {
    for (const end of [link.a, link.b]) {
      if ('bodyId' in end || end.cylinderId !== cylinderId) continue;
      const next = renumber(end.chamber);
      if (next === null) return false;
      end.chamber = next;
    }
    const { a, b } = link;
    return (
      'bodyId' in a || 'bodyId' in b || a.cylinderId !== b.cylinderId || a.chamber !== b.chamber
    );
  };
  world.gasPipes = world.gasPipes.filter(isKept);
  world.heatLinks = world.heatLinks.filter(isKept);
}

// --- 決まった順に状態を変えるサイクル ---

/** 1 つの過程。volume (m³) まで変える。linear は、圧力も pressure (Pa) までまっすぐ変える */
export type CycleStage = { name: string; volume: number } & (
  | { kind: 'linear'; pressure: number }
  | { kind: 'isothermal'; temperature: number }
  | { kind: 'adiabatic' }
);

export const CYCLE_NAMES: Record<GasCycle['kind'], string> = {
  rectangle: '定積・定圧',
  triangle: '三角形',
  carnot: 'カルノー',
  stirling: '等温・定積',
  otto: '断熱・定積',
};

/** 圧力で決めるサイクルか。ほかは温度で決める */
export const usesPressure = (kind: GasCycle['kind']): boolean =>
  kind === 'rectangle' || kind === 'triangle';

/** サイクルの始めの状態と、過程の並び */
export function describeCycle(
  cycle: GasCycle,
  g: GasChamber
): { temperature: number; stages: CycleStage[] } {
  const { kind, high, low, minVolume: v1, maxVolume: v2 } = cycle;
  const nR = g.amount * GAS_CONSTANT;
  const straight = (name: string, volume: number, pressure: number): CycleStage => ({
    kind: 'linear',
    name,
    volume,
    pressure,
  });
  const isothermal = (name: string, volume: number, temperature: number): CycleStage => ({
    kind: 'isothermal',
    name,
    volume,
    temperature,
  });
  const adiabatic = (name: string, volume: number): CycleStage => ({ kind: 'adiabatic', name, volume });

  switch (kind) {
    case 'rectangle':
      return {
        temperature: (low * v1) / nR,
        stages: [
          straight('定積で加熱', v1, high),
          straight('定圧で膨張', v2, high),
          straight('定積で冷却', v2, low),
          straight('定圧で圧縮', v1, low),
        ],
      };
    case 'triangle':
      return {
        temperature: (low * v1) / nR,
        stages: [
          straight('定積で加熱', v1, high),
          straight('圧力を下げながら膨張', v2, low),
          straight('定圧で圧縮', v1, low),
        ],
      };
    case 'carnot': {
      // 断熱変化で温度が high と low のあいだを変わる、体積の比
      const ratio = (high / low) ** (g.freedom / 2);
      return {
        temperature: high,
        stages: [
          isothermal('等温で膨張', Math.max(v1, v2 / ratio), high),
          adiabatic('断熱で膨張', v2),
          isothermal('等温で圧縮', Math.min(v2, v1 * ratio), low),
          adiabatic('断熱で圧縮', v1),
        ],
      };
    }
    case 'stirling':
      return {
        temperature: high,
        stages: [
          isothermal('等温で膨張', v2, high),
          straight('定積で冷却', v2, (nR * low) / v2),
          isothermal('等温で圧縮', v1, low),
          straight('定積で加熱', v1, (nR * high) / v1),
        ],
      };
    case 'otto': {
      const cooled = (v1 / v2) ** (2 / g.freedom);
      return {
        temperature: high,
        stages: [
          adiabatic('断熱で膨張', v2),
          straight('定積で冷却', v2, (nR * low) / v2),
          adiabatic('断熱で圧縮', v1),
          straight('定積で加熱', v1, (nR * high) / v1),
        ],
        // 圧縮し終えた温度 low / cooled が high を超えると、熱機関にならない
        ...(low / cooled > high && { stages: [] }),
      };
    }
  }
}

/** 体積の範囲と温度の組み合わせで、サイクルを 1 周できるか */
export function isCyclePossible(cycle: GasCycle, g: GasChamber): boolean {
  const { kind, high, low, minVolume, maxVolume } = cycle;
  if (high <= low || maxVolume <= minVolume || low <= 0) return false;
  if (kind === 'carnot') return maxVolume / minVolume > (high / low) ** (g.freedom / 2);
  return describeCycle(cycle, g).stages.length > 0;
}

/** 始めの状態に置き、1 つ目の過程から始める */
export function restartCycle(world: WorldState, c: Cylinder): void {
  const piston = pistonsOf(world, c)[0];
  if (!c.cycle || !piston) return;
  c.cycle.stage = 0;
  c.cycle.stageTime = 0;
  c.cycle.laps = 0;
  delete c.cycle.lapEnd;
  const g = c.chambers[0];
  Object.assign(g, { heatIn: 0, heatOut: 0, work: 0, heatRate: 0 });
  piston.motionType = 'kinematic';
  piston.kinematic = { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 0 };
  Object.assign(piston, cylinderPoint(c, c.cycle.minVolume / c.area + thicknessOf(piston) / 2));
  piston.angle = c.angle - Math.PI / 2;
  if (isCyclePossible(c.cycle, g)) g.temperature = describeCycle(c.cycle, g).temperature;
  forgetVolumes(c);
}

/** 部屋の通し番号。すべての筒を通して 1 から数える */
export function chamberNumber(world: WorldState, c: Cylinder, k: number): number {
  let number = k + 1;
  for (const other of world.cylinders) {
    if (other === c) break;
    number += other.chambers.length;
  }
  return number;
}

export const chamberLabel = (world: WorldState, c: Cylinder, k: number): string =>
  `気体 ${chamberNumber(world, c, k)}`;

/** 口の開いた筒で、ピストンがつり合うように、それぞれの部屋の物質量を決める */
export function balanceAmounts(world: WorldState, c: Cylinder): void {
  const { gravityY, gravityEnabled } = world.settings;
  const pistons = pistonsOf(world, c);
  const volumes = chamberVolumes(c, pistons);
  let pressure = c.outsidePressure;
  for (let k = pistons.length - 1; k >= 0; k--) {
    pressure += (pistons[k].mass * (gravityEnabled ? gravityY : 0) * Math.sin(c.angle)) / c.area;
    const g = c.chambers[k];
    if (pressure > 0) g.amount = (pressure * volumes[k]) / (GAS_CONSTANT * g.temperature);
  }
}

/** いまの気体で 1 周できる、標準のサイクル */
export function defaultCycle(
  kind: GasCycle['kind'],
  c: Cylinder,
  g: GasChamber,
  maxVolume: number
): GasCycle {
  const low = usesPressure(kind) ? 1e5 : 300;
  const high = usesPressure(kind) ? 2e5 : kind === 'otto' ? 900 : kind === 'carnot' ? 400 : 500;
  const top = maxVolume * 0.9;
  if (g.amount <= 0) g.amount = (ATMOSPHERE * maxVolume) / 2 / (GAS_CONSTANT * ROOM_TEMPERATURE);
  return {
    kind,
    high,
    low,
    minVolume: Math.max(MIN_GAP * c.area, top / 3),
    maxVolume: top,
    period: 6,
    stage: 0,
    stageTime: 0,
    laps: 0,
  };
}
