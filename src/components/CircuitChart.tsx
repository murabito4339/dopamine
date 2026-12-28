import { useState } from 'react';
import type { CircuitSample } from '../engine/circuitMonitor';
import { INKS } from '../engine/palette';
import type { Circuit } from '../engine/types';
import { formatReading } from '../renderer/circuits';
import { INK_SOFT } from '../renderer/sketch';
import { niceStep } from './axis';
import { Segmented } from './ui';

const WIDTH = 308;
const HEIGHT = 110;
const LEFT = 42;
const RIGHT = 6;
const TOP = 8;
const BOTTOM = 18;
const GRID = '#d3e4e4';
const AXIS = '#6fa3a3';

type Quantity = 'current' | 'emf' | 'capacitorVoltage';

const QUANTITIES: Record<Quantity, { label: string; unit: string }> = {
  current: { label: '電流', unit: 'A' },
  emf: { label: '起電力', unit: 'V' },
  capacitorVoltage: { label: 'Q/C', unit: 'V' },
};

/** 計器の読みの時間変化。正と負の両方に振れるので、0 を軸にする */
export function CircuitChart({
  samples,
  circuit,
}: {
  samples: readonly CircuitSample[];
  circuit: Circuit;
}) {
  const [chosen, setChosen] = useState<Quantity>('current');
  const available = (Object.keys(QUANTITIES) as Quantity[]).filter(
    (q) =>
      q === 'current' ||
      (q === 'emf' && circuit.conductors.length > 0) ||
      (q === 'capacitorVoltage' && circuit.capacitance !== undefined)
  );
  const quantity = available.includes(chosen) ? chosen : 'current';
  const { label, unit } = QUANTITIES[quantity];

  return (
    <div className="space-y-1.5">
      {available.length > 1 && (
        <Segmented
          options={available.map((q) => ({ value: q, label: QUANTITIES[q].label }))}
          value={quantity}
          onChange={setChosen}
        />
      )}
      <TimePlot
        times={samples.map((s) => s.t)}
        values={samples.map((s) => s[quantity])}
        name={label}
        unit={unit}
      />
    </div>
  );
}

/** 横軸が時刻のグラフ */
export function TimePlot({
  times,
  values,
  name,
  unit,
}: {
  times: readonly number[];
  values: readonly number[];
  name: string;
  unit: string;
}) {
  if (times.length < 2) {
    return (
      <p className="bg-paper px-3 py-8 text-center text-[11px] text-ink-soft">
        再生すると、{name}の変化が出ます
      </p>
    );
  }
  const label = `${name} (${unit})`;
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const step = niceStep(Math.max(high - low, 1e-3) * 1.05, 3);
  const top = Math.ceil((high * 1.02) / step) * step || (low === 0 ? step : 0);
  const bottom = Math.floor((low * 1.02) / step) * step;
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const start = times[0];
  const span = Math.max(times[times.length - 1] - start, 1e-6);
  const toX = (t: number) => LEFT + ((t - start) / span) * (WIDTH - LEFT - RIGHT);
  const toY = (v: number) => TOP + ((top - v) / (top - bottom)) * (HEIGHT - TOP - BOTTOM);
  const ticks = Array.from(
    { length: Math.round((top - bottom) / step) + 1 },
    (_, i) => bottom + i * step
  );

  return (
    <>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${label}の時間変化。いまは ${formatReading(values[values.length - 1])}`}
        className="block w-full bg-paper"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={toY(v)}
              y2={toY(v)}
              stroke={Math.abs(v) < step / 2 ? AXIS : GRID}
            />
            <text x={LEFT - 5} y={toY(v) + 3.5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
              {(Math.abs(v) < step / 2 ? 0 : v).toFixed(digits).replace('-', '−')}
            </text>
          </g>
        ))}
        <polyline
          fill="none"
          stroke={INKS.blue}
          strokeWidth="2"
          strokeLinejoin="round"
          points={times.map((t, i) => `${toX(t).toFixed(1)},${toY(values[i]).toFixed(1)}`).join(' ')}
        />
        <text x={LEFT} y={HEIGHT - 5} fontSize="10" fill={INK_SOFT}>
          {start.toFixed(1)} s
        </text>
        <text x={WIDTH - RIGHT} y={HEIGHT - 5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
          {(start + span).toFixed(1)} s
        </text>
      </svg>
      <p className="text-[11px] text-ink-soft">縦が{label}、横が時刻</p>
    </>
  );
}
