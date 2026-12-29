import { bodyHeatCapacity, heatGained } from '../engine/heat';
import type { HeatSample } from '../engine/heatMonitor';
import type { RigidBody, WorldState } from '../engine/types';
import { INK_SOFT } from '../renderer/sketch';
import { niceStep } from './axis';
import { Section } from './ui';

const WIDTH = 308;
const HEIGHT = 140;
const LEFT = 42;
const RIGHT = 28;
const TOP = 8;
const BOTTOM = 18;
const GRID = '#d3e4e4';

const formatJoule = (v: number) => (Math.abs(v) < 0.05 ? '0.0' : v.toFixed(1).replace('-', '−'));

/** 解析パネルのうち、物体の温度の変化と、受け取った熱 */
export function HeatPanel({ world, samples }: { world: WorldState; samples: readonly HeatSample[] }) {
  const bodies = world.bodies.filter((b) => b.heat);
  if (bodies.length === 0) return null;
  return (
    <Section title="物体の温度と熱">
      <TemperatureChart bodies={bodies} samples={samples} />
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-[11px] text-ink-soft">
              <th className="py-1 text-left font-normal">物体</th>
              <th className="py-1 text-right font-normal">温度 (K)</th>
              <th className="py-1 text-right font-normal">熱容量 (J/K)</th>
              <th className="py-1 text-right font-normal">摩擦の熱 (J)</th>
              <th className="py-1 text-right font-normal">合計 Q (J)</th>
            </tr>
          </thead>
          <tbody>
            {bodies.map((b) => (
              <tr key={b.id} className="border-t border-rule">
                <th scope="row" className="py-1 text-left font-normal whitespace-nowrap">
                  <span className="mr-1.5 inline-block h-[3px] w-3 align-middle" style={{ backgroundColor: b.color }} />
                  B{b.label}
                </th>
                <td className="py-1 text-right">{b.heat!.temperature.toFixed(3)}</td>
                <td className="py-1 text-right">
                  {b.heat!.isReservoir ? '—' : Number(bodyHeatCapacity(b).toPrecision(4))}
                </td>
                <td className="py-1 text-right">{formatJoule(b.heat!.contactHeat)}</td>
                <td className="py-1 text-right">{formatJoule(heatGained(b.heat!))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-ink-soft">
        合計 Q は、始めから受け取った熱の差し引きです。摩擦や衝突の熱と、ほかから伝わった熱を合わせて、Q = mcΔT になります。
      </p>
    </Section>
  );
}

/** 横軸が時刻、縦軸が温度のグラフ。温度の範囲は、0 K からではなく、記録に合わせる */
function TemperatureChart({
  bodies,
  samples,
}: {
  bodies: readonly RigidBody[];
  samples: readonly HeatSample[];
}) {
  if (samples.length < 2) {
    return (
      <p className="bg-paper px-3 py-8 text-center text-[11px] text-ink-soft">
        再生すると、温度の変化が出ます
      </p>
    );
  }
  const lines = bodies.map((b) => ({
    body: b,
    points: samples.flatMap(({ t, temperatures }) =>
      temperatures[b.id] === undefined ? [] : [{ t, value: temperatures[b.id] }]
    ),
  }));
  const values = lines.flatMap((l) => l.points.map((p) => p.value));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const step = niceStep(Math.max(high - low, 0.02) * 1.05, 4);
  const bottom = Math.floor(low / step) * step;
  const top = Math.max(bottom + step, Math.ceil(high / step) * step);
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const start = samples[0].t;
  const end = samples[samples.length - 1].t;
  const toX = (t: number) => LEFT + ((t - start) / Math.max(end - start, 1e-6)) * (WIDTH - LEFT - RIGHT);
  const toY = (v: number) => TOP + ((top - v) / (top - bottom)) * (HEIGHT - TOP - BOTTOM);
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);

  // 線の右端に名前を書く。重なるときは、下へずらす
  const labels = lines
    .filter((l) => l.points.length > 0)
    .map((l) => ({ body: l.body, y: toY(l.points[l.points.length - 1].value) + 3.5 }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 11);
  const overflow = Math.max(0, (labels.at(-1)?.y ?? 0) - (HEIGHT - BOTTOM + 4));

  return (
    <>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`温度の時間変化。いまは ${bodies.map((b) => `B${b.label} が ${b.heat!.temperature.toFixed(1)} K`).join('、')}`}
        className="block w-full bg-paper"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={toY(v)} y2={toY(v)} stroke={GRID} />
            <text x={LEFT - 5} y={toY(v) + 3.5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
              {v.toFixed(digits)}
            </text>
          </g>
        ))}
        {lines.map(({ body, points }) => (
          <polyline
            key={body.id}
            fill="none"
            stroke={body.color}
            strokeWidth="2"
            strokeLinejoin="round"
            points={points.map((p) => `${toX(p.t).toFixed(1)},${toY(p.value).toFixed(1)}`).join(' ')}
          />
        ))}
        {labels.map(({ body, y }) => (
          <text key={body.id} x={WIDTH - RIGHT + 4} y={y - overflow} fontSize="10" fill={body.color}>
            B{body.label}
          </text>
        ))}
        <text x={LEFT} y={HEIGHT - 5} fontSize="10" fill={INK_SOFT}>
          {start.toFixed(1)} s
        </text>
        <text x={WIDTH - RIGHT} y={HEIGHT - 5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
          {end.toFixed(1)} s
        </text>
      </svg>
      <p className="text-[11px] text-ink-soft">縦が温度 (K)、横が時刻</p>
    </>
  );
}
