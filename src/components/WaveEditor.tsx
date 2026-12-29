import { MIN_REGION_SIZE } from '../engine/fields';
import type {
  RegionShape,
  WaveEnd,
  WaveLine,
  WaveObserver,
  WavePulse,
  WaveRegion,
  WaveSource,
  WaveTank,
  WorldState,
} from '../engine/types';
import { restartWaveLine } from '../engine/waveLines';
import { restartWaveTank, waveTankState } from '../engine/waveTanks';
import {
  MAX_WAVE_SPEED,
  MIN_LINE_LENGTH,
  MIN_TANK_SIZE,
  MIN_WAVE_SPEED,
  resonances,
  tankOf,
} from '../engine/waves';
import type { WaveItemKind } from './CanvasView';
import { CheckField, NumberField, Segmented, SliderField } from './ui';

interface WaveSelection {
  kind: WaveItemKind;
  id: string;
}

const DEG = Math.PI / 180;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const speedOf = (v: number) => clamp(v, MIN_WAVE_SPEED, MAX_WAVE_SPEED);

export function waveTitle(world: WorldState, { kind, id }: WaveSelection): string {
  if (kind === 'wave-line') {
    return world.waveLines.find((l) => l.id === id)?.kind === 'pipe' ? '気柱' : '弦';
  }
  if (kind === 'wave-observer') {
    const observers = tankOf(world, id)?.observers ?? [];
    return `観測点 ${observers.findIndex((o) => o.id === id) + 1}`;
  }
  return { 'wave-tank': '水面', 'wave-source': '波源', 'wave-region': '波の速さが違う範囲' }[kind];
}

/** 波の要素の設定 */
export function WaveEditor({
  world,
  selection: { kind, id },
  onMutate,
}: {
  world: WorldState;
  selection: WaveSelection;
  onMutate: () => void;
}) {
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  if (kind === 'wave-line') {
    const line = world.waveLines.find((l) => l.id === id);
    return line ? <LineEditor line={line} edit={edit} /> : null;
  }
  const tank = tankOf(world, id);
  if (!tank) return null;
  if (kind === 'wave-tank') return <TankEditor tank={tank} edit={edit} />;
  const source = tank.sources.find((s) => s.id === id);
  if (source) return <SourceEditor world={world} tank={tank} source={source} edit={edit} />;
  const region = tank.regions.find((r) => r.id === id);
  if (region) return <RegionEditor region={region} edit={edit} />;
  const observer = tank.observers.find((o) => o.id === id);
  return observer ? <ObserverEditor observer={observer} edit={edit} /> : null;
}

type Edit = (change: () => void) => void;

const STRING_ENDS: { value: WaveEnd; label: string }[] = [
  { value: 'fixed', label: '固定端' },
  { value: 'free', label: '自由端' },
  { value: 'absorbing', label: '波が戻らない' },
];
const PIPE_ENDS: { value: WaveEnd; label: string }[] = [
  { value: 'fixed', label: '閉じた端' },
  { value: 'free', label: '開いた端' },
  { value: 'absorbing', label: '波が戻らない' },
];

function LineEditor({ line, edit }: { line: WaveLine; edit: Edit }) {
  const { source, joint } = line;
  const ends = line.kind === 'pipe' ? PIPE_ENDS : STRING_ENDS;
  const frequencies = resonances(line, 4);
  return (
    <div className="space-y-3">
      {line.kind === 'pipe' && (
        <p className="leading-relaxed text-ink-soft">
          青い線は、空気が右へずれた距離を縦に描いたものです。粒の混んだ所が密、すいた所が疎です。
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="長さ L (m)"
          value={line.length}
          step={0.1}
          min={MIN_LINE_LENGTH}
          onChange={(v) => edit(() => (line.length = Math.max(MIN_LINE_LENGTH, v)))}
        />
        <NumberField
          label="波が弱まる割合 (1/s)"
          value={line.damping}
          step={0.05}
          min={0}
          onChange={(v) => edit(() => (line.damping = Math.max(0, v)))}
        />
      </div>
      <SliderField
        label="波の速さ v"
        value={line.speed}
        min={MIN_WAVE_SPEED}
        max={MAX_WAVE_SPEED}
        step={0.05}
        unit="m/s"
        onChange={(v) => edit(() => (line.speed = speedOf(v)))}
      />
      {(['left', 'right'] as const).map((side) => (
        <div key={side} className="space-y-1">
          <p className="text-[11px] text-ink-soft">{side === 'left' ? '左の端' : '右の端'}</p>
          <Segmented
            options={ends}
            value={line[side]}
            onChange={(v) => edit(() => (line[side] = v))}
          />
        </div>
      ))}

      <CheckField
        label="左の端で波を起こし続ける"
        checked={source !== undefined}
        onChange={(v) =>
          edit(() => {
            if (v) line.source = { amplitude: 0.02, frequency: frequencies[1] ?? 1 };
            else delete line.source;
          })
        }
      />
      {source && (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <NumberField
              label="振幅 (m)"
              value={source.amplitude}
              step={0.005}
              min={0}
              onChange={(v) => edit(() => (source.amplitude = clamp(v, 0, 1)))}
            />
            <NumberField
              label="振動数 f (Hz)"
              value={source.frequency}
              step={0.05}
              min={0}
              onChange={(v) => edit(() => (source.frequency = clamp(v, 0, 50)))}
            />
          </div>
          {frequencies.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] text-ink-soft">共鳴する振動数に合わせる (Hz)</p>
              <div className="flex gap-1.5">
                {frequencies.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="btn flex-1"
                    onClick={() => edit(() => (source.frequency = f))}
                  >
                    {Number(f.toFixed(3))}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <CheckField
        label="途中で波の速さを変える"
        checked={joint !== undefined}
        onChange={(v) =>
          edit(() => {
            if (v) line.joint = { position: 0.5, speed: speedOf(line.speed / 2) };
            else delete line.joint;
          })
        }
      />
      {joint && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <NumberField
            label="境目の位置 (0〜1)"
            value={joint.position}
            step={0.05}
            min={0.1}
            onChange={(v) => edit(() => (joint.position = clamp(v, 0.1, 0.9)))}
          />
          <NumberField
            label="右側での速さ (m/s)"
            value={joint.speed}
            step={0.1}
            min={MIN_WAVE_SPEED}
            onChange={(v) => edit(() => (joint.speed = speedOf(v)))}
          />
        </div>
      )}

      <PulseList line={line} edit={edit} />

      <CheckField
        label="右へ進む波と左へ進む波を分けて描く"
        checked={line.showParts}
        onChange={(v) => edit(() => (line.showParts = v))}
      />
      <CheckField
        label="揺れの幅と節を描く"
        checked={line.showEnvelope}
        onChange={(v) => edit(() => (line.showEnvelope = v))}
      />
      <button type="button" className="btn w-full" onClick={() => edit(() => restartWaveLine(line))}>
        この波を始めからやり直す
      </button>
    </div>
  );
}

const PULSE_SHAPES: { value: WavePulse['shape']; label: string }[] = [
  { value: 'hump', label: '山' },
  { value: 'triangle', label: '三角' },
  { value: 'square', label: '四角' },
  { value: 'sine', label: '山と谷' },
];
const DIRECTIONS: { value: WavePulse['direction']; label: string }[] = [
  { value: 'left', label: '左へ' },
  { value: 'rest', label: '静かに放す' },
  { value: 'right', label: '右へ' },
];

function PulseList({ line, edit }: { line: WaveLine; edit: Edit }) {
  return (
    <div className="space-y-3 border-t border-rule pt-3">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">始めの波の形</h3>
        <button
          type="button"
          className="text-link"
          onClick={() =>
            edit(() =>
              line.pulses.push({
                shape: 'hump',
                center: line.length / 2,
                width: line.length / 5,
                amplitude: 0.2,
                direction: 'right',
              })
            )
          }
        >
          足す
        </button>
      </div>
      {line.pulses.map((pulse, i) => (
        <div key={i} className="space-y-2.5 border-l-2 border-rule pl-3">
          <div className="flex items-center justify-between">
            <span>波 {i + 1}</span>
            <button
              type="button"
              className="danger-link"
              onClick={() => edit(() => line.pulses.splice(i, 1))}
            >
              削除
            </button>
          </div>
          <Segmented
            options={PULSE_SHAPES}
            value={pulse.shape}
            onChange={(v) => edit(() => (pulse.shape = v))}
          />
          <Segmented
            options={DIRECTIONS}
            value={pulse.direction}
            onChange={(v) => edit(() => (pulse.direction = v))}
          />
          <div className="grid grid-cols-3 gap-x-2">
            <NumberField
              label="中心 (m)"
              value={pulse.center}
              step={0.1}
              onChange={(v) => edit(() => (pulse.center = clamp(v, 0, line.length)))}
            />
            <NumberField
              label="幅 (m)"
              value={pulse.width}
              step={0.1}
              min={0.05}
              onChange={(v) => edit(() => (pulse.width = Math.max(0.05, v)))}
            />
            <NumberField
              label="高さ (m)"
              value={pulse.amplitude}
              step={0.05}
              onChange={(v) => edit(() => (pulse.amplitude = clamp(v, -2, 2)))}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function TankEditor({ tank, edit }: { tank: WaveTank; edit: Edit }) {
  return (
    <div className="space-y-3">
      <p className="leading-relaxed text-ink-soft">
        青が山、黄土色が谷です。直線壁・台の曲線・固定した剛体が障害物になります。
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="幅 (m)"
          value={tank.width}
          step={0.1}
          min={MIN_TANK_SIZE}
          onChange={(v) => edit(() => (tank.width = clamp(v, MIN_TANK_SIZE, 50)))}
        />
        <NumberField
          label="高さ (m)"
          value={tank.height}
          step={0.1}
          min={MIN_TANK_SIZE}
          onChange={(v) => edit(() => (tank.height = clamp(v, MIN_TANK_SIZE, 50)))}
        />
      </div>
      <SliderField
        label="波の速さ v"
        value={tank.speed}
        min={MIN_WAVE_SPEED}
        max={MAX_WAVE_SPEED}
        step={0.05}
        unit="m/s"
        onChange={(v) => edit(() => (tank.speed = speedOf(v)))}
      />
      <SliderField
        label="色の濃さ"
        value={tank.contrast ?? 1}
        min={0.25}
        max={5}
        step={0.25}
        unit="倍"
        onChange={(v) => edit(() => (tank.contrast = v))}
      />
      <CheckField
        label="左右の端で反射する"
        checked={!tank.openX}
        onChange={(v) => edit(() => (tank.openX = !v))}
      />
      <CheckField
        label="上下の端で反射する"
        checked={!tank.openY}
        onChange={(v) => edit(() => (tank.openY = !v))}
      />
      <NumberField
        label="波が弱まる割合 (1/s)"
        value={tank.damping}
        step={0.05}
        min={0}
        onChange={(v) => edit(() => (tank.damping = Math.max(0, v)))}
      />
      <CheckField
        label="波の強さを測るスクリーンを置く"
        checked={tank.screenX !== undefined}
        onChange={(v) =>
          edit(() => {
            if (v) tank.screenX = tank.x + tank.width * 0.85;
            else delete tank.screenX;
          })
        }
      />
      {tank.screenX !== undefined && (
        <SliderField
          label="スクリーンの、左端からの距離"
          value={tank.screenX - tank.x}
          min={0}
          max={tank.width}
          step={0.05}
          unit="m"
          onChange={(v) => edit(() => (tank.screenX = tank.x + v))}
        />
      )}
      <button type="button" className="btn w-full" onClick={() => edit(() => restartWaveTank(tank))}>
        水面を静かにして、波をやり直す
      </button>
    </div>
  );
}

function VelocityFields({ item, edit }: { item: { vx: number; vy: number }; edit: Edit }) {
  return (
    <div className="grid grid-cols-2 gap-x-3">
      <NumberField
        label="動く速さ 横 (m/s)"
        value={item.vx}
        step={0.1}
        onChange={(v) => edit(() => (item.vx = clamp(v, -10, 10)))}
      />
      <NumberField
        label="動く速さ 縦 (m/s)"
        value={item.vy}
        step={0.1}
        onChange={(v) => edit(() => (item.vy = clamp(v, -10, 10)))}
      />
    </div>
  );
}

function PositionFields({ item, edit }: { item: { x: number; y: number }; edit: Edit }) {
  return (
    <div className="grid grid-cols-2 gap-x-3">
      <NumberField label="位置 X (m)" value={item.x} step={0.1} onChange={(v) => edit(() => (item.x = v))} />
      <NumberField label="位置 Y (m)" value={item.y} step={0.1} onChange={(v) => edit(() => (item.y = v))} />
    </div>
  );
}

const SOURCE_KINDS: { value: WaveSource['kind']; label: string }[] = [
  { value: 'point', label: '点（円形の波）' },
  { value: 'line', label: '線（まっすぐな波）' },
];

/** 1 波長に必要な点の数。これより少ないと、波が遅く伝わる */
const POINTS_PER_WAVE = 8;

function SourceEditor({
  world,
  tank,
  source,
  edit,
}: {
  world: WorldState;
  tank: WaveTank;
  source: WaveSource;
  edit: Edit;
}) {
  const slowest = tank.regions.reduce((min, r) => Math.min(min, r.speed), tank.speed);
  const finest = POINTS_PER_WAVE * waveTankState(world, tank).dx;
  const isTooShort = source.frequency > 0 && slowest / source.frequency < finest;
  return (
    <div className="space-y-3">
      <Segmented
        options={SOURCE_KINDS}
        value={source.kind}
        onChange={(v) => edit(() => (source.kind = v))}
      />
      <SliderField
        label="振動数 f"
        value={source.frequency}
        min={0}
        max={10}
        step={0.05}
        unit="Hz"
        onChange={(v) => edit(() => (source.frequency = v))}
      />
      {source.frequency > 0 && (
        <p className="text-[11px] text-ink-soft">
          波長 λ = v/f = {Number((tank.speed / source.frequency).toPrecision(3))} m
        </p>
      )}
      {isTooShort && (
        <p className="leading-relaxed">
          波長が短すぎて、正しく計算できません。波長を {finest.toFixed(2)} m
          より長くするか、水面を小さくしてください。
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="振幅 (m)"
          value={source.amplitude}
          step={0.01}
          min={0}
          onChange={(v) => edit(() => (source.amplitude = clamp(v, 0, 1)))}
        />
        <NumberField
          label="始めの位相 (°)"
          value={source.phase / DEG}
          step={15}
          onChange={(v) => edit(() => (source.phase = v * DEG))}
        />
        {source.kind === 'line' && (
          <>
            <NumberField
              label="線の長さ (m)"
              value={source.length}
              step={0.1}
              min={0.1}
              onChange={(v) => edit(() => (source.length = clamp(v, 0.1, 50)))}
            />
            <NumberField
              label="線の向き (°)"
              value={source.angle / DEG}
              step={5}
              onChange={(v) => edit(() => (source.angle = v * DEG))}
            />
          </>
        )}
      </div>
      <PositionFields item={source} edit={edit} />
      <VelocityFields item={source} edit={edit} />
    </div>
  );
}

const REGION_SHAPES: { value: RegionShape['kind']; label: string }[] = [
  { value: 'rect', label: '長方形' },
  { value: 'circle', label: '円' },
];

function RegionEditor({ region, edit }: { region: WaveRegion; edit: Edit }) {
  const { shape } = region;
  const size = (v: number) => clamp(v, MIN_REGION_SIZE, 50);
  return (
    <div className="space-y-3">
      <p className="leading-relaxed text-ink-soft">
        水が浅いほど、波は遅く伝わります。境目で波の向きが変わります（屈折）。
      </p>
      <SliderField
        label="この中での波の速さ"
        value={region.speed}
        min={MIN_WAVE_SPEED}
        max={MAX_WAVE_SPEED}
        step={0.05}
        unit="m/s"
        onChange={(v) => edit(() => (region.speed = speedOf(v)))}
      />
      <Segmented
        options={REGION_SHAPES}
        value={shape.kind}
        onChange={(kind) => {
          if (kind === shape.kind) return;
          edit(() => {
            region.shape =
              shape.kind === 'rect'
                ? { kind: 'circle', radius: Math.min(shape.width, shape.height) / 2 }
                : { kind: 'rect', width: 2 * shape.radius, height: 2 * shape.radius };
          });
        }}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {shape.kind === 'rect' ? (
          <>
            <NumberField
              label="幅 (m)"
              value={shape.width}
              step={0.1}
              min={MIN_REGION_SIZE}
              onChange={(v) => edit(() => (shape.width = size(v)))}
            />
            <NumberField
              label="高さ (m)"
              value={shape.height}
              step={0.1}
              min={MIN_REGION_SIZE}
              onChange={(v) => edit(() => (shape.height = size(v)))}
            />
            <NumberField
              label="傾き (°)"
              value={region.angle / DEG}
              step={5}
              onChange={(v) => edit(() => (region.angle = v * DEG))}
            />
          </>
        ) : (
          <NumberField
            label="半径 (m)"
            value={shape.radius}
            step={0.1}
            min={MIN_REGION_SIZE}
            onChange={(v) => edit(() => (shape.radius = size(v)))}
          />
        )}
      </div>
      <PositionFields item={region} edit={edit} />
    </div>
  );
}

function ObserverEditor({ observer, edit }: { observer: WaveObserver; edit: Edit }) {
  return (
    <div className="space-y-3">
      <p className="leading-relaxed text-ink-soft">
        この場所の水面の高さを記録します。揺れのグラフと振動数は「解析」に出ます。
      </p>
      <PositionFields item={observer} edit={edit} />
      <VelocityFields item={observer} edit={edit} />
    </div>
  );
}
