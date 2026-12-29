import { useState } from 'react';
import {
  balanceAmounts,
  chamberLabel,
  chamberSpans,
  CYCLE_NAMES,
  cylinderPoint,
  defaultCycle,
  forgetVolumes,
  isCyclePossible,
  MIN_GAP,
  MIN_TEMPERATURE,
  pistonsOf,
  restartCycle,
  settlePistons,
  thicknessOf,
  usesPressure,
} from '../engine/cylinders';
import type { Cylinder, EventAction, GasChamber, GasCycle, WorldState } from '../engine/types';
import { CheckField, NumberField, Segmented } from './ui';

const WALL_KINDS = [
  { value: 'insulated', label: '断熱' },
  { value: 'isothermal', label: '等温' },
  { value: 'conducting', label: '熱源に触れる' },
] as const;
type WallKind = (typeof WALL_KINDS)[number]['value'];

const GAS_KINDS = [
  { value: '3', label: '単原子分子' },
  { value: '5', label: '二原子分子' },
] as const;

const DEFAULT_CONDUCTANCE = 5;

const wallKindOf = ({ bath }: GasChamber): WallKind =>
  !bath ? 'insulated' : bath.conductance === undefined ? 'isothermal' : 'conducting';

/** シリンダーと、その中の気体の設定 */
export function CylinderEditor({
  world,
  cylinder: c,
  onMutate,
  onSchedule,
}: {
  world: WorldState;
  cylinder: Cylinder;
  onMutate: () => void;
  onSchedule: (action: EventAction) => void;
}) {
  const [index, setIndex] = useState(0);
  const k = Math.min(index, c.chambers.length - 1);
  const g = c.chambers[k];
  const pistons = pistonsOf(world, c);
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  /** 形を変えたら、ピストンを筒の中に戻す */
  const reshape = (change: () => void) =>
    edit(() => {
      change();
      settlePistons(world, c);
    });
  const canCycle = !c.isClosed && pistons.length === 1;

  return (
    <div className="space-y-3">
      {c.chambers.length > 1 && (
        <Segmented
          options={c.chambers.map((_, i) => ({ value: String(i), label: chamberLabel(world, c, i) }))}
          value={String(k)}
          onChange={(v) => setIndex(Number(v))}
        />
      )}
      {g ? (
        <ChamberFields
          world={world}
          c={c}
          g={g}
          k={k}
          edit={edit}
          reshape={reshape}
          onSchedule={onSchedule}
        />
      ) : (
        <p className="text-ink-soft">ピストンがないので、気体を閉じ込められません。</p>
      )}

      {canCycle && <CycleFields world={world} c={c} g={g} edit={edit} />}

      <div className="subsection space-y-2.5">
        <h3 className="font-bold">{pistons.length > 0 ? '筒とピストン' : '形'}</h3>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <NumberField
            label="断面積 S (cm²)"
            value={c.area * 1e4}
            step={10}
            min={1}
            onChange={(v) => reshape(() => (c.area = Math.max(1, v) / 1e4))}
          />
          {!c.isClosed && (
            <NumberField
              label="外の気圧 (×10⁵ Pa)"
              value={c.outsidePressure / 1e5}
              step={0.1}
              min={0}
              onChange={(v) => edit(() => (c.outsidePressure = Math.max(0, v) * 1e5))}
            />
          )}
          <NumberField
            label="筒の長さ (m)"
            value={c.length}
            step={0.1}
            min={0.3}
            onChange={(v) => reshape(() => (c.length = Math.max(0.3, v)))}
          />
          <NumberField
            label="向き (°)"
            value={(c.angle * 180) / Math.PI}
            step={15}
            onChange={(v) =>
              reshape(() => {
                const places = chamberSpans(c, pistons).map(([, to]) => to);
                c.angle = (v * Math.PI) / 180;
                pistons.forEach((b, i) =>
                  Object.assign(b, cylinderPoint(c, places[i] + thicknessOf(b) / 2))
                );
              })
            }
          />
          {pistons.length > 0 && (
            <NumberField
              label="動きを鎮める抵抗 (N·s/m)"
              value={c.damping}
              step={20}
              min={0}
              onChange={(v) => edit(() => (c.damping = Math.max(0, v)))}
            />
          )}
          {c.chambers.length > 1 && (
            <NumberField
              label="ピストンの熱の通しやすさ (W/K)"
              value={c.partitionConductance}
              step={1}
              min={0}
              onChange={(v) => edit(() => (c.partitionConductance = Math.max(0, v)))}
            />
          )}
        </div>
        {!c.cycle && pistons.length > 0 && (
          <>
            <StopField c={c} name="minStop" label="下のストッパー" start={0.3} reshape={reshape} />
            <StopField c={c} name="maxStop" label="上のストッパー" start={0.8} reshape={reshape} />
          </>
        )}
        <p className="text-[11px] leading-relaxed text-ink-soft">
          力と体積は断面積で決まり、図の幅とは関係しません。
          {pistons.length > 0 && '質量や、固定するかどうかは、ピストンをクリックして変えます。'}
        </p>
      </div>
    </div>
  );
}

function StopField({
  c,
  name,
  label,
  start,
  reshape,
}: {
  c: Cylinder;
  name: 'minStop' | 'maxStop';
  label: string;
  start: number;
  reshape: (change: () => void) => void;
}) {
  const value = c[name];
  return (
    <>
      <CheckField
        label={label}
        checked={value !== undefined}
        onChange={(on) =>
          reshape(() => {
            if (on) c[name] = Math.min(start, c.length / 2);
            else delete c[name];
          })
        }
      />
      {value !== undefined && (
        <NumberField
          label="そこで止まったときの、気体の長さ (m)"
          value={value}
          step={0.05}
          min={MIN_GAP}
          onChange={(v) => reshape(() => (c[name] = Math.max(MIN_GAP, v)))}
        />
      )}
    </>
  );
}

function ChamberFields({
  world,
  c,
  g,
  k,
  edit,
  reshape,
  onSchedule,
}: {
  world: WorldState;
  c: Cylinder;
  g: GasChamber;
  k: number;
  edit: (change: () => void) => void;
  reshape: (change: () => void) => void;
  onSchedule: (action: EventAction) => void;
}) {
  const pistons = pistonsOf(world, c);
  const piston = pistons[k];
  const [from, to] = chamberSpans(c, pistons)[k];
  const { bath } = g;
  const setTemperature = (v: number) => Math.max(MIN_TEMPERATURE, v);

  return (
    <div className="space-y-2.5">
      <Segmented
        options={GAS_KINDS}
        value={String(g.freedom) as '3' | '5'}
        onChange={(v) => edit(() => (g.freedom = v === '3' ? 3 : 5))}
      />
      {!Number.isInteger(g.freedom) && (
        <p className="text-[11px] text-ink-soft">
          2 種類の気体が混ざっています（自由度の平均 {g.freedom.toFixed(2)}）。
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="物質量 n (mol)"
          value={g.amount}
          step={0.01}
          min={0}
          onChange={(v) => edit(() => (g.amount = Math.max(0, v)))}
        />
        <NumberField
          label="温度 T (K)"
          value={g.temperature}
          step={10}
          min={MIN_TEMPERATURE}
          disabled={c.cycle !== undefined}
          onChange={(v) => edit(() => (g.temperature = setTemperature(v)))}
        />
        {piston && (
          <NumberField
            label="気体の長さ (m)"
            value={to - from}
            step={0.05}
            min={MIN_GAP}
            disabled={c.cycle !== undefined}
            onChange={(v) =>
              reshape(() =>
                Object.assign(piston, cylinderPoint(c, from + v + thicknessOf(piston) / 2))
              )
            }
          />
        )}
      </div>
      {!c.cycle && (
        <>
          {!c.isClosed && (
            <button type="button" className="btn w-full" onClick={() => edit(() => balanceAmounts(world, c))}>
              ピストンがつり合う物質量にする
            </button>
          )}
          <div className="space-y-1">
            <span className="text-[11px] text-ink-soft">壁の熱の通し方</span>
            <Segmented
              options={WALL_KINDS}
              value={wallKindOf(g)}
              onChange={(kind) =>
                edit(() => {
                  // 切り替えた瞬間に温度が跳ばないよう、いまの温度から始める
                  const temperature = bath?.temperature ?? Math.round(g.temperature);
                  if (kind === 'insulated') delete g.bath;
                  else if (kind === 'isothermal') g.bath = { temperature };
                  else g.bath = { temperature, conductance: DEFAULT_CONDUCTANCE };
                })
              }
            />
          </div>
          {bath && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="熱源の温度 (K)"
                value={bath.temperature}
                step={10}
                min={MIN_TEMPERATURE}
                onChange={(v) => edit(() => (bath.temperature = setTemperature(v)))}
              />
              {bath.conductance !== undefined && (
                <NumberField
                  label="熱の通しやすさ (W/K)"
                  value={bath.conductance}
                  step={1}
                  min={0}
                  onChange={(v) => edit(() => (bath.conductance = Math.max(0, v)))}
                />
              )}
            </div>
          )}
          {bath?.conductance !== undefined && (
            <>
              <CheckField
                label="縮むあいだは、別の熱源に触れる"
                checked={bath.coolingTemperature !== undefined}
                onChange={(on) =>
                  edit(() => {
                    if (on) bath.coolingTemperature = 300;
                    else delete bath.coolingTemperature;
                  })
                }
              />
              {bath.coolingTemperature !== undefined && (
                <NumberField
                  label="縮むあいだの熱源の温度 (K)"
                  value={bath.coolingTemperature}
                  step={10}
                  min={MIN_TEMPERATURE}
                  onChange={(v) => edit(() => (bath.coolingTemperature = setTemperature(v)))}
                />
              )}
            </>
          )}
          <NumberField
            label="ヒーター (W)。負なら冷やす"
            value={g.heaterPower}
            step={10}
            onChange={(v) => edit(() => (g.heaterPower = v))}
          />
          <button
            type="button"
            className="text-link"
            onClick={() =>
              onSchedule({
                kind: 'heater',
                cylinderId: c.id,
                chamber: k,
                power: g.heaterPower === 0 ? 100 : 0,
              })
            }
          >
            {g.heaterPower === 0 ? 'あとでヒーターをつける' : 'あとでヒーターを切る'}
          </button>
        </>
      )}
    </div>
  );
}

function CycleFields({
  world,
  c,
  g,
  edit,
}: {
  world: WorldState;
  c: Cylinder;
  g: GasChamber;
  edit: (change: () => void) => void;
}) {
  const { cycle } = c;
  /** 値を変えたら、始めの状態からやり直す */
  const change = (patch: Partial<GasCycle>) =>
    edit(() => {
      Object.assign(cycle!, patch);
      restartCycle(world, c);
    });
  const maxVolume = (c.length - thicknessOf(pistonsOf(world, c)[0])) * c.area;
  const isP = cycle && usesPressure(cycle.kind);
  const unit = isP ? 1e5 : 1;

  return (
    <div className="subsection space-y-2.5">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-ink-soft">決まった順に動かすサイクル</span>
        <select
          className="field"
          value={cycle?.kind ?? 'none'}
          onChange={(e) =>
            edit(() => {
              const kind = e.target.value as GasCycle['kind'] | 'none';
              if (kind === 'none') {
                delete c.cycle;
                pistonsOf(world, c)[0].motionType = 'dynamic';
                balanceAmounts(world, c);
                forgetVolumes(c);
              } else {
                c.cycle = defaultCycle(kind, c, g, maxVolume);
                restartCycle(world, c);
              }
            })
          }
        >
          <option value="none">使わない</option>
          {(Object.keys(CYCLE_NAMES) as GasCycle['kind'][]).map((kind) => (
            <option key={kind} value={kind}>
              {CYCLE_NAMES[kind]}
            </option>
          ))}
        </select>
      </label>
      {cycle && (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            {(['high', 'low'] as const).map((name) => (
              <NumberField
                key={name}
                label={`${name === 'high' ? '高い' : '低い'}ほうの${isP ? '圧力 (×10⁵ Pa)' : '温度 (K)'}`}
                value={cycle[name] / unit}
                step={isP ? 0.1 : 10}
                min={isP ? 0.1 : MIN_TEMPERATURE}
                onChange={(v) => change({ [name]: Math.max(isP ? 0.1 : MIN_TEMPERATURE, v) * unit })}
              />
            ))}
            <NumberField
              label="最小の体積 (×10⁻³ m³)"
              value={cycle.minVolume * 1e3}
              step={0.5}
              min={0.1}
              onChange={(v) => change({ minVolume: Math.max(MIN_GAP * c.area, v / 1e3) })}
            />
            <NumberField
              label="最大の体積 (×10⁻³ m³)"
              value={cycle.maxVolume * 1e3}
              step={0.5}
              min={0.1}
              onChange={(v) => change({ maxVolume: Math.min(maxVolume, v / 1e3) })}
            />
            <NumberField
              label="1 周の時間 (s)"
              value={cycle.period}
              step={1}
              min={0.5}
              onChange={(v) => change({ period: Math.max(0.5, v) })}
            />
          </div>
          <p className="text-[11px] leading-relaxed text-ink-soft">
            {isCyclePossible(cycle, g)
              ? '値を変えると、始めの状態からやり直します。ピストンは、過程に合わせて外から動かします。'
              : 'この値では 1 周できません。体積の範囲を広げるか、温度の差を小さくしてください。'}
          </p>
        </>
      )}
    </div>
  );
}
