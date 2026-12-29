import { createCircuit } from './circuits';
import {
  ATMOSPHERE,
  balancedPressure,
  createChamber,
  createCylinder,
  createPiston,
  GAS_CONSTANT,
  PISTON_THICKNESS,
  restartCycle,
} from './cylinders';
import { createFieldRegion } from './fields';
import { createFieldSettings } from './fieldSettings';
import { defaultSpec, type PartOf } from './networks';
import { createPipe } from './gasPipes';
import { createBodyHeat, createHeatLink } from './heat';
import { DEFAULT_MOLECULAR_ENERGY } from './molecules';
import { hueInk, INKS } from './palette';
import type {
  BodyShape,
  ChamberRef,
  Circuit,
  CircuitPart,
  Conductor,
  Cylinder,
  FieldRegion,
  FieldSettings,
  GasBox,
  GasChamber,
  GasCycle,
  GasPipe,
  HeatEnd,
  HeatLink,
  HingeJoint,
  Particle,
  PartKind,
  RigidBody,
  Rod,
  Spring,
  Vec2,
  WallCurve,
  WallLine,
  WorldSettings,
  WorldState,
} from './types';
import { createEmptyWorld } from './worldFile';

/**
 * プリセットを組み立てるための道具。presetGallery/ の各ファイルが使う。
 * 足し方と、間違えやすい点は PRESETS.md にまとめてある。
 */

export { createCircuit, createLoop } from './circuits';
export { pulleyPath } from './constraints';
export { generateCurvePoints } from './curveUtils';
export { createFieldSettings } from './fieldSettings';
export { addGasParticles, createGasBox } from './gas';
export { createBodyHeat };
export { localToWorld } from './links';
export { hueInk, INKS };
export {
  createWaveLine,
  createWaveObserver,
  createWaveRegion,
  createWaveSource,
  createWaveTank,
} from './waves';

/** 目次の大見出し。左のツールと同じ分野分けで、この順に並ぶ */
export const PRESET_FIELD_TITLES = ['力学', '電磁気学', '熱・統計', '波', '座標系'] as const;
export type PresetFieldTitle = (typeof PRESET_FIELD_TITLES)[number];

export interface PresetCamera {
  x: number;
  y: number;
  pixelsPerMeter: number;
  /** 画面が狭くても、横にこの長さ (m) が収まるように縮める */
  minWidth?: number;
}

export interface PresetEntry {
  /** ほかのプリセットと重ならない名前 */
  id: string;
  name: string;
  description: string;
  /** 省略時は標準の視点 */
  camera?: PresetCamera;
  /** 始めから表示する線。省略すると表示しない */
  show?: { fieldLines?: boolean; equipotentials?: boolean };
  build: () => WorldState;
}

/** presetGallery/ の 1 ファイル分 */
export interface PresetFile {
  field: PresetFieldTitle;
  /** 目次の小見出し。同じ名前のファイルは、1 つの見出しにまとまる */
  category: string;
  presets: PresetEntry[];
}

/** ファイルの中身の型を確かめるための関数。これを export default する */
export const definePresets = (file: PresetFile): PresetFile => file;

export const SKY = INKS.blue;
export const PINK = INKS.magenta;
export const GREEN = INKS.green;
export const AMBER = INKS.ochre;
export const VIOLET = INKS.purple;
export const ROSE = INKS.brown;
export const SLATE = INKS.slate;
export const PALE = INKS.silver;
export const COLORS = [SKY, PINK, GREEN, AMBER, VIOLET, ROSE];

export const G0 = 9.8;

/** 質点の見た目の半径 (px) → 物理半径 (m) */
export const PX = 1 / 130;

const DEFAULT_SETTINGS: Omit<WorldSettings, keyof FieldSettings> = {
  gravityY: G0,
  gravityEnabled: true,
  universalGravitationEnabled: false,
  G: 1.0,
  airDrag: 0,
  substeps: 20,
  maxTrailLength: 220,
  particleCollisionsEnabled: false,
  particleRestitution: 0.9,
  particleFriction: 0.05,
  molecularForceEnabled: false,
  molecularEnergy: DEFAULT_MOLECULAR_ENERGY,
};

type WorldParts = Partial<Omit<WorldState, 'settings' | 'time'>> & {
  settings?: Partial<WorldSettings>;
};

/** 省略した要素を補う。ラベルは書いたままにする */
export function bareWorld({ settings, ...parts }: WorldParts): WorldState {
  return {
    ...createEmptyWorld({ ...DEFAULT_SETTINGS, ...createFieldSettings(), ...settings }),
    ...parts,
  };
}

/** 省略した要素を補い、表示ラベルを連番で振る */
export function world(parts: WorldParts): WorldState {
  const w = bareWorld(parts);
  w.particles.forEach((p, i) => (p.label = `${i + 1}`));
  w.bodies.forEach((b, i) => (b.label = `${i + 1}`));
  return w;
}

export function pt(id: string, x: number, y: number, opt: Partial<Particle> = {}): Particle {
  return {
    id,
    label: id,
    x,
    y,
    vx: 0,
    vy: 0,
    mass: 1,
    isFixed: false,
    color: SKY,
    radius: 10,
    trail: [],
    ...opt,
  };
}

export function pin(id: string, x: number, y: number): Particle {
  return pt(id, x, y, { isFixed: true, color: INKS.steel, radius: 6 });
}

export function body(
  id: string,
  shape: BodyShape,
  x: number,
  y: number,
  opt: Partial<RigidBody> = {}
): RigidBody {
  return {
    id,
    label: id,
    shape,
    motionType: 'dynamic',
    x,
    y,
    angle: 0,
    vx: 0,
    vy: 0,
    omega: 0,
    mass: 1,
    restitution: 0.1,
    friction: 0.5,
    color: SKY,
    kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
    trail: [],
    ...opt,
  };
}

export function floorBody(y: number, width = 7, friction = 0.6): RigidBody {
  return body('b_floor', { kind: 'rect', width, height: 0.28 }, 0, y, {
    motionType: 'static',
    mass: 100,
    restitution: 0,
    friction,
    color: SLATE,
  });
}

export function wall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  restitution = 0.5,
  friction = 0.05,
  color = SLATE
): WallLine {
  return { id, x1, y1, x2, y2, restitution, friction, color };
}

export function boxWalls(hw: number, bottom: number, top: number, restitution: number): WallLine[] {
  return [
    wall('w_b', -hw, bottom, hw, bottom, restitution, 0),
    wall('w_t', -hw, top, hw, top, restitution, 0),
    wall('w_l', -hw, bottom, -hw, top, restitution, 0),
    wall('w_r', hw, bottom, hw, top, restitution, 0),
  ];
}

export function rampCurve(id: string, points: Vec2[], restitution = 0, color = SKY): WallCurve {
  return { id, mode: 'ramp', points, restitution, friction: 0, color };
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function rodBetween(a: Particle, b: Particle): Rod {
  return { id: `r_${a.id}_${b.id}`, aId: a.id, bId: b.id, length: distance(a, b) };
}

export function springBetween(a: Particle, b: Particle, k: number, damping: number, restLength?: number): Spring {
  return {
    id: `s_${a.id}_${b.id}`,
    aId: a.id,
    bId: b.id,
    k,
    damping,
    restLength: restLength ?? distance(a, b),
  };
}

/** 毎回同じ初期配置になる疑似乱数 [0, 1) */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 2 円の交点のうち、a→b の進行方向に対して左 (side=1) / 右 (side=-1) の点 */
export function circleIntersection(a: Vec2, ra: number, b: Vec2, rb: number, side: 1 | -1): Vec2 {
  const d = distance(a, b);
  const along = (ra * ra - rb * rb + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, ra * ra - along * along));
  const ux = (b.x - a.x) / d;
  const uy = (b.y - a.y) / d;
  return { x: a.x + ux * along - side * uy * h, y: a.y + uy * along + side * ux * h };
}

export const DEG = Math.PI / 180;

/** 剛体の回転軸。b を省略すると、ワールドの点 localB に留める */
export function hinge(
  id: string,
  a: string,
  localA: Vec2,
  localB: Vec2,
  opt: Partial<HingeJoint> = {}
): HingeJoint {
  return {
    id,
    bodyAId: a,
    bodyBId: null,
    localAnchorA: localA,
    localAnchorB: localB,
    motorEnabled: false,
    motorSpeed: 0,
    maxMotorTorque: 50,
    springEnabled: false,
    springK: 0,
    springDamping: 0,
    restAngle: 0,
    ...opt,
  };
}

export const CENTER: Vec2 = { x: 0, y: 0 };

/** 質点や剛体の重心に付けた導体棒。磁場は全体の一様な磁場を使う。angle は正の電流が受ける力の向き */
export const barOn = (id: string, length: number, angle: number): Conductor => ({
  targetId: id,
  angle,
  shape: { kind: 'bar', length },
});

export function circuit(
  id: string,
  x: number,
  y: number,
  conductors: Conductor[],
  opt: Partial<Circuit> = {}
): Circuit {
  return { ...createCircuit(id, x, y, conductors), ...opt };
}

type Point = [x: number, y: number];

/**
 * 枝分かれのある回路の部品。from から to へ置く。id の終わりの数字が、画面での番号になる。
 * 端の位置が同じものどうしがつながる。電池は to の側が正極
 */
export function part<K extends PartKind>(
  id: string,
  kind: K,
  from: Point,
  to: Point,
  values: Partial<PartOf<K>> = {}
): CircuitPart {
  const spec =
    kind === 'conductor'
      ? { kind, resistance: 0, current: 0 }
      : defaultSpec(kind as Exclude<PartKind, 'conductor'>);
  const made = {
    id,
    label: id.match(/\d+$/)?.[0] ?? '1',
    x1: from[0],
    y1: from[1],
    x2: to[0],
    y2: to[1],
    ...spec,
    ...values,
  } as CircuitPart;
  // 書いた間隔のまま始める。動かすときは targetSeparation も書く
  if (made.kind === 'capacitor' && !('targetSeparation' in values)) {
    made.targetSeparation = made.separation;
  }
  return made;
}

/** 点を順に結ぶ導線 */
export const wires = (id: string, ...points: Point[]): CircuitPart[] =>
  points.slice(1).map((to, i) => part(`${id}_${i + 1}`, 'wire', points[i], to));

interface CylinderParts {
  cylinder: Cylinder;
  piston: RigidBody;
}

/**
 * ピストンの付いた筒。(x, y) は底の中心で、標準は上向き。ピストンの id は `${id}_piston`。
 * gas は底側の気体の長さ (m)、mass はピストンの質量、pressure は始めの圧力 (Pa)。
 * pressure を省くと、ピストンがちょうどつり合う圧力になる。chambers には、部屋ごとに変えたい値を書く
 */
export function cylinder(
  id: string,
  x: number,
  y: number,
  {
    gas = 0.6,
    mass = 10,
    pressure,
    piston: look = {},
    chambers = [],
    ...opt
  }: Partial<Omit<Cylinder, 'chambers' | 'pistonIds'>> & {
    gas?: number;
    mass?: number;
    pressure?: number;
    piston?: Partial<RigidBody>;
    chambers?: Partial<GasChamber>[];
  } = {}
): CylinderParts {
  const made = createCylinder(id, x, y, opt);
  const piston = { ...createPiston(`${id}_piston`, made, gas, mass), ...look };
  const p = pressure ?? (made.isClosed ? ATMOSPHERE : balancedPressure(made, mass, G0));
  const lengths = made.isClosed ? [gas, made.length - gas - PISTON_THICKNESS] : [gas];
  made.pistonIds = [piston.id];
  made.chambers = lengths.map((length, k) => {
    const g = { ...createChamber(0), ...chambers[k] };
    // 物質量を書かなければ、圧力・体積・温度から決める
    if (chambers[k]?.amount === undefined) {
      g.amount = (p * length * made.area) / (GAS_CONSTANT * g.temperature);
    }
    return g;
  });
  return { cylinder: made, piston };
}

/**
 * ピストンのない、体積の変わらない容器。(x, y) は端の中心で、標準は右向き。
 * pressure (Pa) は始めの圧力。0 なら真空。温度などは gas に書く
 */
export function vessel(
  id: string,
  x: number,
  y: number,
  {
    pressure = ATMOSPHERE,
    gas = {},
    ...opt
  }: Partial<Omit<Cylinder, 'chambers' | 'pistonIds'>> & {
    pressure?: number;
    gas?: Partial<GasChamber>;
  } = {}
): Cylinder {
  const made = createCylinder(id, x, y, { angle: 0, length: 1, isClosed: true, ...opt });
  const g = { ...createChamber(0), ...gas };
  g.amount = gas.amount ?? (pressure * made.length * made.area) / (GAS_CONSTANT * g.temperature);
  made.chambers = [g];
  return made;
}

/** コックや熱の通り道の端。剛体の id か、[シリンダーの id, 底から数えた部屋の番号 (0 から)] */
type HeatEndSpec = string | [cylinderId: string, chamber: number];

const chamberRef = ([cylinderId, chamber]: [string, number]): ChamberRef => ({ cylinderId, chamber });

/** 2 つの部屋をつなぐ、コックの付いた管。始めは閉じている */
export const pipe = (
  id: string,
  a: [cylinderId: string, chamber: number],
  b: [cylinderId: string, chamber: number],
  opt: Partial<GasPipe> = {}
): GasPipe => createPipe(id, chamberRef(a), chamberRef(b), opt);

/** 熱の通り道。conductance は、温度の差 1 K あたり 1 秒に伝わる熱 (W/K)。つなぐ剛体には heat を付けておく */
export const heatLink = (
  id: string,
  a: HeatEndSpec,
  b: HeatEndSpec,
  conductance: number
): HeatLink => {
  const end = (spec: HeatEndSpec): HeatEnd =>
    typeof spec === 'string' ? { bodyId: spec } : chamberRef(spec);
  return createHeatLink(id, end(a), end(b), conductance);
};

/** 決まった順に状態を変えるサイクルを付ける。体積は m³、圧力は Pa、温度は K */
export function withCycle(
  { cylinder: c, piston }: CylinderParts,
  cycle: Pick<GasCycle, 'kind' | 'high' | 'low' | 'minVolume' | 'maxVolume' | 'period'>
): CylinderParts {
  c.cycle = { ...cycle, stage: 0, stageTime: 0, laps: 0 };
  restartCycle(world({ cylinders: [c], bodies: [piston] }), c);
  return { cylinder: c, piston };
}

/** 区切った場。(x, y) は範囲の中心。省略すると、磁場も電場も 0 */
export const fieldRegion = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opt: Partial<FieldRegion> = {}
): FieldRegion => ({ ...createFieldRegion(id, x, y, width, height), magnetic: 0, ...opt });

export const rotatingFrame = (omega: number, viewFromInertial = false): FieldSettings['frame'] => ({
  ...createFieldSettings().frame,
  kind: 'rotating',
  omega,
  viewFromInertial,
});

/** 箱だけの世界。重力はなく、粒子は箱の中で飛び回る */
export function gasWorld(gasBoxes: GasBox[], settings: Partial<WorldSettings> = {}): WorldState {
  return world({ gasBoxes, settings: { gravityEnabled: false, ...settings } });
}
