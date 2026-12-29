import { useState } from 'react';
import { listPhaseAxes } from '../engine/phaseSpace';
import { FORCE_CAUSES } from '../engine/probe';
import type { QuantityKey, QuantityReport, RunRecorder } from '../engine/recorder';
import type { WorldState } from '../engine/types';
import { hasWaves } from '../engine/waves';
import { FORCE_GROUPS, forceColor, formatForce, NET_FORCE_COLOR } from '../renderer/forceArrows';
import { CylinderPanel } from './CylinderPanel';
import { GasPanel, hasStatistics } from './GasPanel';
import { HeatPanel } from './HeatPanel';
import { MolecularPanel } from './MolecularPanel';
import { PhasePlot } from './PhasePlot';
import { CheckField, Section, Segmented } from './ui';
import { WavePanel } from './WavePanel';

interface AnalysisPanelProps {
  world: WorldState;
  recorder: RunRecorder;
  selectedId: string | null;
  selectedBoxId: string | null;
  onSelectBox: (id: string) => void;
  selectedCylinderId: string | null;
  onSelectCylinder: (id: string) => void;
  onSelect: (kind: 'particle' | 'body', id: string) => void;
  showForces: boolean;
  onToggleForces: () => void;
  /** 保存量を比べる基準を、いまの時刻にする */
  onRebase: () => void;
}

const QUANTITIES: Record<QuantityKey, { symbol: string; label: string; unit: string }> = {
  energy: { symbol: 'E', label: 'エネルギー', unit: 'J' },
  momentumX: { symbol: 'px', label: '運動量（横）', unit: 'kg·m/s' },
  momentumY: { symbol: 'py', label: '運動量（縦）', unit: 'kg·m/s' },
  angularMomentum: { symbol: 'L', label: '角運動量（原点まわり）', unit: 'kg·m²/s' },
};

/** scale は、その量の典型的な大きさ。それに比べてごく小さい値は 0 とみなす */
function formatValue(value: number, scale: number, withSign = false): string {
  const size = Math.abs(value);
  if (size <= scale * 1e-6 || size < 1e-9) return '0.00';
  const text =
    size >= 100 ? size.toFixed(1) : size >= 0.1 ? size.toFixed(2) : size >= 1e-3 ? size.toFixed(4) : size.toExponential(1);
  return `${value < 0 ? '−' : withSign ? '+' : ''}${text}`;
}

export function AnalysisPanel({
  world,
  recorder,
  selectedId,
  selectedBoxId,
  onSelectBox,
  selectedCylinderId,
  onSelectCylinder,
  onSelect,
  showForces,
  onToggleForces,
  onRebase,
}: AnalysisPanelProps) {
  const [axisId, setAxisId] = useState<string | null>(null);

  const subjects = [
    ...world.particles
      // 気体の粒子は多すぎるので、選んだ 1 個だけを並べる
      .filter((p) => !p.isFixed && (!p.gasBoxId || p.id === selectedId))
      .map((p) => ({ kind: 'particle' as const, id: p.id, color: p.color, name: `質点 P${p.label}` })),
    ...world.bodies
      .filter((b) => b.motionType !== 'static')
      .map((b) => ({ kind: 'body' as const, id: b.id, color: b.color, name: `剛体 B${b.label}` })),
  ];
  const subject = subjects.find((s) => s.id === selectedId) ?? subjects[0];
  const axes = subject ? listPhaseAxes(world, subject.kind, subject.id) : [];
  const axis = axes.find((a) => a.id === axisId) ?? axes[0];
  const reading = recorder.getForces().find((f) => f.id === subject?.id);

  return (
    <div className="text-xs">
      {world.cylinders.length > 0 && (
        <CylinderPanel
          world={world}
          monitor={recorder.cylinders}
          selectedId={selectedCylinderId}
          onSelect={onSelectCylinder}
        />
      )}
      <WavePanel world={world} />
      <HeatPanel world={world} samples={recorder.heat.samples} />
      {hasStatistics(world) && (
        <GasPanel
          world={world}
          monitor={recorder.gas}
          selectedBoxId={selectedBoxId}
          onSelectBox={onSelectBox}
        />
      )}
      <MolecularPanel world={world} selectedId={selectedId} />
      <Section title="保存量">
        <ul className="border-t border-rule">
          {recorder.report().map((q) => (
            <QuantityRow key={q.key} report={q} />
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] leading-relaxed text-ink-soft">
            t = {recorder.baselineTime.toFixed(2)} s からの変化と、その原因。
            {world.settings.frame.kind !== 'inertial' && 'この座標系の中で測った値です。'}
            {hasWaves(world) && '波のエネルギーと運動量は含みません。'}
          </p>
          <button type="button" onClick={onRebase} className="btn shrink-0">
            今を基準にする
          </button>
        </div>
      </Section>

      {subject && axis ? (
        <>
          <div className="border-t border-ink px-4 py-2.5">
            <label className="flex items-center gap-3">
              <span className="shrink-0 font-bold">見る物体</span>
              <select
                value={subject.id}
                onChange={(e) => {
                  const next = subjects.find((s) => s.id === e.target.value);
                  if (next) onSelect(next.kind, next.id);
                }}
                className="field"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Section title="力">
            <CheckField label="図に力の矢印を描く" checked={showForces} onChange={onToggleForces} />
            {showForces && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-soft">
                {FORCE_GROUPS.map((g) => (
                  <li key={g.id} className="flex items-center gap-1.5">
                    <Swatch color={g.color} />
                    {g.label}
                  </li>
                ))}
              </ul>
            )}
            {reading ? (
              <table className="w-full">
                <thead>
                  <tr className="text-[11px] text-ink-soft">
                    <th className="py-1 text-left font-normal">いま受けている力</th>
                    <th className="py-1 text-right font-normal">横 (N)</th>
                    <th className="py-1 text-right font-normal">縦 (N)</th>
                    <th className="py-1 text-right font-normal">大きさ (N)</th>
                  </tr>
                </thead>
                <tbody>
                  {reading.arrows.map((a, i) => (
                    <ForceRow
                      key={i}
                      label={FORCE_CAUSES[a.cause].label}
                      color={forceColor(a.cause)}
                      fx={a.fx}
                      fy={a.fy}
                    />
                  ))}
                  <ForceRow label="合力" color={NET_FORCE_COLOR} fx={reading.netX} fy={reading.netY} isTotal />
                </tbody>
              </table>
            ) : (
              <p className="text-ink-soft">この物体は決められたとおりに動くので、力を求めません。</p>
            )}
          </Section>

          <Section title="位相空間">
            <Segmented
              options={axes.map((a) => ({ value: a.id, label: a.label }))}
              value={axis.id}
              onChange={setAxisId}
            />
            <PhasePlot history={recorder.history} axis={axis} subjectId={subject.id} color={subject.color} />
            <p className="text-[11px] leading-relaxed text-ink-soft">
              横が位置、縦が速さ。同じ動きを繰り返すと閉じた輪になり、勢いを失うと内側へ巻き込みます。
            </p>
          </Section>
        </>
      ) : (
        <p className="border-t border-ink px-4 py-3 text-ink-soft">
          {world.gasBoxes.length > 0
            ? '気体の粒子をクリックすると、その 1 個の力と位相空間のグラフが出ます。'
            : '動く質点か剛体を置くと、力と位相空間のグラフが出ます。'}
        </p>
      )}
    </div>
  );
}

function QuantityRow({ report }: { report: QuantityReport }) {
  const { symbol, label, unit } = QUANTITIES[report.key];
  const { now, start, scale, isConserved, causes } = report;
  return (
    <li className="border-b border-rule py-2">
      <div className="flex items-baseline justify-between gap-3">
        <span>
          <b className="mr-2 inline-block w-4">{symbol}</b>
          {label}
        </span>
        <span className="text-right whitespace-nowrap">
          {formatValue(now, scale)} <span className="text-[11px] text-ink-soft">{unit}</span>
        </span>
      </div>
      <div className="mt-0.5 flex justify-between gap-3 pl-6 text-[11px]">
        {isConserved ? <b>一定</b> : <span>変化</span>}
        {!isConserved && <span>{formatValue(now - start, scale, true)}</span>}
      </div>
      {causes.length > 0 && (
        <dl className="mt-1 space-y-0.5 pl-10 text-[11px] text-ink-soft">
          {causes.map((c) => (
            <div key={c.label} className="flex justify-between gap-3">
              <dt>{c.label}</dt>
              <dd>{formatValue(c.amount, scale, true)}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

function Swatch({ color }: { color: string }) {
  return <span className="inline-block h-[3px] w-4 shrink-0" style={{ backgroundColor: color }} />;
}

function ForceRow({
  label,
  color,
  fx,
  fy,
  isTotal,
}: {
  label: string;
  color: string;
  fx: number;
  fy: number;
  isTotal?: boolean;
}) {
  const component = (v: number) => `${v <= -0.005 ? '−' : ''}${formatForce(Math.abs(v) < 0.005 ? 0 : Math.abs(v))}`;
  return (
    <tr className={isTotal ? 'border-t border-ink font-bold' : ''}>
      <th scope="row" className={`py-1 text-left ${isTotal ? 'font-bold' : 'font-normal'}`}>
        <span className="flex items-center gap-2">
          <Swatch color={color} />
          {label}
        </span>
      </th>
      <td className="py-1 text-right whitespace-nowrap">{component(fx)}</td>
      <td className="py-1 text-right whitespace-nowrap">{component(fy)}</td>
      <td className="py-1 text-right whitespace-nowrap">{formatForce(Math.hypot(fx, fy))}</td>
    </tr>
  );
}
