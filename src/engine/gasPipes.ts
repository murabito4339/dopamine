import { axisOf, chamberSpans, cylinderPoint, GAS_CONSTANT, heatCapacity, internalEnergy, pistonsOf } from './cylinders';
import type { ChamberRef, Cylinder, GasChamber, GasPipe, Vec2, WorldState } from './types';

/**
 * コックの付いた管で、気体の部屋どうしをつなぐ。
 * 気体は圧力の高いほうから、圧力の差に比例して流れる。1 mol あたり CpT のエネルギー
 * （内部エネルギーと、押し出す仕事の分）を運ぶので、つないだ全体のエネルギーは変わらない。
 */

/** 気体の通りやすさの標準の値 (mol/(s·Pa)) */
const DEFAULT_CONDUCTANCE = 2e-6;
/** 温度がならされる速さの標準の値 (1/s) */
const DEFAULT_MIXING_RATE = 1;

export function createPipe(id: string, a: ChamberRef, b: ChamberRef, opt: Partial<GasPipe> = {}): GasPipe {
  return {
    id,
    a,
    b,
    isOpen: false,
    conductance: DEFAULT_CONDUCTANCE,
    mixingRate: DEFAULT_MIXING_RATE,
    flowRate: 0,
    ...opt,
  };
}

interface Room {
  c: Cylinder;
  g: GasChamber;
}

function findRoom(world: WorldState, { cylinderId, chamber }: ChamberRef): Room | null {
  const c = world.cylinders.find((item) => item.id === cylinderId);
  const g = c?.chambers[chamber];
  return c && g ? { c, g } : null;
}

/** 決まった順に状態を変えるサイクルは、気体の量が変わらないことを前提にするので、流さない */
export const isBlockedByCycle = (world: WorldState, pipe: GasPipe): boolean =>
  [pipe.a, pipe.b].some((end) => findRoom(world, end)?.c.cycle !== undefined);

/** すべての管を dt (s) だけ流す。部屋の体積は CylinderSolver が決めた値を使う */
export function flowThroughPipes(world: WorldState, dt: number): void {
  for (const pipe of world.gasPipes) {
    pipe.flowRate = 0;
    const [a, b] = [findRoom(world, pipe.a), findRoom(world, pipe.b)];
    if (!pipe.isOpen || !a || !b || a.g === b.g || a.c.cycle || b.c.cycle) continue;
    pipe.flowRate = moveGas(a.g, b.g, pipe.conductance, dt) / dt;
    // どちらも熱源に触れていれば、温度は熱源が決める
    if (!(a.g.bath && b.g.bath)) evenOutTemperatures(a.g, b.g, 1 - Math.exp(-pipe.mixingRate * dt));
  }
}

/** a から b へ流れた物質量 (mol)。逆向きなら負 */
function moveGas(a: GasChamber, b: GasChamber, conductance: number, dt: number): number {
  const pressure = (g: GasChamber) => (g.amount * GAS_CONSTANT * g.temperature) / g.volume!;
  const difference = pressure(a) - pressure(b);
  if (difference === 0) return 0;
  const [from, to] = difference > 0 ? [a, b] : [b, a];
  const receiverFreedom = to.amount > 0 ? to.freedom : from.freedom;
  // 1 mol 流れたときに縮まる圧力の差。大きく開いた管でも行き過ぎないよう、指数関数で近づける
  const response =
    (from.freedom + 2) *
    GAS_CONSTANT *
    from.temperature *
    (1 / (from.freedom * from.volume!) + 1 / (receiverFreedom * to.volume!));
  const moved = Math.min(
    from.amount / 2,
    (Math.abs(difference) / response) * (1 - Math.exp(-conductance * response * dt))
  );
  const energy = ((from.freedom + 2) / 2) * GAS_CONSTANT * from.temperature * moved;

  const [fromEnergy, toEnergy] = [internalEnergy(from) - energy, internalEnergy(to) + energy];
  // 種類の違う気体が混ざると、自由度は物質量で重みを付けた平均になる
  to.freedom = mixedFreedom(to, from.freedom, moved);
  from.amount -= moved;
  to.amount += moved;
  from.temperature = fromEnergy / heatCapacity(from);
  to.temperature = toEnergy / heatCapacity(to);
  countInflow(from, -energy);
  countInflow(to, energy);
  return difference > 0 ? moved : -moved;
}

const mixedFreedom = (g: GasChamber, freedom: number, amount: number): number =>
  g.freedom === freedom ? freedom : (g.freedom * g.amount + freedom * amount) / (g.amount + amount);

function evenOutTemperatures(a: GasChamber, b: GasChamber, share: number): void {
  const [ca, cb] = [heatCapacity(a), heatCapacity(b)];
  if (ca <= 0 || cb <= 0) return;
  const energy = (b.temperature - a.temperature) * ((ca * cb) / (ca + cb)) * share;
  a.temperature += energy / ca;
  b.temperature -= energy / cb;
  countInflow(a, energy);
  countInflow(b, -energy);
}

function countInflow(g: GasChamber, energy: number): void {
  g.inflow = (g.inflow ?? 0) + energy;
}

// --- 図の上の形 ---

/** 部屋の壁の、管や熱の通り道が付く点。normal は外向き */
interface Port {
  point: Vec2;
  normal: Vec2;
}

/** ピストンが動いても付け根が動かないよう、底側の部屋は底の近く、ふた側の部屋はふたの近くに付ける */
function portsOf(world: WorldState, { cylinderId, chamber }: ChamberRef): Port[] {
  const c = world.cylinders.find((item) => item.id === cylinderId);
  const span = c && chamberSpans(c, pistonsOf(world, c))[chamber];
  if (!c || !span) return [];
  const isAlone = c.isClosed && c.chambers.length === 1;
  const s = isAlone
    ? c.length / 2
    : chamber === 0
      ? Math.min(0.12, c.length / 4)
      : c.isClosed && chamber === c.chambers.length - 1
        ? c.length - Math.min(0.12, c.length / 4)
        : (span[0] + span[1]) / 2;
  const { x: ux, y: uy } = axisOf(c);
  const ports = [-1, 1].map((side) => ({
    point: cylinderPoint(c, s, (side * c.width) / 2),
    normal: { x: side * uy, y: -side * ux },
  }));
  if (chamber === 0) ports.push({ point: cylinderPoint(c, 0), normal: { x: -ux, y: -uy } });
  if (c.isClosed && chamber === c.chambers.length - 1) {
    ports.push({ point: cylinderPoint(c, c.length), normal: { x: ux, y: uy } });
  }
  return ports;
}

/** 管が壁からまっすぐ出る長さ (m) */
const STUB = 0.16;
const outOf = ({ point, normal }: Port): Vec2 => ({
  x: point.x + STUB * normal.x,
  y: point.y + STUB * normal.y,
});

/** 管の通る点。いちばん短くつながる壁を選ぶ。相手がなければ空 */
export function pipePath(world: WorldState, pipe: Pick<GasPipe, 'a' | 'b'>): Vec2[] {
  let best: Vec2[] = [];
  let shortest = Infinity;
  for (const p of portsOf(world, pipe.a)) {
    for (const q of portsOf(world, pipe.b)) {
      const [from, to] = [outOf(p), outOf(q)];
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const size = Math.hypot(dx, dy);
      // 自分の筒の中へ折り返す組は、遠いものとして扱う
      const backward =
        Math.max(0, -(dx * p.normal.x + dy * p.normal.y)) + Math.max(0, dx * q.normal.x + dy * q.normal.y);
      if (size + 10 * backward >= shortest) continue;
      shortest = size + 10 * backward;
      best = [p.point, from, to, q.point];
    }
  }
  return best;
}

/** コックを描く所（管の中ほど）と、管の向き */
export function cockPoint(world: WorldState, pipe: GasPipe): { point: Vec2; direction: Vec2 } | null {
  const path = pipePath(world, pipe);
  if (path.length === 0) return null;
  const [, from, to] = path;
  const size = Math.hypot(to.x - from.x, to.y - from.y);
  // 管の両端が重なるほど近いときは、付け根の向きを使う
  const [p, q] = size > 1e-6 ? [from, to] : [path[0], from];
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  return {
    point: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    direction: { x: (q.x - p.x) / length, y: (q.y - p.y) / length },
  };
}

/** 部屋の壁のうち、点 to にいちばん近い付け根 */
export function nearestPort(world: WorldState, ref: ChamberRef, to: Vec2): Vec2 | null {
  const ports = portsOf(world, ref).map(({ point }) => point);
  const distance = (p: Vec2) => Math.hypot(p.x - to.x, p.y - to.y);
  return ports.sort((p, q) => distance(p) - distance(q))[0] ?? null;
}

/** at を含む部屋。壁の少し外でもよい */
export function chamberAt(world: WorldState, at: Vec2, margin = 0.05): ChamberRef | null {
  for (const c of [...world.cylinders].reverse()) {
    const { x: ux, y: uy } = axisOf(c);
    const s = (at.x - c.x) * ux + (at.y - c.y) * uy;
    const side = (at.x - c.x) * uy - (at.y - c.y) * ux;
    if (Math.abs(side) > c.width / 2 + margin) continue;
    const spans = chamberSpans(c, pistonsOf(world, c));
    const chamber = spans.findIndex(
      ([from, to], k) =>
        s >= from - (k === 0 ? margin : 0) &&
        s <= to + (c.isClosed && k === spans.length - 1 ? margin : 0)
    );
    if (chamber >= 0) return { cylinderId: c.id, chamber };
  }
  return null;
}
