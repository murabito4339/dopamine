import { electricPhase } from '../engine/fields';
import type { FieldRegion, WorldState } from '../engine/types';
import { rotate, worldToScreen, type Camera } from './camera';
import { FIELD_COLORS } from './fieldLines';
import { drawArrow, drawHaloText, INK, LABEL_FONT, PAPER } from './sketch';

/** 記号の間隔 (px) */
const SPACING = 44;

/** 区切った電場・磁場。輪郭の中に、場の向きの記号を並べる */
export function drawFieldRegions(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  selectedId: string | null | undefined,
  cam: Camera,
  width: number,
  height: number
): void {
  for (const region of world.fieldRegions) {
    drawRegion(ctx, region, world.time, region.id === selectedId, cam, width, height);
  }
}

function drawRegion(
  ctx: CanvasRenderingContext2D,
  region: FieldRegion,
  time: number,
  selected: boolean,
  cam: Camera,
  width: number,
  height: number
): void {
  const { shape } = region;
  const [halfW, halfH] =
    shape.kind === 'rect' ? [shape.width / 2, shape.height / 2] : [shape.radius, shape.radius];
  const at = (x: number, y: number) =>
    worldToScreen(region.x + x, region.y + y, cam, width, height);

  const outline = new Path2D();
  if (shape.kind === 'circle') {
    const c = at(0, 0);
    outline.arc(c.x, c.y, shape.radius * cam.pixelsPerMeter, 0, Math.PI * 2);
  } else {
    for (const [x, y] of [
      [-halfW, -halfH],
      [halfW, -halfH],
      [halfW, halfH],
      [-halfW, halfH],
    ]) {
      const p = at(x, y);
      outline.lineTo(p.x, p.y);
    }
    outline.closePath();
  }

  const hasMagnetic = region.magnetic !== 0;
  const phase = electricPhase(region, time);
  const strength = Math.hypot(region.electricX, region.electricY);
  const color = hasMagnetic || strength === 0 ? FIELD_COLORS.magnetic : FIELD_COLORS.electric;

  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.06;
  ctx.fill(outline);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = selected ? INK : color;
  ctx.lineWidth = selected ? 2.4 : 1.3;
  ctx.stroke(outline);

  ctx.save();
  ctx.clip(outline);
  ctx.globalAlpha = 0.6;
  // 端の記号が欠けないように、範囲の中に収まる数だけ並べる
  const columns = Math.max(1, Math.round((2 * halfW * cam.pixelsPerMeter) / SPACING));
  const rows = Math.max(1, Math.round((2 * halfH * cam.pixelsPerMeter) / SPACING));
  // 画面の外まで広い範囲では、見える分だけ描けばよい
  if (columns * rows < 20000) {
    const e = rotate(region.electricX, region.electricY, cam.rotation ?? 0);
    const length = strength > 0 ? Math.min(30, 14 + strength * 2) * phase : 0;
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const p = at(
          ((i + 0.5) / columns - 0.5) * 2 * halfW,
          ((j + 0.5) / rows - 0.5) * 2 * halfH
        );
        if (p.x < -20 || p.y < -20 || p.x > width + 20 || p.y > height + 20) continue;
        if (hasMagnetic) drawFieldMark(ctx, p.x, p.y, region.magnetic > 0, FIELD_COLORS.magnetic);
        if (strength > 0) {
          const ux = (e.x / strength) * length * 0.5;
          const uy = (-e.y / strength) * length * 0.5;
          drawArrow(ctx, p.x - ux, p.y - uy, p.x + ux, p.y + uy, FIELD_COLORS.electric, 1.3);
        }
      }
    }
  }
  ctx.restore();

  const label = [
    hasMagnetic && `B = ${Math.abs(region.magnetic).toFixed(1)} T`,
    strength > 0 &&
      `E = ${strength.toFixed(1)} V/m${region.electricFrequency ? `・${Number(region.electricFrequency.toFixed(2))} Hz` : ''}`,
  ]
    .filter(Boolean)
    .join('　');
  const top = at(0, halfH);
  ctx.font = LABEL_FONT;
  ctx.fillStyle = selected ? INK : color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  // 上の端が画面の外なら、見える所に書く
  drawHaloText(ctx, label || '場なし', top.x, Math.max(top.y - 5, 34));
  ctx.restore();
}

/** 紙面に垂直な向きの記号。手前向きは ⊙、奥向きは ⊗ */
export function drawFieldMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isOutward: boolean,
  color: string,
  r = 6
): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  if (isOutward) {
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const arm = r * Math.SQRT1_2;
    ctx.moveTo(x - arm, y - arm);
    ctx.lineTo(x + arm, y + arm);
    ctx.moveTo(x + arm, y - arm);
    ctx.lineTo(x - arm, y + arm);
    ctx.stroke();
  }
}

/** 紙面に垂直な導線。白い円の中に電流の向きを描く */
export function drawWireMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  current: number,
  color: string
): void {
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (current === 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else drawFieldMark(ctx, x, y, current > 0, color, r);
}
