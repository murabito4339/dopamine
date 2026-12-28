import { useEffect, useRef } from 'react';
import type { PhaseAxis } from '../engine/phaseSpace';
import type { StateHistory } from '../engine/stateHistory';
import { INK, INK_SOFT, LABEL_FONT, mixColors, PAPER } from '../renderer/sketch';

const HEIGHT = 230;
const MARGIN = { left: 38, right: 18, top: 20, bottom: 30 };
const GRID = '#d3e4e4';
const ZERO_LINE = '#6fa3a3';
const OLD_LINE = '#c3cccc';
/** 線の濃さを何段階に分けるか。新しいほど濃い */
const SHADES = 8;

/** 1・2・5 × 10^n の、きりのよい目盛りの間隔 */
function niceStep(span: number, count: number): number {
  const raw = span / count;
  const base = 10 ** Math.floor(Math.log10(raw));
  return base * ([1, 2, 5].find((m) => m * base >= raw) ?? 10);
}

interface Range {
  min: number;
  max: number;
  step: number;
}

/** 目盛りの切りのよい所まで広げた範囲。端がちょうど 0 なら、そこで止める */
function fitRange(min: number, max: number): Range {
  const pad = Math.max((max - min) * 0.05, 0.05);
  const step = niceStep(max - min + 2 * pad, 4);
  return {
    min: min === 0 ? 0 : Math.floor((min - pad) / step) * step,
    max: max === 0 ? 0 : Math.ceil((max + pad) / step) * step,
    step,
  };
}

/** 位相空間のグラフ。横軸に座標、縦軸にその変化の速さをとる */
export function PhasePlot({
  history,
  axis,
  subjectId,
  color,
}: {
  history: StateHistory;
  axis: PhaseAxis;
  subjectId: string;
  color: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLParagraphElement>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const axisRef = useRef(axis);
  axisRef.current = axis;

  useEffect(() => {
    let rafId = 0;
    let drawnKey = '';
    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      const readout = readoutRef.current;
      if (!canvas || !readout) return;
      const pointer = pointerRef.current;
      const width = canvas.clientWidth;
      const key = [history.version, width, axisRef.current.id, pointer?.x, pointer?.y].join();
      if (key === drawnKey || width === 0) return;
      drawnKey = key;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const hasSubject = history.has(subjectId);
      readout.textContent = drawPlot(ctx, width, hasSubject ? history : null, axisRef.current, color, pointer);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [history, subjectId, color]);

  return (
    <div className="space-y-1.5">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`位相空間のグラフ。横軸 ${axis.qLabel}、縦軸 ${axis.rateLabel}`}
        className="block w-full bg-paper"
        style={{ height: HEIGHT }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        }}
        onPointerLeave={() => {
          pointerRef.current = null;
        }}
      />
      <p ref={readoutRef} className="text-[11px] text-ink-soft" />
    </div>
  );
}

/** グラフを描き、読み取り欄に出す文を返す */
function drawPlot(
  ctx: CanvasRenderingContext2D,
  width: number,
  history: StateHistory | null,
  axis: PhaseAxis,
  color: string,
  pointer: { x: number; y: number } | null
): string {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, HEIGHT);
  ctx.font = LABEL_FONT;
  const n = history?.length ?? 0;
  if (!history || n < 2) {
    ctx.fillStyle = INK_SOFT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('再生すると、軌道が出ます', width / 2, HEIGHT / 2);
    return '';
  }

  const points = Array.from({ length: n }, (_, i) => axis.read(history, i));
  let [qMin, qMax, vMin, vMax] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [q, v] of points) {
    qMin = Math.min(qMin, q);
    qMax = Math.max(qMax, q);
    vMin = Math.min(vMin, v);
    vMax = Math.max(vMax, v);
  }
  const isFullTurn = axis.isAngle && qMax - qMin > 5.5;
  const qRange = isFullTurn
    ? { min: -Math.PI, max: Math.PI, step: Math.PI / 2 }
    : fitRange(qMin, qMax);
  const isStill = vMin === 0 && vMax === 0;
  const vRange = isStill ? fitRange(-0.1, 0.1) : fitRange(Math.min(vMin, 0), Math.max(vMax, 0));

  const plotW = width - MARGIN.left - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const toX = (q: number) => MARGIN.left + ((q - qRange.min) / (qRange.max - qRange.min)) * plotW;
  const toY = (v: number) => MARGIN.top + (1 - (v - vRange.min) / (vRange.max - vRange.min)) * plotH;

  // 目盛り
  const drawTicks = (range: Range, isX: boolean) => {
    const count = Math.round((range.max - range.min) / range.step);
    const digits = Math.max(0, -Math.floor(Math.log10(range.step) + 1e-9));
    for (let i = 0; i <= count; i++) {
      const value = range.min + i * range.step;
      const isZero = Math.abs(value) < range.step * 1e-6;
      const at = Math.round(isX ? toX(value) : toY(value)) + 0.5;
      ctx.strokeStyle = isZero ? ZERO_LINE : GRID;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(isX ? at : MARGIN.left, isX ? MARGIN.top : at);
      ctx.lineTo(isX ? at : width - MARGIN.right, isX ? HEIGHT - MARGIN.bottom : at);
      ctx.stroke();
      const text =
        isX && isFullTurn
          ? ['−π', '−π/2', '0', 'π/2', 'π'][i]
          : (isZero ? 0 : value).toFixed(digits).replace('-', '−');
      ctx.fillStyle = INK_SOFT;
      ctx.textAlign = isX ? 'center' : 'right';
      ctx.textBaseline = isX ? 'top' : 'middle';
      ctx.fillText(text, isX ? at : MARGIN.left - 5, isX ? HEIGHT - MARGIN.bottom + 4 : at);
    }
  };
  drawTicks(qRange, true);
  drawTicks(vRange, false);
  ctx.fillStyle = INK;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(axis.rateLabel, 4, 3);
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  ctx.fillText(axis.qLabel, width - MARGIN.right, HEIGHT - 2);

  // 軌道。古い部分ほど薄い
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  for (let shade = 0; shade < SHADES; shade++) {
    const from = Math.floor((shade * n) / SHADES);
    const to = Math.floor(((shade + 1) * n) / SHADES);
    ctx.strokeStyle = mixColors(OLD_LINE, INK, (shade + 1) / SHADES);
    ctx.beginPath();
    for (let i = Math.max(from - 1, 0); i < to; i++) {
      const [q, v] = points[i];
      const crossesEdge = axis.isAngle && i > 0 && Math.abs(q - points[i - 1][0]) > Math.PI;
      if (i <= from - 1 || i === 0 || crossesEdge || history.startsNewLine(i)) {
        ctx.moveTo(toX(q), toY(v));
      } else {
        ctx.lineTo(toX(q), toY(v));
      }
    }
    ctx.stroke();
  }

  // いまの点。グラフを指しているときは、いちばん近い点も示す
  const dot = ([q, v]: readonly [number, number], fill: string) => {
    ctx.beginPath();
    ctx.arc(toX(q), toY(v), 5, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  dot(points[n - 1], color);
  let shown = points[n - 1];
  if (pointer) {
    let best = Infinity;
    for (const pt of points) {
      const d = Math.hypot(toX(pt[0]) - pointer.x, toY(pt[1]) - pointer.y);
      if (d < best) {
        best = d;
        shown = pt;
      }
    }
    dot(shown, INK);
  }
  const text = (label: string, value: number) =>
    label.replace(/\((.+)\)/, `= ${value.toFixed(2).replace('-', '−')} $1`);
  return `${pointer ? '指した点' : 'いま'}: ${text(axis.qLabel, shown[0])}、${text(axis.rateLabel, shown[1])}`;
}
