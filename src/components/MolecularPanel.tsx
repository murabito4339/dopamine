import {
  CUTOFF,
  hasMolecularForce,
  molecularForces,
  molecularPotential,
  nearestMolecule,
  REST_DISTANCE,
} from '../engine/molecules';
import { INKS } from '../engine/palette';
import type { WorldState } from '../engine/types';
import { INK, INK_SOFT } from '../renderer/sketch';
import { Section } from './ui';

const WIDTH = 308;
const HEIGHT = 150;
const LEFT = 30;
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 18;
const GRID = '#d3e4e4';
const AXIS = '#6fa3a3';
/** 横軸 r/σ と、縦軸 V/ε の範囲 */
const [FROM, TO] = [0.8, CUTOFF];
const [LOW, HIGH] = [-1.25, 1.5];

const toX = (s: number) => LEFT + ((s - FROM) / (TO - FROM)) * (WIDTH - LEFT - RIGHT);
const toY = (v: number) => TOP + ((HIGH - v) / (HIGH - LOW)) * (HEIGHT - TOP - BOTTOM);

const CURVE = Array.from({ length: 221 }, (_, i) => FROM + (i / 220) * (TO - FROM))
  .map((s) => [s, molecularPotential(s).energy])
  .filter(([, v]) => v <= HIGH)
  .map(([s, v]) => `${toX(s).toFixed(1)},${toY(v).toFixed(1)}`)
  .join(' ');

/** 解析パネルのうち、分子間力の部分。2 個の距離と位置エネルギーの関係に、いまの距離を重ねる */
export function MolecularPanel({ world, selectedId }: { world: WorldState; selectedId: string | null }) {
  if (!hasMolecularForce(world)) return null;
  const movable = world.particles.filter((p) => !p.isFixed);
  const subject = movable.find((p) => p.id === selectedId) ?? movable[0];
  const nearest = subject && nearestMolecule(world, subject);
  const depth = world.settings.molecularEnergy;
  const s = nearest ? nearest.distance / nearest.sigma : null;
  const energy = s === null ? 0 : molecularPotential(s).energy;

  return (
    <Section title="分子間力の位置エネルギー">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="2 個の距離と、分子間力の位置エネルギー"
        className="block w-full bg-paper"
      >
        {[-1, 0, 1].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={toY(v)} y2={toY(v)} stroke={v === 0 ? AXIS : GRID} />
            <text x={LEFT - 5} y={toY(v) + 3.5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
              {v === 0 ? '0' : v < 0 ? '−ε' : 'ε'}
            </text>
          </g>
        ))}
        {[1, 1.5, 2, 2.5].map((v) => (
          <text key={v} x={toX(v)} y={HEIGHT - 5} fontSize="10" textAnchor="middle" fill={INK_SOFT}>
            {v}
          </text>
        ))}
        <line
          x1={toX(REST_DISTANCE)}
          x2={toX(REST_DISTANCE)}
          y1={toY(0)}
          y2={toY(-1)}
          stroke={INK_SOFT}
          strokeDasharray="3 3"
        />
        <polyline fill="none" stroke={INKS.blue} strokeWidth="2" strokeLinejoin="round" points={CURVE} />
        {s !== null && (
          <circle
            cx={toX(Math.max(FROM, Math.min(TO, s)))}
            cy={toY(Math.min(HIGH, energy))}
            r="4.5"
            fill={subject.color}
            stroke={INK}
          />
        )}
      </svg>
      <p className="text-[11px] leading-relaxed text-ink-soft">
        横が 2 個の距離 r（触れ合う距離 σ の何倍か）、縦が位置エネルギー V。谷より近いと反発し、遠いと引き合います。
        谷の底は r = {REST_DISTANCE.toFixed(2)}σ で、引き離すには ε のエネルギーが要ります。
      </p>
      <table className="w-full">
        <tbody>
          <Row label="分子間力の強さ ε" value={depth.toFixed(3)} unit="J" />
          <Row
            label="1 個あたりの位置エネルギー"
            value={(molecularForces(world).energy / Math.max(1, movable.length) / depth).toFixed(2)}
            unit="ε"
          />
          {nearest && s !== null && (
            <Row
              label={`P${subject.label} と、いちばん近い P${nearest.other.label} の距離`}
              value={s > 99 ? '99 以上' : s.toFixed(2)}
              unit="σ"
            />
          )}
        </tbody>
      </table>
    </Section>
  );
}

function Row({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <tr className="border-t border-rule first:border-t-0">
      <th scope="row" className="py-1 text-left font-normal">
        {label}
      </th>
      <td className="py-1 text-right whitespace-nowrap">
        {value.replace('-', '−')} <span className="text-[11px] text-ink-soft">{unit}</span>
      </td>
    </tr>
  );
}
