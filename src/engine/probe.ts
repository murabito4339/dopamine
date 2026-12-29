import type { PointConstraint } from './constraints';
import { FORCE_LAWS, ForceBuffer, type ForceContext } from './forces';
import type { EntityKind } from './links';
import { computeBodyInertia } from './rigidBodyUtils';
import type { EnergyFlow } from './subsystems';
import { isMovableBody, isMovableParticle, measureTotals, type WorldTotals } from './totals';
import type { Particle, RigidBody } from './types';

/**
 * 時間発展の途中で「何が、どの物体の速度を、どれだけ変えたか」を測る計測器。
 *
 * 力の矢印と、保存量の変化の内訳は、どちらもここで測った力積から求める。
 * ワールドの値は読むだけなので、計測してもしなくても物体の動きは変わらない。
 */

/** 力の原因。ForceLaw のほかに、拘束と衝突が加わる */
export const TENSION = FORCE_LAWS.length;
export const JOINT = TENSION + 1;
export const CONTACT = TENSION + 2;
export const GAS_WALL = TENSION + 3;

/** 「変化の内訳」に出す、接触の名前。物体を温めた分は、同じ名前で差し引く */
export const CONTACT_LABEL = '接触・摩擦';

export const FORCE_CAUSES: readonly { id: string; label: string }[] = [
  ...FORCE_LAWS.map(({ id, label }) => ({ id, label })),
  { id: 'tension', label: '張力（棒・紐）' },
  { id: 'joint', label: '軸・溝・歯車' },
  { id: 'contact', label: CONTACT_LABEL },
  { id: 'gas-wall', label: '箱の壁（熱・ピストン）' },
];
const CAUSE_COUNT = FORCE_CAUSES.length;

/** 1 つの物体が受けている力。力は 1 フレームの平均 (N) */
export interface ForceArrow {
  /** FORCE_CAUSES の添字 */
  cause: number;
  fx: number;
  fy: number;
  /** 力の加わる点（重心からのずれ） */
  offsetX: number;
  offsetY: number;
}

export interface ForceReading {
  kind: EntityKind;
  id: string;
  arrows: ForceArrow[];
  /** 合力。質量 × 加速度に等しい */
  netX: number;
  netY: number;
}

/** 1 フレームのあいだに、ある原因が保存量をどれだけ変えたか */
export interface CauseChange {
  energy: number;
  momentumX: number;
  momentumY: number;
  angularMomentum: number;
}

/** いちばん大きい力に比べてこの割合より小さい力は、計算の残りかすなので出さない */
const NEGLIGIBLE_FORCE = 1e-6;

/** 物体 1 つにつき vx, vy, ω（または力積 x, y, 角力積）の 3 つを並べる */
const STRIDE = 3;

export class ForceProbe {
  /** 直前のフレームで、各原因が保存量を変えた量（FORCE_CAUSES と同じ順） */
  readonly changes: CauseChange[] = FORCE_CAUSES.map(() => ({
    energy: 0,
    momentumX: 0,
    momentumY: 0,
    angularMomentum: 0,
  }));
  /** 直前のフレームの、始めと終わりの保存量 */
  before!: WorldTotals;
  after!: WorldTotals;
  /** 直前のフレームで、気体の箱の壁が粒子から受けた力積の大きさの合計（箱の ID ごと） */
  readonly boxImpulses = new Map<string, number>();
  /** 直前のフレームで、ばねが壊れて失われた弾性エネルギー（負の値） */
  breakageEnergy = 0;
  /** 直前のフレームでの、回路などのエネルギーの出入り */
  energyFlows: readonly EnergyFlow[] = [];

  private items: (Particle | RigidBody)[] = [];
  private particleCount = 0;
  private masses = new Float64Array(0);
  private inertias = new Float64Array(0);
  private dt = 0;
  private subDt = 0;

  private startV = new Float64Array(0);
  private startR = new Float64Array(0);
  private lastV = new Float64Array(0);
  /** このサブステップ・このフレームの力積（原因 × 物体 × 3） */
  private stepImpulse = new Float64Array(0);
  private frameImpulse = new Float64Array(0);
  private gyration = new Float64Array(0);
  private readonly used = new Uint8Array(CAUSE_COUNT);
  private buffer = new ForceBuffer(0, 0);
  private links: { constraint: PointConstraint; impulse: Float64Array }[] = [];
  private potentials = new Float64Array(FORCE_LAWS.length);

  // --- solver から順に呼ばれる ---

  begin(ctx: ForceContext, constraints: PointConstraint[], dt: number, subDt: number): void {
    const { particles, bodies } = ctx.world;
    this.items = [...particles, ...bodies];
    this.dt = dt;
    this.subDt = subDt;
    const n = this.items.length;
    if (n !== this.masses.length || particles.length !== this.particleCount) {
      this.particleCount = particles.length;
      this.masses = new Float64Array(n);
      this.inertias = new Float64Array(n);
      this.startV = new Float64Array(n * STRIDE);
      this.startR = new Float64Array(n * 2);
      this.lastV = new Float64Array(n * STRIDE);
      this.stepImpulse = new Float64Array(CAUSE_COUNT * n * STRIDE);
      this.frameImpulse = new Float64Array(CAUSE_COUNT * n * STRIDE);
      this.gyration = new Float64Array(FORCE_LAWS.length * n);
      this.buffer = new ForceBuffer(particles.length, bodies.length);
    }
    particles.forEach((p, i) => {
      this.masses[i] = isMovableParticle(p) ? p.mass : 0;
      this.inertias[i] = 0;
    });
    bodies.forEach((b, k) => {
      const i = particles.length + k;
      this.masses[i] = isMovableBody(b) ? b.mass : 0;
      this.inertias[i] = isMovableBody(b) ? computeBodyInertia(b.shape, b.mass) : 0;
    });

    this.used.fill(0);
    this.boxImpulses.clear();
    this.frameImpulse.fill(0);
    for (const c of this.changes) {
      c.energy = 0;
      c.momentumX = 0;
      c.momentumY = 0;
      c.angularMomentum = 0;
    }
    this.links = constraints
      .filter((c) => c.source === 'link')
      .map((constraint) => ({ constraint, impulse: new Float64Array(constraint.impulse.length) }));
    this.before = measureTotals(ctx);
    this.readPotentials(ctx);
  }

  beginSubstep(): void {
    this.readVelocities(this.startV);
    this.lastV.set(this.startV);
    this.items.forEach((o, i) => {
      this.startR[i * 2] = o.x;
      this.startR[i * 2 + 1] = o.y;
    });
    this.stepImpulse.fill(0);
  }

  addBoxImpulse(boxId: string, impulse: number): void {
    this.boxImpulses.set(boxId, (this.boxImpulses.get(boxId) ?? 0) + impulse);
  }

  addEnergyFlows(flows: readonly EnergyFlow[]): void {
    this.energyFlows = flows;
  }

  /** 速度を更新する前の状態で、法則ごとの力を測る */
  measureLaws(ctx: ForceContext): void {
    const { buffer: buf, particleCount } = this;
    const n = this.items.length;
    this.gyration.fill(0);
    FORCE_LAWS.forEach((law, cause) => {
      if (!law.isActive(ctx)) return;
      this.used[cause] = 1;
      buf.clear();
      law.apply(ctx, buf);
      for (let i = 0; i < n; i++) {
        if (this.masses[i] === 0) continue;
        const { x, y } = this.items[i];
        const b = i - particleCount;
        const isBody = b >= 0;
        this.gyration[cause * n + i] = isBody ? buf.bodyGyration[b] : buf.particleGyration[i];
        this.addImpulse(
          cause,
          i,
          (isBody ? buf.bodyFx[b] : buf.particleFx[i]) * this.subDt,
          (isBody ? buf.bodyFy[b] : buf.particleFy[i]) * this.subDt,
          isBody ? buf.bodyTorque[b] * this.subDt : 0,
          x,
          y
        );
      }
    });
  }

  /** 速度を回す力（磁場・コリオリ力）は、実際の速度変化の残りとして求める */
  captureKick(): void {
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      if (this.masses[i] === 0) continue;
      let rate = 0;
      for (let c = 0; c < FORCE_LAWS.length; c++) rate += this.gyration[c * n + i];
      if (rate === 0) continue;
      const o = this.items[i];
      let jx = this.masses[i] * (o.vx - this.lastV[i * STRIDE]);
      let jy = this.masses[i] * (o.vy - this.lastV[i * STRIDE + 1]);
      for (let c = 0; c < FORCE_LAWS.length; c++) {
        jx -= this.stepImpulse[(c * n + i) * STRIDE];
        jy -= this.stepImpulse[(c * n + i) * STRIDE + 1];
      }
      for (let c = 0; c < FORCE_LAWS.length; c++) {
        const share = this.gyration[c * n + i] / rate;
        if (share === 0) continue;
        const [x, y] = [this.startR[i * 2], this.startR[i * 2 + 1]];
        this.addImpulse(c, i, jx * share, jy * share, 0, x, y);
      }
    }
    this.readVelocities(this.lastV);
  }

  /** 位置の拘束による速度変化を、棒・紐の分（張力）と、溝の分に分ける */
  captureConstraints(): void {
    if (this.links.length > 0) this.used[TENSION] = 1;
    for (const { constraint, impulse } of this.links) {
      constraint.anchors.forEach((anchor, a) => {
        const i = anchor.kind === 'particle' ? anchor.index : this.particleCount + anchor.index;
        const jx = constraint.impulse[a * STRIDE] / this.subDt;
        const jy = constraint.impulse[a * STRIDE + 1] / this.subDt;
        const jw = constraint.impulse[a * STRIDE + 2] / this.subDt;
        impulse[a * STRIDE] += jx;
        impulse[a * STRIDE + 1] += jy;
        impulse[a * STRIDE + 2] += jw;
        if (this.masses[i] === 0) return;
        this.addImpulse(TENSION, i, jx, jy, jw, this.startR[i * 2], this.startR[i * 2 + 1]);
        // この分は張力なので、続けて溝の分を数えるときには除く
        this.lastV[i * STRIDE] += jx / this.masses[i];
        this.lastV[i * STRIDE + 1] += jy / this.masses[i];
        if (this.inertias[i] > 0) this.lastV[i * STRIDE + 2] += jw / this.inertias[i];
      });
      constraint.impulse.fill(0);
    }
    this.captureVelocityChange(JOINT, true);
  }

  /** 前に読んだときからの速度変化を、cause の力積として数える */
  captureVelocityChange(cause: number, isBeforeMove = false): void {
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      if (this.masses[i] === 0) continue;
      const o = this.items[i];
      const v = i * STRIDE;
      this.addImpulse(
        cause,
        i,
        this.masses[i] * (o.vx - this.lastV[v]),
        this.masses[i] * (o.vy - this.lastV[v + 1]),
        this.inertias[i] > 0
          ? this.inertias[i] * ((o as RigidBody).omega - this.lastV[v + 2])
          : 0,
        isBeforeMove ? this.startR[i * 2] : o.x,
        isBeforeMove ? this.startR[i * 2 + 1] : o.y
      );
    }
    this.used[cause] = 1;
    this.readVelocities(this.lastV);
  }

  /**
   * サブステップの前後の平均速度 v̄ を使うと、力積 J の仕事は J・v̄ になり、
   * すべての原因を足すと運動エネルギーの変化にぴったり等しくなる。
   */
  endSubstep(): void {
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      if (this.masses[i] === 0) continue;
      const o = this.items[i];
      const vx = (this.startV[i * STRIDE] + o.vx) / 2;
      const vy = (this.startV[i * STRIDE + 1] + o.vy) / 2;
      const w = this.inertias[i] > 0 ? (this.startV[i * STRIDE + 2] + (o as RigidBody).omega) / 2 : 0;
      for (let c = 0; c < CAUSE_COUNT; c++) {
        if (!this.used[c]) continue;
        const k = (c * n + i) * STRIDE;
        const jx = this.stepImpulse[k];
        const jy = this.stepImpulse[k + 1];
        const jw = this.stepImpulse[k + 2];
        if (jx === 0 && jy === 0 && jw === 0) continue;
        this.frameImpulse[k] += jx;
        this.frameImpulse[k + 1] += jy;
        this.frameImpulse[k + 2] += jw;
        const change = this.changes[c];
        change.energy += jx * vx + jy * vy + jw * w;
        change.momentumX += jx;
        change.momentumY += jy;
      }
    }
  }

  /** 力のした仕事に、位置エネルギーの変化を足す。保存力ならほぼ 0 になる */
  endMotion(ctx: ForceContext): void {
    const previous = this.potentials.slice();
    this.readPotentials(ctx);
    FORCE_LAWS.forEach((_, c) => {
      this.changes[c].energy += this.potentials[c] - previous[c];
    });
  }

  end(ctx: ForceContext): void {
    const intact = this.potentials.reduce((sum, v) => sum + v, 0);
    this.readPotentials(ctx);
    this.breakageEnergy = this.potentials.reduce((sum, v) => sum + v, 0) - intact;
    this.after = measureTotals(ctx);
  }

  // --- 結果 ---

  readForces(): ForceReading[] {
    const n = this.items.length;
    const out: ForceReading[] = [];
    const bySlot: (ForceReading | null)[] = this.items.map((o, i) => {
      if (this.masses[i] === 0) return null;
      const kind = i < this.particleCount ? 'particle' : 'body';
      const reading: ForceReading = { kind, id: o.id, arrows: [], netX: 0, netY: 0 };
      out.push(reading);
      return reading;
    });

    bySlot.forEach((reading, i) => {
      if (!reading) return;
      for (let cause = 0; cause < CAUSE_COUNT; cause++) {
        const k = (cause * n + i) * STRIDE;
        const fx = this.frameImpulse[k] / this.dt;
        const fy = this.frameImpulse[k + 1] / this.dt;
        reading.netX += fx;
        reading.netY += fy;
        // 張力は接続ごとに描くので、下で加える
        if (cause === TENSION || Math.hypot(fx, fy) < 1e-9) continue;
        reading.arrows.push({ cause, fx, fy, offsetX: 0, offsetY: 0 });
      }
    });
    for (const { constraint, impulse } of this.links) {
      constraint.anchors.forEach((anchor, a) => {
        const i = anchor.kind === 'particle' ? anchor.index : this.particleCount + anchor.index;
        const fx = impulse[a * STRIDE] / this.dt;
        const fy = impulse[a * STRIDE + 1] / this.dt;
        if (Math.hypot(fx, fy) < 1e-9) return;
        bySlot[i]?.arrows.push({
          cause: TENSION,
          fx,
          fy,
          offsetX: anchor.rx,
          offsetY: anchor.ry,
        });
      });
    }
    for (const reading of out) {
      const sizes = reading.arrows.map((a) => Math.hypot(a.fx, a.fy));
      const limit = Math.max(0, ...sizes) * NEGLIGIBLE_FORCE;
      reading.arrows = reading.arrows.filter((_, i) => sizes[i] > limit);
    }
    return out;
  }

  /**
   * 力積を数える。(x, y) は力積を受けたときの重心の位置。力や棒の張力は動く前、
   * 衝突は動いた後の位置で数えると、角運動量の収支がぴったり合う。
   */
  private addImpulse(
    cause: number,
    i: number,
    jx: number,
    jy: number,
    jw: number,
    x: number,
    y: number
  ): void {
    const k = (cause * this.items.length + i) * STRIDE;
    this.stepImpulse[k] += jx;
    this.stepImpulse[k + 1] += jy;
    this.stepImpulse[k + 2] += jw;
    this.changes[cause].angularMomentum += x * jy - y * jx + jw;
  }

  private readVelocities(out: Float64Array): void {
    this.items.forEach((o, i) => {
      out[i * STRIDE] = o.vx;
      out[i * STRIDE + 1] = o.vy;
      out[i * STRIDE + 2] = i < this.particleCount ? 0 : (o as RigidBody).omega;
    });
  }

  private readPotentials(ctx: ForceContext): void {
    FORCE_LAWS.forEach((law, i) => {
      this.potentials[i] = law.potential && law.isActive(ctx) ? law.potential(ctx) : 0;
    });
  }
}

/**
 * エネルギーの出入りとして数える原因か。
 * 保存力や、棒・溝のように仕事をしない拘束に現れる差は、計算の誤差にすぎない。
 */
export function exchangesEnergy(cause: number, ctx: ForceContext): boolean {
  const { world } = ctx;
  // 動きの決まった剛体は、つながった相手に仕事をする
  const isDriven = world.bodies.some((b) => b.motionType === 'kinematic');
  if (cause === CONTACT || cause === GAS_WALL) return true;
  if (cause === TENSION) return isDriven || world.ropes.length + world.pulleys.length > 0;
  if (cause === JOINT) {
    return (
      isDriven ||
      world.hinges.some((h) => h.motorEnabled || h.limitEnabled) ||
      world.cylinders.length > 0 ||
      world.sliders.some((sl) => sl.limitEnabled)
    );
  }
  const law = FORCE_LAWS[cause];
  // 回路と気体の出入りは、ジュール熱・電源の仕事・気体の熱などに分けて数える (energyFlows)
  if (law.isWorkless || law.isCoupled || law.isAccountedElsewhere) return false;
  if (law.isElastic && isDriven) return true;
  return !law.potential || law.isDissipative?.(ctx) === true;
}
