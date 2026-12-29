import { heatLinkEnds } from '../engine/heat';
import { cockPoint, pipePath } from '../engine/gasPipes';
import { INKS } from '../engine/palette';
import { getWorldVertices } from '../engine/rigidBodyUtils';
import type { RigidBody, Vec2, WorldState } from '../engine/types';
import { worldToScreen, type Camera } from './camera';
import { temperatureColor } from './cylinders';
import { drawArrow, drawHaloText, INK, LABEL_FONT, PAPER, strokePath } from './sketch';

interface View {
  cam: Camera;
  width: number;
  height: number;
}

const toScreen = ({ cam, width, height }: View, p: Vec2) =>
  worldToScreen(p.x, p.y, cam, width, height);

/** これより少ない流れ (mol/s) と熱 (W) は、矢印を描かない */
const MIN_FLOW = 5e-5;
const MIN_HEAT = 0.5;
const COCK_RADIUS = 10;

const unitVector = (a: Vec2, b: Vec2): Vec2 => {
  const size = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / size, y: (b.y - a.y) / size };
};

/** 管とコック。つまみが管に沿っていれば開いている、横切っていれば閉じている */
export function drawPipes(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  showLabels: boolean,
  view: View
): void {
  world.gasPipes.forEach((pipe, i) => {
    const path = pipePath(world, pipe).map((p) => toScreen(view, p));
    const cock = cockPoint(world, pipe);
    if (path.length === 0 || !cock) return;
    const color = pipe.id === selectedId ? INK : INKS.charcoal;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    strokePath(ctx, path, color, pipe.id === selectedId ? 11 : 9.5);
    strokePath(ctx, path, PAPER, 5);

    const c = toScreen(view, cock.point);
    const next = toScreen(view, {
      x: cock.point.x + cock.direction.x,
      y: cock.point.y + cock.direction.y,
    });
    const along = unitVector(c, next);
    const handle = pipe.isOpen ? along : { x: -along.y, y: along.x };
    ctx.beginPath();
    ctx.arc(c.x, c.y, COCK_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = pipe.id === selectedId ? 3 : 1.8;
    ctx.stroke();
    const grip = (size: number) => ({ x: c.x + size * handle.x, y: c.y + size * handle.y });
    strokePath(ctx, [grip(-COCK_RADIUS), grip(COCK_RADIUS)], INK, 4);

    // 文字と矢印は、管の上側か右側に離して描く
    const normal =
      along.x < -1e-6 || (Math.abs(along.x) <= 1e-6 && along.y < 0)
        ? { x: -along.y, y: along.x }
        : { x: along.y, y: -along.x };
    const at = (forward: number, side: number) => ({
      x: c.x + forward * along.x + side * normal.x,
      y: c.y + forward * along.y + side * normal.y,
    });
    const isFlowing = Math.abs(pipe.flowRate) > MIN_FLOW;
    if (isFlowing) {
      const size = 16 * Math.sign(pipe.flowRate);
      const [a, b] = [at(-size, 19), at(size, 19)];
      drawArrow(ctx, a.x, a.y, b.x, b.y, INKS.blue, 2.5);
    }
    if (showLabels) {
      const name = world.gasPipes.length > 1 ? `コック ${i + 1}` : 'コック';
      const label = at(0, isFlowing ? 34 : 22);
      ctx.fillStyle = INK;
      ctx.font = LABEL_FONT;
      ctx.textAlign = normal.x > 0.5 ? 'left' : normal.x < -0.5 ? 'right' : 'center';
      ctx.textBaseline = 'middle';
      drawHaloText(ctx, `${name}（${pipe.isOpen ? '開' : '閉'}）`, label.x, label.y);
    }
    ctx.restore();
  });
}

/** 熱の通り道。矢印は、いま熱が伝わっている向き */
export function drawHeatLinks(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  showLabels: boolean,
  view: View
): void {
  for (const link of world.heatLinks) {
    const ends = heatLinkEnds(world, link)?.map((p) => toScreen(view, p));
    if (!ends) continue;
    const [a, b] = ends;
    const isSelected = link.id === selectedId;
    ctx.save();
    ctx.lineCap = 'butt';
    strokePath(ctx, ends, isSelected ? INK : INKS.brown, isSelected ? 11 : 9);
    strokePath(ctx, ends, '#efd9cc', 5.5);
    if (Math.abs(link.heatRate) >= MIN_HEAT) {
      const [from, to] = link.heatRate > 0 ? [a, b] : [b, a];
      const size = Math.hypot(b.x - a.x, b.y - a.y);
      const u = unitVector(from, to);
      const half = Math.min(22, size * 0.35);
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      drawArrow(
        ctx,
        middle.x - half * u.x,
        middle.y - half * u.y,
        middle.x + half * u.x,
        middle.y + half * u.y,
        INKS.ochre,
        3.5
      );
      if (showLabels) {
        const isUpright = Math.abs(u.y) > Math.abs(u.x);
        ctx.fillStyle = INK;
        ctx.font = LABEL_FONT;
        ctx.textAlign = isUpright ? 'left' : 'center';
        ctx.textBaseline = 'middle';
        const text = `${Math.abs(link.heatRate).toFixed(0)} W`;
        drawHaloText(ctx, text, middle.x + (isUpright ? 14 : 0), middle.y - (isUpright ? 0 : 17));
      }
    }
    ctx.restore();
  }
}

/** 温度を考える物体は、温度の色で塗る */
export const bodyFill = (b: RigidBody): { color: string; alpha: number } =>
  b.heat
    ? { color: temperatureColor(b.heat.temperature), alpha: 0.42 }
    : { color: b.color, alpha: 0.2 };

/** 温度を考える物体の、名前と温度と、中のヒーター。薄い物体では、横に並べて 1 行で書く */
export function drawBodyTemperatures(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  view: View
): void {
  ctx.save();
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  for (const b of world.bodies) {
    if (!b.heat) continue;
    const { temperature, isReservoir, heaterPower } = b.heat;
    const lines = [isReservoir ? `熱源 ${temperature.toFixed(0)} K` : `${temperature.toFixed(2)} K`];
    if (heaterPower !== 0 && !isReservoir) {
      lines.push(`${heaterPower > 0 ? 'ヒーター' : '冷却器'} ${Math.abs(heaterPower)} W`);
    }
    const heights = b.shape.kind === 'circle' ? [] : getWorldVertices(b).map((p) => toScreen(view, p).y);
    const height =
      b.shape.kind === 'circle'
        ? 2 * b.shape.radius * view.cam.pixelsPerMeter
        : Math.max(...heights) - Math.min(...heights);
    const name = `B${b.label}`;
    const rows = height < 30 ? [[name, ...lines].join('  ')] : [name, ...lines];
    const c = toScreen(view, b);
    rows.forEach((text, i) => drawHaloText(ctx, text, c.x, c.y + (i - (rows.length - 1) / 2) * 14));
  }
  ctx.restore();
}
