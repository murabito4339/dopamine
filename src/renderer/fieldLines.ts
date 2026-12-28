import { INKS } from '../engine/palette';
import type { Vec2, WorldState } from '../engine/types';
import { screenToWorld, worldToScreen, type Camera } from './camera';
import { drawArrow, INK_SOFT, strokePath } from './sketch';

/**
 * 点電荷と一様な電場の電気力線・等電位線と、紙面に垂直な電流の磁力線。
 * いまの配置から毎回求めるだけで、物体の動きには影響しない。区切った場は含めない。
 */

export const FIELD_COLORS = {
  electric: '#8f5d00',
  magnetic: INKS.purple,
  potential: INKS.slate,
  frame: '#0f766e',
};

/** 計算に使う電荷・電流の数の上限。多すぎるときは、大きいものから選ぶ */
const MAX_SOURCES = 40;
/** いちばん大きい電荷から出る力線の数。ほかの電荷は、電気量に比例させる */
const LINES_PER_CHARGE = 16;
const MAX_LINES = 160;
/** 力線を始める・終える、電荷からの距離 (m) */
const SOURCE_RADIUS = 0.06;
const MAX_STEPS = 500;
/** 等しい値の線を求める升目の大きさ (px) */
const CELL = 9;
const MAX_LEVELS = 15;

interface Source extends Vec2 {
  strength: number;
}

const largest = (sources: Source[]) =>
  sources.sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength)).slice(0, MAX_SOURCES);

const collectCharges = (world: WorldState): Source[] =>
  largest(
    [...world.particles, ...world.bodies].flatMap((o) =>
      o.charge ? [{ x: o.x, y: o.y, strength: o.charge }] : []
    )
  );

const collectWires = (world: WorldState): Source[] =>
  largest(
    world.particles.flatMap((p) =>
      p.wireCurrent ? [{ x: p.x, y: p.y, strength: p.wireCurrent }] : []
    )
  );

interface View {
  cam: Camera;
  width: number;
  height: number;
}

/** 電気力線を描き、描いたかどうかを返す */
export function drawElectricLines(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  view: View
): boolean {
  const { settings } = world;
  const charges = settings.coulombK > 0 ? collectCharges(world) : [];
  if (charges.length === 0) return false;

  const fieldAt = (p: Vec2): Vec2 => {
    let x = settings.electricFieldX;
    let y = settings.electricFieldY;
    for (const c of charges) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const distSq = Math.max(dx * dx + dy * dy, 1e-6);
      const f = (settings.coulombK * c.strength) / (distSq * Math.sqrt(distSq));
      x += f * dx;
      y += f * dy;
    }
    return { x, y };
  };
  const reach = (0.8 * Math.max(view.width, view.height)) / view.cam.pixelsPerMeter;
  const center = screenToWorld(view.width / 2, view.height / 2, view.cam, view.width, view.height);

  /** start から、電場の向き (direction = 1) か逆向き (-1) にたどる。着いた電荷も返す */
  const trace = (start: Vec2, direction: 1 | -1) => {
    const points = [start];
    let p = start;
    for (let i = 0; i < MAX_STEPS; i++) {
      let nearest = Infinity;
      for (const c of charges) {
        const distance = Math.hypot(p.x - c.x, p.y - c.y);
        nearest = Math.min(nearest, distance);
        if (distance < SOURCE_RADIUS * 0.9 && c.strength * direction < 0) return { points, end: c };
      }
      const step = Math.max(0.012, Math.min(0.09, nearest * 0.2)) * direction;
      const e1 = fieldAt(p);
      const size1 = Math.hypot(e1.x, e1.y);
      if (size1 < 1e-9) break;
      const e2 = fieldAt({
        x: p.x + (0.5 * step * e1.x) / size1,
        y: p.y + (0.5 * step * e1.y) / size1,
      });
      const size2 = Math.hypot(e2.x, e2.y);
      if (size2 < 1e-9) break;
      p = { x: p.x + (step * e2.x) / size2, y: p.y + (step * e2.y) / size2 };
      points.push(p);
      if (Math.hypot(p.x - center.x, p.y - center.y) > reach) break;
    }
    return { points, end: null };
  };

  const strongest = Math.abs(charges[0].strength);
  const total = charges.reduce((sum, c) => sum + Math.abs(c.strength) / strongest, 0);
  const perCharge = Math.min(LINES_PER_CHARGE, MAX_LINES / total);
  const lineCount = (c: Source) => Math.round((perCharge * Math.abs(c.strength)) / strongest);
  const around = (c: Source, angle: number) => ({
    x: c.x + SOURCE_RADIUS * Math.cos(angle),
    y: c.y + SOURCE_RADIUS * Math.sin(angle),
  });

  /** 負の電荷ごとの、力線の届いた角度 */
  const arrivals = new Map<Source, number[]>();
  const lines: Vec2[][] = [];
  for (const c of charges) {
    if (c.strength < 0) continue;
    const n = lineCount(c);
    for (let i = 0; i < n; i++) {
      const { points, end } = trace(around(c, (2 * Math.PI * (i + 0.5)) / n), 1);
      lines.push(points);
      const last = points[points.length - 1];
      if (end) {
        arrivals.set(end, [...(arrivals.get(end) ?? []), Math.atan2(last.y - end.y, last.x - end.x)]);
      }
    }
  }
  // 遠くから負の電荷に入る線は、届いた線のすき間から逆向きにたどる
  for (const c of charges) {
    if (c.strength > 0) continue;
    const taken = arrivals.get(c) ?? [];
    for (let missing = lineCount(c) - taken.length; missing > 0; missing--) {
      const angle = widestGap(taken);
      taken.push(angle);
      lines.push(trace(around(c, angle), -1).points.reverse());
    }
  }

  ctx.save();
  ctx.globalAlpha = 0.75;
  for (const line of lines) {
    const screen = line.map((p) => worldToScreen(p.x, p.y, view.cam, view.width, view.height));
    strokePath(ctx, screen, FIELD_COLORS.electric, 1.1);
    drawArrowsAlong(ctx, screen, FIELD_COLORS.electric);
  }
  ctx.restore();
  return true;
}

/** 角度の並びの、いちばん広いすき間の真ん中 */
function widestGap(angles: readonly number[]): number {
  if (angles.length === 0) return 0;
  const sorted = [...angles].sort((a, b) => a - b);
  let best = { size: 0, middle: 0 };
  sorted.forEach((from, i) => {
    const to = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 2 * Math.PI;
    if (to - from > best.size) best = { size: to - from, middle: (from + to) / 2 };
  });
  return best.middle;
}

const ARROW_SPACING = 150;

/** 線に沿って、進む向きの矢じりを並べる。短い線には真ん中に 1 つ */
function drawArrowsAlong(ctx: CanvasRenderingContext2D, line: readonly Vec2[], color: string): void {
  let length = 0;
  for (let i = 1; i < line.length; i++) {
    length += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
  }
  if (length < 24) return;
  let next = Math.min(ARROW_SPACING, length) / 2;
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    walked += step;
    if (walked < next || step === 0) continue;
    next += ARROW_SPACING;
    const [ux, uy] = [(b.x - a.x) / step, (b.y - a.y) / step];
    drawArrow(ctx, b.x - ux * 9, b.y - uy * 9, b.x + ux * 5, b.y + uy * 5, color, 1.1);
  }
}

/** 等電位線を描き、線の間隔 (V) を返す。電荷がなければ null */
export function drawEquipotentials(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  view: View
): number | null {
  const { electricFieldX, electricFieldY, coulombK } = world.settings;
  const charges = collectCharges(world);
  const strongest = charges.length > 0 ? Math.abs(charges[0].strength) * coulombK : 0;
  const uniform = Math.hypot(electricFieldX, electricFieldY);
  if (strongest === 0 && uniform === 0) return null;
  // 1 m 離れた所の電位の 1/5、または一様な電場の 0.5 m 分
  const spacing = roundToNice(Math.max(strongest / 5, uniform / 2));
  const lines = contourLines(view, spacing, (p) => {
    let v = -(electricFieldX * p.x + electricFieldY * p.y);
    for (const c of charges) {
      v += (coulombK * c.strength) / Math.max(Math.hypot(p.x - c.x, p.y - c.y), 1e-3);
    }
    return v;
  });
  ctx.save();
  ctx.setLineDash([5, 3]);
  for (const line of lines) strokePath(ctx, line, FIELD_COLORS.potential, 1.1);
  ctx.restore();
  return spacing;
}

/** 紙面に垂直な電流のまわりの磁力線。ベクトルポテンシャル −k Σ I ln r の等しい線になる */
export function drawWireLines(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  view: View
): boolean {
  const wires = collectWires(world);
  if (wires.length === 0) return false;
  const lines = contourLines(view, 0.35 * Math.abs(wires[0].strength), (p) => {
    let a = 0;
    for (const w of wires) {
      a -= 0.5 * w.strength * Math.log(Math.max((p.x - w.x) ** 2 + (p.y - w.y) ** 2, 1e-6));
    }
    return a;
  });
  ctx.save();
  ctx.globalAlpha = 0.75;
  for (const line of lines) {
    const middle = Math.floor(line.length / 2);
    const [a, b] = [line[Math.max(0, middle - 1)], line[middle]];
    const p = screenToWorld(b.x, b.y, view.cam, view.width, view.height);
    const q = screenToWorld(a.x, a.y, view.cam, view.width, view.height);
    // 手前向きの電流のまわりでは、磁場は反時計回り
    let along = 0;
    for (const w of wires) {
      const [dx, dy] = [p.x - w.x, p.y - w.y];
      const distSq = Math.max(dx * dx + dy * dy, 1e-6);
      along += (w.strength * (-dy * (p.x - q.x) + dx * (p.y - q.y))) / distSq;
    }
    strokePath(ctx, line, FIELD_COLORS.magnetic, 1.1);
    drawArrowsAlong(ctx, along >= 0 ? line : [...line].reverse(), FIELD_COLORS.magnetic);
  }
  ctx.restore();
  return true;
}

/** 1, 2, 5 の並びの、切りのよい値にする */
function roundToNice(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  const digit = value / power;
  return (digit >= 5 ? 5 : digit >= 2 ? 2 : 1) * power;
}

/**
 * valueAt が spacing の整数倍になる線を、画面座標の折れ線で返す（マーチングスクエア法）。
 * 電荷の近くで線が詰まりすぎないように、spacing の ±MAX_LEVELS 倍までにする。
 */
function contourLines(
  { cam, width, height }: View,
  spacing: number,
  valueAt: (p: Vec2) => number
): Vec2[][] {
  const columns = Math.ceil(width / CELL) + 1;
  const rows = Math.ceil(height / CELL) + 1;
  const values = new Float64Array(columns * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      values[j * columns + i] =
        valueAt(screenToWorld(i * CELL, j * CELL, cam, width, height)) / spacing;
    }
  }

  /** 高さごとの、線の通る升目の辺のつながり。横の辺は 2k、縦の辺は 2k + 1 */
  const levels = new Map<number, Map<number, number[]>>();
  const connect = (level: number, a: number, b: number) => {
    let links = levels.get(level);
    if (!links) levels.set(level, (links = new Map()));
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const known = links.get(from);
      if (known) known.push(to);
      else links.set(from, [to]);
    }
  };
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < columns; i++) {
      const k = j * columns + i;
      // 左上・右上・右下・左下
      const v0 = values[k];
      const v1 = values[k + 1];
      const v2 = values[k + 1 + columns];
      const v3 = values[k + columns];
      const first = Math.max(Math.ceil(Math.min(v0, v1, v2, v3)), -MAX_LEVELS);
      const last = Math.min(Math.floor(Math.max(v0, v1, v2, v3)), MAX_LEVELS);
      for (let level = first; level <= last; level++) {
        const above = [v0 > level, v1 > level, v2 > level, v3 > level];
        // 上・右・下・左の辺
        const edges = [2 * k, 2 * (k + 1) + 1, 2 * (k + columns), 2 * k + 1];
        const crossed = edges.filter((_, side) => above[side] !== above[(side + 1) % 4]);
        if (crossed.length === 2) connect(level, crossed[0], crossed[1]);
        else if (crossed.length === 4) {
          // 鞍点。真ん中の値で、どちらの組をつなぐかを決める
          const shift = (v0 + v1 + v2 + v3) / 4 > level === above[0] ? 0 : 3;
          connect(level, edges[shift], edges[(shift + 1) % 4]);
          connect(level, edges[(shift + 2) % 4], edges[(shift + 3) % 4]);
        }
      }
    }
  }

  const lines: Vec2[][] = [];
  for (const [level, links] of levels) {
    const pointOn = (edge: number): Vec2 => {
      const k = edge >> 1;
      const next = edge % 2 === 0 ? k + 1 : k + columns;
      const t = (level - values[k]) / (values[next] - values[k]);
      const [x, y] = [k % columns, Math.floor(k / columns)];
      return edge % 2 === 0
        ? { x: (x + t) * CELL, y: y * CELL }
        : { x: x * CELL, y: (y + t) * CELL };
    };
    for (const edges of chainEdges(links)) lines.push(edges.map(pointOn));
  }
  return lines;
}

/** つながった辺を順にたどって、ひと続きの線にまとめる。閉じた線は、始めの辺に戻って終わる */
function chainEdges(links: ReadonlyMap<number, number[]>): number[][] {
  const chains: number[][] = [];
  const visited = new Set<number>();
  const walk = (start: number) => {
    const chain: number[] = [];
    let at: number | undefined = start;
    while (at !== undefined) {
      visited.add(at);
      chain.push(at);
      const neighbors: number[] = links.get(at) ?? [];
      at = neighbors.find((e) => !visited.has(e));
      if (at === undefined && chain.length > 2 && neighbors.includes(start)) chain.push(start);
    }
    if (chain.length > 1) chains.push(chain);
  };
  // 端のある線を先に、残りの閉じた線を後にたどる
  for (const [edge, next] of links) if (next.length === 1 && !visited.has(edge)) walk(edge);
  for (const edge of links.keys()) if (!visited.has(edge)) walk(edge);
  return chains;
}

/** 線の説明。描いたものの分だけ */
export function fieldLineLegend(
  hasElectric: boolean,
  hasMagnetic: boolean,
  spacing: number | null
): { text: string; color: string }[] {
  const out: { text: string; color: string }[] = [];
  if (hasElectric) out.push({ text: '実線: 電気力線', color: FIELD_COLORS.electric });
  if (hasMagnetic) out.push({ text: '実線: 電流が作る磁力線', color: FIELD_COLORS.magnetic });
  if (spacing !== null) {
    out.push({
      text: `破線: 等電位線（${Number(spacing.toPrecision(2))} V ごと）`,
      color: INK_SOFT,
    });
  }
  return out;
}
