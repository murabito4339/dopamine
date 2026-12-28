import type { EntityIndex } from '../engine/links';
import { coupledCoils, partName } from '../engine/networks';
import { readNetwork, type PartReading } from '../engine/networkSolver';
import { INKS } from '../engine/palette';
import type { CircuitPart, Vec2, WorldState } from '../engine/types';
import { worldToScreen, type Camera } from './camera';
import { drawConductor, drawFlow, FLOW_SPACING, formatReading, type CurrentFlow } from './circuits';
import { drawHaloText, INK, INK_SOFT, LABEL_FONT, mixColors, PAPER, strokePath } from './sketch';

/** 枝分かれのある回路を描く。部品の記号は大きさを変えず、間の線だけを伸ばす */

/** 記号の半分の長さ (px) */
const HALF = 14;
/** これより大きな電流は、電源を直接つないだためとみなす (A) */
const SHORT_CIRCUIT_CURRENT = 1e4;

/** 画面上での、部品の道筋。動く導線では、物体に付いた棒を通る */
export function partPath(
  part: CircuitPart,
  entities: EntityIndex,
  at: (p: Vec2) => Vec2,
  cam: Camera,
  /** 渡すと、動く導線を描く */
  draw?: { ctx: CanvasRenderingContext2D; current: number; selected: boolean }
): Vec2[] {
  const start = at({ x: part.x1, y: part.y1 });
  const end = at({ x: part.x2, y: part.y2 });
  if (part.kind !== 'conductor') return [start, end];
  const anchor = entities.anchor(part.conductor.targetId, part.conductor.targetLocal);
  if (!anchor) return [start, end];
  const middle = (start.x + end.x) / 2;
  const [from, to] = drawConductor(
    draw?.ctx ?? null,
    part.conductor,
    anchor,
    middle,
    draw?.current ?? 0,
    draw?.selected ?? false,
    at,
    cam
  );
  return [start, from, to, end];
}

export function drawNetworks(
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
  const { circuitParts } = world;
  if (circuitParts.length === 0) return;
  const at = (p: Vec2) => worldToScreen(p.x, p.y, cam, width, height);
  const { topology, parts: readings, leads } = readNetwork(world, entities);

  ctx.save();
  ctx.font = LABEL_FONT;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const { a, b } of coupledCoils(circuitParts)) {
    ctx.setLineDash([3, 4]);
    strokePath(ctx, [at(middleOf(a)), at(middleOf(b))], INK_SOFT, 1.2);
    ctx.setLineDash([]);
  }

  // 線 → 電流の点 → 記号 の順に描き、記号が点を隠すようにする
  const paths = new Map(
    circuitParts.map((part) => {
      const selected = part.id === selectedId;
      const current = readings.get(part.id)!.current;
      const path = partPath(part, entities, at, cam, { ctx, current, selected });
      const line = selected ? 2.8 : 1.4;
      if (path.length === 2) strokePath(ctx, path, INK, line);
      else {
        strokePath(ctx, [path[0], path[1]], INK_SOFT, line);
        strokePath(ctx, [path[2], path[3]], INK_SOFT, line);
      }
      return [part, path];
    })
  );

  if (flow) {
    const drawAlong = (key: string, path: readonly Vec2[]) => {
      const length = path.reduce(
        (sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y)),
        0
      );
      // 部品の端から端までに点がちょうど収まる間隔にして、隣の部品へなめらかにつなぐ
      const spacing = length / Math.max(1, Math.round(length / FLOW_SPACING));
      drawFlow(ctx, path, 0, (flow.get(key) / FLOW_SPACING) * spacing, spacing);
    };
    leads.forEach(({ lead, current }, i) => {
      if (current !== 0) {
        drawAlong(leadKey(lead.part.id, i), [at(topology.points[lead.from]), at(topology.points[lead.to])]);
      }
    });
    const inLeads = new Set(leads.map(({ lead }) => lead.part));
    for (const [part, path] of paths) {
      if (!inLeads.has(part) && readings.get(part.id)!.current !== 0) drawAlong(part.id, path);
    }
  }

  drawJoints(ctx, world, topology, at);
  const partners = new Map<CircuitPart, CircuitPart>();
  for (const { a, b } of coupledCoils(circuitParts)) partners.set(a, b).set(b, a);
  const middle = {
    x: circuitParts.reduce((sum, p) => sum + middleOf(p).x, 0) / circuitParts.length,
    y: circuitParts.reduce((sum, p) => sum + middleOf(p).y, 0) / circuitParts.length,
  };
  for (const [part, path] of paths) {
    drawPart(ctx, part, path, readings.get(part.id)!, labelSide(part, partners.get(part), at, middle));
    if (part.id === selectedId) for (const p of [path[0], path.at(-1)!]) drawRing(ctx, p, 5);
  }
  for (const { a, b, mutual } of coupledCoils(circuitParts)) {
    // 点の付いた端どうしは、同じ向きに電圧が生じる
    drawDot(ctx, at(polarityMark(a, true)), 2.4);
    drawDot(ctx, at(polarityMark(b, mutual >= 0)), 2.4);
  }
  ctx.restore();
}

/** 電流の点の位置を覚えておくための名前 */
export const leadKey = (partId: string, index: number) => `${partId}:${index}`;

const middleOf = (p: CircuitPart): Vec2 => ({ x: (p.x1 + p.x2) / 2, y: (p.y1 + p.y2) / 2 });

/** 端 1 か端 2 に寄せて、線の少し横に打つ印の位置 */
function polarityMark(p: CircuitPart, isFirst: boolean): Vec2 {
  const t = isFirst ? 0.22 : 0.78;
  const length = Math.hypot(p.x2 - p.x1, p.y2 - p.y1) || 1;
  const side = 0.07 / length;
  return {
    x: p.x1 + (p.x2 - p.x1) * t + (p.y2 - p.y1) * side,
    y: p.y1 + (p.y2 - p.y1) * t - (p.x2 - p.x1) * side,
  };
}

/** 横向きの部品では上、縦向きでは右、斜めでは回路の外側。相互誘導の相手がいる側は避ける */
function labelSide(
  part: CircuitPart,
  partner: CircuitPart | undefined,
  at: (p: Vec2) => Vec2,
  middle: Vec2
): Vec2 {
  const [start, end] = [at({ x: part.x1, y: part.y1 }), at({ x: part.x2, y: part.y2 })];
  const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
  const normal = { x: -(end.y - start.y) / length, y: (end.x - start.x) / length };
  const center = at(middleOf(part));
  const isSteep = Math.abs(normal.y) < 0.3;
  const isFlat = Math.abs(normal.x) < 0.3;
  let isOutward = isSteep ? normal.x > 0 : normal.y < 0;
  if (partner) {
    const other = at(middleOf(partner));
    isOutward = normal.x * (other.x - center.x) + normal.y * (other.y - center.y) < 0;
  } else if (!isSteep && !isFlat) {
    const inside = at(middle);
    isOutward = normal.x * (inside.x - center.x) + normal.y * (inside.y - center.y) < 0;
  }
  return isOutward ? normal : { x: -normal.x, y: -normal.y };
}

function drawDot(ctx: CanvasRenderingContext2D, p: Vec2, radius: number): void {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawRing(ctx: CanvasRenderingContext2D, p: Vec2, radius: number): void {
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** 3 本以上がつながる点は黒い丸、どこにもつながっていない端は白い丸 */
function drawJoints(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  { points, ends, leads }: ReturnType<typeof readNetwork>['topology'],
  at: (p: Vec2) => Vec2
): void {
  const counts = new Array<number>(points.length).fill(0);
  const inLeads = new Set(leads.map((lead) => lead.part));
  for (const { from, to } of leads) {
    counts[from]++;
    counts[to]++;
  }
  for (const part of world.circuitParts) {
    if (!inLeads.has(part)) for (const point of ends.get(part)!) counts[point]++;
  }
  points.forEach((p, i) => {
    if (counts[i] > 2) drawDot(ctx, at(p), 3.6);
    if (counts[i] === 1) drawRing(ctx, at(p), 3);
  });
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  part: CircuitPart,
  path: readonly Vec2[],
  reading: PartReading,
  /** 名前と値を書く側。画面上の単位ベクトル */
  side: Vec2
): void {
  const [start, end] = [path[0], path.at(-1)!];
  const { current } = reading;
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const center =
    path.length === 4
      ? { x: (path[1].x + path[2].x) / 2, y: (path[1].y + path[2].y) / 2 }
      : { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };

  if (part.kind !== 'conductor' && part.kind !== 'wire') {
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);
    const scale = Math.min(1, length / (HALF * 2.6));
    ctx.scale(scale, scale);
    ctx.strokeStyle = INK;
    ctx.fillStyle = PAPER;
    ctx.lineWidth = 1.6;
    drawSymbol(ctx, part, current, angle);
    ctx.restore();
  }

  const isLongEnough = path.length === 2 && length > HALF * 2 + 34;
  if (isLongEnough && part.kind !== 'wire' && Math.abs(current) > 1e-4) {
    const from = (length / 2 - HALF) / 2 / length;
    drawArrowHead(
      ctx,
      { x: start.x + (end.x - start.x) * from, y: start.y + (end.y - start.y) * from },
      current > 0 ? angle : angle + Math.PI
    );
  }

  const lines = labelOf(part, reading);
  if (lines.length === 0) return;
  // 動く導線では、物体の名前と重ならないように、棒の端に書く
  const at = part.kind === 'conductor' && path.length === 4 ? path[1] : center;
  ctx.fillStyle = INK;
  ctx.textAlign = side.x > 0.3 ? 'left' : side.x < -0.3 ? 'right' : 'center';
  ctx.textBaseline = 'middle';
  const isBeside = ctx.textAlign !== 'center';
  lines.forEach((text, i) => {
    // 上に書くときは下の行から、横に書くときは中央をそろえる
    const row = isBeside ? i - (lines.length - 1) / 2 : side.y < 0 ? i - lines.length + 1 : i;
    const gap = isBeside ? 16 : 19;
    drawHaloText(ctx, text, at.x + side.x * gap, at.y + side.y * gap + row * 14);
  });
}

function labelOf(part: CircuitPart, { current, voltage }: PartReading): string[] {
  const value = (v: number, unit: string) => `${Number(v.toPrecision(3))} ${unit}`;
  const name = partName(part);
  switch (part.kind) {
    case 'wire':
      return [];
    case 'resistor':
      return [`${name}  ${value(part.resistance, 'Ω')}`];
    case 'battery':
    case 'ac': {
      if (Math.abs(current) > SHORT_CIRCUIT_CURRENT) return [name, 'ショートしている'];
      return [`${name}  ${value(part.kind === 'ac' ? part.amplitude : part.voltage, 'V')}`];
    }
    case 'capacitor':
      return [
        `${name}  ${value(part.capacitance / part.separation, 'F')}`,
        `${formatReading(Math.abs(part.charge))} C`,
      ];
    case 'inductor':
      return [`${name}  ${value(part.inductance, 'H')}`];
    case 'ammeter':
      return [`${name}  ${formatReading(current)} A`];
    case 'voltmeter':
      return [`${name}  ${voltage === null ? '—' : formatReading(voltage)} V`];
    default:
      return [name];
  }
}

function drawArrowHead(ctx: CanvasRenderingContext2D, p: Vec2, angle: number): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(-4, -4.5);
  ctx.lineTo(-4, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 原点を中心に、端 1 を左、端 2 を右として描く */
function drawSymbol(
  ctx: CanvasRenderingContext2D,
  part: Exclude<CircuitPart, { kind: 'conductor' }>,
  current: number,
  angle: number
): void {
  const line = (x1: number, y1: number, x2: number, y2: number, lineWidth = 1.6) =>
    strokePath(ctx, [{ x: x1, y: y1 }, { x: x2, y: y2 }], INK, lineWidth);
  const disc = (radius: number, x = 0) => {
    ctx.beginPath();
    ctx.arc(x, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  ctx.lineCap = 'butt';

  switch (part.kind) {
    case 'resistor':
      ctx.fillRect(-HALF, -5, HALF * 2, 10);
      ctx.strokeRect(-HALF, -5, HALF * 2, 10);
      break;
    case 'bulb': {
      const warmth = (current / part.warmCurrent) ** 2;
      ctx.fillStyle = mixColors(PAPER, INKS.ochre, (0.8 * warmth) / (1 + warmth));
      disc(10);
      const d = 10 * Math.SQRT1_2;
      line(-d, -d, d, d);
      line(-d, d, d, -d);
      break;
    }
    case 'battery': {
      ctx.fillRect(-3, -4, 6, 8);
      const plus = part.voltage >= 0 ? 3 : -3;
      line(plus, -11, plus, 11);
      line(-plus, -6, -plus, 6, 3.2);
      break;
    }
    case 'ac':
      disc(11);
      ctx.rotate(-angle);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(-3, -8, 0, 0);
      ctx.quadraticCurveTo(3, 8, 6, 0);
      ctx.stroke();
      break;
    case 'capacitor': {
      const gap = Math.max(2, Math.min(11, 3 * part.separation));
      ctx.fillRect(-gap, -4, gap * 2, 8);
      line(-gap, -10, -gap, 10, 1.8);
      line(gap, -10, gap, 10, 1.8);
      break;
    }
    case 'inductor':
      ctx.fillRect(-16, -8, 32, 10);
      ctx.beginPath();
      for (let k = 0; k < 4; k++) ctx.arc(-12 + k * 8, 0, 4, Math.PI, 0);
      ctx.stroke();
      break;
    case 'switch':
      ctx.fillRect(-12, -3, 24, 6);
      if (part.closed) line(-12, 0, 12, 0);
      else line(-12, 0, 8, -12);
      disc(2.4, -12);
      disc(2.4, 12);
      break;
    case 'diode':
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      line(7, -8, 7, 8, 2);
      break;
    case 'ammeter':
    case 'voltmeter':
      disc(10);
      ctx.rotate(-angle);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(part.kind === 'ammeter' ? 'A' : 'V', 0, 0.5);
      break;
  }
}
