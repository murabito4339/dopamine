import type { MutableRefObject, ReactNode } from 'react';
import {
  CURVE_KIND_META,
  createDefaultCurveSpec,
  generateCurvePoints,
  type FamousCurveKind,
} from '../engine/curveUtils';
import { linkEndLabel, linkTouches } from '../engine/links';
import { computeBodyInertia } from '../engine/rigidBodyUtils';
import type {
  BodyMotionType,
  BodyShape,
  CurveMode,
  CurveSpec,
  KinematicMotion,
  LinkEnds,
  ThrusterMode,
  WallCurve,
  WorldState,
} from '../engine/types';
import type { Selection } from './CanvasView';

interface InspectorProps {
  worldRef: MutableRefObject<WorldState>;
  selection: Selection;
  onMutateWorld: () => void;
  onDeleteSelection: (sel: NonNullable<Selection>) => void;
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
  { value: 'static', label: 'Static' },
  { value: 'dynamic', label: 'Dynamic' },
  { value: 'kinematic', label: 'Kinematic' },
];

const THRUSTER_MODES: { value: ThrusterMode; label: string }[] = [
  { value: 'constant', label: '一定推力' },
  { value: 'oscillating', label: '周期外力' },
  { value: 'manual', label: '手動噴射' },
];

const CURVE_MODES: { value: CurveMode; label: string }[] = [
  { value: 'ramp', label: '台 (片面接触)' },
  { value: 'rail', label: 'レール (拘束)' },
];

export function Inspector({
  worldRef,
  selection,
  onMutateWorld,
  onDeleteSelection,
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
  const thruster =
    selection?.kind === 'thruster'
      ? world.thrusters.find((th) => th.id === selection.id) ?? null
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
      {connectedSprings.length > 0 && (
        <div className="mt-2 space-y-2 border-t border-white/10 pt-2">
          <div className="text-[11px] font-medium text-slate-400">接続中のバネ</div>
          {connectedSprings.map((s) => (
            <div key={s.id} className="space-y-1.5 rounded bg-black/30 p-2">
              <div className="flex items-center justify-between text-[11px]">
                <span>
                  {linkEndLabel(world, s.aId, s.aLocal)} 〰 {linkEndLabel(world, s.bId, s.bLocal)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    world.springs = world.springs.filter((item) => item.id !== s.id);
                    onMutateWorld();
                  }}
                  className="text-rose-400 hover:underline"
                >
                  切断
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <NumberField
                  label="k"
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
                  label="自然長"
                  value={s.restLength}
                  step={0.05}
                  min={0.05}
                  onChange={(v) => {
                    s.restLength = Math.max(0.05, v);
                    onMutateWorld();
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {connectedRods.length > 0 && (
        <div className="mt-2 space-y-2 border-t border-white/10 pt-2">
          <div className="text-[11px] font-medium text-slate-400">接続中の棒（剛体拘束）</div>
          {connectedRods.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 rounded bg-black/30 p-2"
            >
              <span className="text-[11px]">
                {linkEndLabel(world, r.aId, r.aLocal)} — {linkEndLabel(world, r.bId, r.bLocal)}
              </span>
              <input
                type="number"
                step={0.05}
                min={0.05}
                value={Number(r.length.toFixed(2))}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) {
                    r.length = Math.max(0.05, val);
                    onMutateWorld();
                  }
                }}
                className="w-20 rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-right text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  world.rods = world.rods.filter((item) => item.id !== r.id);
                  onMutateWorld();
                }}
                className="text-[11px] text-rose-400 hover:underline"
              >
                切断
              </button>
            </div>
          ))}
        </div>
      )}

      {connectedRopes.length > 0 && (
        <div className="mt-2 space-y-2 border-t border-white/10 pt-2">
          <div className="text-[11px] font-medium text-amber-300/90">接続中の紐（たるみ可）</div>
          {connectedRopes.map((rp) => (
            <div
              key={rp.id}
              className="flex items-center justify-between gap-2 rounded bg-black/30 p-2"
            >
              <span className="text-[11px]">
                {linkEndLabel(world, rp.aId, rp.aLocal)} ⌒ {linkEndLabel(world, rp.bId, rp.bLocal)}
              </span>
              <input
                type="number"
                step={0.05}
                min={0.05}
                value={Number(rp.length.toFixed(2))}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) {
                    rp.length = Math.max(0.05, val);
                    onMutateWorld();
                  }
                }}
                className="w-20 rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-right text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  world.ropes = world.ropes.filter((item) => item.id !== rp.id);
                  onMutateWorld();
                }}
                className="text-[11px] text-rose-400 hover:underline"
              >
                切断
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );

  const hasSelection =
    particle || body || wall || curve || pulley || torsion || hinge || thruster;

  const title = particle
    ? '選択中の質点'
    : body
    ? '選択中の剛体'
    : pulley
    ? '選択中の滑車'
    : torsion
    ? '選択中のねじりばね'
    : hinge
    ? '選択中の回転ジョイント'
    : thruster
    ? '選択中のスラスター'
    : wall
    ? '選択中の直線壁/台'
    : curve
    ? curve.mode === 'rail'
      ? '選択中の曲線レール'
      : '選択中の曲線台'
    : '選択中のオブジェクト';

  return (
    <div className="space-y-4 text-xs text-slate-300">
      {/* 選択中の要素 */}
      <section className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold text-slate-100">{title}</h2>
          {selection && hasSelection && (
            <button
              type="button"
              onClick={() => onDeleteSelection(selection)}
              className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/30"
            >
              削除
            </button>
          )}
        </div>

        {!hasSelection && (
          <p className="text-slate-500">
            キャンバス上の質点・剛体・滑車・ねじりばね・回転軸・スラスター・壁・曲線をクリックするとパラメータを編集できます。
          </p>
        )}

        {/* 質点編集 */}
        {particle && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-sm text-white">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: particle.color }}
                />
                P{particle.label}
              </span>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={particle.isFixed}
                  onChange={(e) => {
                    particle.isFixed = e.target.checked;
                    if (particle.isFixed) {
                      particle.vx = 0;
                      particle.vy = 0;
                    }
                    onMutateWorld();
                  }}
                  className="accent-sky-400"
                />
                <span>固定ピン</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">カラー</span>
                <input
                  type="color"
                  value={particle.color}
                  onChange={(e) => {
                    particle.color = e.target.value;
                    onMutateWorld();
                  }}
                  className="h-7 w-full cursor-pointer rounded border border-white/10 bg-transparent"
                />
              </div>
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
            </div>

            {connectedLinks}
          </div>
        )}

        {/* 剛体編集 */}
        {body && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-sm text-white">
                <span
                  className="inline-block h-3 w-3 rounded-sm"
                  style={{ backgroundColor: body.color }}
                />
                B{body.label}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                {getShapeLabel(body.shape)}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-slate-400">運動モード</span>
              <div className="grid grid-cols-3 gap-1 rounded bg-black/30 p-1">
                {MOTION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      body.motionType = opt.value;
                      if (opt.value === 'static') {
                        body.vx = 0;
                        body.vy = 0;
                        body.omega = 0;
                      } else if (opt.value === 'kinematic') {
                        ensureKinematic(body);
                      }
                      onMutateWorld();
                    }}
                    className={`rounded py-1 text-[10px] font-medium transition ${
                      body.motionType === opt.value
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                <span className="text-[11px] text-slate-400">カラー</span>
                <input
                  type="color"
                  value={body.color}
                  onChange={(e) => {
                    body.color = e.target.value;
                    onMutateWorld();
                  }}
                  className="h-7 w-full cursor-pointer rounded border border-white/10 bg-transparent"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="質量 m (kg)"
                value={body.mass}
                step={0.2}
                min={0.1}
                disabled={body.motionType !== 'dynamic'}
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
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">慣性モーメント I</span>
                <div className="flex h-7 items-center justify-end rounded border border-white/10 bg-black/40 px-2 font-mono text-[11px] text-slate-300">
                  {body.motionType === 'dynamic'
                    ? `${computeBodyInertia(body.shape, body.mass).toFixed(3)} kg·m²`
                    : '∞'}
                </div>
              </div>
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
            </div>

            {body.motionType === 'dynamic' && (
              <div className="grid grid-cols-2 gap-2">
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
              <div className="space-y-2 rounded border border-sky-400/20 bg-sky-500/5 p-2">
                <div className="text-[11px] font-medium text-sky-300">駆動・振動パラメータ</div>
                <div className="grid grid-cols-2 gap-2">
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
                    label="振動数 freq (Hz)"
                    value={ensureKinematic(body).freq}
                    step={0.1}
                    min={0}
                    onChange={(v) => {
                      ensureKinematic(body).freq = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="振幅 AmpX (m)"
                    value={ensureKinematic(body).ampX}
                    step={0.05}
                    min={0}
                    onChange={(v) => {
                      ensureKinematic(body).ampX = Math.max(0, v);
                      onMutateWorld();
                    }}
                  />
                  <NumberField
                    label="振幅 AmpY (m)"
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

            <div className="space-y-2 border-t border-white/10 pt-2">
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

            {connectedLinks}
          </div>
        )}

        {/* 滑車編集 */}
        {pulley && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-amber-300">
                {linkEndLabel(world, pulley.aId, pulley.aLocal)} — [軸{' '}
                {linkEndLabel(world, pulley.pulleyId, pulley.pulleyLocal)}] —{' '}
                {linkEndLabel(world, pulley.bId, pulley.bLocal)}
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                {(pulley.pulleyLocal
                  ? world.bodies.find((b) => b.id === pulley.pulleyId)?.motionType === 'static'
                  : world.particles.find((p) => p.id === pulley.pulleyId)?.isFixed)
                  ? '固定滑車'
                  : '動滑車'}
              </span>
            </div>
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
          </div>
        )}

        {/* ねじりばね編集 */}
        {torsion && (
          <div className="space-y-2.5">
            <div className="font-mono text-[11px] text-violet-300">
              P{getLabel(torsion.aId)} — [支点 P{getLabel(torsion.centerId)}] — P{getLabel(torsion.bId)}
            </div>
            <div className="grid grid-cols-2 gap-2">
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
            <div className="font-mono text-[11px] text-sky-300">
              B{getBodyLabel(hinge.bodyAId)} ⚙{' '}
              {hinge.bodyBId ? `B${getBodyLabel(hinge.bodyBId)}` : '背景ピン'}
            </div>

            <div className="space-y-2 rounded border border-sky-400/20 bg-sky-500/5 p-2">
              <label className="flex cursor-pointer items-center justify-between">
                <span className="font-medium text-sky-300">モーター駆動</span>
                <input
                  type="checkbox"
                  checked={hinge.motorEnabled}
                  onChange={(e) => {
                    hinge.motorEnabled = e.target.checked;
                    onMutateWorld();
                  }}
                  className="accent-sky-400"
                />
              </label>
              {hinge.motorEnabled && (
                <div className="grid grid-cols-2 gap-2">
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

            <div className="space-y-2 rounded border border-violet-400/20 bg-violet-500/5 p-2">
              <label className="flex cursor-pointer items-center justify-between">
                <span className="font-medium text-violet-300">内蔵角度ばね</span>
                <input
                  type="checkbox"
                  checked={hinge.springEnabled}
                  onChange={(e) => {
                    hinge.springEnabled = e.target.checked;
                    onMutateWorld();
                  }}
                  className="accent-violet-400"
                />
              </label>
              {hinge.springEnabled && (
                <div className="grid grid-cols-2 gap-2">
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
          </div>
        )}

        {/* スラスター編集 */}
        {thruster && (
          <div className="space-y-3">
            <div className="font-mono text-[11px] text-orange-300">
              装着先:{' '}
              {thruster.targetKind === 'particle'
                ? `質点 P${getLabel(thruster.targetId)}`
                : `剛体 B${getBodyLabel(thruster.targetId)}`}
            </div>

            <div className="grid grid-cols-3 gap-1 rounded bg-black/30 p-1">
              {THRUSTER_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    thruster.mode = m.value;
                    onMutateWorld();
                  }}
                  className={`rounded py-1 text-[10px] font-medium transition ${
                    thruster.mode === m.value
                      ? 'bg-orange-400 text-slate-950'
                      : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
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
              <div className="grid grid-cols-2 gap-2 rounded border border-orange-400/20 bg-orange-500/5 p-2">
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
              <label className="flex cursor-pointer items-center justify-between rounded border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5">
                <span className="text-sky-300">手動噴射 ON/OFF</span>
                <input
                  type="checkbox"
                  checked={thruster.manualActive}
                  onChange={(e) => {
                    thruster.manualActive = e.target.checked;
                    onMutateWorld();
                  }}
                  className="accent-sky-400"
                />
              </label>
            )}
          </div>
        )}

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
              <span className="text-[11px] text-slate-400">カラー</span>
              <input
                type="color"
                value={wall.color}
                onChange={(e) => {
                  wall.color = e.target.value;
                  onMutateWorld();
                }}
                className="h-7 w-24 cursor-pointer rounded border border-white/10 bg-transparent"
              />
            </div>
          </div>
        )}

        {/* 有名曲線台・レール編集 */}
        {curve && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded bg-black/30 p-1">
              {CURVE_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    curve.mode = m.value;
                    onMutateWorld();
                  }}
                  className={`rounded py-1 text-[11px] font-medium transition ${
                    curve.mode === m.value
                      ? m.value === 'rail'
                        ? 'bg-pink-400 text-slate-950'
                        : 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {curve.spec && curve.spec.kind !== 'custom' && (
              <div className="space-y-2 rounded border border-white/10 bg-black/25 p-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">曲線の種類</span>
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
                    className="rounded border border-white/15 bg-slate-900 px-2 py-1 text-xs text-slate-200 outline-none focus:border-sky-400"
                  >
                    {CURVE_KIND_META.map((item) => (
                      <option key={item.kind} value={item.kind}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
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
              <span className="text-[11px] text-slate-400">カラー</span>
              <input
                type="color"
                value={curve.color}
                onChange={(e) => {
                  curve.color = e.target.value;
                  onMutateWorld();
                }}
                className="h-7 w-24 cursor-pointer rounded border border-white/10 bg-transparent"
              />
            </div>
          </div>
        )}
      </section>

      {/* 環境設定（左のツールと同じ分野分け） */}
      <EnvironmentSection title="座標系" accent="text-emerald-300">
        {frame.kind === 'inertial' && (
          <p className="leading-relaxed text-slate-400">
            慣性系です。見かけの力は現れません。左のリストで回転系・加速系に切り替えられます。
          </p>
        )}
        {frame.kind === 'rotating' && (
          <>
            <p className="leading-relaxed text-slate-400">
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
            <label className="flex cursor-pointer items-center justify-between">
              <span>慣性系から見た姿で描く</span>
              <input
                type="checkbox"
                checked={frame.viewFromInertial}
                onChange={(e) => {
                  frame.viewFromInertial = e.target.checked;
                  onMutateWorld();
                }}
                className="accent-emerald-400"
              />
            </label>
          </>
        )}
        {frame.kind === 'accelerating' && (
          <>
            <p className="leading-relaxed text-slate-400">
              加速度 A で動く乗り物の中の系です。すべての物体に慣性力 −mA が加わります。
            </p>
            <div className="grid grid-cols-2 gap-2">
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
      </EnvironmentSection>

      <EnvironmentSection title="力学" accent="text-sky-300">
        <label className="flex cursor-pointer items-center justify-between">
          <span>一様重力 (下向き)</span>
          <input
            type="checkbox"
            checked={settings.gravityEnabled}
            onChange={(e) => {
              settings.gravityEnabled = e.target.checked;
              onMutateWorld();
            }}
            className="accent-sky-400"
          />
        </label>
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

        <div className="border-t border-white/10 pt-2">
          <label className="flex cursor-pointer items-center justify-between">
            <span>質点間の万有引力</span>
            <input
              type="checkbox"
              checked={settings.universalGravitationEnabled}
              onChange={(e) => {
                settings.universalGravitationEnabled = e.target.checked;
                onMutateWorld();
              }}
              className="accent-sky-400"
            />
          </label>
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

        <div className="space-y-2 border-t border-white/10 pt-2">
          <label className="flex cursor-pointer items-center justify-between">
            <span>質点同士の衝突</span>
            <input
              type="checkbox"
              checked={settings.particleCollisionsEnabled}
              onChange={(e) => {
                settings.particleCollisionsEnabled = e.target.checked;
                onMutateWorld();
              }}
              className="accent-sky-400"
            />
          </label>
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

        <div className="space-y-2.5 border-t border-white/10 pt-2">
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
      </EnvironmentSection>

      <EnvironmentSection title="電磁気学" accent="text-amber-300">
        <div className="grid grid-cols-2 gap-2">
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
        <div className="border-t border-white/10 pt-2">
          <label className="flex cursor-pointer items-center justify-between">
            <span>電荷どうしのクーロン力</span>
            <input
              type="checkbox"
              checked={settings.coulombEnabled}
              onChange={(e) => {
                settings.coulombEnabled = e.target.checked;
                onMutateWorld();
              }}
              className="accent-sky-400"
            />
          </label>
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
      </EnvironmentSection>

      <EnvironmentSection title="計算と表示" accent="text-slate-100">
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
      </EnvironmentSection>
    </div>
  );
}

function EnvironmentSection({
  title,
  accent,
  children,
}: {
  title: string;
  accent: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
      <h2 className={`font-semibold ${accent}`}>環境設定：{title}</h2>
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  step,
  min,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min?: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-slate-400">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        disabled={disabled}
        value={Number.isFinite(value) ? Number(value.toFixed(3)) : 0}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
        className="w-full rounded border border-white/15 bg-slate-900/90 px-2 py-1 text-right font-mono text-xs text-slate-200 outline-none focus:border-sky-400 disabled:opacity-40"
      />
    </label>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-slate-200">
          {value.toFixed(step >= 1 ? 0 : 2)} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-400"
      />
    </label>
  );
}