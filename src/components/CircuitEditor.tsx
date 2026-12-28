import { readCircuit } from '../engine/circuits';
import { conductorCoupling, positionAlong } from '../engine/conductors';
import type { CircuitMonitor } from '../engine/circuitMonitor';
import { EntityIndex, linkEndLabel } from '../engine/links';
import type { Circuit, CircuitSource, Conductor, WorldState } from '../engine/types';
import { couplingText, formatReading } from '../renderer/circuits';
import { CircuitChart } from './CircuitChart';
import { CheckField, NumberField, Segmented } from './ui';

const SHAPES = [
  { value: 'coil', label: 'コイル' },
  { value: 'bar', label: '導体棒' },
  { value: 'wire', label: '垂直な導線' },
] as const;

const SOURCES: { value: CircuitSource['kind']; label: string }[] = [
  { value: 'none', label: 'なし' },
  { value: 'dc', label: '直流' },
  { value: 'ac', label: '交流' },
  { value: 'position', label: '位置' },
];

const degrees = (rad: number) => Math.round(((rad * 180) / Math.PI) * 10) / 10;

/** 回路の設定: 導線・部品・電源と、計器の読み */
export function CircuitEditor({
  world,
  circuit,
  monitor,
  onMutate,
}: {
  world: WorldState;
  circuit: Circuit;
  monitor: CircuitMonitor;
  onMutate: () => void;
}) {
  const entities = new EntityIndex(world);
  const reading = readCircuit(world, entities, circuit);
  const edit = (change: () => void) => {
    change();
    onMutate();
  };

  /** 位置に応じた電源の原点にする、1 本目の導線のいまの位置 */
  const currentPosition = () => {
    const c = circuit.conductors[0];
    const anchor = c && entities.anchor(c.targetId, c.targetLocal);
    return anchor ? positionAlong(c, anchor) : 0;
  };

  const changeSource = (kind: CircuitSource['kind']) => {
    if (kind === 'dc') circuit.source = { kind, voltage: 3 };
    else if (kind === 'ac') circuit.source = { kind, amplitude: 3, frequency: 1 };
    else if (kind === 'position') {
      circuit.source = { kind, maxVoltage: 5, k: 2, origin: currentPosition() };
    } else circuit.source = { kind };
  };

  const { source } = circuit;
  // 位置に応じた電源は、位置を測る導線があるときだけ選べる
  const sources = SOURCES.filter((s) => s.value !== 'position' || circuit.conductors.length > 0);

  return (
    <div className="space-y-3">
      <CheckField
        label="スイッチを閉じる"
        checked={circuit.closed}
        onChange={(v) => edit(() => (circuit.closed = v))}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="抵抗 R (Ω)"
          value={circuit.resistance}
          step={0.1}
          min={0}
          onChange={(v) => edit(() => (circuit.resistance = Math.max(0, v)))}
        />
        <NumberField
          label="コイル L (H)"
          value={circuit.inductance}
          step={0.1}
          min={0}
          onChange={(v) => edit(() => (circuit.inductance = Math.max(0, v)))}
        />
      </div>
      <CheckField
        label="コンデンサー"
        checked={circuit.capacitance !== undefined}
        onChange={(v) =>
          edit(() => {
            if (v) circuit.capacitance = 0.1;
            else delete circuit.capacitance;
            circuit.charge = 0;
          })
        }
      />
      {circuit.capacitance !== undefined && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <NumberField
            label="電気容量 C (F)"
            value={circuit.capacitance}
            step={0.01}
            min={0.001}
            onChange={(v) => edit(() => (circuit.capacitance = Math.max(0.001, v)))}
          />
          <NumberField
            label="電気量 Q (C)"
            value={circuit.charge}
            step={0.1}
            onChange={(v) => edit(() => (circuit.charge = v))}
          />
        </div>
      )}

      <div className="space-y-1">
        <span className="text-[11px] text-ink-soft">電源</span>
        <Segmented
          options={sources}
          value={source.kind}
          onChange={(kind) => edit(() => changeSource(kind))}
        />
      </div>
      {source.kind === 'dc' && (
        <NumberField
          label="電圧 E (V)"
          value={source.voltage}
          step={0.5}
          onChange={(v) => edit(() => (source.voltage = v))}
        />
      )}
      {source.kind === 'ac' && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <NumberField
            label="電圧の最大値 (V)"
            value={source.amplitude}
            step={0.5}
            min={0}
            onChange={(v) => edit(() => (source.amplitude = Math.max(0, v)))}
          />
          <NumberField
            label="周波数 f (Hz)"
            value={source.frequency}
            step={0.1}
            min={0}
            onChange={(v) => edit(() => (source.frequency = Math.max(0, v)))}
          />
        </div>
      )}
      {source.kind === 'position' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <NumberField
              label="最大の電圧 (V)"
              value={source.maxVoltage}
              step={0.1}
              min={0}
              onChange={(v) => edit(() => (source.maxVoltage = Math.max(0, v)))}
            />
            <NumberField
              label="位置の感度 k (rad/m)"
              value={source.k}
              step={0.1}
              min={0}
              onChange={(v) => edit(() => (source.k = Math.max(0, v)))}
            />
          </div>
          <p className="text-[11px] leading-relaxed text-ink-soft">
            導線が原点から z ずれると、元へ戻す向きに 最大の電圧 × sin(kz) をかけます。いまのずれは{' '}
            {formatReading(currentPosition() - source.origin)} m。
          </p>
          <button
            type="button"
            className="btn w-full"
            onClick={() => edit(() => (source.origin = currentPosition()))}
          >
            いまの位置を原点にする
          </button>
        </div>
      )}

      {circuit.conductors.map((c, i) => (
        <ConductorFields
          key={`${c.targetId}_${i}`}
          title={`導線${circuit.conductors.length > 1 ? ` ${i + 1}` : ''}（${linkEndLabel(world, c.targetId, c.targetLocal)}）`}
          world={world}
          conductor={c}
          force={reading.forces[i]}
          onMutate={onMutate}
          onDetach={() => edit(() => circuit.conductors.splice(i, 1))}
        />
      ))}

      <div className="subsection space-y-2.5">
        <h3 className="font-bold">計器の読み</h3>
        <dl className="space-y-1">
          <Row label="電流 I" value={reading.current} unit="A" />
          <Row label="抵抗の電圧 RI" value={reading.resistorVoltage} unit="V" />
          {circuit.conductors.length > 0 && (
            <Row label="誘導起電力" value={reading.emf} unit="V" />
          )}
          {source.kind !== 'none' && (
            <Row label="電源の電圧" value={reading.sourceVoltage} unit="V" />
          )}
          {circuit.capacitance !== undefined && (
            <Row label="コンデンサーの電圧 Q/C" value={reading.capacitorVoltage} unit="V" />
          )}
        </dl>
        <CircuitChart samples={monitor.read(circuit.id)} circuit={circuit} />
      </div>
    </div>
  );
}

export function ConductorFields({
  title,
  world,
  conductor: c,
  force,
  onMutate,
  onDetach,
}: {
  title: string;
  world: WorldState;
  conductor: Conductor;
  force: number;
  onMutate: () => void;
  onDetach?: () => void;
}) {
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  const { shape } = c;
  const usesWorldField = shape.kind === 'bar' && c.field === undefined;
  /** 導線のある所にかかっている、一様な磁場と区切った磁場の合計 */
  const localField = () => {
    const anchor = new EntityIndex(world).anchor(c.targetId, c.targetLocal);
    if (!anchor) return 0;
    const bar: Conductor = { ...c, field: undefined, shape: { kind: 'bar', length: 1 } };
    return conductorCoupling(world, shape.kind === 'bar' ? { ...bar, shape } : bar, anchor) /
      (shape.kind === 'bar' ? shape.length : 1);
  };

  return (
    <div className="subsection space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">{title}</h3>
        {onDetach && (
          <button type="button" className="danger-link" onClick={onDetach}>
            外す
          </button>
        )}
      </div>
      <Segmented
        options={SHAPES}
        value={shape.kind}
        onChange={(kind) =>
          edit(() => {
            c.field ??= localField() || 1;
            c.shape =
              kind === 'coil'
                ? { kind, turns: 10, radius: 0.1 }
                : kind === 'bar'
                  ? { kind, length: 0.6 }
                  : { kind, length: 0.6, outward: true };
          })
        }
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {shape.kind === 'coil' ? (
          <>
            <NumberField
              label="巻き数 N"
              value={shape.turns}
              step={1}
              min={1}
              onChange={(v) => edit(() => (shape.turns = Math.max(1, Math.round(v))))}
            />
            <NumberField
              label="半径 r (m)"
              value={shape.radius}
              step={0.01}
              min={0.01}
              onChange={(v) => edit(() => (shape.radius = Math.max(0.01, v)))}
            />
          </>
        ) : (
          <NumberField
            label="長さ ℓ (m)"
            value={shape.length}
            step={0.1}
            min={0.05}
            onChange={(v) => edit(() => (shape.length = Math.max(0.05, v)))}
          />
        )}
        <NumberField
          label="磁場 B (T)"
          value={c.field ?? localField()}
          step={0.1}
          disabled={usesWorldField}
          onChange={(v) => edit(() => (c.field = v))}
        />
        <NumberField
          label="力の向き (°)"
          value={degrees(c.angle)}
          step={15}
          onChange={(v) => edit(() => (c.angle = (v * Math.PI) / 180))}
        />
      </div>
      {shape.kind === 'wire' && (
        <CheckField
          label="正の電流が手前向き ⊙"
          checked={shape.outward}
          onChange={(v) => edit(() => (shape.outward = v))}
        />
      )}
      {shape.kind === 'bar' && (
        <CheckField
          label="置いてある磁場を使う"
          checked={usesWorldField}
          onChange={(v) =>
            edit(() => {
              if (v) delete c.field;
              else c.field = localField();
            })
          }
        />
      )}
      <dl className="space-y-1">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">{shape.kind === 'coil' ? 'Bℓ = 2πNrB' : 'Bℓ'}</dt>
          <dd>{couplingText(world, c)}</dd>
        </div>
        <Row label="受ける力 BℓI" value={force} unit="N" />
      </dl>
    </div>
  );
}

export function Row({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd>
        {formatReading(value)} {unit}
      </dd>
    </div>
  );
}
