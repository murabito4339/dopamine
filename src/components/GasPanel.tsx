import type { GasMonitor } from '../engine/gasMonitor';
import { hasMolecularForce } from '../engine/molecules';
import type { WorldState } from '../engine/types';
import { GasTimeChart, Legend, SpeedChart } from './GasCharts';
import { Section, Segmented } from './ui';

interface GasPanelProps {
  world: WorldState;
  monitor: GasMonitor;
  selectedBoxId: string | null;
  onSelectBox: (id: string) => void;
}

/** これより少ないと、分布も温度も意味のある値にならない */
const MIN_PARTICLES = 10;

/** 気体の箱があるか、動く質点がたくさんあるときに、統計を出す */
export function hasStatistics(world: WorldState): boolean {
  return (
    world.gasBoxes.length > 0 || world.particles.filter((p) => !p.isFixed).length >= MIN_PARTICLES
  );
}

/** 解析パネルのうち、速さの分布・温度・圧力の部分 */
export function GasPanel({ world, monitor, selectedBoxId, onSelectBox }: GasPanelProps) {
  const report = monitor.report(world, selectedBoxId);
  const { box, groups, pressure, idealPressure, averagedSeconds } = report;
  const period =
    averagedSeconds > 0
      ? `直近 ${averagedSeconds.toFixed(averagedSeconds < 5 ? 1 : 0)} 秒の平均です。`
      : 'いまの値です。';

  return (
    <>
      <Section title="温度と圧力">
        {world.gasBoxes.length > 1 && box && (
          <Segmented
            options={world.gasBoxes.map((b, i) => ({ value: b.id, label: `箱 ${i + 1}` }))}
            value={box.id}
            onChange={onSelectBox}
          />
        )}
        <table className="w-full">
          <tbody>
            <Row label="粒子の数 N" value={String(report.count)} unit="個" />
            <Row label="温度 kT" value={report.kT.toFixed(3)} unit="J" />
            {hasMolecularForce(world) && (
              <Row
                label="分子間力の強さとの比 kT/ε"
                value={(report.kT / world.settings.molecularEnergy).toFixed(2)}
                unit=""
              />
            )}
            {groups.map((g) => (
              <Row
                key={g.mass}
                label={`${g.mass} kg の ${g.count} 個`}
                value={g.kT.toFixed(3)}
                unit="J"
                color={g.color}
              />
            ))}
            {box && (
              <>
                <Row label="面積 A" value={(box.width * box.height).toFixed(2)} unit="m²" />
                <Row label="圧力 P" value={pressure?.toFixed(2) ?? '—'} unit="N/m" />
                <Row label="理想気体なら NkT/A" value={idealPressure?.toFixed(2) ?? '—'} unit="N/m" />
              </>
            )}
          </tbody>
        </table>
        <p className="text-[11px] leading-relaxed text-ink-soft">
          {period}温度は、粒子 1 個の平均の運動エネルギー (J) で表します。
          {box &&
            '圧力は、壁が受ける力を壁の長さで割った値です。'}
          {box &&
            (hasMolecularForce(world)
              ? '粒子が引き合うと理想気体より低く、押し合うと高くなります。'
              : '粒子に大きさがあるぶん、理想気体より少し高くなります。')}
          {box && world.settings.gravityEnabled && '重力があるので、下ほど濃く、圧力も高くなります。'}
        </p>
        {box && (
          <>
            <Legend theory="理想気体" />
            <GasTimeChart samples={report.samples} quantity="pressure" />
          </>
        )}
        <GasTimeChart samples={report.samples} quantity="kT" />
      </Section>

      <Section title="速さの分布">
        <Legend theory="マクスウェル分布" />
        <SpeedChart bins={report.bins} />
        <p className="text-[11px] leading-relaxed text-ink-soft">
          {period}ぶつかり合ってエネルギーが行き渡ると、いまの温度のマクスウェル分布に近づきます。
        </p>
      </Section>
    </>
  );
}

function Row({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: string;
  unit: string;
  /** 粒子の色。質量ごとの内訳に付ける */
  color?: string;
}) {
  return (
    <tr className={color ? 'text-[11px] text-ink-soft' : 'border-t border-rule first:border-t-0'}>
      <th scope="row" className={`py-1 text-left font-normal ${color ? 'pl-3' : ''}`}>
        {color && (
          <span
            className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: color }}
          />
        )}
        {label}
      </th>
      <td className="py-1 text-right whitespace-nowrap">
        {value} <span className="text-[11px] text-ink-soft">{unit}</span>
      </td>
    </tr>
  );
}
