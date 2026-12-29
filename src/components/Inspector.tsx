import type { MutableRefObject, ReactNode } from 'react';
import {
  CURVE_KIND_META,
  createDefaultCurveSpec,
  generateCurvePoints,
  type FamousCurveKind,
} from '../engine/curveUtils';
import { loadRatio } from '../engine/breakage';
import type { CircuitMonitor } from '../engine/circuitMonitor';
import { pulleyPath } from '../engine/constraints';
import { findSplittable, isHeld } from '../engine/events';
import { areDiscsTouching } from '../engine/joints';
import { EntityIndex, linkEndLabel, linkTouches, sliderOffsets } from '../engine/links';
import { PART_INFO, type PartOf } from '../engine/networks';
import { computeBodyInertia } from '../engine/rigidBodyUtils';
import type {
  BodyMotionType,
  BodyShape,
  Breakable,
  CircuitPart,
  CurveMode,
  CurveSpec,
  EventAction,
  GearKind,
  GearLink,
  KinematicMotion,
  LinkEnds,
  Pulley,
  Slider,
  ThrusterMode,
  WallCurve,
  WorldState,
} from '../engine/types';
import { isWaveSelection, type Selection } from './CanvasView';
import { CircuitEditor } from './CircuitEditor';
import { CircuitPartEditor } from './CircuitPartEditor';
import { addEvent, EventList } from './EventList';
import { FieldRegionEditor } from './FieldRegionEditor';
import { CylinderEditor } from './CylinderEditor';
import { GasBoxEditor } from './GasBoxEditor';
import { BodyHeatFields, HeatLinkEditor, PipeEditor } from './HeatEditor';
import { CheckField, NumberField, Section, Segmented, SliderField } from './ui';
import { WaveEditor, waveTitle } from './WaveEditor';

interface InspectorProps {
  worldRef: MutableRefObject<WorldState>;
  selection: Selection;
  circuitMonitor: CircuitMonitor;
  onMutateWorld: () => void;
  onDeleteSelection: (sel: NonNullable<Selection>) => void;
  onDeleteCircuit: (part: CircuitPart) => void;
}

/** 輪の半径を変え、いまの位置で紐がちょうど張る長さにする。輪が両端に届く大きさにはしない */
function setPulleyRadius(world: WorldState, pulley: Pulley, radius: number): void {
  const entities = new EntityIndex(world);
  const a = entities.anchor(pulley.aId, pulley.aLocal);
  const b = entities.anchor(pulley.bId, pulley.bLocal);
  const p = entities.anchor(pulley.pulleyId, pulley.pulleyLocal);
  const path = a && b && p && pulleyPath(a, b, p, radius);
  if (!path) return;
  pulley.length = path.length;
  if (radius > 0) pulley.radius = radius;
  else delete pulley.radius;
}

function getShapeLabel(shape: BodyShape): string {
  switch (shape.kind) {
    case 'circle':
      return '円盤';
    case 'rect':
      return '長方形';
    case 'right-triangle':
      return '直角三角形';
    case 'equilateral-triangle':
      return '正三角形';
  }
}

function ensureKinematic(body: { kinematic?: KinematicMotion }): KinematicMotion {
  if (!body.kinematic) {
    body.kinematic = { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 0 };
  }
  return body.kinematic;
}

const MOTION_OPTIONS: { value: BodyMotionType; label: string }[] = [
  { value: 'static', label: '固定' },
  { value: 'dynamic', label: '自由' },
  { value: 'kinematic', label: '決まった動き' },
];

const THRUSTER_MODES: { value: ThrusterMode; label: string }[] = [
  { value: 'constant', label: '一定推力' },
  { value: 'oscillating', label: '周期外力' },
  { value: 'manual', label: '手動噴射' },
];

const GEAR_KINDS: { value: GearKind; label: string }[] = [
  { value: 'mesh', label: '歯車（逆に回る）' },
  { value: 'belt', label: 'ベルト（同じ向き）' },
];

const endsLabel = (world: WorldState, link: LinkEnds) =>
  `${linkEndLabel(world, link.aId, link.aLocal)} – ${linkEndLabel(world, link.bId, link.bLocal)}`;

/** 取り付いている点を動かさずに、スライダーの向きだけを変える */
function rotateSliderAround(world: WorldState, slider: Slider, angle: number): void {
  const anchor = new EntityIndex(world).anchor(slider.targetId, slider.targetLocal);
  if (anchor) {
    const { along } = sliderOffsets(slider, anchor);
    slider.x = anchor.x - along * Math.cos(angle);
    slider.y = anchor.y - along * Math.sin(angle);
  }
  slider.angle = angle;
}

function describeGearRatio(world: WorldState, gear: GearLink): string {
  const [a, b] = [gear.bodyAId, gear.bodyBId].map((id) => world.bodies.find((x) => x.id === id));
  if (a?.shape.kind !== 'circle' || b?.shape.kind !== 'circle') {
    return '円盤どうしのときだけ働きます。';
  }
  if (gear.kind === 'mesh' && !areDiscsTouching(a, b)) {
    return '離れているので、いまは力が伝わりません。近づけるとかみ合います。';
  }
  const ratio = a.shape.radius / b.shape.radius;
  return `B${a.label} が 1 回転すると、B${b.label} は ${ratio.toFixed(2)} 回転します。`;
}

const CURVE_MODES: { value: CurveMode; label: string }[] = [
  { value: 'ramp', label: '台 (片面接触)' },
  { value: 'rail', label: 'レール (拘束)' },
];

export function Inspector({
  worldRef,
  selection,
  circuitMonitor,
  onMutateWorld,
  onDeleteSelection,
  onDeleteCircuit,
}: InspectorProps) {
  const world = worldRef.current;
  const { settings } = world;
  const { frame } = settings;

  const particle =
    selection?.kind === 'particle'
      ? world.particles.find((p) => p.id === selection.id) ?? null
      : null;
  const body =
    selection?.kind === 'body'
      ? world.bodies.find((b) => b.id === selection.id) ?? null
      : null;
  const wall =
    selection?.kind === 'wall'
      ? world.walls.find((w) => w.id === selection.id) ?? null
      : null;
  const curve =
    selection?.kind === 'curve'
      ? world.curves.find((c) => c.id === selection.id) ?? null
      : null;
  const pulley =
    selection?.kind === 'pulley'
      ? world.pulleys.find((pl) => pl.id === selection.id) ?? null
      : null;
  const torsion =
    selection?.kind === 'torsion'
      ? world.torsionSprings.find((ts) => ts.id === selection.id) ?? null
      : null;
  const hinge =
    selection?.kind === 'hinge'
      ? world.hinges.find((h) => h.id === selection.id) ?? null
      : null;
  const slider =
    selection?.kind === 'slider'
      ? world.sliders.find((sl) => sl.id === selection.id) ?? null
      : null;
  const gear =
    selection?.kind === 'gear' ? world.gears.find((g) => g.id === selection.id) ?? null : null;
  const gasBox =
    selection?.kind === 'gas-box'
      ? world.gasBoxes.find((b) => b.id === selection.id) ?? null
      : null;
  const cylinder =
    selection?.kind === 'cylinder'
      ? world.cylinders.find((c) => c.id === selection.id) ?? null
      : null;
  const pipe =
    selection?.kind === 'pipe' ? world.gasPipes.find((p) => p.id === selection.id) ?? null : null;
  const heatLink =
    selection?.kind === 'heat-link'
      ? world.heatLinks.find((l) => l.id === selection.id) ?? null
      : null;
  const circuit =
    selection?.kind === 'circuit'
      ? world.circuits.find((c) => c.id === selection.id) ?? null
      : null;
  const part =
    selection?.kind === 'circuit-part'
      ? world.circuitParts.find((p) => p.id === selection.id) ?? null
      : null;
  const region =
    selection?.kind === 'field-region'
      ? world.fieldRegions.find((r) => r.id === selection.id) ?? null
      : null;
  const wave = isWaveSelection(selection) ? selection : null;
  const thruster =
    selection?.kind === 'thruster'
      ? world.thrusters.find((th) => th.id === selection.id) ?? null
      : null;

  const schedule = (action: EventAction) => {
    addEvent(world, action);
    onMutateWorld();
  };
  /** 選んだものに、途中で起こせること */
  const later: { label: string; action: EventAction } | null = !selection
    ? null
    : pulley || hinge || slider || wall
      ? {
          label: pulley ? 'あとで切る' : 'あとで外す',
          action: {
            kind: 'remove',
            targetKind: pulley ? 'pulley' : hinge ? 'hinge' : slider ? 'slider' : 'wall',
            targetId: selection.id,
          },
        }
      : circuit || part?.kind === 'switch'
        ? {
            label: 'あとでスイッチを切り替える',
            action: {
              kind: 'switch',
              circuitId: selection.id,
              closed: !(circuit ?? (part as PartOf<'switch'>)).closed,
            },
          }
        : pipe
          ? {
              label: pipe.isOpen ? 'あとで閉じる' : 'あとで開く',
              action: { kind: 'valve', pipeId: pipe.id, isOpen: !pipe.isOpen },
            }
        : body && isHeld(world, body.id)
          ? { label: 'あとで固定を外す', action: { kind: 'release', targetId: body.id } }
          : (particle && !particle.gasBoxId) || body
          ? findSplittable(world, selection.id) && {
              label: 'あとで分裂させる',
              action: {
                kind: 'split',
                targetId: selection.id,
                ratio: 0.5,
                energy: 2,
                angle: 0,
              },
            }
          : null;

  const isConnected = (link: LinkEnds) =>
    particle
      ? linkTouches(link, 'particle', particle.id)
      : body
      ? linkTouches(link, 'body', body.id)
      : false;
  const connectedSprings = world.springs.filter(isConnected);
  const connectedRods = world.rods.filter(isConnected);
  const connectedRopes = world.ropes.filter(isConnected);

  const getLabel = (id: string) => world.particles.find((p) => p.id === id)?.label ?? '?';
  const getBodyLabel = (id: string) => world.bodies.find((b) => b.id === id)?.label ?? '?';

  const updateCurveSpec = (targetCurve: WallCurve, patch: Partial<CurveSpec>) => {
    if (!targetCurve.spec) return;
    targetCurve.spec = { ...targetCurve.spec, ...patch };
    targetCurve.points = generateCurvePoints(targetCurve.spec);
    onMutateWorld();
  };

  /** 選択中の質点・剛体につながるバネ・棒・紐の一覧 */
  const connectedLinks = (
    <>
      {connectedSprings.map((s) => (
        <LinkEditor
          key={s.id}
          title={`バネ ${endsLabel(world, s)}`}
          link={s}
          onMutate={onMutateWorld}
          onSchedule={() => schedule({ kind: 'remove', targetKind: 'spring', targetId: s.id })}
          onCut={() => {
            world.springs = world.springs.filter((item) => item.id !== s.id);
            onMutateWorld();
          }}
        >
          <NumberField
            label="ばね定数 k"
            value={s.k}
            step={1}
            min={0}
            onChange={(v) => {
              s.k = Math.max(0, v);
              onMutateWorld();
            }}
          />
          <NumberField
            label="減衰 c"
            value={s.damping}
            step={0.05}
            min={0}
            onChange={(v) => {
              s.damping = Math.max(0, v);
              onMutateWorld();
            }}
          />
          <NumberField
            label="自然長 (m)"
            value={s.restLength}
            step={0.05}
            min={0.05}
            onChange={(v) => {
              s.restLength = Math.max(0.05, v);
              onMutateWorld();
            }}
          />
        </LinkEditor>
      ))}
      {[
        ...connectedRods.map((link) => ({ link, name: '棒', targetKind: 'rod' as const })),
        ...connectedRopes.map((link) => ({ link, name: '紐', targetKind: 'rope' as const })),
      ].map(({ link, name, targetKind }) => (
        <LinkEditor
          key={link.id}
          title={`${name} ${endsLabel(world, link)}`}
          link={link}
          onMutate={onMutateWorld}
          onSchedule={() => schedule({ kind: 'remove', targetKind, targetId: link.id })}
          onCut={() => {
            world.rods = world.rods.filter((item) => item.id !== link.id);
            world.ropes = world.ropes.filter((item) => item.id !== link.id);
            onMutateWorld();
          }}
        >
          <NumberField
            label="長さ (m)"
            value={link.length}
            step={0.05}
            min={0.05}
            onChange={(v) => {
              link.length = Math.max(0.05, v);
              onMutateWorld();
            }}
          />
        </LinkEditor>
      ))}
    </>
  );

  const hasSelection =
    particle ||
    body ||
    wall ||
    curve ||
    pulley ||
    torsion ||
    hinge ||
    slider ||
    gear ||
    gasBox ||
    cylinder ||
    pipe ||
    heatLink ||
    circuit ||
    part ||
    region ||
    wave ||
    thruster;

  const title = particle
    ? '質点'
    : body
    ? '剛体'
    : pulley
    ? '滑車'
    : torsion
    ? 'ねじりばね'
    : hinge
    ? '回転軸'
    : slider
    ? 'スライダー'
    : gear
    ? gear.kind === 'mesh'
      ? '歯車のかみ合わせ'
      : 'ベルト'
    : gasBox
    ? '気体の箱'
    : cylinder
    ? cylinder.isClosed
      ? cylinder.chambers.length > 1
        ? '仕切りのある容器'
        : '容器'
      : 'シリンダー'
    : pipe
    ? '管とコック'
    : heatLink
    ? '熱の通り道'
    : circuit
    ? '回路'
    : part
    ? PART_INFO[part.kind].name
    : region
    ? '区切った場'
    : wave
    ? waveTitle(world, wave)
    : thruster
    ? 'スラスター'
    : wall
    ? '直線壁'
    : curve
    ? curve.mode === 'rail'
      ? '曲線レール'
      : '曲線台'
    : '選択なし';

  return (
    <div className="text-xs">
      {/* 選択中の要素 */}
      <section className="border-t border-ink px-4 pt-2.5 pb-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-bold">{title}</h2>
          {selection && hasSelection && (
            <div className="flex gap-3">
              {later && (
                <button type="button" onClick={() => schedule(later.action)} className="text-link">
                  {later.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteSelection(selection)}
                className="danger-link"
              >
                削除
              </button>
            </div>
          )}
        </div>

        {!hasSelection && (
          <p className="leading-relaxed text-ink-soft">
            キャンバス上のものをクリックすると、ここで数値を変えられます。
          </p>
        )}

        {/* 質点編集 */}
        {particle && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: particle.color }}
                />
                P{particle.label}
              </span>
              <CheckField label="固定ピン" checked={particle.isFixed} onChange={(checked) => {
                    particle.isFixed = checked;
                    if (particle.isFixed) {
                      particle.vx = 0;
                      particle.vy = 0;
                    }
                    onMutateWorld();
}} />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="質量 m (kg)"
                value={particle.mass}
                step={0.1}
                min={0.1}
                onChange={(v) => {
                  particle.mass = Math.max(0.1, v);
                  onMutateWorld();
                }}
              />
              <NumberField
                label="電荷 q (C)"
                value={particle.charge ?? 0}
                step={0.5}
                onChange={(v) => {
                  particle.charge = v;
                  onMutateWorld();
                }}
              />
              <NumberField
                label="位置 X (m)"
                value={particle.x}
                step={0.1}
                onChange={(v) => {
                  particle.x = v;
                  particle.trail = [];
                  onMutateWorld();
                }}
              />
              <NumberField
                label="位置 Y (m)"
                value={particle.y}
                step={0.1}
                onChange={(v) => {
                  particle.y = v;
                  particle.trail = [];
                  onMutateWorld();
                }}
              />
              <NumberField
                label="速度 Vx (m/s)"
                value={particle.vx}
                step={0.2}
                disabled={particle.isFixed}
                onChange={(v) => {
                  particle.vx = v;
                  onMutateWorld();
                }}
              />
              <NumberField
                label="速度 Vy (m/s)"
                value={particle.vy}
                step={0.2}
                disabled={particle.isFixed}
                onChange={(v) => {
                  particle.vy = v;
                  onMutateWorld();
                }}
              />
              {particle.wireCurrent !== undefined && (
                <NumberField
                  label="電流 I (A) ⊙ が正"
                  value={particle.wireCurrent}
                  step={0.5}
                  onChange={(v) => {
                    particle.wireCurrent = v;
                    onMutateWorld();
                  }}
                />
              )}
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-soft">色</span>
                <input
                  type="color"
                  value={particle.color}
                  onChange={(e) => {
                    particle.color = e.target.value;
                    onMutateWorld();
                  }}
                  className="swatch w-full"
                />
              </div>
            </div>

            {connectedLinks}
          </div>
        )}

        {/* 剛体編集 */}
        {body && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm">
                <span
                  className="inline-block h-3 w-3"
                  style={{ backgroundColor: body.color }}
                />
                B{body.label}
              </span>
              <span className="text-[11px] text-ink-soft">
                {getShapeLabel(body.shape)}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-ink-soft">動き方</span>
              <Segmented options={MOTION_OPTIONS} value={body.motionType} onChange={(value) => {
                      body.motionType = value;
                      if (value === 'static') {
                        body.vx = 0;
                        body.vy = 0;
                        body.omega = 0;
                      } else if (value === 'kinematic') {
                        ensureKinematic(body);
                      }
                      onMutateWorld();
}} />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              {body.shape.kind === 'circle' && (
                <NumberField
                  label="半径 r (m)"
                  value={body.shape.radius}
                  step={0.02}
                  min={0.05}
                  onChange={(v) => {
                    if (body.shape.kind === 'circle') {
                      body.shape.radius = Math.max(0.05, v);
                      onMutateWorld();
                    }
                  }}
                />
              )}
              {(body.shape.kind === 'rect' || body.shape.kind === 'right-triangle') && (
                <>
                  <NumberField
                    label={body.shape.kind === 'rect' ? '幅 W (m)' : '底辺 W (m)'}
                    value={body.shape.width}
                    step={0.05}
                    min={0.05}
                    onChange={(v) => {
                      if (body.shape.kind === 'rect' || body.shape.kind === 'right-triangle') {
                        body.shape.width = Math.max(0.05, v);
                        onMutateWorld();
                      }
                    }}
                  />
                  <NumberField
                    label="高さ H (m)"
                    value={body.shape.height}
                    step={0.05}
                    min={0.05}
                    onChange={(v) => {
                      if (body.shape.kind === 'rect' || body.shape.kind === 'right-triangle') {
                        body.shape.height = Math.max(0.05, v);
                        onMutateWorld();
                      }
                    }}
                  />
                </>
              )}
              {body.shape.kind === 'equilateral-triangle' && (
                <NumberField
                  label="一辺 L (m)"
                  value={body.shape.size}
                  step={0.05}
                  min={0.05}
                  onChange={(v) => {
                    if (body.shape.kind === 'equilateral-triangle') {
                      body.shape.size = Math.max(0.05, v);
                      onMutateWorld();
                    }
                  }}
                />
              )}

              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-soft">色</span>
                <input
                  type="color"
                  value={body.color}
                  onChange={(e) => {
                    body.color = e.target.value;
                    onMutateWorld();
                  }}
                  className="swatch w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="質量 m (kg)"
                value={body.mass}
                step={0.2}
                min={0.1}
                disabled={body.motionType !== 'dynamic' && !body.heat}
                onChange={(v) => {
                  body.mass = Math.max(0.1, v);
                  onMutateWorld();
                }}
              />
              <NumberField
                label="電荷 q (C)"
                value={body.charge ?? 0}
                step={0.5}
                onChange={(v) => {
                  body.charge = v;
                  onMutateWorld();
                }}
              />
              <NumberField
                label="位置 X (m)"
                value={body.x}
                step={0.1}
                onChange={(v) => {
                  body.x = v;
                  body.trail = [];
                  onMutateWorld();
                }}
              />
              <NumberField
                label="位置 Y (m)"
                value={body.y}
                step={0.1}
                onChange={(v) => {
                  body.y = v;
                  body.trail = [];
                  onMutateWorld();
                }}
              />
              <NumberField
                label="角度 θ (°)"
                value={(body.angle * 180) / Math.PI}
                step={5}
                onChange={(deg) => {
                  body.angle = (deg * Math.PI) / 180;
                  body.trail = [];
                  onMutateWorld();
                }}
              />
              {body.motionType === 'dynamic' && (
                <NumberField
                  label="角速度 ω (rad/s)"
                  value={body.omega}
                  step={0.5}
                  onChange={(v) => {
                    body.omega = v;
                    onMutateWorld();
                  }}
                />
              )}
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-soft">慣性モーメント I</span>
                <div className="py-1 text-right">
                  {body.motionType === 'dynamic'
                    ? `${computeBodyInertia(body.shape, body.mass).toFixed(3)} kg·m²`
                    : '∞'}
                </div>
              </div>
            </div>

            {body.motionType === 'dynamic' && (
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                <NumberField
                  label="速度 Vx (m/s)"
                  value={body.vx}
                  step={0.2}
                  onChange={(v) => {
                    body.vx = v;
                    onMutateWorld();
                  }}
                />
                <NumberField
                  label="速度 Vy (m/s)"
                  value={body.vy}
                  step={0.2}
                  onChange={(v) => {
                    body.vy = v;
                    onMutateWorld();
                  }}
                />
              </div>
            )}

            {body.motionType === 'kinematic' && (
              <div className="subsection space-y-2.5">
                <div className="text-[11px] font-bold">動きの設定</div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="定常速度 Vx (m/s)"
                    value={ensureKinematic(body).vx}
                    step={0.1}
                    onChange={(v) => {
                      ensureKinematic(body).vx = v;
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="定常速度 Vy (m/s)"
                    value={ensureKinematic(body).vy}
                    step={0.1}
                    onChange={(v) => {
                      ensureKinematic(body).vy = v;
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="角速度 ω (rad/s)"
                    value={ensureKinematic(body).omega}
                    step={0.2}
                    onChange={(v) => {
                      ensureKinematic(body).omega = v;
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="振動数 (Hz)"
                    value={ensureKinematic(body).freq}
                    step={0.1}
                    min={0}
                    onChange={(v) => {
                      ensureKinematic(body).freq = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="振幅 X (m)"
                    value={ensureKinematic(body).ampX}
                    step={0.05}
                    min={0}
                    onChange={(v) => {
                      ensureKinematic(body).ampX = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="振幅 Y (m)"
                    value={ensureKinematic(body).ampY}
                    step={0.05}
                    min={0}
                    onChange={(v) => {
                      ensureKinematic(body).ampY = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                </div>
              </div>
            )}

            <div className="subsection space-y-2">
              <SliderField
                label="反発係数 e"
                value={body.restitution}
                min={0}
                max={1}
                step={0.05}
                unit=""
                onChange={(v) => {
                  body.restitution = v;
                  onMutateWorld();
                }}
              />
              <SliderField
                label="摩擦係数 μ"
                value={body.friction}
                min={0}
                max={1}
                step={0.02}
                unit=""
                onChange={(v) => {
                  body.friction = v;
                  onMutateWorld();
                }}
              />
            </div>

            <BodyHeatFields
              world={world}
              body={body}
              onMutate={onMutateWorld}
              onSchedule={schedule}
            />

            {connectedLinks}
          </div>
        )}

        {/* 滑車編集 */}
        {pulley && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="whitespace-nowrap">
                {linkEndLabel(world, pulley.aId, pulley.aLocal)} — [軸{' '}
                {linkEndLabel(world, pulley.pulleyId, pulley.pulleyLocal)}] —{' '}
                {linkEndLabel(world, pulley.bId, pulley.bLocal)}
              </span>
              <span className="text-ink-soft">
                {(pulley.pulleyLocal
                  ? world.bodies.find((b) => b.id === pulley.pulleyId)?.motionType === 'static'
                  : world.particles.find((p) => p.id === pulley.pulleyId)?.isFixed)
                  ? '固定滑車'
                  : '動滑車'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="総ロープ長 L (m)"
                value={pulley.length}
                step={0.05}
                min={0.1}
                onChange={(v) => {
                  pulley.length = Math.max(0.1, v);
                  onMutateWorld();
                }}
              />
              <NumberField
                label="輪の半径 (m)"
                value={pulley.radius ?? 0}
                step={0.05}
                min={0}
                onChange={(v) => {
                  setPulleyRadius(world, pulley, Math.max(0, v));
                  onMutateWorld();
                }}
              />
            </div>
          </div>
        )}

        {/* ねじりばね編集 */}
        {torsion && (
          <div className="space-y-2.5">
            <div className="text-[11px]">
              P{getLabel(torsion.aId)} — [支点 P{getLabel(torsion.centerId)}] — P{getLabel(torsion.bId)}
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="ばね定数 k (N·m/rad)"
                value={torsion.k}
                step={0.5}
                min={0}
                onChange={(v) => {
                  torsion.k = Math.max(0, v);
                  onMutateWorld();
                }}
              />
              <NumberField
                label="角減衰 c"
                value={torsion.damping}
                step={0.05}
                min={0}
                onChange={(v) => {
                  torsion.damping = Math.max(0, v);
                  onMutateWorld();
                }}
              />
            </div>
            <NumberField
              label="自然角度 θ₀ (°)"
              value={(torsion.restAngle * 180) / Math.PI}
              step={5}
              onChange={(deg) => {
                torsion.restAngle = (deg * Math.PI) / 180;
                onMutateWorld();
              }}
            />
          </div>
        )}

        {/* 回転ジョイント＋モーター編集 */}
        {hinge && (
          <div className="space-y-3">
            <div className="text-[11px]">
              B{getBodyLabel(hinge.bodyAId)} と{' '}
              {hinge.bodyBId ? `B${getBodyLabel(hinge.bodyBId)}` : '背景'}
            </div>

            <div className="subsection space-y-2.5">
              <CheckField label="モーター駆動" checked={hinge.motorEnabled} onChange={(checked) => {
                    hinge.motorEnabled = checked;
                    onMutateWorld();
}} />
              {hinge.motorEnabled && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="目標角速度 ω (rad/s)"
                    value={hinge.motorSpeed}
                    step={0.5}
                    onChange={(v) => {
                      hinge.motorSpeed = v;
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="最大トルク τmax (N·m)"
                    value={hinge.maxMotorTorque}
                    step={1}
                    min={0}
                    onChange={(v) => {
                      hinge.maxMotorTorque = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                </div>
              )}
            </div>

            <div className="subsection space-y-2.5">
              <CheckField label="内蔵角度ばね" checked={hinge.springEnabled} onChange={(checked) => {
                    hinge.springEnabled = checked;
                    onMutateWorld();
}} />
              {hinge.springEnabled && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="k (N·m/rad)"
                    value={hinge.springK}
                    step={0.5}
                    min={0}
                    onChange={(v) => {
                      hinge.springK = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="減衰 c"
                    value={hinge.springDamping}
                    step={0.05}
                    min={0}
                    onChange={(v) => {
                      hinge.springDamping = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="自然角 θ₀ (°)"
                    value={(hinge.restAngle * 180) / Math.PI}
                    step={5}
                    onChange={(deg) => {
                      hinge.restAngle = (deg * Math.PI) / 180;
                      onMutateWorld();
                    }}
                  />
                </div>
              )}
            </div>

            <div className="subsection space-y-2.5">
              <CheckField
                label="曲がる範囲を制限する"
                checked={hinge.limitEnabled ?? false}
                onChange={(checked) => {
                  hinge.limitEnabled = checked;
                  hinge.limitLower ??= -Math.PI / 4;
                  hinge.limitUpper ??= Math.PI / 4;
                  onMutateWorld();
                }}
              />
              {hinge.limitEnabled && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="下限 (°)"
                    value={((hinge.limitLower ?? 0) * 180) / Math.PI}
                    step={5}
                    onChange={(deg) => {
                      const max = ((hinge.limitUpper ?? 0) * 180) / Math.PI;
                      hinge.limitLower = (Math.max(-175, Math.min(max, deg)) * Math.PI) / 180;
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="上限 (°)"
                    value={((hinge.limitUpper ?? 0) * 180) / Math.PI}
                    step={5}
                    onChange={(deg) => {
                      const min = ((hinge.limitLower ?? 0) * 180) / Math.PI;
                      hinge.limitUpper = (Math.min(175, Math.max(min, deg)) * Math.PI) / 180;
                      onMutateWorld();
                    }}
                  />
                  <p className="col-span-2 text-[11px] text-ink-soft">
                    つないだときの向きを 0° として、反時計回りが正です。
                  </p>
                </div>
              )}
            </div>

            {hinge.bodyBId && (
              <div className="subsection">
                <CheckField
                  label="つないだ剛体どうしを衝突させない"
                  checked={hinge.noCollide ?? false}
                  onChange={(checked) => {
                    hinge.noCollide = checked;
                    onMutateWorld();
                  }}
                />
              </div>
            )}

            <div className="subsection">
              <BreakField link={hinge} onMutate={onMutateWorld} />
            </div>
          </div>
        )}

        {/* スライダー編集 */}
        {slider && (
          <div className="space-y-3">
            <p className="text-[11px]">
              {linkEndLabel(world, slider.targetId, slider.targetLocal)}
            </p>
            <NumberField
              label="動く向き (°)"
              value={(slider.angle * 180) / Math.PI}
              step={5}
              onChange={(deg) => {
                rotateSliderAround(world, slider, (deg * Math.PI) / 180);
                onMutateWorld();
              }}
            />
            {slider.targetLocal && (
              <div className="subsection">
                <CheckField
                  label="剛体の向きを保つ"
                  checked={slider.lockRotation}
                  onChange={(checked) => {
                    slider.lockRotation = checked;
                    const target = world.bodies.find((b) => b.id === slider.targetId);
                    if (target) slider.restAngle = target.angle;
                    onMutateWorld();
                  }}
                />
              </div>
            )}
            <div className="subsection space-y-2.5">
              <CheckField
                label="動く範囲を制限する"
                checked={slider.limitEnabled}
                onChange={(checked) => {
                  slider.limitEnabled = checked;
                  onMutateWorld();
                }}
              />
              {slider.limitEnabled && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="手前の端 (m)"
                    value={slider.minOffset}
                    step={0.1}
                    onChange={(v) => {
                      slider.minOffset = Math.min(v, slider.maxOffset);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="先の端 (m)"
                    value={slider.maxOffset}
                    step={0.1}
                    onChange={(v) => {
                      slider.maxOffset = Math.max(v, slider.minOffset);
                      onMutateWorld();
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 歯車・ベルト編集 */}
        {gear && (
          <div className="space-y-3">
            <p className="text-[11px]">
              B{getBodyLabel(gear.bodyAId)} と B{getBodyLabel(gear.bodyBId)}
            </p>
            <Segmented
              options={GEAR_KINDS}
              value={gear.kind}
              onChange={(value) => {
                gear.kind = value;
                gear.phase = undefined;
                onMutateWorld();
              }}
            />
            <p className="text-ink-soft">
              {describeGearRatio(world, gear)}
              半径の比で決まるので、円盤の半径を変えると速さの比も変わります。
            </p>
          </div>
        )}

        {/* スラスター編集 */}
        {thruster && (
          <div className="space-y-3">
            <div className="text-[11px]">
              装着先:{' '}
              {thruster.targetKind === 'particle'
                ? `質点 P${getLabel(thruster.targetId)}`
                : `剛体 B${getBodyLabel(thruster.targetId)}`}
            </div>

            <Segmented options={THRUSTER_MODES} value={thruster.mode} onChange={(value) => {
                    thruster.mode = value;
                    onMutateWorld();
}} />

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="基準推力 F (N)"
                value={thruster.force}
                step={1}
                onChange={(v) => {
                  thruster.force = v;
                  onMutateWorld();
                }}
              />
              <NumberField
                label="噴射角 (°)"
                value={(thruster.localAngle * 180) / Math.PI}
                step={5}
                onChange={(deg) => {
                  thruster.localAngle = (deg * Math.PI) / 180;
                  onMutateWorld();
                }}
              />
              {thruster.targetKind === 'body' && (
                <>
                  <NumberField
                    label="ローカル位置 X (m)"
                    value={thruster.localOffset.x}
                    step={0.05}
                    onChange={(v) => {
                      thruster.localOffset.x = v;
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="ローカル位置 Y (m)"
                    value={thruster.localOffset.y}
                    step={0.05}
                    onChange={(v) => {
                      thruster.localOffset.y = v;
                      onMutateWorld();
                    }}
                  />
                </>
              )}
            </div>

            {thruster.mode === 'oscillating' && (
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                <NumberField
                  label="振幅 Fa (N)"
                  value={thruster.oscAmplitude}
                  step={1}
                  onChange={(v) => {
                    thruster.oscAmplitude = v;
                    onMutateWorld();
                  }}
                />
                <NumberField
                  label="周波数 f (Hz)"
                  value={thruster.oscFreq}
                  step={0.1}
                  min={0}
                  onChange={(v) => {
                    thruster.oscFreq = Math.max(0, v);
                    onMutateWorld();
                  }}
                />
              </div>
            )}

            {thruster.mode === 'manual' && (
              <CheckField label="手動噴射 ON/OFF" checked={thruster.manualActive} onChange={(checked) => {
                    thruster.manualActive = checked;
                    onMutateWorld();
}} />
            )}
          </div>
        )}

        {wave && <WaveEditor world={world} selection={wave} onMutate={onMutateWorld} />}
        {gasBox && <GasBoxEditor world={world} box={gasBox} onMutate={onMutateWorld} />}
        {cylinder && (
          <CylinderEditor
            world={world}
            cylinder={cylinder}
            onMutate={onMutateWorld}
            onSchedule={schedule}
          />
        )}
        {pipe && <PipeEditor world={world} pipe={pipe} onMutate={onMutateWorld} />}
        {heatLink && <HeatLinkEditor world={world} link={heatLink} onMutate={onMutateWorld} />}
        {circuit && (
          <CircuitEditor
            world={world}
            circuit={circuit}
            monitor={circuitMonitor}
            onMutate={onMutateWorld}
          />
        )}

        {part && (
          <CircuitPartEditor
            world={world}
            part={part}
            monitor={circuitMonitor}
            onMutate={onMutateWorld}
            onDeleteAll={() => onDeleteCircuit(part)}
          />
        )}

        {region && <FieldRegionEditor region={region} onMutate={onMutateWorld} />}

        {/* 直線壁編集 */}
        {wall && (
          <div className="space-y-3">
            <SliderField
              label="反発係数 e"
              value={wall.restitution}
              min={0}
              max={1}
              step={0.05}
              unit=""
              onChange={(v) => {
                wall.restitution = v;
                onMutateWorld();
              }}
            />
            <SliderField
              label="摩擦係数 μ"
              value={wall.friction}
              min={0}
              max={1}
              step={0.02}
              unit=""
              onChange={(v) => {
                wall.friction = v;
                onMutateWorld();
              }}
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-ink-soft">色</span>
              <input
                type="color"
                value={wall.color}
                onChange={(e) => {
                  wall.color = e.target.value;
                  onMutateWorld();
                }}
                className="swatch w-24"
              />
            </div>
          </div>
        )}

        {/* 有名曲線台・レール編集 */}
        {curve && (
          <div className="space-y-3">
            <Segmented options={CURVE_MODES} value={curve.mode} onChange={(value) => {
                    curve.mode = value;
                    onMutateWorld();
}} />

            {curve.spec && curve.spec.kind !== 'custom' && (
              <div className="space-y-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-ink-soft">曲線の種類</span>
                  <select
                    value={curve.spec.kind}
                    onChange={(e) => {
                      const nextKind = e.target.value as FamousCurveKind;
                      const prevSpec = curve.spec!;
                      curve.spec = createDefaultCurveSpec(
                        nextKind,
                        prevSpec.originX,
                        prevSpec.originY
                      );
                      curve.points = generateCurvePoints(curve.spec);
                      onMutateWorld();
                    }}
                    className="field"
                  >
                    {CURVE_KIND_META.map((item) => (
                      <option key={item.kind} value={item.kind}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="基準 X (m)"
                    value={curve.spec.originX}
                    step={0.1}
                    onChange={(v) => updateCurveSpec(curve, { originX: v })}
                  />
                  <NumberField
                    label="基準 Y (m)"
                    value={curve.spec.originY}
                    step={0.1}
                    onChange={(v) => updateCurveSpec(curve, { originY: v })}
                  />

                  {curve.spec.kind !== 'cycloid' && curve.spec.kind !== 'arc' && (
                    <NumberField
                      label="横幅 W (m)"
                      value={curve.spec.span}
                      step={0.1}
                      min={0.3}
                      onChange={(v) => updateCurveSpec(curve, { span: Math.max(0.3, v) })}
                    />
                  )}

                  <NumberField
                    label={
                      curve.spec.kind === 'cycloid'
                        ? '深さ 2R (m)'
                        : curve.spec.kind === 'arc'
                        ? '半径 R (m)'
                        : curve.spec.kind === 'sine'
                        ? '振幅 A (m)'
                        : '深さ/高さ (m)'
                    }
                    value={curve.spec.amplitude}
                    step={0.05}
                    onChange={(v) => updateCurveSpec(curve, { amplitude: v })}
                  />

                  {curve.spec.kind !== 'parabola' && (
                    <NumberField
                      label={
                        curve.spec.kind === 'cycloid'
                          ? '周期数 (1=半弧)'
                          : curve.spec.kind === 'arc'
                          ? '角度比 (1=半円)'
                          : curve.spec.kind === 'sine'
                          ? '波数 cycles'
                          : '曲率パラメータ'
                      }
                      value={curve.spec.cycles}
                      step={0.1}
                      min={0.2}
                      onChange={(v) => updateCurveSpec(curve, { cycles: Math.max(0.2, v) })}
                    />
                  )}

                  <NumberField
                    label="分割数"
                    value={curve.spec.segments}
                    step={4}
                    min={12}
                    onChange={(v) =>
                      updateCurveSpec(curve, {
                        segments: Math.max(12, Math.min(180, Math.round(v))),
                      })
                    }
                  />
                </div>
              </div>
            )}

            {curve.mode === 'ramp' && (
              <SliderField
                label="反発係数 e"
                value={curve.restitution}
                min={0}
                max={1}
                step={0.05}
                unit=""
                onChange={(v) => {
                  curve.restitution = v;
                  onMutateWorld();
                }}
              />
            )}
            <SliderField
              label="摩擦係数 μ"
              value={curve.friction}
              min={0}
              max={1}
              step={0.02}
              unit=""
              onChange={(v) => {
                curve.friction = v;
                onMutateWorld();
              }}
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-ink-soft">色</span>
              <input
                type="color"
                value={curve.color}
                onChange={(e) => {
                  curve.color = e.target.value;
                  onMutateWorld();
                }}
                className="swatch w-24"
              />
            </div>
          </div>
        )}
      </section>

      <Section title="途中で起こすこと">
        <EventList world={world} onMutate={onMutateWorld} />
      </Section>

      {/* 環境設定（左のツールと同じ分野分け） */}
      <Section title="座標系">
        {frame.kind === 'inertial' && (
          <p className="leading-relaxed text-ink-soft">
            慣性系です。見かけの力は現れません。左のリストで回転系・加速系に切り替えられます。
          </p>
        )}
        {frame.kind === 'rotating' && (
          <>
            <p className="leading-relaxed text-ink-soft">
              原点を軸に回る系です。遠心力とコリオリ力が加わります。
            </p>
            <SliderField
              label="角速度 Ω (正: 反時計回り)"
              value={frame.omega}
              min={-5}
              max={5}
              step={0.05}
              unit="rad/s"
              onChange={(v) => {
                frame.omega = v;
                onMutateWorld();
              }}
            />
            <CheckField label="慣性系から見た姿で描く" checked={frame.viewFromInertial} onChange={(checked) => {
                  frame.viewFromInertial = checked;
                  onMutateWorld();
}} />
          </>
        )}
        {frame.kind === 'accelerating' && (
          <>
            <p className="leading-relaxed text-ink-soft">
              加速度 A で動く乗り物の中の系です。すべての物体に慣性力 −mA が加わります。
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <NumberField
                label="加速度 Ax (m/s²)"
                value={frame.accelX}
                step={0.5}
                onChange={(v) => {
                  frame.accelX = v;
                  onMutateWorld();
                }}
              />
              <NumberField
                label="加速度 Ay (m/s²)"
                value={frame.accelY}
                step={0.5}
                onChange={(v) => {
                  frame.accelY = v;
                  onMutateWorld();
                }}
              />
            </div>
          </>
        )}
      </Section>

      <Section title="力学">
        <CheckField label="一様重力 (下向き)" checked={settings.gravityEnabled} onChange={(checked) => {
              settings.gravityEnabled = checked;
              onMutateWorld();
}} />
        {settings.gravityEnabled && (
          <SliderField
            label="重力加速度 g"
            value={settings.gravityY}
            min={0}
            max={25}
            step={0.1}
            unit="m/s²"
            onChange={(v) => {
              settings.gravityY = v;
              onMutateWorld();
            }}
          />
        )}

        <div className="subsection">
          <CheckField label="質点間の万有引力" checked={settings.universalGravitationEnabled} onChange={(checked) => {
                settings.universalGravitationEnabled = checked;
                onMutateWorld();
}} />
          {settings.universalGravitationEnabled && (
            <div className="mt-2">
              <SliderField
                label="引力定数 G"
                value={settings.G}
                min={0}
                max={5}
                step={0.05}
                unit=""
                onChange={(v) => {
                  settings.G = v;
                  onMutateWorld();
                }}
              />
            </div>
          )}
        </div>

        <div className="subsection space-y-2">
          <CheckField label="質点同士の衝突" checked={settings.particleCollisionsEnabled} onChange={(checked) => {
                settings.particleCollisionsEnabled = checked;
                onMutateWorld();
}} />
          {settings.particleCollisionsEnabled && (
            <div className="space-y-2 pt-1">
              <SliderField
                label="質点反発係数 e"
                value={settings.particleRestitution}
                min={0}
                max={1}
                step={0.05}
                unit=""
                onChange={(v) => {
                  settings.particleRestitution = v;
                  onMutateWorld();
                }}
              />
              <SliderField
                label="質点摩擦係数 μ"
                value={settings.particleFriction}
                min={0}
                max={1}
                step={0.02}
                unit=""
                onChange={(v) => {
                  settings.particleFriction = v;
                  onMutateWorld();
                }}
              />
            </div>
          )}
        </div>

        <div className="subsection space-y-2.5">
          <SliderField
            label="空気抵抗 (速度に比例)"
            value={settings.airDrag}
            min={0}
            max={2}
            step={0.02}
            unit=""
            onChange={(v) => {
              settings.airDrag = v;
              onMutateWorld();
            }}
          />
          <SliderField
            label="空気抵抗 (速度の2乗に比例)"
            value={settings.quadraticDrag}
            min={0}
            max={2}
            step={0.02}
            unit="kg/m"
            onChange={(v) => {
              settings.quadraticDrag = v;
              onMutateWorld();
            }}
          />
        </div>
      </Section>

      <Section title="電磁気学">
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <NumberField
            label="電場 Ex (V/m)"
            value={settings.electricFieldX}
            step={0.5}
            onChange={(v) => {
              settings.electricFieldX = v;
              onMutateWorld();
            }}
          />
          <NumberField
            label="電場 Ey (V/m)"
            value={settings.electricFieldY}
            step={0.5}
            onChange={(v) => {
              settings.electricFieldY = v;
              onMutateWorld();
            }}
          />
        </div>
        <SliderField
          label="磁場 B (正: 手前向き ⊙ ／ 負: 奥向き ⊗)"
          value={settings.magneticField}
          min={-8}
          max={8}
          step={0.1}
          unit="T"
          onChange={(v) => {
            settings.magneticField = v;
            onMutateWorld();
          }}
        />
        <div className="subsection">
          <CheckField label="電荷どうしのクーロン力" checked={settings.coulombEnabled} onChange={(checked) => {
                settings.coulombEnabled = checked;
                onMutateWorld();
}} />
          {settings.coulombEnabled && (
            <div className="mt-2">
              <SliderField
                label="クーロン定数 k"
                value={settings.coulombK}
                min={0}
                max={20}
                step={0.1}
                unit="N·m²/C²"
                onChange={(v) => {
                  settings.coulombK = v;
                  onMutateWorld();
                }}
              />
            </div>
          )}
        </div>
        {world.particles.some((p) => p.wireCurrent !== undefined) && (
          <SliderField
            label="電流どうしの力の定数 μ₀/2π"
            value={settings.wireK}
            min={0}
            max={5}
            step={0.05}
            unit="N/A²"
            onChange={(v) => {
              settings.wireK = v;
              onMutateWorld();
            }}
          />
        )}
      </Section>

      <Section title="熱・統計">
        <CheckField
          label="質点どうしの分子間力"
          checked={settings.molecularForceEnabled}
          onChange={(checked) => {
            settings.molecularForceEnabled = checked;
            onMutateWorld();
          }}
        />
        {settings.molecularForceEnabled && (
          <>
            <SliderField
              label="強さ ε（引き離すのに要るエネルギー）"
              value={settings.molecularEnergy}
              min={0.01}
              max={1}
              step={0.01}
              unit="J"
              onChange={(v) => {
                settings.molecularEnergy = v;
                onMutateWorld();
              }}
            />
            <p className="text-[11px] leading-relaxed text-ink-soft">
              離れた質点どうしは引き合い、触れ合うほど近づくと反発します。質点どうしの衝突の設定は使いません。
              気体の箱では、温度 kT が ε の半分より低いと集まって液体や固体になり、高いと気体になります。
            </p>
          </>
        )}
      </Section>

      <Section title="計算と表示">
        <SliderField
          label="軌跡の長さ"
          value={settings.maxTrailLength}
          min={0}
          max={500}
          step={20}
          unit="点"
          onChange={(v) => {
            settings.maxTrailLength = v;
            onMutateWorld();
          }}
        />
        <SliderField
          label="サブステップ数"
          value={settings.substeps}
          min={4}
          max={40}
          step={2}
          unit="回"
          onChange={(v) => {
            settings.substeps = Math.round(v);
            onMutateWorld();
          }}
        />
      </Section>
    </div>
  );
}

/** 接続 1 本の設定: 名前・切断・数値・破断 */
function LinkEditor({
  title,
  link,
  onMutate,
  onSchedule,
  onCut,
  children,
}: {
  title: string;
  link: Breakable;
  onMutate: () => void;
  /** 途中で切るイベントを足す */
  onSchedule: () => void;
  onCut: () => void;
  children: ReactNode;
}) {
  return (
    <div className="subsection space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-bold">{title}</span>
        <span className="flex gap-3">
          <button type="button" onClick={onSchedule} className="text-link">
            あとで切る
          </button>
          <button type="button" onClick={onCut} className="danger-link">
            切断
          </button>
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">{children}</div>
      <BreakField link={link} onMutate={onMutate} />
    </div>
  );
}

/** 耐えられる力の設定と、いまかかっている力 */
function BreakField({ link, onMutate }: { link: Breakable; onMutate: () => void }) {
  return (
    <div className="space-y-2">
      <CheckField
        label="強い力で壊れる"
        checked={link.breakForce !== undefined}
        onChange={(checked) => {
          link.breakForce = checked ? 50 : undefined;
          link.load = undefined;
          onMutate();
        }}
      />
      {link.breakForce !== undefined && (
        <div className="grid grid-cols-2 gap-x-3">
          <NumberField
            label="耐えられる力 (N)"
            value={link.breakForce}
            step={5}
            min={0.1}
            onChange={(v) => {
              link.breakForce = Math.max(0.1, v);
              onMutate();
            }}
          />
          <div className="flex flex-col justify-end gap-1">
            <span className="text-[11px] leading-tight text-ink-soft">いまの力</span>
            <span className={`py-1 text-right ${loadRatio(link) > 0.8 ? 'text-signal' : ''}`}>
              {(link.load ?? 0).toFixed(1)} N
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
