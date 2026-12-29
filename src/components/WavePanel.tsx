import { measuredAmplitude, measuredFrequency, recordOf, waveTankState } from '../engine/waveTanks';
import { resonances } from '../engine/waves';
import type { WaveLine, WaveTank, WorldState } from '../engine/types';
import { INK_SOFT } from '../renderer/sketch';
import { niceStep } from './axis';
import { Section } from './ui';

const WIDTH = 308;
const HEIGHT = 92;
const LEFT = 42;
const RIGHT = 8;
const TOP = 6;
const BOTTOM = 16;
const GRID = '#d3e4e4';
/** 横軸の長さ (s) */
const SPAN = 6;

const num = (v: number, digits = 3) => String(Number(v.toPrecision(digits)));

/** 解析パネルのうち、波。弦と気柱は共鳴する振動数、水面は観測点の揺れ */
export function WavePanel({ world }: { world: WorldState }) {
  const { waveLines, waveTanks } = world;
  return (
    <>
      {waveLines.length > 0 && (
        <Section title="弦と気柱の波">
          {waveLines.map((line, i) => (
            <LineTable
              key={line.id}
              line={line}
              name={`${line.kind === 'pipe' ? '気柱' : '弦'} ${i + 1}`}
              isAlone={waveLines.length === 1}
            />
          ))}
          <p className="text-[11px] leading-relaxed text-ink-soft">
            この振動数で端を揺らし続けると、行き来する波が強め合って、大きな定常波になります。
          </p>
        </Section>
      )}
      {waveTanks.map((tank, i) => (
        <Section key={tank.id} title={waveTanks.length > 1 ? `水面 ${i + 1} の波` : '水面の波'}>
          <TankReport world={world} tank={tank} />
        </Section>
      ))}
    </>
  );
}

function Row({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-rule py-1">
      <dt>{label}</dt>
      <dd className="text-right">
        {value} {unit && <span className="text-[11px] text-ink-soft">{unit}</span>}
      </dd>
    </div>
  );
}

function LineTable({ line, name, isAlone }: { line: WaveLine; name: string; isAlone: boolean }) {
  const frequencies = resonances(line, 4);
  const { source } = line;
  return (
    <div>
      {!isAlone && <h3 className="font-bold">{name}</h3>}
      <dl>
        <Row label="波の速さ v" value={num(line.speed)} unit="m/s" />
        {line.joint && <Row label="境目の右側での速さ" value={num(line.joint.speed)} unit="m/s" />}
        {source && source.frequency > 0 && (
          <>
            <Row label="波源の振動数 f" value={num(source.frequency)} unit="Hz" />
            <Row label="波長 λ = v/f" value={num(line.speed / source.frequency)} unit="m" />
          </>
        )}
        {frequencies.length > 0 && (
          <Row label="共鳴する振動数" value={frequencies.map((f) => num(f)).join('、')} unit="Hz" />
        )}
      </dl>
    </div>
  );
}

function TankReport({ world, tank }: { world: WorldState; tank: WaveTank }) {
  const state = waveTankState(world, tank);
  const active = tank.sources.filter((s) => s.frequency > 0);
  const [first, second] = active;
  const hasOneFrequency = active.length > 0 && active.every((s) => s.frequency === first.frequency);
  // 経路差で強め合いを判断できるのは、止まった 2 つの点の波源が、同じ波長の波を出すとき
  const isPair =
    active.length === 2 &&
    hasOneFrequency &&
    tank.regions.length === 0 &&
    active.every((s) => s.kind === 'point' && s.vx === 0 && s.vy === 0);
  const wavelength = first ? tank.speed / first.frequency : 0;
  return (
    <>
      <dl>
        <Row label="波の速さ v" value={num(tank.speed)} unit="m/s" />
        {hasOneFrequency && (
          <>
            <Row label="波源の振動数 f" value={num(first.frequency)} unit="Hz" />
            <Row label="波長 λ = v/f" value={num(wavelength)} unit="m" />
          </>
        )}
      </dl>
      {tank.observers.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-ink-soft">
          「観測点」を水面に置くと、その場所の揺れと振動数が出ます。
        </p>
      ) : (
        <>
          {tank.observers.map((o, i) => {
            const record = recordOf(state, o);
            const frequency = measuredFrequency(record);
            const difference =
              isPair &&
              Math.abs(
                Math.hypot(o.x - first.x, o.y - first.y) - Math.hypot(o.x - second.x, o.y - second.y)
              ) / wavelength;
            return (
              <div key={o.id}>
                <h3 className="mb-1 flex items-center gap-1.5 font-bold">
                  <span className="inline-block h-[3px] w-4" style={{ backgroundColor: o.color }} />
                  観測点 {i + 1}
                </h3>
                <HeightChart
                  times={record?.times ?? []}
                  values={record?.values ?? []}
                  now={state.time}
                  color={o.color}
                  name={`観測点 ${i + 1}`}
                />
                <dl>
                  <Row
                    label="測った振動数"
                    value={frequency === null ? '—' : frequency.toFixed(2)}
                    unit="Hz"
                  />
                  <Row label="いちばん大きい揺れ" value={(100 * measuredAmplitude(record)).toFixed(1)} unit="cm" />
                  {difference !== false && (
                    <Row label="波源までの距離の差" value={difference.toFixed(2)} unit="波長分" />
                  )}
                </dl>
              </div>
            );
          })}
          <p className="text-[11px] leading-relaxed text-ink-soft">
            縦が水面の高さ (cm)、横が時刻。直近 {SPAN} 秒の記録です。
            {isPair &&
              '2 つの波源が同じ拍子で揺れるとき、距離の差が波長の整数倍なら強め合い、半波長ずれると打ち消し合います。'}
          </p>
        </>
      )}
    </>
  );
}

/** 描く点の数の上限 */
const MAX_POINTS = 400;

function HeightChart({
  times,
  values,
  now,
  color,
  name,
}: {
  times: readonly number[];
  values: readonly number[];
  now: number;
  color: string;
  name: string;
}) {
  if (times.length < 2) {
    return (
      <p className="bg-paper px-3 py-6 text-center text-[11px] text-ink-soft">再生すると、揺れが出ます</p>
    );
  }
  const largest = 100 * values.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const step = niceStep(Math.max(largest, 0.1), 1);
  const top = Math.max(step, Math.ceil(largest / step) * step);
  const start = Math.max(0, now - SPAN);
  const toX = (t: number) => LEFT + ((t - start) / SPAN) * (WIDTH - LEFT - RIGHT);
  const toY = (v: number) => TOP + ((top - v) / (2 * top)) * (HEIGHT - TOP - BOTTOM);
  const skip = Math.ceil(times.length / MAX_POINTS);
  const points = times.flatMap((t, i) =>
    i % skip === 0 ? [`${toX(t).toFixed(1)},${toY(100 * values[i]).toFixed(1)}`] : []
  );
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${name} の水面の高さの時間変化。最大 ${largest.toFixed(1)} cm`}
      className="block w-full bg-paper"
    >
      {[top, 0, -top].map((v) => (
        <g key={v}>
          <line x1={LEFT} x2={WIDTH - RIGHT} y1={toY(v)} y2={toY(v)} stroke={GRID} />
          <text x={LEFT - 5} y={toY(v) + 3.5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
            {num(v).replace('-', '−')}
          </text>
        </g>
      ))}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
        points={points.join(' ')}
      />
      <text x={LEFT} y={HEIGHT - 4} fontSize="10" fill={INK_SOFT}>
        {start.toFixed(1)} s
      </text>
      <text x={WIDTH - RIGHT} y={HEIGHT - 4} fontSize="10" textAnchor="end" fill={INK_SOFT}>
        {(start + SPAN).toFixed(1)} s
      </text>
    </svg>
  );
}
