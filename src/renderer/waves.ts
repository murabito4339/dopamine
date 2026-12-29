import { INKS } from '../engine/palette';
import { findNodes, lineDisplacement, waveLineState } from '../engine/waveLines';
import { waveTankState } from '../engine/waveTanks';
import { PIPE_RADIUS } from '../engine/waves';
import type { Vec2, WaveEnd, WaveLine, WaveRegion, WaveTank, WorldState } from '../engine/types';
import { worldToScreen, type Camera } from './camera';
import {
  drawArrow,
  drawHaloText,
  drawSurfaceHatch,
  INK,
  INK_SOFT,
  LABEL_FONT,
  PAPER,
  strokePath,
} from './sketch';

/** 波の描画。山は青、谷は黄土色で、濃さが高さを表す */

export const CREST_COLOR = INKS.blue;
export const TROUGH_COLOR = INKS.ochre;
const RIGHT_COLOR = INKS.magenta;
const LEFT_COLOR = INKS.green;
/** スクリーンの上の、いちばん強い所のグラフの長さ (m) */
const SCREEN_GRAPH = 0.4;

interface View {
  cam: Camera;
  width: number;
  height: number;
}

const channels = (color: string) => [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));

/** 水面の色を入れておく画像。水面ごとに使い回す */
const images = new WeakMap<WaveTank, { canvas: HTMLCanvasElement; data: ImageData }>();

function imageOf(tank: WaveTank, columns: number, rows: number) {
  const last = images.get(tank);
  if (last && last.data.width === columns && last.data.height === rows) return last;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [columns, rows];
  const created = { canvas, data: new ImageData(columns, rows) };
  images.set(tank, created);
  return created;
}

/** いちばん濃い色にする高さ (m)。波源の振幅で決めるので、途中で色の意味が変わらない */
const fullHeight = (tank: WaveTank) =>
  1.5 * (tank.sources.reduce((max, s) => Math.max(max, Math.abs(s.amplitude)), 0) || 0.05);

function regionOutline(region: WaveRegion, at: (x: number, y: number) => Vec2, scale: number): Path2D {
  const path = new Path2D();
  const { shape } = region;
  if (shape.kind === 'circle') {
    const c = at(region.x, region.y);
    path.arc(c.x, c.y, shape.radius * scale, 0, Math.PI * 2);
    return path;
  }
  const [cos, sin] = [Math.cos(region.angle), Math.sin(region.angle)];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [x, y] = [(sx * shape.width) / 2, (sy * shape.height) / 2];
    const p = at(region.x + x * cos - y * sin, region.y + x * sin + y * cos);
    path.lineTo(p.x, p.y);
  }
  path.closePath();
  return path;
}

/** 水面。ほかの物の下に敷く */
export function drawWaveTanks(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  showLabels: boolean,
  { cam, width, height }: View
): void {
  const at = (x: number, y: number) => worldToScreen(x, y, cam, width, height);
  for (const tank of world.waveTanks) {
    const s = waveTankState(world, tank);
    const { canvas, data } = imageOf(tank, s.visibleColumns, s.visibleRows);
    const [crest, trough] = [channels(CREST_COLOR), channels(TROUGH_COLOR)];
    const gain = (255 * (tank.contrast ?? 1)) / fullHeight(tank);
    const pixels = data.data;
    for (let j = 0, k = 0; j < s.visibleRows; j++) {
      let from = (s.visibleRows - 1 - j + s.padY) * s.columns + s.padX;
      for (let i = 0; i < s.visibleColumns; i++, k += 4, from++) {
        const h = s.height[from];
        const color = h > 0 ? crest : trough;
        pixels[k] = color[0];
        pixels[k + 1] = color[1];
        pixels[k + 2] = color[2];
        pixels[k + 3] = Math.abs(h) * gain;
      }
    }
    canvas.getContext('2d')?.putImageData(data, 0, 0);

    const right = tank.x + tank.width;
    const top = tank.y + tank.height;
    const corners = [at(tank.x, top), at(right, top), at(right, tank.y), at(tank.x, tank.y)];
    const [o, ex, , ey] = corners;
    ctx.save();
    ctx.save();
    ctx.transform(
      (ex.x - o.x) / canvas.width,
      (ex.y - o.y) / canvas.width,
      (ey.x - o.x) / canvas.height,
      (ey.y - o.y) / canvas.height,
      o.x,
      o.y
    );
    ctx.drawImage(canvas, 0, 0);
    ctx.restore();

    // 反射する端は斜線の付いた実線、波が出ていく端は破線
    const isSelected = tank.id === selectedId;
    corners.forEach((p, i) => {
      const side = [p, corners[(i + 1) % 4]];
      const isOpen = i % 2 === 0 ? tank.openY : tank.openX;
      ctx.setLineDash(isOpen ? [6, 5] : []);
      // 上の端は、斜線が内側に入るので付けない
      if (!isOpen && i > 0) drawSurfaceHatch(ctx, side, INKS.steel, (corners[0].x + corners[2].x) / 2);
      strokePath(ctx, side, isSelected ? INK : INKS.steel, isSelected ? 2.4 : isOpen ? 1.2 : 2);
    });
    ctx.setLineDash([]);

    ctx.font = LABEL_FONT;
    for (const region of tank.regions) {
      const selected = region.id === selectedId;
      const outline = regionOutline(region, at, cam.pixelsPerMeter);
      ctx.fillStyle = INKS.slate;
      ctx.globalAlpha = 0.12;
      ctx.fill(outline);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = selected ? INK : INKS.slate;
      ctx.lineWidth = selected ? 2.4 : 1.4;
      ctx.stroke(outline);
      if (!showLabels) continue;
      const c = at(region.x, region.y);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawHaloText(ctx, `v = ${region.speed.toFixed(2)} m/s`, c.x, c.y);
    }

    if (tank.screenX !== undefined && s.intensity) {
      const strongest = s.intensity.reduce((max, v) => Math.max(max, v), 0);
      const line = [at(tank.screenX, tank.y), at(tank.screenX, top)];
      strokePath(ctx, line, INK, 1.6);
      if (strongest > (1e-3 * fullHeight(tank)) ** 2) {
        const graph = Array.from(s.intensity, (v, j) =>
          at(tank.screenX! + (v / strongest) * SCREEN_GRAPH, tank.y + ((j + 0.5) / s.visibleRows) * tank.height)
        );
        ctx.lineJoin = 'round';
        strokePath(ctx, graph, PAPER, 5);
        strokePath(ctx, graph, INKS.magenta, 2);
      }
      if (showLabels) {
        ctx.fillStyle = INKS.magenta;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        drawHaloText(ctx, '波の強さ', line[1].x + 2, line[1].y - 5);
      }
    }
    ctx.restore();
  }
}

/** 波源と観測点。壁や物の上に描く */
export function drawWaveMarks(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  showLabels: boolean,
  { cam, width, height }: View
): void {
  const at = (x: number, y: number) => worldToScreen(x, y, cam, width, height);
  const arrow = ({ x, y, vx, vy }: { x: number; y: number; vx: number; vy: number }, color: string) => {
    if (vx === 0 && vy === 0) return;
    const [a, b] = [at(x, y), at(x + vx * 0.6, y + vy * 0.6)];
    drawArrow(ctx, a.x, a.y, b.x, b.y, color, 2.2);
  };
  ctx.save();
  ctx.font = LABEL_FONT;
  for (const tank of world.waveTanks) {
    for (const source of tank.sources) {
      const selected = source.id === selectedId;
      arrow(source, INK);
      if (source.kind === 'line') {
        const [dx, dy] = [
          (Math.cos(source.angle) * source.length) / 2,
          (Math.sin(source.angle) * source.length) / 2,
        ];
        strokePath(
          ctx,
          [at(source.x - dx, source.y - dy), at(source.x + dx, source.y + dy)],
          INK,
          selected ? 6 : 3.5
        );
        continue;
      }
      const p = at(source.x, source.y);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = selected ? 2.6 : 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    tank.observers.forEach((o, i) => {
      const p = at(o.x, o.y);
      arrow(o, o.color);
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = o.id === selectedId ? INK : o.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.rect(p.x - 5.5, p.y - 5.5, 11, 11);
      ctx.fill();
      ctx.stroke();
      if (!showLabels) return;
      ctx.fillStyle = o.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      drawHaloText(ctx, `観測点 ${i + 1}`, p.x, p.y - 9);
    });
  }
  ctx.restore();
}

export function drawWaveLines(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  showLabels: boolean,
  { cam, width, height }: View
): void {
  for (const line of world.waveLines) {
    const s = waveLineState(line);
    const { positions } = s;
    const at = (along: number, up: number) =>
      worldToScreen(line.x + along, line.y + up, cam, width, height);
    const path = (values: ArrayLike<number>, sign = 1) =>
      Array.from(positions, (x, k) => at(x, sign * values[k]));
    const selected = line.id === selectedId;
    const sum = lineDisplacement(s);

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.font = LABEL_FONT;
    ctx.setLineDash([3, 5]);
    strokePath(ctx, [at(0, 0), at(line.length, 0)], INK_SOFT, 1);
    ctx.setLineDash([]);
    if (line.kind === 'pipe') drawPipeBody(ctx, line, positions, sum, at, selected);

    if (line.showEnvelope && s.envelope) {
      for (const sign of [1, -1]) strokePath(ctx, path(s.envelope, sign), INKS.silver, 1.6);
      ctx.fillStyle = INK;
      for (const x of findNodes(s)) {
        const p = at(x, 0);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (!showLabels) continue;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        drawHaloText(ctx, '節', p.x, p.y + 7);
      }
    }
    if (line.showParts) {
      ctx.setLineDash([7, 4]);
      strokePath(ctx, path(lineDisplacement(s, 'right')), RIGHT_COLOR, 1.8);
      strokePath(ctx, path(lineDisplacement(s, 'left')), LEFT_COLOR, 1.8);
      ctx.setLineDash([]);
    }

    const color = selected ? INK : INKS.blue;
    if (line.joint) {
      // 遅い側ほど重い弦なので、太く描く
      const count = s.parts[0].right.length;
      const points = path(sum);
      const isSlowFirst = line.speed < line.joint.speed;
      strokePath(ctx, points.slice(0, count), color, isSlowFirst ? 4.5 : 2.4);
      strokePath(ctx, points.slice(count), color, isSlowFirst ? 2.4 : 4.5);
    } else strokePath(ctx, path(sum), color, selected ? 3.6 : 2.8);

    if (line.kind === 'string') {
      drawStringEnd(ctx, line.left, at(0, sum[0]), at(0, 0), -1);
      drawStringEnd(ctx, line.right, at(line.length, sum[sum.length - 1]), at(line.length, 0), 1);
    }
    if (line.showParts && showLabels) {
      const p = at(0, line.kind === 'pipe' ? PIPE_RADIUS : 0.3);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = RIGHT_COLOR;
      drawHaloText(ctx, '右へ進む波', p.x, p.y - 6);
      ctx.fillStyle = LEFT_COLOR;
      drawHaloText(ctx, '左へ進む波', p.x + 76, p.y - 6);
    }
    ctx.restore();
  }
}

/** 固定端は斜線の壁、自由端は棒に沿って動く輪 */
function drawStringEnd(
  ctx: CanvasRenderingContext2D,
  end: WaveEnd,
  tip: Vec2,
  rest: Vec2,
  side: 1 | -1
): void {
  if (end === 'absorbing') return;
  const post = [
    { x: rest.x, y: rest.y - 34 },
    { x: rest.x, y: rest.y + 34 },
  ];
  if (end === 'fixed') {
    drawSurfaceHatch(ctx, post, INKS.charcoal, rest.x - side);
    strokePath(ctx, post, INKS.charcoal, 2.2);
    return;
  }
  strokePath(ctx, post, INKS.steel, 1.4);
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INKS.charcoal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** 管と、変位に合わせて左右に動く空気の粒。粒の混み具合が、密と疎を表す */
function drawPipeBody(
  ctx: CanvasRenderingContext2D,
  line: WaveLine,
  positions: Float64Array,
  sum: Float64Array,
  at: (along: number, up: number) => Vec2,
  selected: boolean
): void {
  const columns = Math.min(160, Math.round(line.length / 0.05));
  ctx.fillStyle = INKS.silver;
  let k = 0;
  for (let i = 0; i < columns; i++) {
    const x = ((i + 0.5) / columns) * line.length;
    while (k < positions.length - 1 && positions[k + 1] < x) k++;
    for (let j = 0; j < 7; j++) {
      // 縦にそろわないよう、列ごとに決まった量だけずらす
      const up = ((j + 0.5 + 0.35 * Math.sin(i * 2.4 + j * 1.9)) / 7) * 2 - 1;
      const p = at(x + sum[k], up * PIPE_RADIUS * 0.92);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const color = selected ? INK : INKS.charcoal;
  for (const up of [PIPE_RADIUS, -PIPE_RADIUS]) {
    strokePath(ctx, [at(0, up), at(line.length, up)], color, selected ? 3 : 2.2);
  }
  const ends: [WaveEnd, number, number][] = [
    [line.left, 0, 1],
    [line.right, line.length, -1],
  ];
  for (const [end, x, inward] of ends) {
    if (end !== 'fixed') continue;
    const wall = [at(x, PIPE_RADIUS), at(x, -PIPE_RADIUS)];
    drawSurfaceHatch(ctx, wall, color, wall[0].x + inward);
    strokePath(ctx, wall, color, selected ? 3 : 2.2);
  }
}
