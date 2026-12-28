import { readCircuit } from '../engine/circuits';
import { conductorAngle, conductorCoupling, getBarEnds } from '../engine/conductors';
import { EntityIndex, type Anchor } from '../engine/links';
import { readNetwork } from '../engine/networkSolver';
import { INKS } from '../engine/palette';
import { getWorldVertices } from '../engine/rigidBodyUtils';
import type { Circuit, Conductor, RigidBody, Vec2, WorldState } from '../engine/types';
import { worldToScreen, type Camera } from './camera';
import { drawWireMark } from './fieldRegions';
import { leadKey } from './networks';
import { drawHaloText, INK, INK_SOFT, LABEL_FONT, PAPER, strokePath } from './sketch';

/** 回路図と、磁場の中を動く導線を描く */

const COIL_COLOR = INKS.ochre;
/** 部品の記号の半分の長さ (px) */
const PART = 11;

const FLOW_COLOR = INKS.blue;
/** 電流を表す点の間隔 (px) */
export const FLOW_SPACING = 24;
/** 点の速さの上限 (px/s) と、その半分の速さになる電流 (A) */
const FLOW_MAX_SPEED = 240;
const FLOW_HALF_CURRENT = 1.5;
/** 1 コマで点が進む距離の上限 (px)。間隔の半分に近づくと、逆向きに動いて見える */
const FLOW_MAX_SHIFT = FLOW_SPACING * 0.35;

/**
 * 電流の向きに動く点の、進んだ距離。電流が大きいほど速く進む。
 * ワールドの時刻で進めるので、停止中は止まり、倍速では速くなる。
 */
export class CurrentFlow {
  private shifts = new Map<string, number>();
  private world: WorldState | null = null;
  private time = 0;

  update(world: WorldState): void {
    const dt = world.time - this.time;
    if (world !== this.world || dt < 0) this.shifts.clear();
    else if (dt > 0 && world.circuits.length + world.circuitParts.length > 0) {
      const entities = new EntityIndex(world);
      for (const circuit of world.circuits) {
        this.advance(circuit.id, readCircuit(world, entities, circuit).current, dt);
      }
      if (world.circuitParts.length > 0) {
        const { parts, leads } = readNetwork(world, entities);
        parts.forEach(({ current }, id) => this.advance(id, current, dt));
        leads.forEach(({ lead, current }, i) => this.advance(leadKey(lead.part.id, i), current, dt));
      }
    }
    this.world = world;
    this.time = world.time;
  }

  private advance(key: string, current: number, dt: number): void {
    const speed = (FLOW_MAX_SPEED * current) / (Math.abs(current) + FLOW_HALF_CURRENT);
    const shift = clamp(speed * dt, -FLOW_MAX_SHIFT, FLOW_MAX_SHIFT);
    this.shifts.set(key, (this.get(key) + shift) % FLOW_SPACING);
  }

  get(key: string): number {
    return this.shifts.get(key) ?? 0;
  }
}

/**
 * 折れ線に沿って点を並べる。points[fixedIndex] から測った位置に置くので、
 * 導線が動いて線の長さが変わっても、点の速さは変わらない
 */
export function drawFlow(
  ctx: CanvasRenderingContext2D,
  points: readonly Vec2[],
  fixedIndex: number,
  shift: number,
  spacing = FLOW_SPACING
): void {
  const arcs = [0];
  for (let i = 1; i < points.length; i++) {
    arcs.push(arcs[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const first = (arcs[fixedIndex] + shift) % spacing;
  let s = first < 0 ? first + spacing : first;
  ctx.fillStyle = FLOW_COLOR;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    for (; s < arcs[i]; s += spacing) {
      const t = (s - arcs[i - 1]) / (arcs[i] - arcs[i - 1]);
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
    }
  }
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** 画面上での、回路図の外枠 */
export interface CircuitFrame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function getCircuitFrame(
  circuit: Circuit,
  cam: Camera,
  width: number,
  height: number
): CircuitFrame {
  const c = worldToScreen(circuit.x, circuit.y, cam, width, height);
  const halfWidth = clamp(cam.pixelsPerMeter * 1.35, 136, 220) / 2;
  const halfHeight = clamp(cam.pixelsPerMeter * 0.66, 74, 110) / 2;
  return {
    left: c.x - halfWidth,
    right: c.x + halfWidth,
    top: c.y - halfHeight,
    bottom: c.y + halfHeight,
  };
}

/** 有効数字 3 桁ほどの、計器の読み */
export function formatReading(value: number): string {
  const size = Math.abs(value);
  const digits = size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3;
  const text = value.toFixed(digits);
  return (Number(text) === 0 ? text.replace('-', '') : text).replace('-', '−');
}

/** コイルを巻く物体の、巻き線に沿った半分の幅 (m) */
function coilHalfWidth(anchor: Anchor, nx: number, ny: number, cam: Camera): number {
  if (anchor.kind === 'particle') return ((anchor.target as { radius: number }).radius + 5) / cam.pixelsPerMeter;
  const body = anchor.target as RigidBody;
  if (body.shape.kind === 'circle') return body.shape.radius;
  return Math.max(
    ...getWorldVertices(body).map((v) => Math.abs((v.x - anchor.x) * nx + (v.y - anchor.y) * ny))
  );
}

/** 導線を描き、線をつなぐ 2 点を返す。ctx が null なら、点だけを求める */
export function drawConductor(
  ctx: CanvasRenderingContext2D | null,
  c: Conductor,
  anchor: Anchor,
  /** つなぐ相手の、画面上の横の位置 */
  middle: number,
  current: number,
  selected: boolean,
  at: (p: Vec2) => Vec2,
  cam: Camera
): [Vec2, Vec2] {
  if (c.shape.kind === 'bar') {
    const ends = getBarEnds(c, anchor);
    const [from, to] = [at(ends.start), at(ends.end)];
    if (!ctx) return [from, to];
    ctx.lineCap = 'round';
    strokePath(ctx, [from, to], INK, selected ? 7 : 5);
    strokePath(ctx, [from, to], anchor.target.color, selected ? 3 : 2.5);
    ctx.lineCap = 'butt';
    return [from, to];
  }

  if (c.shape.kind === 'wire') {
    const p = at(anchor);
    // 電流が流れていないときは、何も入っていない円にする
    const flow = Math.abs(current) < 1e-4 ? 0 : current * (c.shape.outward ? 1 : -1);
    if (ctx) drawWireMark(ctx, p.x, p.y, selected ? 9 : 8, flow, INK);
    return [p, p];
  }

  const angle = conductorAngle(c, anchor);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const half = coilHalfWidth(anchor, nx, ny, cam);
  const gap = 4 / cam.pixelsPerMeter;
  const turns = Math.min(4, Math.max(1, Math.round(c.shape.turns)));
  const edge = (side: number, layer: number) =>
    at({
      x: anchor.x + side * half * nx + layer * gap * Math.cos(angle),
      y: anchor.y + side * half * ny + layer * gap * Math.sin(angle),
    });
  for (let i = 0; ctx && i < turns; i++) {
    const layer = i - (turns - 1) / 2;
    strokePath(ctx, [edge(-1, layer), edge(1, layer)], selected ? INK : COIL_COLOR, 2);
  }
  const [near, far] = [edge(-1, 0), edge(1, 0)].sort((a, b) => a.x - b.x);
  // 回路図が真上か真下にあれば両端から、離れていれば近い側の端から、線を引き出す
  if (near.x < middle && middle < far.x) return [near, far];
  const side = Math.abs(edge(1, 0).x - middle) <= Math.abs(edge(-1, 0).x - middle) ? 1 : -1;
  const layer = Math.max(0.5, (turns - 1) / 2);
  return [edge(side, -layer), edge(side, layer)];
}

function drawArrowHead(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean): void {
  const s = up ? -1 : 1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x, y + 5 * s);
  ctx.lineTo(x - 4.5, y - 4 * s);
  ctx.lineTo(x + 4.5, y - 4 * s);
  ctx.closePath();
  ctx.fill();
}

/** 縦の辺に描く電源。up は、正の電流が上向きに通るか */
function drawSource(
  ctx: CanvasRenderingContext2D,
  circuit: Circuit,
  x: number,
  y: number,
  up: boolean
): void {
  const { source } = circuit;
  if (source.kind === 'none') return;
  ctx.fillStyle = PAPER;
  if (source.kind === 'dc') {
    ctx.fillRect(x - 3, y - 4, 6, 8);
    const plus = source.voltage >= 0 === up ? -4 : 4;
    strokePath(ctx, [{ x: x - 11, y: y + plus }, { x: x + 11, y: y + plus }], INK, 1.6);
    strokePath(ctx, [{ x: x - 6, y: y - plus }, { x: x + 6, y: y - plus }], INK, 3.2);
    return;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, PART, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (source.kind === 'ac') {
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.quadraticCurveTo(x - 3, y - 8, x, y);
    ctx.quadraticCurveTo(x + 3, y + 8, x + 6, y);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('z', x, y);
  }
}

/** side は、開いたスイッチの腕を倒す向き。回路図の外側にする */
function drawSwitch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  closed: boolean,
  side: number
): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - 3, y - PART, 6, PART * 2);
  const hinge = { x, y: y + PART };
  strokePath(ctx, [hinge, closed ? { x, y: y - PART } : { x: x + 12 * side, y: y - 7 }], INK, 1.6);
  ctx.strokeStyle = INK;
  for (const end of [hinge, { x, y: y - PART }]) {
    ctx.beginPath();
    ctx.arc(end.x, end.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** 横の辺に並べる抵抗・コイル・コンデンサー。値は回路図の外側に書く */
function drawParts(
  ctx: CanvasRenderingContext2D,
  circuit: Circuit,
  frame: CircuitFrame,
  isOnTop: boolean
): void {
  const parts: { kind: 'R' | 'L' | 'C'; text: string }[] = [];
  const label = (value: number, unit: string) => `${Number(value.toPrecision(3))} ${unit}`;
  if (circuit.inductance > 0) {
    parts.push({ kind: 'L', text: label(circuit.inductance, 'H') });
  }
  if (circuit.capacitance) {
    parts.push({ kind: 'C', text: label(circuit.capacitance, 'F') });
  }
  // 抵抗 0 は、ほかの部品があれば描かない
  if (circuit.resistance > 0 || parts.length === 0) {
    parts.unshift({ kind: 'R', text: label(circuit.resistance, 'Ω') });
  }

  const y = isOnTop ? frame.top : frame.bottom;
  const labelY = isOnTop ? y - 12 : y + 12;
  parts.forEach(({ kind, text }, i) => {
    const x = frame.left + ((frame.right - frame.left) * (i + 0.5)) / parts.length;
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    if (kind === 'R') {
      ctx.fillRect(x - PART, y - 5, PART * 2, 10);
      ctx.strokeRect(x - PART, y - 5, PART * 2, 10);
    } else if (kind === 'L') {
      ctx.fillRect(x - 12, y - 7, 24, 9);
      ctx.beginPath();
      for (let k = 0; k < 3; k++) ctx.arc(x - 8 + k * 8, y, 4, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.fillRect(x - 3, y - 3, 6, 6);
      strokePath(ctx, [{ x: x - 3, y: y - 9 }, { x: x - 3, y: y + 9 }], INK, 1.8);
      strokePath(ctx, [{ x: x + 3, y: y - 9 }, { x: x + 3, y: y + 9 }], INK, 1.8);
    }
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = isOnTop ? 'bottom' : 'top';
    drawHaloText(ctx, text, x, labelY);
  });
}

export function drawCircuits(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  entities: EntityIndex,
  selectedId: string | null | undefined,
  /** 電流の流れ。描かないときは null */
  flow: CurrentFlow | null,
  cam: Camera,
  width: number,
  height: number
): void {
  const at = (p: Vec2) => worldToScreen(p.x, p.y, cam, width, height);

  world.circuits.forEach((circuit, index) => {
    const selected = circuit.id === selectedId;
    const frame = getCircuitFrame(circuit, cam, width, height);
    const { left, right, top, bottom } = frame;
    const middle = (top + bottom) / 2;
    const reading = readCircuit(world, entities, circuit);
    const line = selected ? 2.4 : 1.4;

    ctx.save();
    ctx.font = LABEL_FONT;
    ctx.lineJoin = 'round';
    ctx.fillStyle = PAPER;
    ctx.fillRect(left, top, right - left, bottom - top);

    const wires = circuit.conductors.flatMap((c) => {
      const anchor = entities.anchor(c.targetId, c.targetLocal);
      return anchor ? [drawConductor(ctx, c, anchor, (left + right) / 2, reading.current, selected, at, cam)] : [];
    });
    // 引き出し線が交差しないように、正の電流が上がる辺（電源のある辺）を選ぶ
    const isMirrored = wires.length > 0 && wires[0][0].x > wires[wires.length - 1][1].x + 1;
    const [startX, endX] = isMirrored ? [right, left] : [left, right];
    // 導線が回路図より下にあれば、上下を返して下の辺からつなぐ
    const meanY =
      wires.reduce((sum, [start, end]) => sum + (start.y + end.y) / 2, 0) / wires.length;
    const isBelow = wires.length > 0 && meanY > middle;
    const [openY, partsY] = isBelow ? [bottom, top] : [top, bottom];

    // 部品の並ぶ辺と両側の辺、導線までの引き出し線
    const corners = { start: { x: startX, y: openY }, end: { x: endX, y: openY } };
    strokePath(
      ctx,
      [corners.start, { x: startX, y: partsY }, { x: endX, y: partsY }, corners.end],
      INK,
      line
    );
    let from: Vec2 = corners.start;
    for (const [start, end] of wires) {
      strokePath(ctx, [from, start], INK_SOFT, line);
      from = end;
    }
    strokePath(ctx, [from, corners.end], wires.length === 0 ? INK : INK_SOFT, line);

    if (flow && circuit.closed) {
      const shift = flow.get(circuit.id);
      const firstStart = wires.length > 0 ? wires[0][0] : corners.end;
      const lastEnd = wires.length > 0 ? wires[wires.length - 1][1] : corners.end;
      // 部品の記号が点を隠すように、記号より先に描く
      drawFlow(
        ctx,
        [lastEnd, corners.end, { x: endX, y: partsY }, { x: startX, y: partsY }, corners.start, firstStart],
        1,
        shift
      );
      wires.forEach(([start, end], i) => {
        drawFlow(ctx, [start, end], 0, shift);
        if (i > 0) drawFlow(ctx, [wires[i - 1][1], start], 0, shift);
      });
    }

    drawSource(ctx, circuit, startX, middle, !isBelow);
    drawSwitch(ctx, endX, middle, circuit.closed, isMirrored ? -1 : 1);
    drawParts(ctx, circuit, frame, isBelow);

    // 正の電流は、電源のある辺から導線へ出て、スイッチのある辺に戻る
    if (Math.abs(reading.current) > 1e-4) {
      const y = (top + middle - PART) / 2 + 2;
      const isUp = reading.current > 0 !== isBelow;
      drawArrowHead(ctx, startX, y, isUp);
      drawArrowHead(ctx, endX, y, !isUp);
    }

    const center = (left + right) / 2;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = circuit.closed
      ? [`I = ${formatReading(reading.current)} A`, `RI = ${formatReading(reading.resistorVoltage)} V`]
      : ['スイッチが開いている', `起電力 ${formatReading(reading.emf)} V`];
    if (world.circuits.length > 1) lines.unshift(`回路 ${index + 1}`);
    lines.forEach((text, i) => {
      drawHaloText(ctx, text, center, middle + (isBelow ? 4 : -4) + (i - (lines.length - 1) / 2) * 15);
    });
    ctx.restore();
  });
}

/** 導線の種類・巻き数・磁場から決まる Bℓ の説明 */
export function couplingText(world: WorldState, c: Conductor): string {
  const anchor = new EntityIndex(world).anchor(c.targetId, c.targetLocal);
  return `${formatReading(anchor ? conductorCoupling(world, c, anchor) : 0)} T·m`;
}
