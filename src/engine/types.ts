export interface Vec2 {
  x: number;
  y: number;
}

export interface Particle {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  isFixed: boolean;
  color: string;
  radius: number;
  trail: Vec2[];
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
  restitution: number;
  friction: number;
  color: string;
  kinematic: KinematicMotion;
  trail: Vec2[];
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

export interface WorldSettings {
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