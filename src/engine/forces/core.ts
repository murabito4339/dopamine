import type { Anchor, EntityIndex } from '../links';
import type { Particle, RigidBody, WorldState } from '../types';

export interface ForceContext {
  world: WorldState;
  entities: EntityIndex;
  time: number;
  /** これから進める時間 (s)。場の範囲を出入りする割合を求めるのに使う。省略時は、いまの位置だけで決める */
  dt?: number;
}

export type ForceTarget =
  | { kind: 'particle'; item: Particle }
  | { kind: 'body'; item: RigidBody };

/** 運動方程式の右辺に並ぶ項 (LaTeX) */
export interface EquationTerms {
  force: string[];
  torque: string[];
}

export interface ForceLaw {
  id: string;
  /** 力の一覧や凡例に出す名前 */
  label: string;
  /** 今のワールドでこの力が働いているか */
  isActive(ctx: ForceContext): boolean;
  /** 力とトルク（速度に垂直な力は addGyration）を out に足し込む */
  apply(ctx: ForceContext, out: ForceBuffer): void;
  /** 位置エネルギー。保存力だけが持つ */
  potential?(ctx: ForceContext): number;
  /** 常に速度と垂直で仕事をしない力か（磁場のローレンツ力など） */
  isWorkless?: boolean;
  /**
   * 速度と互いに影響し合うので、ほかの力を合計した後に大きさを決める力か（回路の電流が受ける力）。
   * accumulateForces には含めず、solver が大きさを決めてから accumulateCoupledForces で加える。
   */
  isCoupled?: boolean;
  /** 熱の出入りを含むので、エネルギーの収支を Subsystem の energyFlows で数える力か */
  isAccountedElsewhere?: boolean;
  /** potential が、気体の内部エネルギーか、物体の熱かどうか */
  thermal?: 'gas' | 'body';
  /** potential が弾性エネルギーかどうか */
  isElastic?: boolean;
  /** 保存力に加えて減衰などの散逸を含むか */
  isDissipative?(ctx: ForceContext): boolean;
  /** target の運動方程式に現れる項を terms に加える */
  describe(ctx: ForceContext, target: ForceTarget, terms: EquationTerms): void;
}

/** 質点と剛体に働く力・トルクの合計 */
export class ForceBuffer {
  readonly particleFx: Float64Array;
  readonly particleFy: Float64Array;
  readonly bodyFx: Float64Array;
  readonly bodyFy: Float64Array;
  readonly bodyTorque: Float64Array;
  /** 速度ベクトルを時計回りに回す角速度 (rad/s) */
  readonly particleGyration: Float64Array;
  readonly bodyGyration: Float64Array;

  constructor(particleCount: number, bodyCount: number) {
    this.particleFx = new Float64Array(particleCount);
    this.particleFy = new Float64Array(particleCount);
    this.bodyFx = new Float64Array(bodyCount);
    this.bodyFy = new Float64Array(bodyCount);
    this.bodyTorque = new Float64Array(bodyCount);
    this.particleGyration = new Float64Array(particleCount);
    this.bodyGyration = new Float64Array(bodyCount);
  }

  clear(): void {
    this.particleFx.fill(0);
    this.particleFy.fill(0);
    this.bodyFx.fill(0);
    this.bodyFy.fill(0);
    this.bodyTorque.fill(0);
    this.particleGyration.fill(0);
    this.bodyGyration.fill(0);
  }

  addToParticle(index: number, fx: number, fy: number): void {
    this.particleFx[index] += fx;
    this.particleFy[index] += fy;
  }

  addToBody(index: number, fx: number, fy: number, torque: number): void {
    this.bodyFx[index] += fx;
    this.bodyFy[index] += fy;
    this.bodyTorque[index] += torque;
  }

  /**
   * 速度に垂直な加速度 dv/dt = rate (vy, -vx) を加える。
   * 力として足すと積分誤差で速さが変わるため、solver が速度の回転として厳密に扱う。
   */
  addGyration(kind: ForceTarget['kind'], index: number, rate: number): void {
    (kind === 'particle' ? this.particleGyration : this.bodyGyration)[index] += rate;
  }

  /** 接続点に力を加える。剛体では重心まわりのトルクも生じる */
  addAt(anchor: Anchor, fx: number, fy: number): void {
    if (anchor.kind === 'particle') {
      this.addToParticle(anchor.index, fx, fy);
    } else {
      this.addToBody(anchor.index, fx, fy, anchor.rx * fy - anchor.ry * fx);
    }
  }
}

// --- 共通の小道具 ---

export function formatNum(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function wrapAngle(rad: number): number {
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

/** 数式の添字: 質点は 1、剛体は B_{1} */
export function targetSubscript(target: ForceTarget): string {
  return target.kind === 'particle' ? target.item.label : `B_{${target.item.label}}`;
}

export function anchorSubscript(anchor: Anchor): string {
  return anchor.kind === 'particle' ? anchor.target.label : `B_{${anchor.target.label}}`;
}

/** 重心から外れた点に力が加わるときのトルク項 */
export function pushLeverTorque(terms: EquationTerms, anchor: Anchor, forceLatex: string): void {
  if (anchor.kind === 'body' && Math.hypot(anchor.local.x, anchor.local.y) > 1e-3) {
    terms.torque.push(`(\\mathbf{s} \\times ${forceLatex})`);
  }
}
