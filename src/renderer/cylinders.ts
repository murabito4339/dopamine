import {
  chamberLabel,
  chamberSpans,
  cylinderPoint,
  describeCycle,
  isCyclePossible,
  isInsulated,
  pistonsOf,
  pressuresOf,
  ROOM_TEMPERATURE,
  thicknessOf,
} from '../engine/cylinders';
import { INKS } from '../engine/palette';
import type { Cylinder, GasChamber, Vec2, WorldState } from '../engine/types';
import { worldToScreen, type Camera } from './camera';
import { drawArrow, drawHaloText, drawSurfaceHatch, INK, LABEL_FONT, mixColors, PAPER, strokePath } from './sketch';

/** 気体の色。温度が高いほど赤く、低いほど青い */
export function temperatureColor(temperature: number): string {
  const heat = Math.log2(temperature / ROOM_TEMPERATURE);
  return heat >= 0
    ? mixColors(INKS.silver, INKS.positive, heat * 1.2)
    : mixColors(INKS.silver, INKS.negative, -heat * 1.6);
}

/** 1 mol を何個の点で表すかと、点の数の上限 */
const DOTS_PER_MOL = 110;
const MAX_DOTS = 90;
/** 300 K のときの点の速さ (m/s)。見た目だけのもので、実際の分子の速さではない */
const DOT_SPEED = 0.9;

/** 気体の分子の見た目の動き。速さは √T に比例させる。計算には使わない */
export class GasMotion {
  private phases = new Map<string, Vec2>();
  private world: WorldState | null = null;
  private time = 0;

  update(world: WorldState): void {
    const dt = world.time - this.time;
    if (world !== this.world || dt < 0) this.phases.clear();
    else if (dt > 0) {
      for (const c of world.cylinders) {
        const spans = chamberSpans(c, pistonsOf(world, c));
        c.chambers.forEach((g, k) => {
          const step = DOT_SPEED * Math.sqrt(g.temperature / ROOM_TEMPERATURE) * dt;
          const last = this.get(c.id, k);
          const [from, to] = spans[k];
          this.phases.set(`${c.id}|${k}`, {
            x: last.x + step / Math.max(0.1, to - from),
            y: last.y + step / c.width,
          });
        });
      }
    }
    this.world = world;
    this.time = world.time;
  }

  get(id: string, k: number): Vec2 {
    return this.phases.get(`${id}|${k}`) ?? { x: 0, y: 0 };
  }
}

/** 0 と 1 のあいだを、はね返りながら往復する */
function bounce(x: number): number {
  const m = ((x % 2) + 2) % 2;
  return m < 1 ? m : 2 - m;
}

/** 番号から決まる、ばらばらな 0〜1 の数 */
const scatter = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const formatPressure = (p: number) => `${(p / 1e5).toFixed(2)}×10⁵ Pa`;

/** 熱源の帯の、壁からの離れと幅 (px) */
const SOURCE_GAP = 5;
const SOURCE_WIDTH = 13;

export function drawCylinders(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  motion: GasMotion,
  showLabels: boolean,
  cam: Camera,
  width: number,
  height: number
): void {
  for (const c of world.cylinders) {
    const at = (s: number, side: number) => {
      const p = cylinderPoint(c, s, side);
      return worldToScreen(p.x, p.y, cam, width, height);
    };
    ctx.save();
    ctx.font = LABEL_FONT;
    drawOneCylinder(ctx, world, c, c.id === selectedId, motion, showLabels, at, cam.pixelsPerMeter, width);
    ctx.restore();
  }
}

type Place = (s: number, side: number) => Vec2;

function drawOneCylinder(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  c: Cylinder,
  isSelected: boolean,
  motion: GasMotion,
  showLabels: boolean,
  at: Place,
  ppm: number,
  screenWidth: number
): void {
  const pistons = pistonsOf(world, c);
  const spans = chamberSpans(c, pistons);
  const pressures = pressuresOf(c, pistons);
  const half = c.width / 2;

  // 1. 気体
  c.chambers.forEach((g, k) => {
    if (g.amount <= 0) return;
    const [from, to] = spans[k];
    const color = temperatureColor(g.temperature);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.16;
    fillShape(ctx, [at(from, -half), at(to, -half), at(to, half), at(from, half)]);
    ctx.globalAlpha = 0.75;
    const phase = motion.get(c.id, k);
    const margin = 4 / ppm;
    const count = Math.min(MAX_DOTS, Math.max(3, Math.round(g.amount * DOTS_PER_MOL)));
    for (let i = 0; i < count; i++) {
      const direction = 2 * Math.PI * scatter(i, 3);
      const s = bounce(2 * scatter(i, 1) + phase.x * Math.cos(direction));
      const t = bounce(2 * scatter(i, 2) + phase.y * Math.sin(direction));
      const p = at(from + margin + s * Math.max(0, to - from - 2 * margin), (t - 0.5) * (c.width - 2 * margin));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  // 2. 筒とストッパー
  const wall = [at(c.length, -half), at(0, -half), at(0, half), at(c.length, half)];
  if (c.isClosed) wall.push(wall[0]);
  const color = isSelected ? INK : INKS.charcoal;
  drawSurfaceHatch(ctx, [at(0, -half), at(0, half)], INKS.charcoal, screenWidth / 2);
  strokePath(ctx, wall, color, isSelected ? 4.5 : 3);
  const last = pistons.at(-1);
  const stops = [
    ...(c.minStop !== undefined ? [{ s: c.minStop, toward: -1 }] : []),
    ...(c.maxStop !== undefined ? [{ s: c.maxStop + thicknessOf(last), toward: 1 }] : []),
  ];
  ctx.fillStyle = color;
  for (const { s, toward } of stops) {
    for (const side of [-half, half]) {
      const inner = side * (1 - Math.min(0.25, 0.08 / c.width) * 2);
      const depth = s + toward * 0.05;
      fillShape(ctx, [at(s, side), at(s, inner), at(depth, inner), at(depth, side)]);
    }
  }

  // 3. 気体の状態
  c.chambers.forEach((g, k) => {
    if (g.amount <= 0 || !showLabels) return;
    const [from, to] = spans[k];
    /** 縦に rows 行の文字が、傾いた部屋の中に収まるか */
    const fits = (rows: number) => {
      const [o, e] = [at(0, 0), at(1, 0)];
      const [ex, ey] = [Math.abs(e.x - o.x) / ppm, Math.abs(e.y - o.y) / ppm];
      const [textX, textY] = [80, rows * 14 + 6];
      return (
        textX * ex + textY * ey <= (to - from) * ppm && textX * ey + textY * ex <= c.width * ppm
      );
    };
    const isRoomy = fits(2);
    const middle = (from + to) / 2;
    const center = isRoomy
      ? { ...at(middle, 0), align: 'center' as const }
      : outsideLabelPoint(at, half, middle);
    ctx.fillStyle = INK;
    ctx.textAlign = center.align;
    ctx.textBaseline = 'middle';
    const lines = [formatPressure(pressures[k]), `${g.temperature.toFixed(0)} K`];
    const hasMany = world.cylinders.reduce((n, item) => n + item.chambers.length, 0) > 1;
    if (hasMany) lines.unshift(chamberLabel(world, c, k));
    (!isRoomy || fits(lines.length) ? lines : lines.slice(-2)).forEach((text, i, all) =>
      drawHaloText(ctx, text, center.x, center.y + (i - (all.length - 1) / 2) * 14)
    );
  });

  // 4. 熱源・ヒーターと熱の矢印。矢印の先が文字に隠れないよう、あとに描く
  c.chambers.forEach((g, k) => {
    if (g.amount > 0 && !isInsulated(c, g)) drawHeatSource(ctx, c, g, k, spans[k], at, ppm);
  });
}

/** 狭くて中に書けないときは、熱源と反対の側に書く */
function outsideLabelPoint(at: Place, half: number, s: number): Vec2 & { align: CanvasTextAlign } {
  const [inner, edge] = [at(s, 0), at(s, -half)];
  const size = Math.hypot(edge.x - inner.x, edge.y - inner.y) || 1;
  const [nx, ny] = [(edge.x - inner.x) / size, (edge.y - inner.y) / size];
  const align = nx < -0.5 ? 'right' : nx > 0.5 ? 'left' : 'center';
  return { x: edge.x + nx * 10, y: edge.y + ny * 28, align };
}

function drawHeatSource(
  ctx: CanvasRenderingContext2D,
  c: Cylinder,
  g: GasChamber,
  k: number,
  [from, to]: [number, number],
  at: Place,
  ppm: number
): void {
  const inner = c.width / 2 + SOURCE_GAP / ppm;
  const outer = inner + SOURCE_WIDTH / ppm;
  const corners = [at(from, inner), at(to, inner), at(to, outer), at(from, outer)];
  const { heatRate } = g;
  const labels: string[] = [];

  if (g.bath && !c.cycle) {
    const { temperature, coolingTemperature } = g.bath;
    const shown = coolingTemperature !== undefined && heatRate < 0 ? coolingTemperature : temperature;
    ctx.fillStyle = temperatureColor(shown);
    ctx.globalAlpha = 0.55;
    fillShape(ctx, corners);
    ctx.globalAlpha = 1;
    labels.push(`熱源 ${shown.toFixed(0)} K`);
  }
  const stage =
    c.cycle && k === 0 && isCyclePossible(c.cycle, g)
      ? describeCycle(c.cycle, g).stages[c.cycle.stage]
      : undefined;
  const isTouching = !c.cycle || (stage !== undefined && stage.kind !== 'adiabatic');
  if (c.cycle && isTouching) {
    // サイクルの熱源は、気体と同じ温度で触れている
    ctx.fillStyle = temperatureColor(g.temperature);
    ctx.globalAlpha = 0.55;
    fillShape(ctx, corners);
    ctx.globalAlpha = 1;
  }
  if (isTouching) strokePath(ctx, [...corners, corners[0]], INKS.charcoal, 1.2);
  if (g.heaterPower !== 0 && !c.cycle) {
    // 電熱線
    const length = to - from;
    const turns = Math.max(3, Math.round((length * ppm) / 7));
    const zigzag = Array.from({ length: turns + 1 }, (_, i) =>
      at(from + (length * i) / turns, inner + ((i % 2 ? 10 : 3) / ppm))
    );
    strokePath(ctx, zigzag, INK, 1.5);
    labels.push(g.heaterPower > 0 ? 'ヒーター' : '冷却器');
  }
  if (stage) labels.push(stage.name);

  const middle = (from + to) / 2;
  const [gas, source] = [at(middle, inner - 13 / ppm), at(middle, outer - 2 / ppm)];
  if (Math.abs(heatRate) >= 0.5) {
    const color = heatRate > 0 ? INKS.ochre : INKS.blue;
    const [a, b] = heatRate > 0 ? [source, gas] : [gas, source];
    ctx.lineCap = 'butt';
    strokePath(ctx, [a, b], PAPER, 7);
    drawArrow(ctx, a.x, a.y, b.x, b.y, color, 3.5);
    labels.push(`${heatRate > 0 ? '+' : '−'}${Math.abs(heatRate).toFixed(0)} W`);
  }

  const [near, far] = [at(middle, inner), at(middle, outer)];
  const size = Math.hypot(far.x - near.x, far.y - near.y) || 1;
  const [nx, ny] = [(far.x - near.x) / size, (far.y - near.y) / size];
  ctx.fillStyle = INK;
  ctx.textAlign = nx > 0.5 ? 'left' : nx < -0.5 ? 'right' : 'center';
  ctx.textBaseline = 'middle';
  const isBeside = Math.abs(nx) > 0.5;
  labels.forEach((text, i) => {
    const row = isBeside ? (i - (labels.length - 1) / 2) * 14 : (i + 0.8) * 14 * Math.sign(ny);
    drawHaloText(ctx, text, far.x + (isBeside ? nx * 7 : 0), far.y + row);
  });
}

function fillShape(ctx: CanvasRenderingContext2D, points: readonly Vec2[]): void {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
}
