import { useState } from 'react';
import { energyChange, type CylinderMonitor, type GasLap } from '../engine/cylinderMonitor';
import {
  chamberLabel,
  chamberVolumes,
  heatRatio,
  internalEnergy,
  pistonsOf,
  pressureOf,
  usesPressure,
} from '../engine/cylinders';
import type { Cylinder, GasChamber, WorldState } from '../engine/types';
import { formatReading } from '../renderer/circuits';
import { PVChart } from './PVChart';
import { CheckField, Section, Segmented } from './ui';

/** 解析パネルのうち、シリンダーの気体の状態・p–V 図・熱と仕事 */
export function CylinderPanel({
  world,
  monitor,
  selectedId,
  onSelect,
}: {
  world: WorldState;
  monitor: CylinderMonitor;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [chamberIndex, setChamberIndex] = useState(0);
  const [showCurves, setShowCurves] = useState(true);
  const rooms = world.cylinders.flatMap((c) =>
    c.chambers.map((g, k) => ({ c, g, k, key: `${c.id}|${k}`, label: chamberLabel(world, c, k) }))
  );
  const own = rooms.filter((r) => r.c.id === selectedId);
  const room = own.find((r) => r.k === chamberIndex) ?? own[0] ?? rooms[0];
  if (!room) return null;

  const { c, g, k } = room;
  const volume = chamberVolumes(c, pistonsOf(world, c))[k];
  const { samples, lap } = monitor.read(c.id, k);

  return (
    <>
      <Section title="気体の状態">
        {rooms.length > 1 && (
          <Segmented
            options={rooms.map((r) => ({ value: r.key, label: r.label }))}
            value={room.key}
            onChange={(key) => {
              const next = rooms.find((r) => r.key === key)!;
              setChamberIndex(next.k);
              onSelect(next.c.id);
            }}
          />
        )}
        <table className="w-full">
          <tbody>
            <Row label="圧力 p" value={(pressureOf(g, volume) / 1e5).toFixed(3)} unit="×10⁵ Pa" />
            <Row label="体積 V" value={(volume * 1e3).toFixed(2)} unit="×10⁻³ m³" />
            <Row label="温度 T" value={g.temperature.toFixed(1)} unit="K" />
            <Row label="物質量 n" value={g.amount.toPrecision(3)} unit="mol" />
            <Row label="内部エネルギー U" value={internalEnergy(g).toFixed(1)} unit="J" />
          </tbody>
        </table>
      </Section>

      <Section title="p–V 図">
        <PVChart
          samples={samples}
          lap={lap}
          now={{ volume, pressure: pressureOf(g, volume) }}
          gamma={heatRatio(g)}
          showCurves={showCurves}
        />
        <CheckField label="いまの点を通る等温線と断熱線" checked={showCurves} onChange={setShowCurves} />
      </Section>

      <Section title="熱と仕事">
        <table className="w-full">
          <tbody>
            <Row label="気体に入った熱" value={formatJoule(g.heatIn)} unit="J" />
            <Row label="気体から出た熱" value={formatJoule(g.heatOut)} unit="J" />
            <Row label="気体がした仕事 W" value={formatJoule(g.work)} unit="J" />
            {g.inflow !== undefined && (
              <Row label="管から気体と一緒に入ったエネルギー" value={formatJoule(g.inflow)} unit="J" />
            )}
            <Row label="内部エネルギーの変化 ΔU" value={formatJoule(energyChange(g))} unit="J" />
          </tbody>
        </table>
        <p className="text-[11px] leading-relaxed text-ink-soft">
          始めからの合計です。入った熱 − 出た熱 − 仕事{g.inflow !== undefined && ' + 管から入った分'} が ΔU になります（熱力学第 1 法則）。
        </p>
        {(c.cycle || g.bath?.coolingTemperature !== undefined) && <LapTable lap={lap} c={c} g={g} />}
      </Section>
    </>
  );
}

const formatJoule = (v: number) => (Math.abs(v) < 0.05 ? '0.0' : v.toFixed(1).replace('-', '−'));
const percent = (v: number) => `${(v * 100).toFixed(1)}`;

/** 熱機関の 1 周分と、熱効率 */
function LapTable({ lap, c, g }: { lap: GasLap | null; c: Cylinder; g: GasChamber }) {
  if (!lap) return <p className="text-[11px] text-ink-soft">1 周すると、熱効率が出ます。</p>;
  const temperatures =
    c.cycle && !usesPressure(c.cycle.kind)
      ? { high: c.cycle.high, low: c.cycle.low }
      : g.bath && !c.cycle
        ? { high: g.bath.temperature, low: g.bath.coolingTemperature! }
        : null;
  return (
    <div className="subsection space-y-1">
      <h3 className="font-bold">直前の 1 周</h3>
      <table className="w-full">
        <tbody>
          <Row label="入った熱" value={formatJoule(lap.heatIn)} unit="J" />
          <Row label="出た熱" value={formatJoule(lap.heatOut)} unit="J" />
          <Row label="外にした仕事" value={formatJoule(lap.work)} unit="J" />
          <Row label="熱効率 e" value={lap.heatIn > 0 ? percent(lap.work / lap.heatIn) : '—'} unit="%" />
          {temperatures && (
            <Row
              label="熱効率の上限 1 − T低 / T高"
              value={percent(1 - temperatures.low / temperatures.high)}
              unit="%"
            />
          )}
          <Row label="1 周の時間" value={formatReading(lap.to - lap.from)} unit="s" />
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <tr className="border-t border-rule first:border-t-0">
      <th scope="row" className="py-1 text-left font-normal">
        {label}
      </th>
      <td className="py-1 text-right whitespace-nowrap">
        {value} <span className="inline-block min-w-12 text-left text-[11px] text-ink-soft">{unit}</span>
      </td>
    </tr>
  );
}
