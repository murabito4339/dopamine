import { useState } from 'react';
import { conductorCoupling } from '../engine/conductors';
import type { CircuitMonitor, PartSample } from '../engine/circuitMonitor';
import { EntityIndex } from '../engine/links';
import { bulbVoltage, readNetwork } from '../engine/networkSolver';
import { connectedParts, coupledCoils, MIN_SEPARATION, partName, shownVoltage, type PartOf } from '../engine/networks';
import { INKS } from '../engine/palette';
import type { CircuitPart, Conductor, WorldState } from '../engine/types';
import { formatReading } from '../renderer/circuits';
import { INK, INK_SOFT } from '../renderer/sketch';
import { niceStep } from './axis';
import { TimePlot } from './CircuitChart';
import { ConductorFields, Row } from './CircuitEditor';
import { addEvent } from './EventList';
import { CheckField, NumberField, Segmented } from './ui';

interface EditorProps<P extends CircuitPart = CircuitPart> {
  world: WorldState;
  part: P;
  onMutate: () => void;
}

/** 枝分かれのある回路の、部品 1 つの設定と計器の読み */
export function CircuitPartEditor({
  world,
  part,
  monitor,
  onMutate,
  onDeleteAll,
}: EditorProps & { monitor: CircuitMonitor; onDeleteAll: () => void }) {
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  const entities = new EntityIndex(world);
  const isSource = part.kind === 'battery' || part.kind === 'ac';
  const { current, voltage } = readNetwork(world, entities).parts.get(part.id)!;

  return (
    <div className="space-y-3">
      <p className="text-sm">{partName(part)}</p>
      <PartFields world={world} part={part} onMutate={onMutate} />
      {part.kind !== 'wire' && (
        <button
          type="button"
          className="btn w-full"
          onClick={() =>
            edit(() => {
              [part.x1, part.y1, part.x2, part.y2] = [part.x2, part.y2, part.x1, part.y1];
            })
          }
        >
          向きを逆にする
        </button>
      )}

      {part.kind === 'conductor' && (
        <ConductorFields
          title="付けた導線"
          world={world}
          conductor={part.conductor}
          force={couplingOf(world, entities, part.conductor) * current}
          onMutate={onMutate}
        />
      )}

      <div className="subsection space-y-2.5">
        <h3 className="font-bold">計器の読み</h3>
        <dl className="space-y-1">
          <Row label="電流 I" value={current} unit="A" />
          {voltage === null ? (
            <p className="text-[11px] leading-relaxed text-ink-soft">
              両端がつながっていないので、電圧は決まりません。
            </p>
          ) : (
            part.kind !== 'wire' && (
              <Row
                label={isSource ? '端子電圧 V' : '電圧 V'}
                value={shownVoltage(part, voltage)}
                unit="V"
              />
            )
          )}
          {part.kind === 'capacitor' && <Row label="電気量 Q" value={part.charge} unit="C" />}
          {part.kind === 'resistor' && voltage !== null && (
            <Row label="消費電力 VI" value={voltage * current} unit="W" />
          )}
          {part.kind === 'bulb' && voltage !== null && (
            <>
              <Row label="消費電力 VI" value={voltage * current} unit="W" />
              {Math.abs(current) > 1e-6 && (
                <Row label="いまの抵抗 V/I" value={voltage / current} unit="Ω" />
              )}
            </>
          )}
        </dl>
        {part.kind !== 'wire' && (
          <p className="text-[11px] leading-relaxed text-ink-soft">
            図の矢印は、いまの電流の向きです。
            {isSource
              ? '電流は、正極から出る向きを正とします。'
              : '電流は、置いたときにドラッグした向きを正とします。'}
          </p>
        )}
        <PartChart samples={monitor.readPart(part.id)} part={part} />
        {(part.kind === 'bulb' || part.kind === 'diode') && (
          <CharacteristicPlot part={part} current={current} voltage={voltage ?? 0} />
        )}
      </div>

      <button type="button" className="danger-link" onClick={onDeleteAll}>
        つながった部品 {connectedParts(world.circuitParts, part).length} 個をまとめて削除
      </button>
    </div>
  );
}

function couplingOf(world: WorldState, entities: EntityIndex, c: Conductor): number {
  const anchor = entities.anchor(c.targetId, c.targetLocal);
  return anchor ? conductorCoupling(world, c, anchor) : 0;
}

/** 種類ごとの値 */
function PartFields({ world, part, onMutate }: EditorProps) {
  const field = (
    label: string,
    value: number,
    step: number,
    set: (v: number) => void,
    min?: number
  ) => (
    <NumberField
      label={label}
      value={value}
      step={step}
      min={min}
      onChange={(v) => {
        set(min === undefined ? v : Math.max(min, v));
        onMutate();
      }}
    />
  );

  switch (part.kind) {
    case 'wire':
    case 'ammeter':
    case 'voltmeter':
      return (
        <p className="leading-relaxed text-ink-soft">
          {part.kind === 'wire'
            ? '抵抗のない導線です。途中にも、ほかの部品の端をつなげます。'
            : part.kind === 'ammeter'
              ? '測りたい部品と直列につなぎます。抵抗は 0 です。'
              : '測りたい部品と並列につなぎます。電流は流れません。'}
        </p>
      );
    case 'resistor':
      return field('抵抗 R (Ω)', part.resistance, 0.5, (v) => (part.resistance = v), 0);
    case 'bulb':
      return (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          {field('冷たいときの抵抗 (Ω)', part.resistance, 0.5, (v) => (part.resistance = v), 0.01)}
          {field('熱くなる電流 (A)', part.warmCurrent, 0.1, (v) => (part.warmCurrent = v), 0.01)}
        </div>
      );
    case 'battery':
      return (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          {field('起電力 E (V)', part.voltage, 0.5, (v) => (part.voltage = v))}
          {field('内部抵抗 r (Ω)', part.resistance, 0.1, (v) => (part.resistance = v), 0)}
        </div>
      );
    case 'ac':
      return (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          {field('電圧の最大値 (V)', part.amplitude, 0.5, (v) => (part.amplitude = v), 0)}
          {field('周波数 f (Hz)', part.frequency, 0.1, (v) => (part.frequency = v), 0)}
        </div>
      );
    case 'switch':
      return (
        <CheckField
          label="スイッチを閉じる"
          checked={part.closed}
          onChange={(v) => {
            part.closed = v;
            onMutate();
          }}
        />
      );
    case 'diode':
      return field(
        '流れ始める電圧 (V)',
        part.forwardVoltage,
        0.1,
        (v) => (part.forwardVoltage = v),
        0
      );
    case 'conductor':
      return <WireTarget world={world} part={part} onMutate={onMutate} />;
    case 'capacitor':
      return <CapacitorFields world={world} part={part} onMutate={onMutate} />;
    case 'inductor':
      return <InductorFields world={world} part={part} onMutate={onMutate} />;
  }
}

function CapacitorFields({ world, part, onMutate }: EditorProps<PartOf<'capacitor'>>) {
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="始めの電気容量 C₀ (F)"
          value={part.capacitance}
          step={0.1}
          min={0.001}
          onChange={(v) => edit(() => (part.capacitance = Math.max(0.001, v)))}
        />
        <NumberField
          label="電気量 Q (C)"
          value={part.charge}
          step={0.1}
          onChange={(v) => edit(() => (part.charge = v))}
        />
        <NumberField
          label="極板の間隔 (始めの何倍)"
          value={part.targetSeparation}
          step={0.5}
          min={MIN_SEPARATION}
          onChange={(v) => edit(() => (part.targetSeparation = Math.max(MIN_SEPARATION, v)))}
        />
        <NumberField
          label="動かす速さ (倍/s)"
          value={part.separationSpeed}
          step={0.1}
          min={0.01}
          onChange={(v) => edit(() => (part.separationSpeed = Math.max(0.01, v)))}
        />
      </div>
      <p className="text-[11px] leading-relaxed text-ink-soft">
        いまの間隔は {formatReading(part.separation)} 倍、電気容量は{' '}
        {formatReading(part.capacitance / part.separation)} F。比誘電率 εr の誘電体ですき間を満たすときは、間隔を
        1/εr 倍にします。
      </p>
      <button
        type="button"
        className="text-link"
        onClick={() =>
          edit(() => addEvent(world, { kind: 'plates', partId: part.id, separation: 2 }))
        }
      >
        あとで極板を動かす
      </button>
    </div>
  );
}

function InductorFields({ world, part, onMutate }: EditorProps<PartOf<'inductor'>>) {
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  const pair = coupledCoils(world.circuitParts).find(({ a, b }) => a === part || b === part);
  /** 相手と結合係数を書いてある側 */
  const owner = pair?.a ?? part;
  const partner = pair && (pair.a === part ? pair.b : pair.a);
  const others = world.circuitParts.filter(
    (p): p is PartOf<'inductor'> => p.kind === 'inductor' && p !== part
  );
  const couple = (id: string) => {
    const coupling = owner.coupling ?? 1;
    delete owner.partnerId;
    delete owner.coupling;
    if (!id) return;
    // 1 つのコイルの相手は 1 つにする
    for (const p of others) {
      if (p.id !== id && p.partnerId !== id) continue;
      delete p.partnerId;
      delete p.coupling;
    }
    part.partnerId = id;
    part.coupling = coupling;
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="自己インダクタンス L (H)"
          value={part.inductance}
          step={0.1}
          min={0.001}
          onChange={(v) => edit(() => (part.inductance = Math.max(0.001, v)))}
        />
        <NumberField
          label="巻き線の抵抗 (Ω)"
          value={part.resistance}
          step={0.1}
          min={0}
          onChange={(v) => edit(() => (part.resistance = Math.max(0, v)))}
        />
        <NumberField
          label="電流 I (A)"
          value={part.current}
          step={0.1}
          onChange={(v) => edit(() => (part.current = v))}
        />
        {pair && (
          <NumberField
            label="結合係数 k (−1〜1)"
            value={owner.coupling ?? 0}
            step={0.1}
            onChange={(v) => edit(() => (owner.coupling = Math.max(-1, Math.min(1, v))))}
          />
        )}
      </div>
      {others.length > 0 && (
        <label className="block space-y-1">
          <span className="text-[11px] text-ink-soft">相互誘導の相手</span>
          <select
            className="field"
            value={partner?.id ?? ''}
            onChange={(e) => edit(() => couple(e.target.value))}
          >
            <option value="">なし</option>
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {partName(p)}
              </option>
            ))}
          </select>
        </label>
      )}
      {pair && (
        <p className="text-[11px] leading-relaxed text-ink-soft">
          相互インダクタンス M = k√(L₁L₂) = {formatReading(pair.mutual)} H。k = 1
          は、磁束がもれないとき。巻き数の比は √(L₂/L₁) になります。
        </p>
      )}
    </div>
  );
}

/** 動く導線を付ける物体と、導線の抵抗 */
function WireTarget({ world, part, onMutate }: EditorProps<PartOf<'conductor'>>) {
  const { conductor } = part;
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      <label className="block space-y-1">
        <span className="text-[11px] text-ink-soft">付ける物体</span>
        <select
          className="field"
          value={conductor.targetId}
          onChange={(e) => {
            conductor.targetId = e.target.value;
            if (world.bodies.some((b) => b.id === conductor.targetId)) {
              conductor.targetLocal = { x: 0, y: 0 };
            } else delete conductor.targetLocal;
            delete conductor.reaction;
            onMutate();
          }}
        >
          {world.particles
            .filter((p) => !p.gasBoxId)
            .map((p) => (
              <option key={p.id} value={p.id}>
                P{p.label}
              </option>
            ))}
          {world.bodies.map((b) => (
            <option key={b.id} value={b.id}>
              B{b.label}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label="導線の抵抗 (Ω)"
        value={part.resistance}
        step={0.1}
        min={0}
        onChange={(v) => {
          part.resistance = Math.max(0, v);
          onMutate();
        }}
      />
    </div>
  );
}

type Quantity = 'current' | 'voltage' | 'charge';
const QUANTITIES: Record<Quantity, { label: string; unit: string }> = {
  current: { label: '電流', unit: 'A' },
  voltage: { label: '電圧', unit: 'V' },
  charge: { label: '電気量', unit: 'C' },
};

function PartChart({ samples, part }: { samples: readonly PartSample[]; part: CircuitPart }) {
  const isMeter = part.kind === 'ammeter' || part.kind === 'voltmeter';
  const available: Quantity[] =
    part.kind === 'wire' || part.kind === 'ammeter'
      ? ['current']
      : part.kind === 'voltmeter'
        ? ['voltage']
        : part.kind === 'capacitor'
          ? ['charge', 'voltage', 'current']
          : ['current', 'voltage'];
  const [chosen, setChosen] = useState<Quantity>(available[0]);
  const quantity = available.includes(chosen) ? chosen : available[0];
  const { label, unit } = QUANTITIES[quantity];
  return (
    <div className="space-y-1.5">
      {!isMeter && available.length > 1 && (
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

const WIDTH = 308;
const HEIGHT = 130;
const PLOT = { left: 34, right: 8, top: 8, bottom: 18 };

/** 電圧と電流の関係（特性曲線）と、いまの状態 */
function CharacteristicPlot({
  part,
  current,
  voltage,
}: {
  part: PartOf<'bulb'> | PartOf<'diode'>;
  current: number;
  voltage: number;
}) {
  const isBulb = part.kind === 'bulb';
  const topCurrent = niceCeil(Math.max(Math.abs(current) * 1.25, isBulb ? part.warmCurrent * 2 : 1));
  const topVoltage = niceCeil(
    isBulb
      ? bulbVoltage(part, topCurrent).voltage
      : Math.max(1, part.forwardVoltage * 2, Math.abs(voltage) * 1.25)
  );
  // 電球は向きによらないので、正の側だけを描く
  const [lowV, lowI] = isBulb ? [0, 0] : [-topVoltage, -topCurrent / 4];
  const toX = (v: number) =>
    PLOT.left + ((v - lowV) / (topVoltage - lowV)) * (WIDTH - PLOT.left - PLOT.right);
  const toY = (i: number) =>
    PLOT.top + ((topCurrent - i) / (topCurrent - lowI)) * (HEIGHT - PLOT.top - PLOT.bottom);
  const curve = isBulb
    ? Array.from({ length: 41 }, (_, k) => {
        const i = (topCurrent * k) / 40;
        return [bulbVoltage(part, i).voltage, i];
      })
    : [
        [lowV, 0],
        [part.forwardVoltage, 0],
        [part.forwardVoltage, topCurrent],
      ];
  const at = isBulb ? [Math.abs(voltage), Math.abs(current)] : [voltage, current];

  return (
    <>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`電圧と電流の関係。いまは ${formatReading(at[0])} V で ${formatReading(at[1])} A`}
        className="block w-full bg-paper"
      >
        <line x1={PLOT.left} x2={WIDTH - PLOT.right} y1={toY(0)} y2={toY(0)} stroke={INK_SOFT} />
        <line x1={toX(0)} x2={toX(0)} y1={PLOT.top} y2={HEIGHT - PLOT.bottom} stroke={INK_SOFT} />
        <polyline
          fill="none"
          stroke={INKS.blue}
          strokeWidth="2"
          points={curve.map(([v, i]) => `${toX(v).toFixed(1)},${toY(i).toFixed(1)}`).join(' ')}
        />
        <circle cx={toX(at[0])} cy={toY(at[1])} r="4" fill={INK} />
        <text x={PLOT.left - 5} y={PLOT.top + 8} fontSize="10" textAnchor="end" fill={INK_SOFT}>
          {formatTick(topCurrent)}
        </text>
        <text x={WIDTH - PLOT.right} y={HEIGHT - 5} fontSize="10" textAnchor="end" fill={INK_SOFT}>
          {formatTick(topVoltage)}
        </text>
        <text x={toX(0)} y={HEIGHT - 5} fontSize="10" textAnchor="middle" fill={INK_SOFT}>
          0
        </text>
      </svg>
      <p className="text-[11px] text-ink-soft">縦が電流 (A)、横が電圧 (V)。黒い点がいまの状態</p>
    </>
  );
}

const formatTick = (v: number) => String(Number(v.toPrecision(3)));
const niceCeil = (v: number) => {
  const step = niceStep(v, 4);
  return Math.ceil(v / step - 1e-9) * step;
};
