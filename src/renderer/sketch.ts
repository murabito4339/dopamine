import type { Vec2 } from '../engine/types';

/** 図の部品（画面座標で描く）: 線、矢印、ハッチング */

export const PAPER = '#ffffff';
export const INK = '#14181b';
export const INK_SOFT = '#465055';
export const SIGNAL = '#d0311e';
export const LABEL_FONT = '11px "B612", "BIZ UDPGothic", sans-serif';

/** 2 色を t (0〜1) で混ぜる。色は #rrggbb */
export function mixColors(from: string, to: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const channel = (offset: number) => {
    const a = parseInt(from.slice(offset, offset + 2), 16);
    const b = parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(a + (b - a) * k);
  };
  return `rgb(${channel(1)}, ${channel(3)}, ${channel(5)})`;
}

export function strokePath(
  ctx: CanvasRenderingContext2D,
  points: readonly Vec2[],
  color: string,
  lineWidth: number
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
}

export function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 2
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3) return;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = Math.min(10, len * 0.45);

  ctx.save();
  // 線は矢じりの手前で止め、先端がにじまないようにする
  strokePath(
    ctx,
    [
      { x: x1, y: y1 },
      { x: x2 - head * 0.7 * Math.cos(angle), y: y2 - head * 0.7 * Math.sin(angle) },
    ],
    color,
    lineWidth
  );
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  for (const side of [-1, 1]) {
    const a = angle + side * 0.42;
    ctx.lineTo(x2 - head * Math.cos(a), y2 - head * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 点の間隔 (px) と、斜線の長さ (px) */
const HATCH_SPACING = 9;
const HATCH_LENGTH = 9;

/**
 * 動かない面を表す斜線を、線の片側に描く。
 * 線のいちばん低い所で下側になる側を裏とみなし、垂直な線では画面の外側に描く。
 */
export function drawSurfaceHatch(
  ctx: CanvasRenderingContext2D,
  points: readonly Vec2[],
  color: string,
  centerX: number
): void {
  let side = 0;
  let lowest = -Infinity;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const dx = b.x - a.x;
    const midY = (a.y + b.y) / 2;
    const steep = Math.abs(dx) < 0.05 * Math.hypot(dx, b.y - a.y);
    if (steep || midY <= lowest) continue;
    lowest = midY;
    side = Math.sign(dx);
  }
  if (side === 0) {
    const [a, b] = [points[0], points[points.length - 1]];
    const outward = (a.x + b.x) / 2 >= centerX ? 1 : -1;
    side = -outward * Math.sign(b.y - a.y || 1);
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  let carried = HATCH_SPACING / 2;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-6) continue;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    // 裏向きの法線と、線を戻る向きを足した斜め 45°
    const hx = (-uy * side - ux * side) * Math.SQRT1_2 * HATCH_LENGTH;
    const hy = (ux * side - uy * side) * Math.SQRT1_2 * HATCH_LENGTH;
    let d = carried;
    for (; d < len; d += HATCH_SPACING) {
      const x = a.x + ux * d;
      const y = a.y + uy * d;
      ctx.moveTo(x, y);
      ctx.lineTo(x + hx, y + hy);
    }
    carried = d - len;
  }
  ctx.stroke();
}

/** 図形の内側を斜線で塗る */
export function hatchShape(
  ctx: CanvasRenderingContext2D,
  shape: Path2D,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  color: string
): void {
  const { canvas } = ctx;
  const minX = Math.max(bounds.minX, -10);
  const maxX = Math.min(bounds.maxX, canvas.width + 10);
  const minY = Math.max(bounds.minY, -10);
  const maxY = Math.min(bounds.maxY, canvas.height + 10);
  if (minX >= maxX || minY >= maxY) return;

  ctx.save();
  ctx.clip(shape);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  // x + y が一定の線を等間隔に引く。位置は図形に固定する
  const spacing = 10;
  const origin = bounds.minX + bounds.minY;
  const first = origin + Math.ceil((minX + minY - origin) / spacing) * spacing;
  for (let c = first; c < maxX + maxY; c += spacing) {
    ctx.moveTo(c - maxY, maxY);
    ctx.lineTo(c - minY, minY);
  }
  ctx.stroke();
  ctx.restore();
}

/** 線と重なっても読めるように、紙の色で縁取った文字 */
export function drawHaloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number
): void {
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PAPER;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}
