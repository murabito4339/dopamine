import type { CircuitPart, PartKind, PartSpec, Vec2 } from './types';

/**
 * 枝分かれのある回路の部品と、そのつながり方。
 * 部品は 2 つの端の位置だけを持ち、どの部品がつながっているかは、位置から毎回求める。
 */

/** 部品の端を置く、方眼の間隔 (m) */
export const GRID_STEP = 0.2;
export const MIN_SEPARATION = 0.1;
/** 相互誘導の結合係数の上限。ちょうど 1 では、2 つのコイルの電流が別々に決まらない */
const MAX_COUPLING = 0.9999;
/** 位置がこれより近い端は、同じ点とみなす (m) */
const SAME_POINT = 1e-3;

export type PartOf<K extends PartKind> = Extract<CircuitPart, { kind: K }>;

/** 部品の種類の名前と、番号の前に付ける記号 */
export const PART_INFO: Record<PartKind, { name: string; symbol: string }> = {
  wire: { name: '導線', symbol: 'W' },
  resistor: { name: '抵抗', symbol: 'R' },
  bulb: { name: '電球', symbol: 'M' },
  battery: { name: '電池', symbol: 'E' },
  ac: { name: '交流電源', symbol: 'G' },
  capacitor: { name: 'コンデンサー', symbol: 'C' },
  inductor: { name: 'コイル', symbol: 'L' },
  switch: { name: 'スイッチ', symbol: 'S' },
  diode: { name: 'ダイオード', symbol: 'D' },
  ammeter: { name: '電流計', symbol: 'A' },
  voltmeter: { name: '電圧計', symbol: 'V' },
  conductor: { name: '動く導線', symbol: 'K' },
};

/** 「R1」のような、図や式での呼び名 */
export const partName = (p: CircuitPart): string => `${PART_INFO[p.kind].symbol}${p.label}`;

/** 計器に出す電圧。電源では、負極から見た正極の電位（端子電圧）にする */
export const shownVoltage = (p: CircuitPart, drop: number): number =>
  p.kind === 'battery' || p.kind === 'ac' ? -drop : drop;

/** 置いたときの標準の値。動く導線は、付ける物体が要るので別に作る */
export function defaultSpec(kind: Exclude<PartKind, 'conductor'>): PartSpec {
  switch (kind) {
    case 'resistor':
      return { kind, resistance: 2 };
    case 'bulb':
      return { kind, resistance: 1, warmCurrent: 0.5 };
    case 'battery':
      return { kind, voltage: 3, resistance: 0 };
    case 'ac':
      return { kind, amplitude: 3, frequency: 1 };
    case 'capacitor':
      return {
        kind,
        capacitance: 0.5,
        charge: 0,
        separation: 1,
        targetSeparation: 1,
        separationSpeed: 0.5,
      };
    case 'inductor':
      return { kind, inductance: 1, resistance: 0, current: 0 };
    case 'switch':
      return { kind, closed: true };
    case 'diode':
      return { kind, forwardVoltage: 0 };
    default:
      return { kind };
  }
}

/** まだ使っていない、種類ごとの番号 */
export function nextPartLabel(parts: readonly CircuitPart[], kind: PartKind): string {
  const numbers = parts.filter((p) => p.kind === kind).map((p) => Number(p.label) || 0);
  return String(Math.max(0, ...numbers) + 1);
}

export function snapToGrid(p: Vec2): Vec2 {
  // 0.2 × 3 = 0.6000000000000001 のような端数を残さない
  const snap = (v: number) => Number((Math.round(v / GRID_STEP) * GRID_STEP).toFixed(3));
  return { x: snap(p.x), y: snap(p.y) };
}

/** 相互誘導をするコイルの組と、相互インダクタンス (H) */
export function coupledCoils(
  parts: readonly CircuitPart[]
): { a: PartOf<'inductor'>; b: PartOf<'inductor'>; mutual: number }[] {
  return parts.flatMap((a) => {
    if (a.kind !== 'inductor' || !a.partnerId) return [];
    const b = parts.find((p) => p.id === a.partnerId);
    if (b?.kind !== 'inductor' || b === a) return [];
    const k = Math.max(-MAX_COUPLING, Math.min(MAX_COUPLING, a.coupling ?? 0));
    return [{ a, b, mutual: k * Math.sqrt(a.inductance * b.inductance) }];
  });
}

/** コンデンサーとコイルにたまったエネルギー (J) */
export function networkEnergy(parts: readonly CircuitPart[]): number {
  let sum = 0;
  for (const p of parts) {
    if (p.kind === 'capacitor') sum += (p.charge * p.charge * p.separation) / (2 * p.capacitance);
    if (p.kind === 'inductor') sum += 0.5 * p.inductance * p.current * p.current;
  }
  for (const { a, b, mutual } of coupledCoils(parts)) sum += mutual * a.current * b.current;
  return sum;
}

/** 抵抗のない線の 1 区間。from と to は points の添字 */
export interface Lead {
  part: CircuitPart;
  from: number;
  to: number;
}

/** 部品のつながり方 */
export interface Topology {
  /** 部品の端がある点。導線の途中につないだ点も入る */
  points: Vec2[];
  /** 部品ごとの、端 1 と端 2 の点 */
  ends: Map<CircuitPart, [number, number]>;
  /** 導線の区間、閉じたスイッチ、電流計 */
  leads: Lead[];
  /** 点ごとの節点の番号。抵抗のない線でつながった点は、同じ節点になる */
  nodeOf: number[];
  nodeCount: number;
}

/** 電圧の降下がなく、両端が同じ節点になる部品か */
export const isLead = (p: CircuitPart): boolean =>
  p.kind === 'wire' || p.kind === 'ammeter' || (p.kind === 'switch' && p.closed);

/** 電流が流れない部品か */
export const isOpen = (p: CircuitPart): boolean =>
  p.kind === 'voltmeter' || (p.kind === 'switch' && !p.closed);

export function connectParts(parts: readonly CircuitPart[]): Topology {
  const points: Vec2[] = [];
  const known = new Map<string, number>();
  const pointAt = (x: number, y: number): number => {
    const key = `${Math.round(x / SAME_POINT)},${Math.round(y / SAME_POINT)}`;
    let index = known.get(key);
    if (index === undefined) {
      index = points.length;
      points.push({ x, y });
      known.set(key, index);
    }
    return index;
  };
  const ends = new Map<CircuitPart, [number, number]>(
    parts.map((p) => [p, [pointAt(p.x1, p.y1), pointAt(p.x2, p.y2)]])
  );

  const leads: Lead[] = [];
  for (const p of parts) {
    if (!isLead(p)) continue;
    const [first, last] = ends.get(p)!;
    const stops = p.kind === 'wire' ? pointsAlong(p, points, first, last) : [];
    const chain = [first, ...stops, last];
    for (let i = 1; i < chain.length; i++) {
      if (chain[i] !== chain[i - 1]) leads.push({ part: p, from: chain[i - 1], to: chain[i] });
    }
  }

  const { groupOf, count } = groupPoints(points.length, leads);
  return { points, ends, leads, nodeOf: groupOf, nodeCount: count };
}

/** 導線の途中にある点。端 1 に近い順 */
function pointsAlong(p: CircuitPart, points: readonly Vec2[], first: number, last: number): number[] {
  const [dx, dy] = [p.x2 - p.x1, p.y2 - p.y1];
  const length = Math.hypot(dx, dy);
  if (length < SAME_POINT) return [];
  return points
    .map((q, index) => ({
      index,
      along: ((q.x - p.x1) * dx + (q.y - p.y1) * dy) / length,
      across: Math.abs((q.x - p.x1) * dy - (q.y - p.y1) * dx) / length,
    }))
    .filter(
      (q) =>
        q.index !== first &&
        q.index !== last &&
        q.across < SAME_POINT &&
        q.along > 0 &&
        q.along < length
    )
    .sort((a, b) => a.along - b.along)
    .map((q) => q.index);
}

/** links でつながるものを、同じ番号のまとまりに分ける */
export function groupPoints(
  size: number,
  links: readonly { from: number; to: number }[]
): { groupOf: number[]; count: number } {
  const parent = Array.from({ length: size }, (_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (const { from, to } of links) parent[root(from)] = root(to);
  const numbers = new Map<number, number>();
  const groupOf = parent.map((_, i) => {
    const r = root(i);
    if (!numbers.has(r)) numbers.set(r, numbers.size);
    return numbers.get(r)!;
  });
  return { groupOf, count: numbers.size };
}

/** part と、つながった部品すべて。開いたスイッチや電圧計の先も含む */
export function connectedParts(parts: readonly CircuitPart[], part: CircuitPart): CircuitPart[] {
  const { ends, leads, points } = connectParts(parts);
  const links = [...leads, ...[...ends.values()].map(([from, to]) => ({ from, to }))];
  const { groupOf } = groupPoints(points.length, links);
  const own = groupOf[ends.get(part)![0]];
  return parts.filter((p) => groupOf[ends.get(p)![0]] === own);
}
