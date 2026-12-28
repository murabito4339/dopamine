import { useState, type PointerEvent, type ReactNode } from 'react';
import type { GasSample, SpeedBin } from '../engine/gasMonitor';
import { INKS } from '../engine/palette';
import { INK, INK_SOFT } from '../renderer/sketch';
import { niceStep } from './axis';

const WIDTH = 308;
const LEFT = 36;
const RIGHT = 6;
const TOP = 8;
const BOTTOM = 18;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const GRID = '#d3e4e4';
const AXIS = '#6fa3a3';

/** 測った値と、理論から求めた値の色。下のグラフでもそろえる */
const MEASURED = INKS.blue;
const THEORY = INK;

/** 縦の目盛りと軸。値は 0 から top まで */
function Frame({
  height,
  top,
  format,
  children,
}: {
  height: number;
  top: number;
  format: (v: number) => string;
  children: ReactNode;
}) {
  const plotHeight = height - TOP - BOTTOM;
  return (
    <>
      {[0, 0.5, 1].map((f) => {
        const y = TOP + (1 - f) * plotHeight;
        return (
          <g key={f}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={y} y2={y} stroke={f === 0 ? AXIS : GRID} />
            <text x={LEFT - 5} y={y + 3.5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
              {format(f * top)}
            </text>
          </g>
        );
      })}
      {children}
    </>
  );
}

export function Legend({ theory }: { theory: string }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-soft">
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: MEASURED }} />
        測った値
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-0.5 w-4" style={{ backgroundColor: THEORY }} />
        {theory}
      </li>
    </ul>
  );
}

/** ポインターの横の位置を、グラフの中の割合 (0–1) にする */
function plotFraction(e: PointerEvent<SVGSVGElement>): number {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
  return Math.max(0, Math.min(1, (x - LEFT) / PLOT_WIDTH));
}

const percent = (v: number) => `${(v * 100).toFixed(1)}%`;

/** 速さの分布。棒が実際の割合、線がマクスウェル分布 */
export function SpeedChart({ bins }: { bins: SpeedBin[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const height = 150;
  if (bins.length === 0) {
    return <p className="bg-paper px-3 py-8 text-center text-[11px] text-ink-soft">動いている粒子がありません</p>;
  }
  const peak = Math.max(...bins.flatMap((b) => [b.measured, b.expected]));
  const top = [0.2, 0.3, 0.4, 0.6, 1].find((v) => v >= peak) ?? 1;
  const plotHeight = height - TOP - BOTTOM;
  const slot = PLOT_WIDTH / bins.length;
  const toY = (v: number) => TOP + (1 - v / top) * plotHeight;
  const maxSpeed = bins[bins.length - 1].to;
  const step = niceStep(maxSpeed, 5);
  const ticks = Array.from({ length: Math.floor(maxSpeed / step + 1e-9) + 1 }, (_, i) => i * step);
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const pointed = hover === null ? null : bins[hover];

  return (
    <div className="space-y-1.5">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label="速さの分布"
        className="block w-full touch-pan-y bg-paper"
        onPointerMove={(e) => setHover(Math.min(bins.length - 1, Math.floor(plotFraction(e) * bins.length)))}
        onPointerLeave={() => setHover(null)}
      >
        <Frame height={height} top={top} format={(v) => `${Math.round(v * 100)}%`}>
          {bins.map((b, i) => (
            <rect
              key={i}
              x={LEFT + i * slot + 1}
              width={slot - 2}
              y={toY(b.measured)}
              height={toY(0) - toY(b.measured)}
              fill={MEASURED}
              opacity={hover === null || hover === i ? 1 : 0.55}
            />
          ))}
          <polyline
            fill="none"
            stroke={THEORY}
            strokeWidth="2"
            strokeLinejoin="round"
            points={bins.map((b, i) => `${LEFT + (i + 0.5) * slot},${toY(b.expected)}`).join(' ')}
          />
          {ticks.map((v) => (
            <text
              key={v}
              x={LEFT + (v / maxSpeed) * PLOT_WIDTH}
              y={height - 5}
              fontSize="10"
              textAnchor="middle"
              fill={INK_SOFT}
            >
              {v.toFixed(digits)}
            </text>
          ))}
        </Frame>
      </svg>
      <p className="text-[11px] text-ink-soft">
        {pointed
          ? `速さ ${pointed.from.toFixed(2)}〜${pointed.to.toFixed(2)} m/s: 測った値 ${percent(pointed.measured)}、理論 ${percent(pointed.expected)}`
          : '横が速さ (m/s)、縦が粒子の割合'}
      </p>
    </div>
  );
}

/** 圧力は壁に当たった回数で揺れるので、この個数の記録で平均する */
const SMOOTHING = 10;

function smooth(values: number[], size: number): number[] {
  let sum = 0;
  return values.map((v, i) => {
    sum += v - (i >= size ? values[i - size] : 0);
    return sum / Math.min(i + 1, size);
  });
}

/** 温度か圧力の時間変化。圧力には、理想気体の値も重ねる */
export function GasTimeChart({
  samples,
  quantity,
}: {
  samples: readonly GasSample[];
  quantity: 'kT' | 'pressure';
}) {
  const [hover, setHover] = useState<number | null>(null);
  const height = 96;
  const [name, unit] = quantity === 'kT' ? ['温度 kT', 'J'] : ['圧力 P', 'N/m'];
  if (samples.length < 2) {
    return (
      <p className="bg-paper px-3 py-8 text-center text-[11px] text-ink-soft">
        再生すると、{name}の変化が出ます
      </p>
    );
  }
  const measured = smooth(samples.map((s) => s[quantity]), quantity === 'kT' ? 1 : SMOOTHING);
  const theory = quantity === 'pressure' ? samples.map((s) => s.idealPressure) : null;
  const peak = Math.max(...measured, ...(theory ?? []), 1e-6) * 1.1;
  const step = niceStep(peak, 2);
  const top = Math.ceil(peak / step) * step;
  const digits = Math.max(0, 1 - Math.floor(Math.log10(top / 2) + 1e-9));
  const last = samples.length - 1;
  const toX = (i: number) => LEFT + (i / last) * PLOT_WIDTH;
  const toY = (v: number) => TOP + (1 - v / top) * (height - TOP - BOTTOM);
  const line = (values: number[]) =>
    values.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  // 粒子を減らしたり最初に戻したりすると記録が縮むので、範囲に収める
  const timeDigits = samples[last].t - samples[0].t < 10 ? 1 : 0;
  const at = hover === null ? last : Math.min(last, Math.round(hover * last));

  return (
    <div className="space-y-1">
      <p className="flex flex-wrap justify-between gap-x-3 text-[11px]">
        <b>
          {name} ({unit})
        </b>
        <span className="text-ink-soft">
          {hover === null ? 'いま' : `t = ${samples[at].t.toFixed(1)} s`}: {measured[at].toFixed(2)}
          {theory && `、理想気体 ${theory[at].toFixed(2)}`}
        </span>
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={`${name}の時間変化`}
        className="block w-full touch-pan-y bg-paper"
        onPointerMove={(e) => setHover(plotFraction(e))}
        onPointerLeave={() => setHover(null)}
      >
        <Frame height={height} top={top} format={(v) => v.toFixed(digits)}>
          <polyline fill="none" stroke={MEASURED} strokeWidth="2" strokeLinejoin="round" points={line(measured)} />
          {theory && <polyline fill="none" stroke={THEORY} strokeWidth="1.5" points={line(theory)} />}
          {hover !== null && (
            <line x1={toX(at)} x2={toX(at)} y1={TOP} y2={height - BOTTOM} stroke={INK_SOFT} />
          )}
          <text x={LEFT} y={height - 5} fontSize="10" fill={INK_SOFT}>
            {samples[0].t.toFixed(timeDigits)} s
          </text>
          <text x={WIDTH - RIGHT} y={height - 5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
            {samples[last].t.toFixed(timeDigits)} s
          </text>
        </Frame>
      </svg>
    </div>
  );
}
