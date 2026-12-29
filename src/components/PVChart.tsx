import type { ChamberSample, GasLap } from '../engine/cylinderMonitor';
import { INKS } from '../engine/palette';
import { INK, INK_SOFT } from '../renderer/sketch';
import { niceStep } from './axis';

const WIDTH = 308;
const HEIGHT = 210;
const LEFT = 34;
const RIGHT = 10;
const TOP = 20;
const BOTTOM = 32;
const GRID = '#d3e4e4';
const AXIS = '#6fa3a3';
/** 線を描くのに使う点の数の上限 */
const MAX_POINTS = 500;

/** 画面での単位: 体積は 10⁻³ m³、圧力は 10⁵ Pa */
const toLiters = (volume: number) => volume * 1e3;
const toBars = (pressure: number) => pressure / 1e5;

interface State {
  volume: number;
  pressure: number;
}

/** 値がすべて入る目盛り。変化が大きければ 0 から、小さければその近くだけを拡大する */
function scaleFor(values: readonly number[]): { low: number; high: number; step: number } {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const isNarrow = max - min < 0.25 * max;
  const pad = Math.max((max - min) * 0.15, max * 0.02);
  const step = niceStep(isNarrow ? max - min + 2 * pad : max * 1.1, 4);
  return {
    low: isNarrow ? Math.max(0, Math.floor((min - pad) / step) * step) : 0,
    high: Math.ceil((max + (isNarrow ? pad : max * 0.08)) / step) * step,
    step,
  };
}

/** p–V 図。囲んだ面積が、1 周で外にした仕事になる */
export function PVChart({
  samples,
  lap,
  now,
  gamma,
  showCurves,
}: {
  samples: readonly ChamberSample[];
  lap: GasLap | null;
  now: State;
  gamma: number;
  showCurves: boolean;
}) {
  const stride = Math.max(1, Math.ceil(samples.length / MAX_POINTS));
  const path = samples.filter((_, i) => i % stride === 0 || i === samples.length - 1);
  const points: State[] = [...path, now];
  const x = scaleFor(points.map((s) => toLiters(s.volume)));
  const y = scaleFor(points.map((s) => toBars(s.pressure)));
  const toX = (v: number) => LEFT + ((v - x.low) / (x.high - x.low)) * (WIDTH - LEFT - RIGHT);
  const toY = (p: number) => TOP + ((y.high - p) / (y.high - y.low)) * (HEIGHT - TOP - BOTTOM);
  const line = (states: readonly State[]) =>
    states
      .map((s) => `${toX(toLiters(s.volume)).toFixed(1)},${toY(toBars(s.pressure)).toFixed(1)}`)
      .join(' ');

  const ticks = ({ low, high, step }: typeof x) =>
    Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
  const digits = (step: number) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const loop = lap ? path.filter((s) => s.t >= lap.from - 0.02 && s.t <= lap.to + 0.02) : [];

  /** いまの点を通る pV^k = 一定 の線 */
  const curve = (k: number): State[] =>
    Array.from({ length: 61 }, (_, i) => {
      const volume = Math.max(1e-6, (x.low + ((x.high - x.low) * i) / 60) / 1e3);
      return { volume, pressure: now.pressure * (now.volume / volume) ** k };
    }).filter((s) => toBars(s.pressure) <= y.high && toBars(s.pressure) >= y.low);
  const curves = showCurves && now.pressure > 0;

  return (
    <div className="space-y-1.5">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`p–V 図。いまは体積 ${toLiters(now.volume).toFixed(2)}×10⁻³ m³、圧力 ${toBars(now.pressure).toFixed(2)}×10⁵ Pa`}
        className="block w-full bg-paper"
      >
        {ticks(x).map((v) => (
          <g key={`x${v}`}>
            <line x1={toX(v)} x2={toX(v)} y1={TOP} y2={HEIGHT - BOTTOM} stroke={v === x.low ? AXIS : GRID} />
            <text x={toX(v)} y={HEIGHT - BOTTOM + 12} fontSize="10" textAnchor="middle" fill={INK_SOFT}>
              {v.toFixed(digits(x.step))}
            </text>
          </g>
        ))}
        {ticks(y).map((v) => (
          <g key={`y${v}`}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={toY(v)} y2={toY(v)} stroke={v === y.low ? AXIS : GRID} />
            <text x={LEFT - 5} y={toY(v) + 3.5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
              {v.toFixed(digits(y.step))}
            </text>
          </g>
        ))}
        <text x={4} y={11} fontSize="10" fill={INK_SOFT}>
          p (×10⁵ Pa)
        </text>
        <text x={WIDTH - RIGHT} y={HEIGHT - 5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
          V (×10⁻³ m³)
        </text>
        {loop.length > 2 && <polygon points={line(loop)} fill={INKS.blue} fillOpacity="0.12" />}
        {curves && (
          <>
            <polyline points={line(curve(1))} fill="none" stroke={INKS.ochre} strokeWidth="1.3" strokeDasharray="6 3" />
            <polyline points={line(curve(gamma))} fill="none" stroke={INKS.purple} strokeWidth="1.3" strokeDasharray="2 3" />
          </>
        )}
        <polyline points={line(points)} fill="none" stroke={INKS.blue} strokeWidth="2" strokeLinejoin="round" />
        <circle cx={toX(toLiters(now.volume))} cy={toY(toBars(now.pressure))} r="4" fill={INK} />
      </svg>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-soft">
        <Key color={INKS.blue}>たどった道すじ</Key>
        {curves && (
          <>
            <Key color={INKS.ochre} dash="6 3">
              等温線
            </Key>
            <Key color={INKS.purple} dash="2 3">
              断熱線
            </Key>
          </>
        )}
      </ul>
      {loop.length > 2 && (
        <p className="text-[11px] text-ink-soft">塗った面積が、直前の 1 周で外にした仕事です。</p>
      )}
    </div>
  );
}

function Key({ color, dash, children }: { color: string; dash?: string; children: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <svg width="18" height="4" aria-hidden>
        <line x1="0" x2="18" y1="2" y2="2" stroke={color} strokeWidth="2" strokeDasharray={dash} />
      </svg>
      {children}
    </li>
  );
}
