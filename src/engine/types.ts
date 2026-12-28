export interface Vec2 {
  x: number;
  y: number;
}

/** 軌跡の点。a は記録した時点での回転系の回転角 (rad) */
export interface TrailPoint extends Vec2 {
  a?: number;
}

export interface Particle {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  /** 電荷 (C)。省略時は 0 */
  charge?: number;
  isFixed: boolean;
  color: string;
  radius: number;
  trail: TrailPoint[];
}

export type BodyShape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rect'; width: number; height: number }
  | { kind: 'right-triangle'; width: number; height: number }
  | { kind: 'equilateral-triangle'; size: number };

export type BodyMotionType = 'static' | 'dynamic' | 'kinematic';

export interface KinematicMotion {
  vx: number;    // ベース並進速度 X (m/s)
  vy: number;    // ベース並進速度 Y (m/s)
  omega: number; // 角速度 (rad/s)
  ampX: number;  // 往復振動の振幅 X (m)
  ampY: number;  // 往復振動の振幅 Y (m)
  freq: number;  // 振動周波数 (Hz)
}

export interface RigidBody {
  id: string;
  label: string;
  shape: BodyShape;
  motionType: BodyMotionType;
  x: number;
  y: number;
  angle: number; // rad (反時計回り正)
  vx: number;
  vy: number;
  omega: number; // rad/s
  mass: number;
  /** 電荷 (C)。省略時は 0 */
  charge?: number;
  restitution: number;
  friction: number;
  color: string;
  kinematic: KinematicMotion;
  trail: TrailPoint[];
}

/**
 * 2 つの端点を持つ接続。
 * aLocal / bLocal があれば、その端は剛体上の点（剛体の重心を原点とするローカル座標）。
 * 省略時は質点に接続する。
 */
export interface LinkEnds {
  aId: string;
  bId: string;
  aLocal?: Vec2;
  bLocal?: Vec2;
}

export interface Spring extends LinkEnds {
  id: string;
  k: number;
  damping: number;
  restLength: number;
}

export interface Rod extends LinkEnds {
  id: string;
  length: number;
}

export interface Rope extends LinkEnds {
  id: string;
  length: number;
}

export interface Pulley extends LinkEnds {
  id: string;
  pulleyId: string;
  /** 滑車軸が剛体に付いている場合のローカル座標 */
  pulleyLocal?: Vec2;
  length: number;
}

export interface TorsionSpring {
  id: string;
  aId: string;
  centerId: string;
  bId: string;
  k: number;
  damping: number;
  restAngle: number;
}

export interface HingeJoint {
  id: string;
  bodyAId: string;
  bodyBId: string | null;
  localAnchorA: Vec2;
  localAnchorB: Vec2;
  motorEnabled: boolean;
  motorSpeed: number;
  maxMotorTorque: number;
  springEnabled: boolean;
  springK: number;
  springDamping: number;
  restAngle: number;
}

export type ThrusterMode = 'constant' | 'oscillating' | 'manual';

export interface Thruster {
  id: string;
  targetKind: 'particle' | 'body';
  targetId: string;
  localOffset: Vec2;
  localAngle: number;
  mode: ThrusterMode;
  force: number;
  oscAmplitude: number;
  oscFreq: number;
  manualActive: boolean;
}

export interface WallLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution: number;
  friction: number;
  color: string;
}

export type CurvePresetKind =
  | 'cycloid'
  | 'parabola'
  | 'arc'
  | 'sine'
  | 'catenary'
  | 'custom';

export type CurveMode = 'ramp' | 'rail';

export interface CurveSpec {
  kind: CurvePresetKind;
  originX: number;
  originY: number;
  span: number;
  amplitude: number;
  cycles: number;
  segments: number;
}

export interface WallCurve {
  id: string;
  mode: CurveMode;
  spec?: CurveSpec;
  points: Vec2[];
  restitution: number;
  friction: number;
  color: string;
}

/** 運動方程式を立てる座標系: 慣性系・回転系・並進加速系 */
export type FrameKind = 'inertial' | 'rotating' | 'accelerating';

export interface ReferenceFrame {
  kind: FrameKind;
  /** 回転系の角速度 Ω (rad/s、反時計回りが正)。回転軸は原点 */
  omega: number;
  /** 並進加速系の加速度 A (m/s^2) */
  accelX: number;
  accelY: number;
  /** 回転系での計算結果を、外の慣性系から見た姿で描く */
  viewFromInertial: boolean;
}

export interface FieldSettings {
  /** 速度の 2 乗に比例する抵抗の係数 (kg/m) */
  quadraticDrag: number;
  /** 一様な電場 (V/m) */
  electricFieldX: number;
  electricFieldY: number;
  /** 一様な磁場 (T)。紙面に垂直で、手前向きが正 */
  magneticField: number;
  coulombEnabled: boolean;
  coulombK: number;
  frame: ReferenceFrame;
}

export interface WorldSettings extends FieldSettings {
  gravityY: number;
  gravityEnabled: boolean;
  universalGravitationEnabled: boolean;
  G: number;
  airDrag: number;
  substeps: number;
  maxTrailLength: number;
  particleCollisionsEnabled: boolean;
  particleRestitution: number;
  particleFriction: number;
}

export interface WorldState {
  time: number;
  /** 慣性系に対する回転系の回転角 (rad)。省略時は 0 */
  frameAngle?: number;
  particles: Particle[];
  bodies: RigidBody[];
  springs: Spring[];
  rods: Rod[];
  ropes: Rope[];
  pulleys: Pulley[];
  torsionSprings: TorsionSpring[];
  hinges: HingeJoint[];
  thrusters: Thruster[];
  walls: WallLine[];
  curves: WallCurve[];
  settings: WorldSettings;
}