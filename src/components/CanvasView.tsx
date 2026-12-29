import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { createCircuit, createLoop } from '../engine/circuits';
import { getParticlePhysicalRadius } from '../engine/collision';
import {
  CURVE_KIND_META,
  createDefaultCurveSpec,
  generateCurvePoints,
  type FamousCurveKind,
} from '../engine/curveUtils';
import { describeAction, isPending } from '../engine/events';
import { createFieldRegion, isInRegion, MIN_REGION_SIZE } from '../engine/fields';
import { areDiscsTouching } from '../engine/joints';
import {
  ATMOSPHERE,
  balanceAmounts,
  chamberSpans,
  createChamber,
  createCylinder,
  createPiston,
  cylinderPoint,
  GAS_CONSTANT,
  PISTON_THICKNESS,
  pistonsOf,
  positionOn,
  removeCylinder,
  ROOM_TEMPERATURE,
} from '../engine/cylinders';
import { chamberAt, createPipe, pipePath } from '../engine/gasPipes';
import { createBodyHeat, createHeatLink, heatLinkEnds, isSameEnd } from '../engine/heat';
import {
  addGasParticles,
  createGasBox,
  DEFAULT_KT,
  gasBoxCapacity,
  MIN_BOX_SIZE,
  removeGasBox,
  setPistonTarget,
} from '../engine/gas';
import {
  EntityIndex,
  keepOnSliders,
  refitConnections,
  removeEntity,
  worldToLocal,
  type LinkEnd,
} from '../engine/links';
import {
  connectedParts,
  defaultSpec,
  GRID_STEP,
  nextPartLabel,
  snapToGrid,
} from '../engine/networks';
import { INKS, OBJECT_COLORS } from '../engine/palette';
import { getWorldVertices } from '../engine/rigidBodyUtils';
import type { RunRecorder } from '../engine/recorder';
import type {
  BodyShape,
  Circuit,
  CircuitPart,
  Conductor,
  CurveMode,
  Cylinder,
  HeatEnd,
  HingeJoint,
  LinkEnds,
  Particle,
  PartKind,
  PartSpec,
  Pulley,
  RigidBody,
  Thruster,
  TorsionSpring,
  Vec2,
  WallCurve,
  WaveTank,
  WorldState,
  GearLink,
  Slider,
} from '../engine/types';
import {
  createWaveLine,
  createWaveObserver,
  createWaveRegion,
  createWaveSource,
  createWaveTank,
  MIN_LINE_LENGTH,
  MIN_TANK_SIZE,
  moveWaveItem,
  OBSERVER_COLORS,
  PIPE_RADIUS,
  removeWaveItem,
  tankAt,
} from '../engine/waves';
import {
  CurrentFlow,
  drawWorld,
  getCircuitFrame,
  getGearShape,
  getSliderRail,
  getViewRotation,
  screenToWorld,
  VELOCITY_ARROW_SCALE,
  worldToScreen,
  type Camera,
} from '../renderer/drawWorld';
import { GasMotion } from '../renderer/cylinders';
import { ForceScale } from '../renderer/forceArrows';
import { partPath } from '../renderer/networks';
import type { ToolType } from './tools';
import { Segmented } from './ui';

export type Selection =
  | { kind: 'particle'; id: string }
  | { kind: 'body'; id: string }
  | { kind: 'wall'; id: string }
  | { kind: 'curve'; id: string }
  | { kind: 'pulley'; id: string }
  | { kind: 'torsion'; id: string }
  | { kind: 'hinge'; id: string }
  | { kind: 'slider'; id: string }
  | { kind: 'gear'; id: string }
  | { kind: 'thruster'; id: string }
  | { kind: 'gas-box'; id: string }
  | { kind: 'cylinder'; id: string }
  | { kind: 'pipe'; id: string }
  | { kind: 'heat-link'; id: string }
  | { kind: 'circuit'; id: string }
  | { kind: 'circuit-part'; id: string }
  | { kind: 'field-region'; id: string }
  | { kind: WaveItemKind; id: string }
  | null;

/** 波の要素。設定は、どれも WaveEditor で変える */
export type WaveItemKind =
  | 'wave-line'
  | 'wave-tank'
  | 'wave-source'
  | 'wave-region'
  | 'wave-observer';

export const isWaveSelection = (
  sel: Selection
): sel is { kind: WaveItemKind; id: string } => sel !== null && sel.kind.startsWith('wave-');

/** 気体の入れ物を置くツール */
type GasContainer = 'cylinder' | 'cylinder-closed' | 'vessel';

interface CanvasViewProps {
  worldRef: MutableRefObject<WorldState>;
  /** 再生中は、ワールドをこれで進める */
  recorder: RunRecorder;
  cameraRef: MutableRefObject<Camera>;
  isPlaying: boolean;
  playbackSpeed: number;
  activeTool: ToolType;
  selection: Selection;
  onSelect: (sel: Selection) => void;
  renderFlags: {
    showGrid: boolean;
    showTrails: boolean;
    showVectors: boolean;
    showForces: boolean;
    showLabels: boolean;
    showFields: boolean;
    showFieldLines: boolean;
    showEquipotentials: boolean;
    showCurrent: boolean;
  };
  onWorldMutated: () => void;
}

const CURVE_MODE_OPTIONS: { value: CurveMode; label: string }[] = [
  { value: 'ramp', label: '台' },
  { value: 'rail', label: 'レール' },
];

/** 箱を置いたときの粒子の数 */
const DEFAULT_GAS_COUNT = 80;

/** 回路の部品の端と、ドラッグを始めたときの位置 */
interface PartEnd extends Vec2 {
  part: CircuitPart;
  end: 1 | 2;
}

/** 剛体の重心に接続点を吸着させる距離 (px) */
const CENTER_SNAP_PX = 10;

/** 電場・磁場ツールで、1 m のドラッグが表す強さ */
const E_FIELD_PER_METER = 4;
const B_FIELD_PER_METER = 2;
/** これより短いドラッグは「クリック」とみなして場を解除する (m) */
const FIELD_CLICK_DISTANCE = 0.05;

/** 質点を置くツールごとの設定 */
const PARTICLE_TOOLS: Partial<
  Record<ToolType, { isFixed: boolean; charge: number; wireCurrent?: number }>
> = {
  particle: { isFixed: false, charge: 0 },
  fixed: { isFixed: true, charge: 0 },
  'charge-positive': { isFixed: false, charge: 1 },
  'charge-negative': { isFixed: false, charge: -1 },
  'charge-fixed-positive': { isFixed: true, charge: 1 },
  'charge-fixed-negative': { isFixed: true, charge: -1 },
  'wire-out': { isFixed: false, charge: 0, wireCurrent: 1 },
  'wire-in': { isFixed: false, charge: 0, wireCurrent: -1 },
};

/** 速度ツールで、これより短いドラッグは「クリック」とみなして止める (px) */
const AIM_CLICK_PX = 6;

/** これより短いドラッグは、向きの指定がないものとして扱う (m) */
const MIN_DIRECTION_DRAG = 0.08;

function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isPointInPolygon(px: number, py: number, verts: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x;
    const yi = verts[i].y;
    const xj = verts[j].x;
    const yj = verts[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isBodyTool(
  tool: ToolType
): tool is 'body-circle' | 'body-rect' | 'body-right-triangle' | 'body-equilateral-triangle' {
  return (
    tool === 'body-circle' ||
    tool === 'body-rect' ||
    tool === 'body-right-triangle' ||
    tool === 'body-equilateral-triangle'
  );
}

export function CanvasView({
  worldRef,
  recorder,
  cameraRef,
  isPlaying,
  playbackSpeed,
  activeTool,
  selection,
  onSelect,
  renderFlags,
  onWorldMutated,
}: CanvasViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ width: 800, height: 600 });

  const hoveredParticleIdRef = useRef<string | null>(null);
  const hoveredBodyIdRef = useRef<string | null>(null);
  const hoverWorldRef = useRef<Vec2 | null>(null);

  const draggingParticleRef = useRef<{
    id: string;
    wasFixed: boolean;
    lastWorld: Vec2;
    vx: number;
    vy: number;
  } | null>(null);

  const draggingBodyRef = useRef<{
    id: string;
    mode: 'move' | 'rotate';
    wasMotionType: RigidBody['motionType'];
    offsetWorld: Vec2;
    lastWorld: Vec2;
    vx: number;
    vy: number;
    prevPointerAngle: number;
  } | null>(null);

  /** 速度ツールでねらっている物体。放すまで時間を止める */
  const aimingRef = useRef<{ kind: 'particle' | 'body'; id: string; startScreen: Vec2 } | null>(
    null
  );

  const panningRef = useRef<{ startScreen: Vec2; startCam: Vec2 } | null>(null);
  const connectingRef = useRef<{
    start: LinkEnd;
    type: 'spring' | 'rod' | 'rope';
    currentWorld: Vec2;
  } | null>(null);

  const chainStepRef = useRef<{
    type: 'pulley' | 'torsion';
    ends: LinkEnd[];
    currentWorld: Vec2;
  } | null>(null);

  const hingeConnectingRef = useRef<{
    bodyAId: string;
    localAnchorA: Vec2;
    startWorld: Vec2;
    currentWorld: Vec2;
  } | null>(null);

  const thrusterConnectingRef = useRef<{
    targetKind: 'particle' | 'body';
    targetId: string;
    localOffset: Vec2;
    bodyAngle: number;
    startWorld: Vec2;
    currentWorld: Vec2;
  } | null>(null);

  const fieldDrawingRef = useRef<{
    type: 'electric-field' | 'magnetic-field';
    start: Vec2;
  } | null>(null);

  /** スライダー・歯車・導線: 対象から向き・相手へのドラッグ */
  const jointDraggingRef = useRef<{
    type: 'slider' | 'gear' | 'coil' | 'bar';
    end: LinkEnd;
    startWorld: Vec2;
    currentWorld: Vec2;
  } | null>(null);

  /** コック・熱の通り道: 気体か剛体から相手へのドラッグ */
  const heatDraggingRef = useRef<{
    type: 'pipe' | 'heat-link';
    from: HeatEnd;
    startWorld: Vec2;
    currentWorld: Vec2;
  } | null>(null);

  /** 直線を引くドラッグ。container があれば気体の入れ物、wave があれば波の要素を、壁の代わりに置く */
  const wallDrawingRef = useRef<{
    start: Vec2;
    end: Vec2;
    container?: GasContainer;
    wave?: 'wave-string' | 'wave-pipe' | 'wave-source';
  } | null>(null);
  /** 気体の箱・区切った場・水面・浅い所: 範囲を決めるドラッグ */
  const areaDrawingRef = useRef<{
    type: 'gas-box' | 'field-region' | 'wave-tank' | 'wave-region';
    start: Vec2;
    end: Vec2;
  } | null>(null);
  /** ドラッグ中のピストンの箱と、つかんだ点から壁までのずれ */
  const pistonDraggingRef = useRef<{ boxId: string; offset: number } | null>(null);
  /** ドラッグ中の回路図と、つかんだ点から中心までのずれ */
  const circuitDraggingRef = useRef<{ id: string; offset: Vec2 } | null>(null);
  const cylinderDraggingRef = useRef<{ id: string; last: Vec2 } | null>(null);
  const regionDraggingRef = useRef<{ id: string; offset: Vec2 } | null>(null);
  const waveDraggingRef = useRef<{ id: string; last: Vec2 } | null>(null);
  /** 置いている途中の回路の部品。端は方眼に合わせてある */
  const partDrawingRef = useRef<{ kind: PartKind; start: Vec2; end: Vec2 } | null>(null);
  /** ドラッグ中の回路の部品の端。どれも同じだけ動かす */
  const partDraggingRef = useRef<{ from: Vec2; ends: PartEnd[]; shift: Vec2 } | null>(null);

  const [cursorClass, setCursorClass] = useState('cursor-crosshair');
  const [chainCount, setChainCount] = useState(0);
  const [manualThrusterHold, setManualThrusterHold] = useState(false);
  const [curveKind, setCurveKind] = useState<FamousCurveKind>('cycloid');
  const [curveMode, setCurveMode] = useState<CurveMode>('ramp');

  const latestRef = useRef({
    isPlaying,
    playbackSpeed,
    activeTool,
    selection,
    renderFlags,
    curveKind,
    curveMode,
  });
  latestRef.current = {
    isPlaying,
    playbackSpeed,
    activeTool,
    selection,
    renderFlags,
    curveKind,
    curveMode,
  };

  useEffect(() => {
    chainStepRef.current = null;
    hingeConnectingRef.current = null;
    thrusterConnectingRef.current = null;
    fieldDrawingRef.current = null;
    jointDraggingRef.current = null;
    heatDraggingRef.current = null;
    areaDrawingRef.current = null;
    partDrawingRef.current = null;
    aimingRef.current = null;
    setChainCount(0);

    if (activeTool === 'select') setCursorClass('cursor-grab');
    else if (activeTool === 'delete') setCursorClass('cursor-not-allowed');
    else setCursorClass('cursor-crosshair');
  }, [activeTool]);

  useEffect(() => {
    const setManualActive = (active: boolean) => {
      let changed = false;
      for (const th of worldRef.current.thrusters) {
        if (th.mode === 'manual' && th.manualActive !== active) {
          th.manualActive = active;
          changed = true;
        }
      }
      if (changed) {
        setManualThrusterHold(active);
        onWorldMutated();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'KeyT' &&
        !e.repeat &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        setManualActive(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyT') {
        setManualActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [worldRef, onWorldMutated]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      sizeRef.current = { width: rect.width, height: rect.height };
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    const forceScale = new ForceScale();
    const currentFlow = new CurrentFlow();
    const gasMotion = new GasMotion();
    let scaledWorld: WorldState | null = null;

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const world = worldRef.current;
      const {
        isPlaying: playing,
        activeTool: tool,
        selection: sel,
        renderFlags: flags,
        curveKind: cKind,
        curveMode: cMode,
      } = latestRef.current;

      if (playing && !aimingRef.current) {
        recorder.advance(world, dt, latestRef.current.playbackSpeed);

        const dragP = draggingParticleRef.current;
        if (dragP) {
          const p = world.particles.find((pt) => pt.id === dragP.id);
          if (p) {
            p.x = dragP.lastWorld.x;
            p.y = dragP.lastWorld.y;
            keepOnSliders(world, 'particle', p.id);
            p.vx = 0;
            p.vy = 0;
          }
        }

        const dragB = draggingBodyRef.current;
        if (dragB && dragB.mode === 'move') {
          const b = world.bodies.find((bd) => bd.id === dragB.id);
          if (b) {
            b.x = dragB.lastWorld.x + dragB.offsetWorld.x;
            b.y = dragB.lastWorld.y + dragB.offsetWorld.y;
            keepOnSliders(world, 'body', b.id);
            b.vx = 0;
            b.vy = 0;
            b.omega = 0;
          }
        }
      }

      cameraRef.current.rotation = getViewRotation(world);

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        const { width, height } = sizeRef.current;

        let previewType:
          | 'spring'
          | 'rod'
          | 'rope'
          | 'wall'
          | 'area'
          | 'curve'
          | 'pulley'
          | 'torsion'
          | 'hinge'
          | 'joint'
          | 'thruster'
          | null = null;
        let previewStartWorld: Vec2 | null = null;
        let previewEndWorld: Vec2 | null = null;
        let previewCurvePoints: Vec2[] = [];
        let previewChainPoints: Vec2[] = [];

        if (connectingRef.current) {
          const { start } = connectingRef.current;
          previewType = connectingRef.current.type;
          previewStartWorld = new EntityIndex(world).anchor(start.id, start.local);
          previewEndWorld = connectingRef.current.currentWorld;
        } else if (chainStepRef.current) {
          previewType = chainStepRef.current.type;
          previewEndWorld = chainStepRef.current.currentWorld;
          const entities = new EntityIndex(world);
          previewChainPoints = chainStepRef.current.ends
            .map((end) => entities.anchor(end.id, end.local))
            .filter((a) => a !== null);
        } else if (hingeConnectingRef.current) {
          previewType = 'hinge';
          previewStartWorld = hingeConnectingRef.current.startWorld;
          previewEndWorld = hingeConnectingRef.current.currentWorld;
        } else if (jointDraggingRef.current) {
          previewType = 'joint';
          previewStartWorld = jointDraggingRef.current.startWorld;
          previewEndWorld = jointDraggingRef.current.currentWorld;
        } else if (heatDraggingRef.current) {
          previewType = 'joint';
          previewStartWorld = heatDraggingRef.current.startWorld;
          previewEndWorld = heatDraggingRef.current.currentWorld;
        } else if (thrusterConnectingRef.current) {
          previewType = 'thruster';
          previewStartWorld = thrusterConnectingRef.current.startWorld;
          previewEndWorld = thrusterConnectingRef.current.currentWorld;
        } else if (wallDrawingRef.current) {
          previewType = 'wall';
          previewStartWorld = wallDrawingRef.current.start;
          previewEndWorld = wallDrawingRef.current.end;
        } else if (partDrawingRef.current) {
          previewType = 'wall';
          previewStartWorld = partDrawingRef.current.start;
          previewEndWorld = partDrawingRef.current.end;
        } else if (areaDrawingRef.current) {
          previewType = 'area';
          previewStartWorld = areaDrawingRef.current.start;
          previewEndWorld = areaDrawingRef.current.end;
        } else if (tool === 'curve' && hoverWorldRef.current) {
          previewType = 'curve';
          previewCurvePoints = generateCurvePoints(
            createDefaultCurveSpec(cKind, hoverWorldRef.current.x, hoverWorldRef.current.y)
          );
        }

        if (scaledWorld !== world) {
          scaledWorld = world;
          forceScale.reset();
        }
        currentFlow.update(world);
        gasMotion.update(world);
        const forces = flags.showForces ? recorder.getForces() : [];

        ctx.save();
        ctx.scale(dpr, dpr);
        drawWorld(ctx, world, cameraRef.current, width, height, {
          ...flags,
          showVectors: flags.showVectors || tool === 'velocity',
          aimedId: aimingRef.current?.id ?? null,
          currentFlow: flags.showCurrent ? currentFlow : null,
          gasMotion,
          forces,
          pixelsPerNewton: forceScale.update(forces, sel?.id ?? null),
          selectedParticleId: sel?.kind === 'particle' ? sel.id : null,
          selectedBodyId: sel?.kind === 'body' ? sel.id : null,
          selectedWallId: sel?.kind === 'wall' ? sel.id : null,
          selectedCurveId: sel?.kind === 'curve' ? sel.id : null,
          selectedPulleyId: sel?.kind === 'pulley' ? sel.id : null,
          selectedTorsionId: sel?.kind === 'torsion' ? sel.id : null,
          selectedHingeId: sel?.kind === 'hinge' ? sel.id : null,
          selectedSliderId: sel?.kind === 'slider' ? sel.id : null,
          selectedGearId: sel?.kind === 'gear' ? sel.id : null,
          selectedThrusterId: sel?.kind === 'thruster' ? sel.id : null,
          selectedGasBoxId: sel?.kind === 'gas-box' ? sel.id : null,
          selectedCylinderId: sel?.kind === 'cylinder' ? sel.id : null,
          selectedPipeId: sel?.kind === 'pipe' ? sel.id : null,
          selectedHeatLinkId: sel?.kind === 'heat-link' ? sel.id : null,
          selectedCircuitId: sel?.kind === 'circuit' ? sel.id : null,
          selectedPartId: sel?.kind === 'circuit-part' ? sel.id : null,
          selectedRegionId: sel?.kind === 'field-region' ? sel.id : null,
          selectedWaveId: isWaveSelection(sel) ? sel.id : null,
          hoveredParticleId: hoveredParticleIdRef.current,
          hoveredBodyId: hoveredBodyIdRef.current,
          connectStartId: connectingRef.current?.start.id ?? null,
          previewStartWorld,
          previewEndWorld,
          previewCurvePoints,
          previewCurveMode: cMode,
          previewChainPoints,
          previewType,
        });
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [worldRef, cameraRef, recorder]);

  const getLocalScreen = (e: React.PointerEvent<HTMLCanvasElement>): Vec2 => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const hitTestParticle = (sx: number, sy: number): Particle | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const particles = worldRef.current.particles;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const sp = worldToScreen(p.x, p.y, cam, width, height);
      const physRadiusPx = getParticlePhysicalRadius(p) * cam.pixelsPerMeter;
      const hitRadius = Math.max(p.radius, physRadiusPx) + 10;
      if (Math.hypot(sx - sp.x, sy - sp.y) <= hitRadius) {
        return p;
      }
    }
    return null;
  };

  const hitTestBody = (wx: number, wy: number): RigidBody | null => {
    const cam = cameraRef.current;
    const margin = 8 / cam.pixelsPerMeter;
    const bodies = worldRef.current.bodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (b.shape.kind === 'circle') {
        if (Math.hypot(wx - b.x, wy - b.y) <= b.shape.radius + margin) {
          return b;
        }
      } else {
        const verts = getWorldVertices(b);
        if (isPointInPolygon(wx, wy, verts)) {
          return b;
        }
        for (let j = 0; j < verts.length; j++) {
          const v1 = verts[j];
          const v2 = verts[(j + 1) % verts.length];
          if (distPointToSegment(wx, wy, v1.x, v1.y, v2.x, v2.y) <= margin) {
            return b;
          }
        }
      }
    }
    return null;
  };

  /** クリック位置にある質点、または剛体上の点を接続の端点として返す */
  const pickLinkEnd = (
    hitP: Particle | null,
    hitB: RigidBody | null,
    worldPos: Vec2
  ): LinkEnd | null => {
    if (hitP) return { id: hitP.id };
    if (!hitB) return null;
    // 重心の近くは重心に吸着させる（回転させずに引きたいときのため）
    const distPx =
      Math.hypot(worldPos.x - hitB.x, worldPos.y - hitB.y) * cameraRef.current.pixelsPerMeter;
    return {
      id: hitB.id,
      local: distPx <= CENTER_SNAP_PX ? { x: 0, y: 0 } : worldToLocal(hitB, worldPos),
    };
  };

  const hitTestHingeId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    for (let i = world.hinges.length - 1; i >= 0; i--) {
      const h = world.hinges[i];
      const bA = world.bodies.find((b) => b.id === h.bodyAId);
      if (!bA) continue;
      const cosA = Math.cos(bA.angle);
      const sinA = Math.sin(bA.angle);
      const wx = bA.x + h.localAnchorA.x * cosA - h.localAnchorA.y * sinA;
      const wy = bA.y + h.localAnchorA.x * sinA + h.localAnchorA.y * cosA;
      const sp = worldToScreen(wx, wy, cam, width, height);
      if (Math.hypot(sx - sp.x, sy - sp.y) <= 13) return h.id;
    }
    return null;
  };

  const hitTestSliderId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    const entities = new EntityIndex(world);
    for (const sl of [...world.sliders].reverse()) {
      const ends = getSliderRail(sl, entities);
      if (!ends) continue;
      const [s1, s2] = ends.map((p) => worldToScreen(p.x, p.y, cam, width, height));
      if (distPointToSegment(sx, sy, s1.x, s1.y, s2.x, s2.y) <= 8) return sl.id;
    }
    return null;
  };

  /** 歯車はかみ合う点、ベルトは 2 本の線をクリックして選ぶ */
  const hitTestGearId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    const entities = new EntityIndex(world);
    for (const g of [...world.gears].reverse()) {
      const shape = getGearShape(g, entities);
      if (!shape) continue;
      const toScreen = (p: Vec2) => worldToScreen(p.x, p.y, cam, width, height);
      if (shape.contact) {
        const c = toScreen(shape.contact);
        if (Math.hypot(sx - c.x, sy - c.y) <= 11) return g.id;
        continue;
      }
      for (const [from, to] of shape.lines) {
        const s1 = toScreen(from);
        const s2 = toScreen(to);
        if (distPointToSegment(sx, sy, s1.x, s1.y, s2.x, s2.y) <= 7) return g.id;
      }
    }
    return null;
  };

  const hitTestThrusterId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    for (let i = world.thrusters.length - 1; i >= 0; i--) {
      const th = world.thrusters[i];
      let wx = 0;
      let wy = 0;
      if (th.targetKind === 'particle') {
        const p = world.particles.find((pt) => pt.id === th.targetId);
        if (!p) continue;
        wx = p.x;
        wy = p.y;
      } else {
        const b = world.bodies.find((bd) => bd.id === th.targetId);
        if (!b) continue;
        const cosA = Math.cos(b.angle);
        const sinA = Math.sin(b.angle);
        wx = b.x + th.localOffset.x * cosA - th.localOffset.y * sinA;
        wy = b.y + th.localOffset.x * sinA + th.localOffset.y * cosA;
      }
      const sp = worldToScreen(wx, wy, cam, width, height);
      if (Math.hypot(sx - sp.x, sy - sp.y) <= 14) return th.id;
    }
    return null;
  };

  const hitTestPulleyId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    const entities = new EntityIndex(world);
    for (let i = world.pulleys.length - 1; i >= 0; i--) {
      const pl = world.pulleys[i];
      const p = entities.anchor(pl.pulleyId, pl.pulleyLocal);
      const a = entities.anchor(pl.aId, pl.aLocal);
      const b = entities.anchor(pl.bId, pl.bLocal);
      if (!p || !a || !b) continue;
      const sp = worldToScreen(p.x, p.y, cam, width, height);
      const sa = worldToScreen(a.x, a.y, cam, width, height);
      const sb = worldToScreen(b.x, b.y, cam, width, height);
      if (
        Math.hypot(sx - sp.x, sy - sp.y) <= Math.max(16, (pl.radius ?? 0) * cam.pixelsPerMeter) ||
        distPointToSegment(sx, sy, sa.x, sa.y, sp.x, sp.y) <= 9 ||
        distPointToSegment(sx, sy, sp.x, sp.y, sb.x, sb.y) <= 9
      ) {
        return pl.id;
      }
    }
    return null;
  };

  const hitTestTorsionId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    const pMap = new Map(world.particles.map((p) => [p.id, p]));
    for (let i = world.torsionSprings.length - 1; i >= 0; i--) {
      const ts = world.torsionSprings[i];
      const c = pMap.get(ts.centerId);
      if (!c) continue;
      const sc = worldToScreen(c.x, c.y, cam, width, height);
      if (Math.hypot(sx - sc.x, sy - sc.y) <= 26) return ts.id;
    }
    return null;
  };

  const hitTestWallId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const walls = worldRef.current.walls;
    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i];
      const s1 = worldToScreen(w.x1, w.y1, cam, width, height);
      const s2 = worldToScreen(w.x2, w.y2, cam, width, height);
      if (distPointToSegment(sx, sy, s1.x, s1.y, s2.x, s2.y) <= 10) {
        return w.id;
      }
    }
    return null;
  };

  const hitTestCircuit = (sx: number, sy: number): Circuit | null => {
    const { width, height } = sizeRef.current;
    for (const circuit of [...worldRef.current.circuits].reverse()) {
      const f = getCircuitFrame(circuit, cameraRef.current, width, height);
      const margin = 12;
      if (
        sx >= f.left - margin &&
        sx <= f.right + margin &&
        sy >= f.top - margin &&
        sy <= f.bottom + margin
      ) {
        return circuit;
      }
    }
    return null;
  };

  /** 部品の端。すでにある端が近ければ、方眼よりもそちらに合わせる */
  const snapPartEnd = (p: Vec2): Vec2 => {
    const reach = Math.min(GRID_STEP / 2, 12 / cameraRef.current.pixelsPerMeter);
    const near = worldRef.current.circuitParts
      .flatMap((part) => [{ x: part.x1, y: part.y1 }, { x: part.x2, y: part.y2 }])
      .find((end) => Math.hypot(end.x - p.x, end.y - p.y) < reach);
    return near ?? snapToGrid(p);
  };

  const hitTestPart = (sx: number, sy: number): CircuitPart | null => {
    const world = worldRef.current;
    if (world.circuitParts.length === 0) return null;
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const entities = new EntityIndex(world);
    const at = (p: Vec2) => worldToScreen(p.x, p.y, cam, width, height);
    const distanceTo = (part: CircuitPart) => {
      const path = partPath(part, entities, at, cam);
      return Math.min(
        ...path.slice(1).map((b, i) => distPointToSegment(sx, sy, path[i].x, path[i].y, b.x, b.y))
      );
    };
    // 導線と重なる所では、記号のある部品を選びやすくする
    return (
      world.circuitParts
        .map((part) => ({ part, distance: distanceTo(part) + (part.kind === 'wire' ? 2 : 0) }))
        .filter(({ distance }) => distance <= 12)
        .sort((a, b) => a.distance - b.distance)[0]?.part ?? null
    );
  };

  const hitTestGasBox = (sx: number, sy: number): { id: string; isPiston: boolean } | null => {
    const { width, height } = sizeRef.current;
    const at = (x: number, y: number) => worldToScreen(x, y, cameraRef.current, width, height);
    for (const box of [...worldRef.current.gasBoxes].reverse()) {
      const right = box.x + box.width;
      const top = box.y + box.height;
      const corners = [at(right, box.y), at(right, top), at(box.x, top), at(box.x, box.y)];
      const side = corners.findIndex((a, i) => {
        const b = corners[(i + 1) % 4];
        return distPointToSegment(sx, sy, a.x, a.y, b.x, b.y) <= (i === 0 ? 14 : 10);
      });
      if (side >= 0) return { id: box.id, isPiston: side === 0 };
    }
    return null;
  };

  /** シリンダーは、壁か気体をクリックして選ぶ */
  const hitTestCylinder = (at: Vec2): Cylinder | null => {
    const margin = 10 / cameraRef.current.pixelsPerMeter;
    const world = worldRef.current;
    return (
      [...world.cylinders].reverse().find((c) => {
        const s = positionOn(c, at);
        const foot = cylinderPoint(c, s);
        const side = Math.hypot(at.x - foot.x, at.y - foot.y);
        if (s < -margin || s > c.length + margin || side > c.width / 2 + margin) return false;
        const gasEnd = chamberSpans(c, pistonsOf(world, c)).at(-1)?.[1] ?? 0;
        return s <= gasEnd || side >= c.width / 2 - margin;
      }) ?? null
    );
  };

  /** 管とコック、熱の通り道 */
  const hitTestHeatPath = (at: Vec2): { kind: 'pipe' | 'heat-link'; id: string } | null => {
    const margin = 11 / cameraRef.current.pixelsPerMeter;
    const world = worldRef.current;
    const isNear = (path: readonly Vec2[]) =>
      path.some((p, i) => {
        const q = path[i + 1];
        return q !== undefined && distPointToSegment(at.x, at.y, p.x, p.y, q.x, q.y) <= margin;
      });
    const pipe = world.gasPipes.find((p) => isNear(pipePath(world, p)));
    if (pipe) return { kind: 'pipe', id: pipe.id };
    const link = world.heatLinks.find((l) => isNear(heatLinkEnds(world, l) ?? []));
    return link ? { kind: 'heat-link', id: link.id } : null;
  };

  /** コックは気体の部屋、熱の通り道は剛体か気体の部屋につなぐ */
  const pickHeatEnd = (
    type: 'pipe' | 'heat-link',
    hitB: RigidBody | null,
    at: Vec2
  ): HeatEnd | null =>
    type === 'heat-link' && hitB ? { bodyId: hitB.id } : chamberAt(worldRef.current, at);

  /** 区切った場は、輪郭をクリックして選ぶ。選んだ後は、中をドラッグしても動かせる */
  const hitTestRegionId = (worldPos: Vec2): string | null => {
    const margin = 9 / cameraRef.current.pixelsPerMeter;
    for (const region of [...worldRef.current.fieldRegions].reverse()) {
      const isSelected = selection?.kind === 'field-region' && selection.id === region.id;
      if (isSelected && isInRegion(region, worldPos)) return region.id;
      const dx = Math.abs(worldPos.x - region.x);
      const dy = Math.abs(worldPos.y - region.y);
      const { shape } = region;
      const outside =
        shape.kind === 'circle'
          ? Math.hypot(dx, dy) - shape.radius
          : Math.max(dx - shape.width / 2, dy - shape.height / 2);
      if (Math.abs(outside) <= margin) return region.id;
    }
    return null;
  };

  /** 水面と浅い所は、輪郭をクリックして選ぶ。選んだ後は、中をドラッグしても動かせる */
  const hitTestWave = (at: Vec2): { kind: WaveItemKind; id: string } | null => {
    const { waveLines, waveTanks } = worldRef.current;
    const px = 1 / cameraRef.current.pixelsPerMeter;
    const isNear = (p: Vec2) => Math.hypot(p.x - at.x, p.y - at.y) <= 13 * px;
    const isChosen = (id: string) => isWaveSelection(selection) && selection.id === id;
    const tanks = [...waveTanks].reverse();
    for (const tank of tanks) {
      const observer = tank.observers.find(isNear);
      if (observer) return { kind: 'wave-observer', id: observer.id };
      const source = tank.sources.find((s) => {
        if (s.kind === 'point') return isNear(s);
        const [dx, dy] = [(Math.cos(s.angle) * s.length) / 2, (Math.sin(s.angle) * s.length) / 2];
        return distPointToSegment(at.x, at.y, s.x - dx, s.y - dy, s.x + dx, s.y + dy) <= 11 * px;
      });
      if (source) return { kind: 'wave-source', id: source.id };
    }
    const line = waveLines.find((l) => {
      const reach = l.kind === 'pipe' ? PIPE_RADIUS + 8 * px : 16 * px;
      return distPointToSegment(at.x, at.y, l.x, l.y, l.x + l.length, l.y) <= reach;
    });
    if (line) return { kind: 'wave-line', id: line.id };
    /** 輪郭までの距離。中なら負 */
    const isHit = (id: string, outside: number) =>
      Math.abs(outside) <= 9 * px || (isChosen(id) && outside < 0);
    for (const tank of tanks) {
      const region = [...tank.regions].reverse().find((r) => {
        const [cos, sin] = [Math.cos(r.angle), Math.sin(r.angle)];
        const [dx, dy] = [at.x - r.x, at.y - r.y];
        const outside =
          r.shape.kind === 'circle'
            ? Math.hypot(dx, dy) - r.shape.radius
            : Math.max(
                Math.abs(dx * cos + dy * sin) - r.shape.width / 2,
                Math.abs(dy * cos - dx * sin) - r.shape.height / 2
              );
        return isHit(r.id, outside);
      });
      if (region) return { kind: 'wave-region', id: region.id };
      const outside = Math.max(
        Math.abs(at.x - tank.x - tank.width / 2) - tank.width / 2,
        Math.abs(at.y - tank.y - tank.height / 2) - tank.height / 2
      );
      if (isHit(tank.id, outside)) return { kind: 'wave-tank', id: tank.id };
    }
    return null;
  };

  const hitTestCurveId = (sx: number, sy: number): string | null => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const curves = worldRef.current.curves;
    for (let i = curves.length - 1; i >= 0; i--) {
      const c = curves[i];
      for (let j = 0; j < c.points.length - 1; j++) {
        const s1 = worldToScreen(c.points[j].x, c.points[j].y, cam, width, height);
        const s2 = worldToScreen(c.points[j + 1].x, c.points[j + 1].y, cam, width, height);
        if (distPointToSegment(sx, sy, s1.x, s1.y, s2.x, s2.y) <= 12) {
          return c.id;
        }
      }
    }
    return null;
  };

  const hitTestLinkAndDelete = (sx: number, sy: number): boolean => {
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const world = worldRef.current;
    const entities = new EntityIndex(world);

    const checkPair = (link: LinkEnds): boolean => {
      const a = entities.anchor(link.aId, link.aLocal);
      const b = entities.anchor(link.bId, link.bLocal);
      if (!a || !b) return false;
      const s1 = worldToScreen(a.x, a.y, cam, width, height);
      const s2 = worldToScreen(b.x, b.y, cam, width, height);
      return distPointToSegment(sx, sy, s1.x, s1.y, s2.x, s2.y) <= 10;
    };

    const springIdx = world.springs.findIndex(checkPair);
    if (springIdx !== -1) {
      world.springs.splice(springIdx, 1);
      return true;
    }
    const rodIdx = world.rods.findIndex(checkPair);
    if (rodIdx !== -1) {
      world.rods.splice(rodIdx, 1);
      return true;
    }
    const ropeIdx = world.ropes.findIndex(checkPair);
    if (ropeIdx !== -1) {
      world.ropes.splice(ropeIdx, 1);
      return true;
    }
    const hitPulleyId = hitTestPulleyId(sx, sy);
    if (hitPulleyId) {
      world.pulleys = world.pulleys.filter((pl) => pl.id !== hitPulleyId);
      if (selection?.kind === 'pulley' && selection.id === hitPulleyId) onSelect(null);
      return true;
    }
    const hitSliderId = hitTestSliderId(sx, sy);
    if (hitSliderId) {
      world.sliders = world.sliders.filter((sl) => sl.id !== hitSliderId);
      if (selection?.kind === 'slider' && selection.id === hitSliderId) onSelect(null);
      return true;
    }
    const hitTorsionId = hitTestTorsionId(sx, sy);
    if (hitTorsionId) {
      world.torsionSprings = world.torsionSprings.filter((ts) => ts.id !== hitTorsionId);
      if (selection?.kind === 'torsion' && selection.id === hitTorsionId) onSelect(null);
      return true;
    }
    return false;
  };

  const nextParticleLabel = (): string => {
    let maxNum = 0;
    for (const p of worldRef.current.particles) {
      const n = Number(p.label);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
    return String(maxNum + 1);
  };

  const nextBodyLabel = (): string => {
    let maxNum = 0;
    for (const b of worldRef.current.bodies) {
      const m = /^(?:B)?(\d+)$/.exec(b.label);
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    return String(maxNum + 1);
  };

  /** 電場・磁場ツールのドラッグ量を場の強さに反映する */
  const applyFieldDrag = (worldPos: Vec2) => {
    const drag = fieldDrawingRef.current;
    if (!drag) return;
    const { settings } = worldRef.current;
    const dx = worldPos.x - drag.start.x;
    const dy = worldPos.y - drag.start.y;
    const isClick = Math.hypot(dx, dy) < FIELD_CLICK_DISTANCE;
    const quantize = (v: number) => (isClick ? 0 : Math.round(v * 10) / 10);
    if (drag.type === 'electric-field') {
      settings.electricFieldX = quantize(dx * E_FIELD_PER_METER);
      settings.electricFieldY = quantize(dy * E_FIELD_PER_METER);
    } else {
      // 回転した視点でも画面の上下で決まるよう、画面上の縦の移動量を使う
      const rotation = cameraRef.current.rotation ?? 0;
      const screenDy = dx * Math.sin(rotation) + dy * Math.cos(rotation);
      settings.magneticField = quantize(screenDy * B_FIELD_PER_METER);
    }
    onWorldMutated();
  };

  /**
   * 速度ツール: 速度の矢印の先がポインターに来るように、速度を決める。
   * 押した所からほとんど動いていなければ 0 にする
   */
  const aimVelocity = (screen: Vec2, worldPos: Vec2) => {
    const aim = aimingRef.current;
    if (!aim) return;
    const world = worldRef.current;
    const target = (aim.kind === 'particle' ? world.particles : world.bodies).find(
      (o) => o.id === aim.id
    );
    if (!target) return;
    const isClick =
      Math.hypot(screen.x - aim.startScreen.x, screen.y - aim.startScreen.y) < AIM_CLICK_PX;
    const seen = (distance: number) =>
      isClick ? 0 : Math.round((distance / VELOCITY_ARROW_SCALE) * 10) / 10;
    // 回転系を慣性系から見ているときは、見えている速度から、系の回転の分を除く
    const { frame } = world.settings;
    const omega = frame.kind === 'rotating' && frame.viewFromInertial ? frame.omega : 0;
    target.vx = seen(worldPos.x - target.x) + omega * target.y;
    target.vy = seen(worldPos.y - target.y) - omega * target.x;
    if ('motionType' in target && target.motionType === 'kinematic') {
      target.kinematic ??= { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 0 };
      target.kinematic.vx = target.vx;
      target.kinematic.vy = target.vy;
    }
    onWorldMutated();
  };

  const newId = (prefix: string) =>
    `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const addSlider = (end: LinkEnd, start: Vec2, target: Vec2) => {
    const world = worldRef.current;
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const body = end.local ? world.bodies.find((b) => b.id === end.id) : undefined;
    const slider: Slider = {
      id: newId('sl'),
      targetId: end.id,
      targetLocal: end.local,
      x: start.x,
      y: start.y,
      angle: Math.hypot(dx, dy) >= MIN_DIRECTION_DRAG ? Math.atan2(dy, dx) : 0,
      limitEnabled: false,
      minOffset: -1,
      maxOffset: 1,
      lockRotation: body !== undefined,
      restAngle: body?.angle ?? 0,
    };
    world.sliders.push(slider);
    onSelect({ kind: 'slider', id: slider.id });
    onWorldMutated();
  };

  const addGear = (bodyAId: string, bodyB: RigidBody | null) => {
    const world = worldRef.current;
    const bodyA = world.bodies.find((b) => b.id === bodyAId);
    if (!bodyA || !bodyB || bodyB.id === bodyAId) return;
    if (bodyA.shape.kind !== 'circle' || bodyB.shape.kind !== 'circle') return;
    // 同じ組を二重につながない
    world.gears = world.gears.filter(
      (g) =>
        !(
          (g.bodyAId === bodyAId && g.bodyBId === bodyB.id) ||
          (g.bodyAId === bodyB.id && g.bodyBId === bodyAId)
        )
    );
    const gear: GearLink = {
      id: newId('g'),
      kind: areDiscsTouching(bodyA, bodyB) ? 'mesh' : 'belt',
      bodyAId,
      bodyBId: bodyB.id,
    };
    world.gears.push(gear);
    onSelect({ kind: 'gear', id: gear.id });
    onWorldMutated();
  };

  /** 物体に導線を付ける。target が回路図の上なら、その回路に直列につなぐ */
  const addConductor = (kind: 'coil' | 'bar', end: LinkEnd, start: Vec2, target: Vec2) => {
    const world = worldRef.current;
    const { width, height } = sizeRef.current;
    const screen = worldToScreen(target.x, target.y, cameraRef.current, width, height);
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const isDirected = Math.hypot(dx, dy) >= MIN_DIRECTION_DRAG;
    const existing = isDirected ? hitTestCircuit(screen.x, screen.y) : null;
    const previous = existing?.conductors.at(-1);

    let angle = isDirected ? Math.atan2(dy, dx) : Math.PI / 2;
    // 2 本目の棒はレールの向かい側とみなす。輪を一周すると、電流の向きが逆になる
    if (existing) angle = previous ? previous.angle + (kind === 'bar' ? Math.PI : 0) : Math.PI / 2;

    const conductor: Conductor = {
      targetId: end.id,
      targetLocal: end.local,
      angle,
      shape: kind === 'coil' ? { kind, turns: 10, radius: 0.1 } : { kind, length: 0.6 },
    };
    // 導体棒は全体の一様な磁場を使う。まだ磁場がなければ、導線の所だけに磁場を置く
    if (kind === 'coil') conductor.field = 0.2;
    else if (world.settings.magneticField === 0) conductor.field = 1;

    let circuit = existing;
    if (circuit) {
      circuit.conductors.push(conductor);
    } else {
      circuit = createCircuit(newId('ci'), start.x + 1.1, start.y - 0.75, [conductor]);
      world.circuits.push(circuit);
    }
    onSelect({ kind: 'circuit', id: circuit.id });
    onWorldMutated();
  };

  const addPart = (kind: PartKind, start: Vec2, end: Vec2) => {
    const world = worldRef.current;
    const isClick = Math.hypot(end.x - start.x, end.y - start.y) < GRID_STEP / 2;
    const to = isClick ? { x: start.x + 4 * GRID_STEP, y: start.y } : end;
    const spec: PartSpec =
      kind === 'conductor'
        ? { kind, conductor: conductorNear(start, to), resistance: 0.5, current: 0 }
        : defaultSpec(kind);
    const part: CircuitPart = {
      id: newId('cp'),
      label: nextPartLabel(world.circuitParts, kind),
      x1: start.x,
      y1: start.y,
      x2: to.x,
      y2: to.y,
      ...spec,
    };
    world.circuitParts.push(part);
    onSelect({ kind: 'circuit-part', id: part.id });
    onWorldMutated();
  };

  /** 部品と平行な導体棒を、いちばん近い物体に付ける。近くになければ、質点を置いて付ける */
  const conductorNear = (start: Vec2, end: Vec2): Conductor => {
    const world = worldRef.current;
    const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const distanceTo = (p: Vec2) => Math.hypot(p.x - middle.x, p.y - middle.y);
    const near = [...world.particles.filter((p) => !p.gasBoxId), ...world.bodies]
      .filter((o) => distanceTo(o) < 1.5)
      .sort((a, b) => distanceTo(a) - distanceTo(b))[0];
    let targetId = near?.id;
    if (!targetId) {
      targetId = newId('p');
      world.particles.push({
        id: targetId,
        label: nextParticleLabel(),
        ...middle,
        vx: 0,
        vy: 0,
        mass: 1,
        isFixed: false,
        color: OBJECT_COLORS[world.particles.length % OBJECT_COLORS.length],
        radius: 8,
        trail: [],
      });
    }
    return {
      targetId,
      ...(near && 'shape' in near && { targetLocal: { x: 0, y: 0 } }),
      // 正の電流が端 1 から端 2 へ流れる向きに棒を置く
      angle: Math.atan2(end.y - start.y, end.x - start.x) - Math.PI / 2,
      shape: { kind: 'bar', length: Number(length.toFixed(2)) },
      ...(world.settings.magneticField === 0 &&
        world.fieldRegions.length === 0 && { field: 1 }),
    };
  };

  const addFieldRegion = (from: Vec2, to: Vec2) => {
    let [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    let [x, y] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    if (Math.min(width, height) < MIN_REGION_SIZE) [width, height, x, y] = [1.6, 1.6, from.x, from.y];
    const region = createFieldRegion(newId('fr'), x, y, width, height);
    worldRef.current.fieldRegions.push(region);
    onSelect({ kind: 'field-region', id: region.id });
    onWorldMutated();
  };

  const addLoop = (at: Vec2) => {
    const world = worldRef.current;
    const [width, height] = [0.8, 0.6];
    const frame: RigidBody = {
      id: newId('b'),
      label: nextBodyLabel(),
      shape: { kind: 'rect', width, height },
      motionType: 'dynamic',
      x: at.x,
      y: at.y,
      angle: 0,
      vx: 0,
      vy: 0,
      omega: 0,
      mass: 0.5,
      restitution: 0.1,
      friction: 0.2,
      color: OBJECT_COLORS[(world.particles.length + world.bodies.length) % OBJECT_COLORS.length],
      kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 0 },
      trail: [],
    };
    world.bodies.push(frame);
    world.circuits.push(
      createCircuit(newId('ci'), at.x, at.y - 1.1, createLoop(frame.id, width, height))
    );
    onSelect({ kind: 'body', id: frame.id });
    onWorldMutated();
  };

  const addGasBox = (from: Vec2, to: Vec2) => {
    const world = worldRef.current;
    let [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    let [x, y] = [Math.min(from.x, to.x), Math.min(from.y, to.y)];
    if (Math.max(width, height) < MIN_BOX_SIZE) {
      [width, height] = [2.4, 1.8];
      [x, y] = [from.x - width / 2, from.y - height / 2];
    }
    const box = createGasBox(
      newId('gas'),
      x,
      y,
      Math.max(MIN_BOX_SIZE, width),
      Math.max(MIN_BOX_SIZE, height)
    );
    world.gasBoxes.push(box);
    addGasParticles(world, box, Math.min(DEFAULT_GAS_COUNT, gasBoxCapacity(box)), DEFAULT_KT);
    onSelect({ kind: 'gas-box', id: box.id });
    onWorldMutated();
  };

  const addWaveLine = (kind: 'string' | 'pipe', from: Vec2, to: Vec2) => {
    const isDragged = Math.abs(to.x - from.x) >= MIN_LINE_LENGTH;
    const length = isDragged ? Math.abs(to.x - from.x) : 3;
    const x = isDragged ? Math.min(from.x, to.x) : from.x - length / 2;
    const line = createWaveLine(newId('wl'), x, from.y, length, {
      kind,
      ...(kind === 'string'
        ? {
            pulses: [
              { shape: 'hump', center: length / 4, width: length / 4, amplitude: 0.25, direction: 'right' },
            ],
          }
        : {
            left: 'free',
            damping: 0.1,
            // 2 番目に低い共鳴の振動数で鳴らす
            source: { amplitude: 0.03, frequency: Number((3 / (4 * length)).toFixed(3)) },
          }),
    });
    worldRef.current.waveLines.push(line);
    onSelect({ kind: 'wave-line', id: line.id });
    onWorldMutated();
  };

  const addWaveTank = (from: Vec2, to: Vec2): WaveTank => {
    let [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    let [x, y] = [Math.min(from.x, to.x), Math.min(from.y, to.y)];
    if (Math.max(width, height) < MIN_TANK_SIZE) {
      [width, height] = [4, 3];
      [x, y] = [from.x - width / 2, from.y - height / 2];
    }
    const tank = createWaveTank(
      newId('wt'),
      x,
      y,
      Math.max(MIN_TANK_SIZE, width),
      Math.max(MIN_TANK_SIZE, height)
    );
    worldRef.current.waveTanks.push(tank);
    onSelect({ kind: 'wave-tank', id: tank.id });
    onWorldMutated();
    return tank;
  };

  /** 波源・浅い所・観測点を置く水面。その場所になければ、標準の大きさで作る */
  const waveTankFor = (at: Vec2): WaveTank => tankAt(worldRef.current, at) ?? addWaveTank(at, at);

  const addWaveSource = (from: Vec2, to: Vec2) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const id = newId('ws');
    waveTankFor(from).sources.push(
      length < 0.15
        ? createWaveSource(id, from.x, from.y)
        : createWaveSource(id, (from.x + to.x) / 2, (from.y + to.y) / 2, {
            kind: 'line',
            length,
            angle: Math.atan2(to.y - from.y, to.x - from.x),
          })
    );
    onSelect({ kind: 'wave-source', id });
    onWorldMutated();
  };

  const addWaveRegion = (from: Vec2, to: Vec2) => {
    let [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    let [x, y] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    if (Math.min(width, height) < MIN_REGION_SIZE) [width, height, x, y] = [1.2, 1.2, from.x, from.y];
    const tank = waveTankFor({ x, y });
    const id = newId('wr');
    tank.regions.push(createWaveRegion(id, x, y, { kind: 'rect', width, height }, tank.speed / 2));
    onSelect({ kind: 'wave-region', id });
    onWorldMutated();
  };

  const addWaveObserver = (at: Vec2) => {
    const tank = waveTankFor(at);
    const id = newId('wo');
    const color = OBSERVER_COLORS[tank.observers.length % OBSERVER_COLORS.length];
    tank.observers.push(createWaveObserver(id, at.x, at.y, { color }));
    onSelect({ kind: 'wave-observer', id });
    onWorldMutated();
  };

  const connectHeat = (type: 'pipe' | 'heat-link', a: HeatEnd, b: HeatEnd | null) => {
    if (!b || isSameEnd(a, b)) return;
    const world = worldRef.current;
    const links = type === 'pipe' ? world.gasPipes : world.heatLinks;
    const existing = links.find(
      (l) => (isSameEnd(l.a, a) && isSameEnd(l.b, b)) || (isSameEnd(l.a, b) && isSameEnd(l.b, a))
    );
    const id = existing?.id ?? newId(type === 'pipe' ? 'gp' : 'hl');
    if (!existing && type === 'heat-link') {
      for (const end of [a, b]) {
        const body = 'bodyId' in end && world.bodies.find((item) => item.id === end.bodyId);
        if (body) body.heat ??= createBodyHeat();
      }
      world.heatLinks.push(createHeatLink(id, a, b));
    } else if (!existing && !('bodyId' in a) && !('bodyId' in b)) {
      world.gasPipes.push(createPipe(id, a, b));
    }
    onSelect({ kind: type, id });
    onWorldMutated();
  };

  const addVessel = (from: Vec2, length: number, angle: number) => {
    const world = worldRef.current;
    const c = createCylinder(newId('cy'), from.x, from.y, { angle, length, isClosed: true });
    c.chambers = [createChamber((ATMOSPHERE * length * c.area) / (GAS_CONSTANT * ROOM_TEMPERATURE))];
    world.cylinders.push(c);
    onSelect({ kind: 'cylinder', id: c.id });
    onWorldMutated();
  };

  const addCylinder = (from: Vec2, to: Vec2, container: GasContainer) => {
    const isClosed = container !== 'cylinder';
    const world = worldRef.current;
    const reach = Math.hypot(to.x - from.x, to.y - from.y);
    const isDragged = reach >= 0.4;
    const length = isDragged
      ? Math.max(0.6, reach)
      : { cylinder: 1.4, 'cylinder-closed': 2, vessel: 0.9 }[container];
    // 置くときは、15° きざみの向きにそろえる
    const step = Math.PI / 12;
    const angle = isDragged
      ? Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step
      : isClosed ? 0 : Math.PI / 2;
    const start = isDragged || !isClosed ? from : { x: from.x - length / 2, y: from.y };
    if (container === 'vessel') {
      addVessel(start, length, angle);
      return;
    }
    const c = createCylinder(newId('cy'), start.x, start.y, { angle, length, isClosed });
    const position = isClosed ? (length - PISTON_THICKNESS) / 2 : length / 2;
    const piston = createPiston(newId('b'), c, position, isClosed ? 5 : 10);
    piston.label = nextBodyLabel();
    c.pistonIds = [piston.id];
    c.chambers = isClosed ? [createChamber(0), createChamber(0)] : [createChamber(0)];
    world.bodies.push(piston);
    world.cylinders.push(c);
    if (isClosed) {
      const amount = (ATMOSPHERE * position * c.area) / (GAS_CONSTANT * ROOM_TEMPERATURE);
      for (const g of c.chambers) g.amount = amount;
    } else {
      balanceAmounts(world, c);
    }
    onSelect({ kind: 'cylinder', id: c.id });
    onWorldMutated();
  };

  const startPanning = (screen: Vec2) => {
    panningRef.current = {
      startScreen: screen,
      startCam: { x: cameraRef.current.x, y: cameraRef.current.y },
    };
  };

  /**
   * つかんだ所に応じて、動かす端を選ぶ。選んである部品の端の近くなら、その端だけ。
   * それ以外は部品全体で、つながった部品の端も付いてくる。isWhole なら、つながった回路全体
   */
  const grabPartEnds = (part: CircuitPart, at: Vec2, isWhole: boolean): PartEnd[] => {
    const { circuitParts } = worldRef.current;
    const endsOf = (p: CircuitPart): PartEnd[] => [
      { part: p, end: 1, x: p.x1, y: p.y1 },
      { part: p, end: 2, x: p.x2, y: p.y2 },
    ];
    if (isWhole) return connectedParts(circuitParts, part).flatMap(endsOf);
    const own = endsOf(part);
    const isNear = (a: Vec2, b: Vec2, reach: number) => Math.hypot(a.x - b.x, a.y - b.y) < reach;
    if (selection?.kind === 'circuit-part' && selection.id === part.id) {
      const grabbed = own.find((end) => isNear(end, at, 12 / cameraRef.current.pixelsPerMeter));
      if (grabbed) return [grabbed];
    }
    const others = circuitParts.filter((p) => p !== part).flatMap(endsOf);
    return [...own, ...others.filter((end) => own.some((o) => isNear(o, end, 1e-3)))];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const screen = getLocalScreen(e);
    const { width, height } = sizeRef.current;
    const worldPos = screenToWorld(screen.x, screen.y, cameraRef.current, width, height);
    const hitP = hitTestParticle(screen.x, screen.y);
    const hitB = hitP ? null : hitTestBody(worldPos.x, worldPos.y);
    const world = worldRef.current;

    if (activeTool === 'velocity') {
      if (hitP) onSelect({ kind: 'particle', id: hitP.id });
      else if (hitB) onSelect({ kind: 'body', id: hitB.id });
      if (hitP && !hitP.isFixed) {
        aimingRef.current = { kind: 'particle', id: hitP.id, startScreen: screen };
      } else if (hitB && hitB.motionType !== 'static') {
        aimingRef.current = { kind: 'body', id: hitB.id, startScreen: screen };
      } else if (!hitP && !hitB) {
        startPanning(screen);
      }
      return;
    }

    const particleTool = PARTICLE_TOOLS[activeTool];
    if (particleTool) {
      if (hitP) {
        onSelect({ kind: 'particle', id: hitP.id });
        return;
      }
      const { isFixed, charge, wireCurrent } = particleTool;
      const newP: Particle = {
        id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: nextParticleLabel(),
        x: worldPos.x,
        y: worldPos.y,
        vx: 0,
        vy: 0,
        mass: 1.0,
        ...(charge !== 0 && { charge }),
        ...(wireCurrent && { wireCurrent }),
        isFixed,
        color:
          wireCurrent
            ? INKS.ochre
            : charge !== 0
            ? charge > 0
              ? INKS.positive
              : INKS.negative
            : isFixed
              ? INKS.steel
              : OBJECT_COLORS[world.particles.length % OBJECT_COLORS.length],
        radius: isFixed && charge === 0 ? 6 : 10,
        trail: [],
      };
      world.particles.push(newP);
      onSelect({ kind: 'particle', id: newP.id });
      onWorldMutated();
      return;
    }

    if (isBodyTool(activeTool)) {
      if (hitB) {
        onSelect({ kind: 'body', id: hitB.id });
        return;
      }
      let shape: BodyShape;
      if (activeTool === 'body-circle') {
        shape = { kind: 'circle', radius: 0.25 };
      } else if (activeTool === 'body-rect') {
        shape = { kind: 'rect', width: 0.8, height: 0.35 };
      } else if (activeTool === 'body-right-triangle') {
        shape = { kind: 'right-triangle', width: 0.9, height: 0.55 };
      } else {
        shape = { kind: 'equilateral-triangle', size: 0.6 };
      }

      const newBody: RigidBody = {
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: nextBodyLabel(),
        shape,
        motionType: 'dynamic',
        x: worldPos.x,
        y: worldPos.y,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 2.0,
        restitution: 0.3,
        friction: 0.2,
        color: OBJECT_COLORS[(world.particles.length + world.bodies.length) % OBJECT_COLORS.length],
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 0 },
        trail: [],
      };
      world.bodies.push(newBody);
      onSelect({ kind: 'body', id: newBody.id });
      onWorldMutated();
      return;
    }

    // 有名曲線台・レール配置（ワンクリック生成）
    if (activeTool === 'curve') {
      const spec = createDefaultCurveSpec(curveKind, worldPos.x, worldPos.y);
      const id = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newCurve: WallCurve = {
        id,
        mode: curveMode,
        spec,
        points: generateCurvePoints(spec),
        restitution: curveMode === 'rail' ? 0 : 0.2,
        friction: 0,
        color: curveMode === 'rail' ? INKS.magenta : INKS.blue,
      };
      world.curves.push(newCurve);
      onSelect({ kind: 'curve', id });
      onWorldMutated();
      return;
    }

    if (activeTool === 'pulley' || activeTool === 'torsion') {
      // 滑車は剛体にも付けられる。ねじりばねは質点専用（剛体には回転軸のばねがある）
      const end = pickLinkEnd(hitP, activeTool === 'pulley' ? hitB : null, worldPos);
      if (!end) {
        chainStepRef.current = null;
        setChainCount(0);
        return;
      }
      const cur = chainStepRef.current;
      if (!cur || cur.type !== activeTool) {
        chainStepRef.current = { type: activeTool, ends: [end], currentWorld: worldPos };
        setChainCount(1);
        return;
      }
      // 同じ質点は選べない。剛体は 1 つの物体の両端を吊るせるよう、別の点なら許す
      if (!end.local && cur.ends.some((e) => !e.local && e.id === end.id)) return;

      const ends = [...cur.ends, end];
      if (ends.length < 3) {
        cur.ends = ends;
        cur.currentWorld = worldPos;
        setChainCount(ends.length);
        return;
      }

      chainStepRef.current = null;
      setChainCount(0);
      const [end1, end2, end3] = ends;
      const entities = new EntityIndex(world);
      const p1 = entities.anchor(end1.id, end1.local);
      const p2 = entities.anchor(end2.id, end2.local);
      const p3 = entities.anchor(end3.id, end3.local);

      if (p1 && p2 && p3) {
        const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        if (activeTool === 'pulley') {
          const totalLen = Math.max(
            0.2,
            Math.hypot(p1.x - p2.x, p1.y - p2.y) + Math.hypot(p3.x - p2.x, p3.y - p2.y)
          );
          const newPl: Pulley = {
            id: `pl_${uid}`,
            aId: end1.id,
            aLocal: end1.local,
            pulleyId: end2.id,
            pulleyLocal: end2.local,
            bId: end3.id,
            bLocal: end3.local,
            length: totalLen,
          };
          world.pulleys.push(newPl);
          onSelect({ kind: 'pulley', id: newPl.id });
        } else {
          const ux = p1.x - p2.x;
          const uy = p1.y - p2.y;
          const vx = p3.x - p2.x;
          const vy = p3.y - p2.y;
          const newTs: TorsionSpring = {
            id: `ts_${uid}`,
            aId: end1.id,
            centerId: end2.id,
            bId: end3.id,
            k: 8,
            damping: 0.2,
            restAngle: Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy),
          };
          world.torsionSprings.push(newTs);
          onSelect({ kind: 'torsion', id: newTs.id });
        }
        onWorldMutated();
      }
      return;
    }

    if (activeTool === 'hinge') {
      if (hitB) {
        const dx = worldPos.x - hitB.x;
        const dy = worldPos.y - hitB.y;
        const cos = Math.cos(hitB.angle);
        const sin = Math.sin(hitB.angle);
        hingeConnectingRef.current = {
          bodyAId: hitB.id,
          localAnchorA: { x: dx * cos + dy * sin, y: -dx * sin + dy * cos },
          startWorld: worldPos,
          currentWorld: worldPos,
        };
        onSelect({ kind: 'body', id: hitB.id });
      }
      return;
    }

    if (activeTool === 'loop') {
      if (hitB) onSelect({ kind: 'body', id: hitB.id });
      else addLoop(worldPos);
      return;
    }

    if (activeTool.startsWith('part-')) {
      const start = snapPartEnd(worldPos);
      const kind = activeTool.slice('part-'.length) as PartKind;
      partDrawingRef.current = { kind, start, end: start };
      return;
    }

    if (activeTool === 'circuit') {
      const hit = hitTestCircuit(screen.x, screen.y);
      if (!hit) {
        const circuit = createCircuit(newId('ci'), worldPos.x, worldPos.y, []);
        circuit.source = { kind: 'dc', voltage: 3 };
        world.circuits.push(circuit);
        onWorldMutated();
        onSelect({ kind: 'circuit', id: circuit.id });
      } else {
        onSelect({ kind: 'circuit', id: hit.id });
      }
      return;
    }

    if (
      activeTool === 'slider' ||
      activeTool === 'gear' ||
      activeTool === 'coil' ||
      activeTool === 'bar'
    ) {
      const isDisc = hitB?.shape.kind === 'circle';
      const end =
        activeTool !== 'gear'
          ? pickLinkEnd(hitP, hitB, worldPos)
          : hitB && isDisc
            ? { id: hitB.id, local: { x: 0, y: 0 } }
            : null;
      const anchor = end && new EntityIndex(world).anchor(end.id, end.local);
      if (end && anchor) {
        jointDraggingRef.current = {
          type: activeTool,
          end,
          startWorld: { x: anchor.x, y: anchor.y },
          currentWorld: worldPos,
        };
      }
      return;
    }

    if (activeTool === 'pipe' || activeTool === 'heat-link') {
      const from = pickHeatEnd(activeTool, hitB, worldPos);
      if (from) {
        heatDraggingRef.current = {
          type: activeTool,
          from,
          startWorld: worldPos,
          currentWorld: worldPos,
        };
      }
      return;
    }

    if (activeTool === 'thruster') {
      if (hitP) {
        thrusterConnectingRef.current = {
          targetKind: 'particle',
          targetId: hitP.id,
          localOffset: { x: 0, y: 0 },
          bodyAngle: 0,
          startWorld: { x: hitP.x, y: hitP.y },
          currentWorld: worldPos,
        };
      } else if (hitB) {
        const dx = worldPos.x - hitB.x;
        const dy = worldPos.y - hitB.y;
        const cos = Math.cos(hitB.angle);
        const sin = Math.sin(hitB.angle);
        thrusterConnectingRef.current = {
          targetKind: 'body',
          targetId: hitB.id,
          localOffset: { x: dx * cos + dy * sin, y: -dx * sin + dy * cos },
          bodyAngle: hitB.angle,
          startWorld: worldPos,
          currentWorld: worldPos,
        };
      }
      return;
    }

    if (activeTool === 'delete') {
      const hitHinge = hitTestHingeId(screen.x, screen.y);
      if (hitHinge) {
        world.hinges = world.hinges.filter((h) => h.id !== hitHinge);
        if (selection?.kind === 'hinge' && selection.id === hitHinge) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitGear = hitTestGearId(screen.x, screen.y);
      if (hitGear) {
        world.gears = world.gears.filter((g) => g.id !== hitGear);
        if (selection?.kind === 'gear' && selection.id === hitGear) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitThruster = hitTestThrusterId(screen.x, screen.y);
      if (hitThruster) {
        world.thrusters = world.thrusters.filter((th) => th.id !== hitThruster);
        if (selection?.kind === 'thruster' && selection.id === hitThruster) onSelect(null);
        onWorldMutated();
        return;
      }
      if (hitP) {
        removeEntity(world, 'particle', hitP.id);
        if (selection?.kind === 'particle' && selection.id === hitP.id) onSelect(null);
        onWorldMutated();
        return;
      }
      if (hitB) {
        removeEntity(world, 'body', hitB.id);
        if (selection?.kind === 'body' && selection.id === hitB.id) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitPath = hitTestHeatPath(worldPos);
      if (hitPath) {
        world.gasPipes = world.gasPipes.filter((p) => p.id !== hitPath.id);
        world.heatLinks = world.heatLinks.filter((l) => l.id !== hitPath.id);
        if (selection?.id === hitPath.id) onSelect(null);
        onWorldMutated();
        return;
      }
      if (hitTestLinkAndDelete(screen.x, screen.y)) {
        onWorldMutated();
        return;
      }
      const hitCircuit = hitTestCircuit(screen.x, screen.y);
      if (hitCircuit) {
        world.circuits = world.circuits.filter((c) => c !== hitCircuit);
        if (selection?.kind === 'circuit' && selection.id === hitCircuit.id) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitPart = hitTestPart(screen.x, screen.y);
      if (hitPart) {
        world.circuitParts = world.circuitParts.filter((p) => p !== hitPart);
        if (selection?.kind === 'circuit-part' && selection.id === hitPart.id) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitCylinder = hitTestCylinder(worldPos);
      if (hitCylinder) {
        removeCylinder(world, hitCylinder.id, (id) => removeEntity(world, 'body', id));
        onSelect(null);
        onWorldMutated();
        return;
      }
      const hitBox = hitTestGasBox(screen.x, screen.y);
      if (hitBox) {
        removeGasBox(world, hitBox.id);
        onSelect(null);
        onWorldMutated();
        return;
      }
      const hitRegionId = hitTestRegionId(worldPos);
      if (hitRegionId) {
        world.fieldRegions = world.fieldRegions.filter((r) => r.id !== hitRegionId);
        if (selection?.kind === 'field-region' && selection.id === hitRegionId) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitWallId = hitTestWallId(screen.x, screen.y);
      if (hitWallId) {
        world.walls = world.walls.filter((w) => w.id !== hitWallId);
        if (selection?.kind === 'wall' && selection.id === hitWallId) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitCurveId = hitTestCurveId(screen.x, screen.y);
      if (hitCurveId) {
        world.curves = world.curves.filter((c) => c.id !== hitCurveId);
        if (selection?.kind === 'curve' && selection.id === hitCurveId) onSelect(null);
        onWorldMutated();
        return;
      }
      const hitWave = hitTestWave(worldPos);
      if (hitWave) {
        removeWaveItem(world, hitWave.id);
        onSelect(null);
        onWorldMutated();
      }
      return;
    }

    if (activeTool === 'spring' || activeTool === 'rod' || activeTool === 'rope') {
      const start = pickLinkEnd(hitP, hitB, worldPos);
      if (start) {
        connectingRef.current = { start, type: activeTool, currentWorld: worldPos };
        onSelect({ kind: start.local ? 'body' : 'particle', id: start.id });
      }
      return;
    }

    if (activeTool === 'electric-field' || activeTool === 'magnetic-field') {
      fieldDrawingRef.current = { type: activeTool, start: worldPos };
      return;
    }

    if (activeTool === 'cylinder' || activeTool === 'cylinder-closed' || activeTool === 'vessel') {
      wallDrawingRef.current = { start: worldPos, end: worldPos, container: activeTool };
      return;
    }

    if (
      activeTool === 'wave-string' ||
      activeTool === 'wave-pipe' ||
      activeTool === 'wave-source'
    ) {
      wallDrawingRef.current = { start: worldPos, end: worldPos, wave: activeTool };
      return;
    }

    if (activeTool === 'wave-observer') {
      addWaveObserver(worldPos);
      return;
    }

    if (
      activeTool === 'gas-box' ||
      activeTool === 'field-region' ||
      activeTool === 'wave-tank' ||
      activeTool === 'wave-region'
    ) {
      areaDrawingRef.current = { type: activeTool, start: worldPos, end: worldPos };
      return;
    }

    if (activeTool === 'wall') {
      wallDrawingRef.current = { start: worldPos, end: worldPos };
      return;
    }

    const hitHingeId = hitTestHingeId(screen.x, screen.y);
    if (hitHingeId) {
      onSelect({ kind: 'hinge', id: hitHingeId });
      return;
    }

    const hitGearId = hitTestGearId(screen.x, screen.y);
    if (hitGearId) {
      onSelect({ kind: 'gear', id: hitGearId });
      return;
    }

    const hitThrusterId = hitTestThrusterId(screen.x, screen.y);
    if (hitThrusterId) {
      onSelect({ kind: 'thruster', id: hitThrusterId });
      return;
    }

    if (hitP) {
      onSelect({ kind: 'particle', id: hitP.id });
      draggingParticleRef.current = {
        id: hitP.id,
        wasFixed: hitP.isFixed,
        lastWorld: worldPos,
        vx: 0,
        vy: 0,
      };
      if (isPlaying) hitP.isFixed = true;
      return;
    }

    if (hitB) {
      onSelect({ kind: 'body', id: hitB.id });
      const wantsRotate = !isPlaying && (e.shiftKey || e.button === 2);
      draggingBodyRef.current = {
        id: hitB.id,
        mode: wantsRotate ? 'rotate' : 'move',
        wasMotionType: hitB.motionType,
        offsetWorld: { x: hitB.x - worldPos.x, y: hitB.y - worldPos.y },
        lastWorld: worldPos,
        vx: 0,
        vy: 0,
        prevPointerAngle: Math.atan2(worldPos.y - hitB.y, worldPos.x - hitB.x),
      };
      if (isPlaying && hitB.motionType === 'dynamic') {
        hitB.motionType = 'static';
      }
      return;
    }

    const hitPath = hitTestHeatPath(worldPos);
    if (hitPath) {
      onSelect(hitPath);
      return;
    }

    const hitCircuit = hitTestCircuit(screen.x, screen.y);
    if (hitCircuit) {
      onSelect({ kind: 'circuit', id: hitCircuit.id });
      circuitDraggingRef.current = {
        id: hitCircuit.id,
        offset: { x: hitCircuit.x - worldPos.x, y: hitCircuit.y - worldPos.y },
      };
      return;
    }

    const hitPart = hitTestPart(screen.x, screen.y);
    if (hitPart) {
      onSelect({ kind: 'circuit-part', id: hitPart.id });
      partDraggingRef.current = {
        from: worldPos,
        ends: grabPartEnds(hitPart, worldPos, e.shiftKey),
        shift: { x: 0, y: 0 },
      };
      return;
    }

    const hitPulleyId = hitTestPulleyId(screen.x, screen.y);
    if (hitPulleyId) {
      onSelect({ kind: 'pulley', id: hitPulleyId });
      return;
    }

    const hitSliderId = hitTestSliderId(screen.x, screen.y);
    if (hitSliderId) {
      onSelect({ kind: 'slider', id: hitSliderId });
      return;
    }

    const hitTorsionId = hitTestTorsionId(screen.x, screen.y);
    if (hitTorsionId) {
      onSelect({ kind: 'torsion', id: hitTorsionId });
      return;
    }

    const hitCylinder = hitTestCylinder(worldPos);
    if (hitCylinder) {
      onSelect({ kind: 'cylinder', id: hitCylinder.id });
      cylinderDraggingRef.current = { id: hitCylinder.id, last: worldPos };
      return;
    }

    const hitBox = hitTestGasBox(screen.x, screen.y);
    if (hitBox) {
      onSelect({ kind: 'gas-box', id: hitBox.id });
      const box = world.gasBoxes.find((b) => b.id === hitBox.id);
      if (box && hitBox.isPiston) {
        pistonDraggingRef.current = { boxId: box.id, offset: box.x + box.width - worldPos.x };
      }
      return;
    }

    const hitWallId = hitTestWallId(screen.x, screen.y);
    if (hitWallId) {
      onSelect({ kind: 'wall', id: hitWallId });
      return;
    }

    const hitCurveId = hitTestCurveId(screen.x, screen.y);
    if (hitCurveId) {
      onSelect({ kind: 'curve', id: hitCurveId });
      return;
    }

    const hitRegionId = hitTestRegionId(worldPos);
    const hitRegion = world.fieldRegions.find((r) => r.id === hitRegionId);
    if (hitRegion) {
      onSelect({ kind: 'field-region', id: hitRegion.id });
      regionDraggingRef.current = {
        id: hitRegion.id,
        offset: { x: hitRegion.x - worldPos.x, y: hitRegion.y - worldPos.y },
      };
      return;
    }

    const hitWave = hitTestWave(worldPos);
    if (hitWave) {
      onSelect(hitWave);
      waveDraggingRef.current = { id: hitWave.id, last: worldPos };
      return;
    }

    onSelect(null);
    startPanning(screen);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screen = getLocalScreen(e);
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const worldPos = screenToWorld(screen.x, screen.y, cam, width, height);

    hoverWorldRef.current = worldPos;

    const hitP = hitTestParticle(screen.x, screen.y);
    const hitB = hitP ? null : hitTestBody(worldPos.x, worldPos.y);
    hoveredParticleIdRef.current = hitP ? hitP.id : null;
    hoveredBodyIdRef.current = hitB ? hitB.id : null;

    if (aimingRef.current) {
      aimVelocity(screen, worldPos);
      return;
    }
    if (activeTool === 'velocity') {
      const isStill = hitP?.isFixed || hitB?.motionType === 'static';
      setCursorClass(isStill ? 'cursor-not-allowed' : 'cursor-crosshair');
    }

    if (connectingRef.current) {
      connectingRef.current.currentWorld = worldPos;
      return;
    }

    if (chainStepRef.current) {
      chainStepRef.current.currentWorld = worldPos;
      return;
    }

    if (hingeConnectingRef.current) {
      hingeConnectingRef.current.currentWorld = worldPos;
      return;
    }

    if (thrusterConnectingRef.current) {
      thrusterConnectingRef.current.currentWorld = worldPos;
      return;
    }

    if (jointDraggingRef.current) {
      jointDraggingRef.current.currentWorld = worldPos;
      return;
    }

    if (heatDraggingRef.current) {
      heatDraggingRef.current.currentWorld = worldPos;
      return;
    }

    if (fieldDrawingRef.current) {
      applyFieldDrag(worldPos);
      return;
    }

    if (wallDrawingRef.current) {
      wallDrawingRef.current.end = worldPos;
      return;
    }

    if (areaDrawingRef.current) {
      areaDrawingRef.current.end = worldPos;
      return;
    }

    const piston = pistonDraggingRef.current;
    if (piston) {
      const world = worldRef.current;
      const box = world.gasBoxes.find((b) => b.id === piston.boxId);
      if (box) {
        setPistonTarget(world, box, worldPos.x + piston.offset - box.x);
        onWorldMutated();
      }
      return;
    }

    const cylinderDrag = cylinderDraggingRef.current;
    if (cylinderDrag) {
      const world = worldRef.current;
      const c = world.cylinders.find((item) => item.id === cylinderDrag.id);
      if (c) {
        const [dx, dy] = [worldPos.x - cylinderDrag.last.x, worldPos.y - cylinderDrag.last.y];
        for (const item of [c, ...pistonsOf(world, c)]) {
          item.x += dx;
          item.y += dy;
        }
        if (!isPlaying) for (const id of c.pistonIds) refitConnections(world, 'body', id);
        cylinderDrag.last = worldPos;
        onWorldMutated();
      }
      return;
    }

    const circuitDrag = circuitDraggingRef.current;
    if (circuitDrag) {
      const circuit = worldRef.current.circuits.find((c) => c.id === circuitDrag.id);
      if (circuit) {
        circuit.x = worldPos.x + circuitDrag.offset.x;
        circuit.y = worldPos.y + circuitDrag.offset.y;
      }
      return;
    }

    if (partDrawingRef.current) {
      partDrawingRef.current.end = snapPartEnd(worldPos);
      return;
    }

    const partDrag = partDraggingRef.current;
    if (partDrag) {
      const shift = snapToGrid({ x: worldPos.x - partDrag.from.x, y: worldPos.y - partDrag.from.y });
      const move = ({ part, end, x, y }: PartEnd, by: Vec2) => {
        part[`x${end}`] = Number((x + by.x).toFixed(3));
        part[`y${end}`] = Number((y + by.y).toFixed(3));
      };
      for (const end of partDrag.ends) move(end, shift);
      // 両端が重なる部品ができるなら、動かさない
      const isCollapsed = partDrag.ends.some(({ part: p }) => p.x1 === p.x2 && p.y1 === p.y2);
      if (isCollapsed) for (const end of partDrag.ends) move(end, partDrag.shift);
      else partDrag.shift = shift;
      onWorldMutated();
      return;
    }

    const regionDrag = regionDraggingRef.current;
    if (regionDrag) {
      const region = worldRef.current.fieldRegions.find((r) => r.id === regionDrag.id);
      if (region) {
        region.x = worldPos.x + regionDrag.offset.x;
        region.y = worldPos.y + regionDrag.offset.y;
        onWorldMutated();
      }
      return;
    }

    const waveDrag = waveDraggingRef.current;
    if (waveDrag) {
      const [dx, dy] = [worldPos.x - waveDrag.last.x, worldPos.y - waveDrag.last.y];
      moveWaveItem(worldRef.current, waveDrag.id, dx, dy);
      waveDrag.last = worldPos;
      onWorldMutated();
      return;
    }

    if (panningRef.current) {
      const dxPx = screen.x - panningRef.current.startScreen.x;
      const dyPx = screen.y - panningRef.current.startScreen.y;
      cam.x = panningRef.current.startCam.x - dxPx / cam.pixelsPerMeter;
      cam.y = panningRef.current.startCam.y + dyPx / cam.pixelsPerMeter;
      return;
    }

    const dragP = draggingParticleRef.current;
    if (dragP) {
      const world = worldRef.current;
      const p = world.particles.find((pt) => pt.id === dragP.id);
      if (!p) return;

      dragP.vx = (worldPos.x - dragP.lastWorld.x) * 45;
      dragP.vy = (worldPos.y - dragP.lastWorld.y) * 45;
      dragP.lastWorld = worldPos;

      p.x = worldPos.x;
      p.y = worldPos.y;

      if (!isPlaying) {
        p.trail = [];
        refitConnections(world, 'particle', p.id);
        onWorldMutated();
      }
      return;
    }

    const dragB = draggingBodyRef.current;
    if (dragB) {
      const world = worldRef.current;
      const b = world.bodies.find((bd) => bd.id === dragB.id);
      if (!b) return;

      if (dragB.mode === 'rotate') {
        const curAngle = Math.atan2(worldPos.y - b.y, worldPos.x - b.x);
        const delta = curAngle - dragB.prevPointerAngle;
        const normalizedDelta = Math.atan2(Math.sin(delta), Math.cos(delta));
        b.angle += normalizedDelta;
        dragB.prevPointerAngle = curAngle;
        b.trail = [];
        refitConnections(world, 'body', b.id);
        onWorldMutated();
      } else {
        dragB.vx = (worldPos.x - dragB.lastWorld.x) * 45;
        dragB.vy = (worldPos.y - dragB.lastWorld.y) * 45;
        dragB.lastWorld = worldPos;

        b.x = worldPos.x + dragB.offsetWorld.x;
        b.y = worldPos.y + dragB.offsetWorld.y;

        if (!isPlaying) {
          b.trail = [];
          refitConnections(world, 'body', b.id);
          onWorldMutated();
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screen = getLocalScreen(e);
    const { width, height } = sizeRef.current;
    const worldPos = screenToWorld(screen.x, screen.y, cameraRef.current, width, height);
    const world = worldRef.current;

    if (aimingRef.current) {
      aimVelocity(screen, worldPos);
      aimingRef.current = null;
    }

    if (connectingRef.current) {
      const hitP = hitTestParticle(screen.x, screen.y);
      const hitB = hitP ? null : hitTestBody(worldPos.x, worldPos.y);
      const { start, type } = connectingRef.current;
      connectingRef.current = null;

      const end = pickLinkEnd(hitP, hitB, worldPos);
      const entities = new EntityIndex(world);
      const a = entities.anchor(start.id, start.local);
      const b = end ? entities.anchor(end.id, end.local) : null;
      if (end && a && b && a.target !== b.target) {
        const dist = Math.max(0.1, Math.hypot(b.x - a.x, b.y - a.y));
        const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ends: LinkEnds = {
          aId: start.id,
          aLocal: start.local,
          bId: end.id,
          bLocal: end.local,
        };
        if (type === 'spring') {
          world.springs.push({ id: `s_${uid}`, ...ends, k: 25, damping: 0.1, restLength: dist });
        } else if (type === 'rod') {
          world.rods.push({ id: `r_${uid}`, ...ends, length: dist });
        } else {
          world.ropes.push({ id: `rp_${uid}`, ...ends, length: dist });
        }
        onWorldMutated();
      }
    }

    if (hingeConnectingRef.current) {
      const { bodyAId, localAnchorA, startWorld } = hingeConnectingRef.current;
      hingeConnectingRef.current = null;
      const bodyA = world.bodies.find((b) => b.id === bodyAId);
      if (bodyA) {
        const endHitB = hitTestBody(worldPos.x, worldPos.y);
        const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        let newHinge: HingeJoint;

        if (endHitB && endHitB.id !== bodyAId) {
          const dx = worldPos.x - endHitB.x;
          const dy = worldPos.y - endHitB.y;
          const cos = Math.cos(endHitB.angle);
          const sin = Math.sin(endHitB.angle);
          newHinge = {
            id: `h_${uid}`,
            bodyAId,
            bodyBId: endHitB.id,
            localAnchorA,
            localAnchorB: { x: dx * cos + dy * sin, y: -dx * sin + dy * cos },
            motorEnabled: false,
            motorSpeed: 2.0,
            maxMotorTorque: 20,
            springEnabled: false,
            springK: 8,
            springDamping: 0.2,
            restAngle: endHitB.angle - bodyA.angle,
          };
        } else {
          newHinge = {
            id: `h_${uid}`,
            bodyAId,
            bodyBId: null,
            localAnchorA,
            localAnchorB: { x: startWorld.x, y: startWorld.y },
            motorEnabled: false,
            motorSpeed: 2.0,
            maxMotorTorque: 20,
            springEnabled: false,
            springK: 8,
            springDamping: 0.2,
            restAngle: bodyA.angle,
          };
        }

        world.hinges.push(newHinge);
        onSelect({ kind: 'hinge', id: newHinge.id });
        onWorldMutated();
      }
    }

    if (jointDraggingRef.current) {
      const { type, end, startWorld } = jointDraggingRef.current;
      jointDraggingRef.current = null;
      if (type === 'slider') addSlider(end, startWorld, worldPos);
      else if (type === 'coil' || type === 'bar') addConductor(type, end, startWorld, worldPos);
      else addGear(end.id, hitTestBody(worldPos.x, worldPos.y));
    }

    if (heatDraggingRef.current) {
      const { type, from } = heatDraggingRef.current;
      heatDraggingRef.current = null;
      connectHeat(type, from, pickHeatEnd(type, hitTestBody(worldPos.x, worldPos.y), worldPos));
    }

    if (thrusterConnectingRef.current) {
      const info = thrusterConnectingRef.current;
      thrusterConnectingRef.current = null;
      const dx = worldPos.x - info.startWorld.x;
      const dy = worldPos.y - info.startWorld.y;
      const worldDir = Math.hypot(dx, dy) >= 0.06 ? Math.atan2(dy, dx) : Math.PI / 2;
      const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const newTh: Thruster = {
        id: `th_${uid}`,
        targetKind: info.targetKind,
        targetId: info.targetId,
        localOffset: info.localOffset,
        localAngle: info.targetKind === 'body' ? worldDir - info.bodyAngle : worldDir,
        mode: 'constant',
        force: 15,
        oscAmplitude: 8,
        oscFreq: 1.0,
        manualActive: false,
      };
      world.thrusters.push(newTh);
      onSelect({ kind: 'thruster', id: newTh.id });
      onWorldMutated();
    }

    if (fieldDrawingRef.current) {
      applyFieldDrag(worldPos);
      fieldDrawingRef.current = null;
    }

    if (areaDrawingRef.current) {
      const { type, start } = areaDrawingRef.current;
      areaDrawingRef.current = null;
      if (type === 'gas-box') addGasBox(start, worldPos);
      else if (type === 'wave-tank') addWaveTank(start, worldPos);
      else if (type === 'wave-region') addWaveRegion(start, worldPos);
      else addFieldRegion(start, worldPos);
    }
    pistonDraggingRef.current = null;
    circuitDraggingRef.current = null;
    cylinderDraggingRef.current = null;
    regionDraggingRef.current = null;
    waveDraggingRef.current = null;
    if (partDrawingRef.current) {
      const { kind, start } = partDrawingRef.current;
      partDrawingRef.current = null;
      addPart(kind, start, snapPartEnd(worldPos));
    }
    partDraggingRef.current = null;

    if (wallDrawingRef.current) {
      const { start, container, wave } = wallDrawingRef.current;
      wallDrawingRef.current = null;
      if (wave === 'wave-source') {
        addWaveSource(start, worldPos);
      } else if (wave) {
        addWaveLine(wave === 'wave-pipe' ? 'pipe' : 'string', start, worldPos);
      } else if (container) {
        addCylinder(start, worldPos, container);
      } else if (Math.hypot(worldPos.x - start.x, worldPos.y - start.y) >= 0.08) {
        const id = `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        world.walls.push({
          id,
          x1: start.x,
          y1: start.y,
          x2: worldPos.x,
          y2: worldPos.y,
          restitution: 0.5,
          friction: 0.05,
          color: INKS.steel,
        });
        onSelect({ kind: 'wall', id });
        onWorldMutated();
      }
    }

    if (draggingParticleRef.current) {
      const drag = draggingParticleRef.current;
      const p = world.particles.find((pt) => pt.id === drag.id);
      if (p && isPlaying) {
        p.isFixed = drag.wasFixed;
        if (!p.isFixed) {
          p.vx = Math.max(-15, Math.min(15, drag.vx));
          p.vy = Math.max(-15, Math.min(15, drag.vy));
        }
      }
      draggingParticleRef.current = null;
      onWorldMutated();
    }

    if (draggingBodyRef.current) {
      const drag = draggingBodyRef.current;
      const b = world.bodies.find((bd) => bd.id === drag.id);
      if (b && isPlaying && drag.mode === 'move') {
        b.motionType = drag.wasMotionType;
        if (b.motionType === 'dynamic') {
          b.vx = Math.max(-15, Math.min(15, drag.vx));
          b.vy = Math.max(-15, Math.min(15, drag.vy));
        }
      }
      draggingBodyRef.current = null;
      onWorldMutated();
    }

    panningRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const cam = cameraRef.current;
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    cam.pixelsPerMeter = Math.min(600, Math.max(25, cam.pixelsPerMeter * zoomFactor));
  };

  const hasManualThruster = worldRef.current.thrusters.some((th) => th.mode === 'manual');

  const toggleManualThrusters = (active: boolean) => {
    for (const th of worldRef.current.thrusters) {
      if (th.mode === 'manual') th.manualActive = active;
    }
    setManualThrusterHold(active);
    onWorldMutated();
  };

  const world = worldRef.current;
  const buttonEvents = world.events.filter(
    (e) => e.trigger.kind === 'button' && isPending(world, e)
  );

  const guideText =
    activeTool === 'pulley'
      ? chainCount === 0
        ? '滑車 (1/3): 端点Aの質点・剛体をクリック'
        : chainCount === 1
        ? '滑車 (2/3): 滑車軸になる質点・剛体Pをクリック'
        : '滑車 (3/3): 端点Bの質点・剛体をクリック'
      : activeTool === 'torsion'
      ? chainCount === 0
        ? 'ねじりばね (1/3): 腕Aの質点をクリック'
        : chainCount === 1
        ? 'ねじりばね (2/3): 支点(頂点)の質点Cをクリック'
        : 'ねじりばね (3/3): 腕Bの質点をクリック'
      : null;

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-paper">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          hoverWorldRef.current = null;
        }}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className={`block h-full w-full touch-none ${cursorClass}`}
      />

      {activeTool === 'curve' && (
        <div className="absolute top-3 left-1/2 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap justify-center gap-2">
          <Segmented
            options={CURVE_KIND_META.map(({ kind, label }) => ({ value: kind, label }))}
            value={curveKind}
            onChange={setCurveKind}
          />
          <Segmented options={CURVE_MODE_OPTIONS} value={curveMode} onChange={setCurveMode} />
        </div>
      )}

      {guideText && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 bg-ink px-3 py-1.5 text-xs whitespace-nowrap text-paper">
          {guideText}
        </div>
      )}

      {(buttonEvents.length > 0 || hasManualThruster) && (
        <div className="absolute right-3 bottom-3 flex flex-col items-end gap-2">
          {buttonEvents.map((event) => (
            <button
              key={event.id}
              type="button"
              aria-pressed={event.isRequested ?? false}
              onClick={() => {
                event.isRequested = !event.isRequested;
                onWorldMutated();
              }}
              className={`border border-ink px-3 py-2 text-xs font-bold ${
                event.isRequested ? 'bg-ink text-paper' : 'bg-paper hover:bg-hover'
              }`}
            >
              {describeAction(world, event.action)}
              {event.isRequested && !isPlaying && '（再生すると起きる）'}
            </button>
          ))}
          {hasManualThruster && (
            <button
              type="button"
              onPointerDown={() => toggleManualThrusters(true)}
              onPointerUp={() => toggleManualThrusters(false)}
              onPointerLeave={() => {
                if (manualThrusterHold) toggleManualThrusters(false);
              }}
              className={`border px-3 py-2 text-xs font-bold ${
                manualThrusterHold
                  ? 'border-signal bg-signal text-paper'
                  : 'border-ink bg-paper hover:bg-hover'
              }`}
            >
              押している間だけ噴射（T キー）
            </button>
          )}
        </div>
      )}
    </div>
  );
}
