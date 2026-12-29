import { allSliders } from './cylinders';
import { EntityIndex, refreshAnchor, sliderOffsets, type Anchor } from './links';
import { wrapAngle } from './forces';
import type { GearLink, HingeJoint, RigidBody, Slider, Vec2, WorldState } from './types';

/**
 * 速度の拘束: 回転ジョイント（モーター・角度制限）・スライダー・歯車。
 * 互いにつながっていてもつり合うよう、まとめて反復して解く。
 */

const ITERATIONS = 8;
/** 1 サブステップで直す位置のずれの割合 */
const PIN_STIFFNESS = 0.28;
const LIMIT_STIFFNESS = 0.2;
const GEAR_STIFFNESS = 0.1;
/** 歯車のずれ (m) がこれを超えたら、直さずに今の位置を基準にし直す */
const GEAR_SLIP = 0.05;

interface SliderEntry {
  slider: Slider;
  anchor: Anchor;
}

interface GearEntry {
  gear: GearLink;
  a: RigidBody;
  b: RigidBody;
  invIA: number;
  invIB: number;
  rA: number;
  /** ベルトでは負にして、同じ向きの回転を表す */
  rB: number;
}

/** 中心間の距離が半径の和のこの割合以内なら、歯がかみ合っているとみなす */
const MESH_REACH = 1.12;

/** 円盤どうしが、歯のかみ合う近さにあるか */
export function areDiscsTouching(a: RigidBody, b: RigidBody): boolean {
  if (a.shape.kind !== 'circle' || b.shape.kind !== 'circle') return false;
  return Math.hypot(b.x - a.x, b.y - a.y) <= (a.shape.radius + b.shape.radius) * MESH_REACH;
}

const invMassOf = (b: RigidBody) =>
  b.motionType === 'dynamic' && b.mass > 0 ? 1 / b.mass : 0;

export class JointSolver {
  /** このフレームで各回転軸にかかった力積 */
  readonly hingeImpulses: Vec2[];
  private readonly motorImpulses: Float64Array;
  private readonly lowerImpulses: Float64Array;
  private readonly upperImpulses: Float64Array;
  private readonly sliders: SliderEntry[] = [];
  private readonly gears: GearEntry[] = [];

  constructor(
    private readonly world: WorldState,
    private readonly entities: EntityIndex,
    private readonly invInertias: number[]
  ) {
    const count = world.hinges.length;
    this.hingeImpulses = world.hinges.map(() => ({ x: 0, y: 0 }));
    this.motorImpulses = new Float64Array(count);
    this.lowerImpulses = new Float64Array(count);
    this.upperImpulses = new Float64Array(count);

    for (const slider of allSliders(world)) {
      const anchor = entities.anchor(slider.targetId, slider.targetLocal);
      if (anchor) this.sliders.push({ slider, anchor });
    }
    for (const gear of world.gears) {
      const iA = entities.bodyIndex.get(gear.bodyAId);
      const iB = entities.bodyIndex.get(gear.bodyBId);
      if (iA === undefined || iB === undefined) continue;
      const a = world.bodies[iA];
      const b = world.bodies[iB];
      if (a.shape.kind !== 'circle' || b.shape.kind !== 'circle') continue;
      // 離れた歯車は力を伝えない
      if (gear.kind === 'mesh' && !areDiscsTouching(a, b)) continue;
      this.gears.push({
        gear,
        a,
        b,
        invIA: invInertias[iA],
        invIB: invInertias[iB],
        rA: a.shape.radius,
        rB: gear.kind === 'belt' ? -b.shape.radius : b.shape.radius,
      });
    }
  }

  solve(subDt: number): void {
    const { hinges } = this.world;
    if (hinges.length + this.sliders.length + this.gears.length === 0) return;

    this.motorImpulses.fill(0);
    this.lowerImpulses.fill(0);
    this.upperImpulses.fill(0);
    const gearErrors = this.gears.map(trackGearError);

    for (let iter = 0; iter < ITERATIONS; iter++) {
      this.sliders.forEach((entry) => this.solveSlider(entry));
      this.gears.forEach((entry, i) => solveGear(entry, gearErrors[i], subDt));
      hinges.forEach((h, i) => this.solveHinge(h, i, subDt));
    }
  }

  private solveHinge(h: HingeJoint, index: number, subDt: number): void {
    const { entities, invInertias } = this;
    const bA = entities.body(h.bodyAId);
    if (!bA) return;
    const bB = h.bodyBId ? entities.body(h.bodyBId) : null;
    if (h.bodyBId && !bB) return;

    const invMA = invMassOf(bA);
    const invMB = bB ? invMassOf(bB) : 0;
    const invIA = invInertias[entities.bodyIndex.get(bA.id)!];
    const invIB = bB ? invInertias[entities.bodyIndex.get(bB.id)!] : 0;
    if (invMA === 0 && invMB === 0 && invIA === 0 && invIB === 0) return;

    const kRot = invIA + invIB;
    const relOmega = () => (bB ? bB.omega - bA.omega : bA.omega);
    const applyTorqueImpulse = (applied: number) => {
      if (bB) {
        bA.omega -= applied * invIA;
        bB.omega += applied * invIB;
      } else {
        bA.omega += applied * invIA;
      }
    };

    if (h.motorEnabled && kRot > 0) {
      const maxImp = Math.max(0, h.maxMotorTorque) * subDt;
      const prev = this.motorImpulses[index];
      const next = Math.max(
        -maxImp,
        Math.min(maxImp, prev + (h.motorSpeed - relOmega()) / kRot)
      );
      this.motorImpulses[index] = next;
      applyTorqueImpulse(next - prev);
    }

    if (h.limitEnabled && kRot > 0) {
      const angle = wrapAngle((bB ? bB.angle - bA.angle : bA.angle) - h.restAngle);
      // 端までの残り room が負なら、はみ出した分を少しずつ戻す
      const targetSpeed = (room: number) =>
        (room > 0 ? room : room * LIMIT_STIFFNESS) / subDt;

      const minSpeed = -targetSpeed(angle - (h.limitLower ?? -Math.PI));
      const prevLower = this.lowerImpulses[index];
      const nextLower = Math.max(0, prevLower + (minSpeed - relOmega()) / kRot);
      this.lowerImpulses[index] = nextLower;
      applyTorqueImpulse(nextLower - prevLower);

      const maxSpeed = targetSpeed((h.limitUpper ?? Math.PI) - angle);
      const prevUpper = this.upperImpulses[index];
      const nextUpper = Math.min(0, prevUpper + (maxSpeed - relOmega()) / kRot);
      this.upperImpulses[index] = nextUpper;
      applyTorqueImpulse(nextUpper - prevUpper);
    }

    const impulse = this.hingeImpulses[index];
    const cosA = Math.cos(bA.angle);
    const sinA = Math.sin(bA.angle);
    const rAx = h.localAnchorA.x * cosA - h.localAnchorA.y * sinA;
    const rAy = h.localAnchorA.x * sinA + h.localAnchorA.y * cosA;

    let rBx = 0;
    let rBy = 0;
    let pBx = h.localAnchorB.x;
    let pBy = h.localAnchorB.y;
    let vBx = 0;
    let vBy = 0;

    if (bB) {
      const cosB = Math.cos(bB.angle);
      const sinB = Math.sin(bB.angle);
      rBx = h.localAnchorB.x * cosB - h.localAnchorB.y * sinB;
      rBy = h.localAnchorB.x * sinB + h.localAnchorB.y * cosB;
      pBx = bB.x + rBx;
      pBy = bB.y + rBy;
      vBx = bB.vx - bB.omega * rBy;
      vBy = bB.vy + bB.omega * rBx;
    }

    const pAx = bA.x + rAx;
    const pAy = bA.y + rAy;
    const vAx = bA.vx - bA.omega * rAy;
    const vAy = bA.vy + bA.omega * rAx;

    const errX = pBx - pAx;
    const errY = pBy - pAy;
    const biasX = (PIN_STIFFNESS / subDt) * errX;
    const biasY = (PIN_STIFFNESS / subDt) * errY;

    const cDotX = vBx - vAx + biasX;
    const cDotY = vBy - vAy + biasY;

    const k00 = invMA + invMB + invIA * rAy * rAy + invIB * rBy * rBy;
    const k01 = -invIA * rAx * rAy - invIB * rBx * rBy;
    const k11 = invMA + invMB + invIA * rAx * rAx + invIB * rBx * rBx;
    const det = k00 * k11 - k01 * k01;

    if (Math.abs(det) > 1e-12) {
      const jx = -(k11 * cDotX - k01 * cDotY) / det;
      const jy = -(-k01 * cDotX + k00 * cDotY) / det;
      impulse.x += jx;
      impulse.y += jy;

      bA.vx -= jx * invMA;
      bA.vy -= jy * invMA;
      bA.omega -= (rAx * jy - rAy * jx) * invIA;

      if (bB) {
        bB.vx += jx * invMB;
        bB.vy += jy * invMB;
        bB.omega += (rBx * jy - rBy * jx) * invIB;
      }
    }
  }

  /** 直線に垂直な速度を消す。位置のずれは constraints.ts が直す */
  private solveSlider({ slider, anchor }: SliderEntry): void {
    const { target, kind, index } = anchor;
    const isBody = kind === 'body';
    const invM = isBody
      ? invMassOf(target as RigidBody)
      : (target as { isFixed?: boolean }).isFixed || target.mass <= 0
        ? 0
        : 1 / target.mass;
    if (invM === 0) return;
    const invI = isBody && !slider.lockRotation ? this.invInertias[index] : 0;
    if (isBody && slider.lockRotation) (target as RigidBody).omega = 0;

    const cancelVelocity = (nx: number, ny: number, onlyPositive: boolean) => {
      refreshAnchor(anchor);
      const speed = anchor.vx * nx + anchor.vy * ny;
      if (onlyPositive && speed <= 0) return;
      const arm = anchor.rx * ny - anchor.ry * nx;
      const lambda = -speed / (invM + invI * arm * arm);
      target.vx += lambda * nx * invM;
      target.vy += lambda * ny * invM;
      if (invI > 0) (target as RigidBody).omega += lambda * arm * invI;
    };

    const ux = Math.cos(slider.angle);
    const uy = Math.sin(slider.angle);
    cancelVelocity(-uy, ux, false);
    if (slider.limitEnabled) {
      const { along } = sliderOffsets(slider, anchor);
      if (along >= slider.maxOffset - 1e-6) cancelVelocity(ux, uy, true);
      if (along <= slider.minOffset + 1e-6) cancelVelocity(-ux, -uy, true);
    }
  }
}

/** 歯車どうしのずれ (m) を返す。中心を結ぶ線が回るとき（遊星歯車）はその分も数える */
function trackGearError({ gear, a, b, rA, rB }: GearEntry): number {
  const direction = Math.atan2(b.y - a.y, b.x - a.x);
  const prev = gear.centerAngle ?? direction;
  const centerAngle = prev + wrapAngle(direction - prev);
  const total = rA * a.angle + rB * b.angle - (rA + rB) * centerAngle;
  gear.centerAngle = centerAngle;
  if (gear.phase === undefined || Math.abs(total - gear.phase) > GEAR_SLIP) gear.phase = total;
  return total - gear.phase;
}

/** 中心を結ぶ線から見た周速をそろえる: rA(ωA - φ') + rB(ωB - φ') = 0 */
function solveGear(entry: GearEntry, error: number, subDt: number): void {
  const { a, b, invIA, invIB, rA, rB } = entry;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return;
  // φ' = (vB - vA)・t / d
  const g = (rA + rB) / dist;
  const gx = (-dy / dist) * g;
  const gy = (dx / dist) * g;
  const invMA = invMassOf(a);
  const invMB = invMassOf(b);
  const k = g * g * (invMA + invMB) + rA * rA * invIA + rB * rB * invIB;
  if (k < 1e-12) return;

  const slip =
    rA * a.omega + rB * b.omega - ((b.vx - a.vx) * gx + (b.vy - a.vy) * gy);
  const lambda = -(slip + (GEAR_STIFFNESS / subDt) * error) / k;
  a.vx += lambda * gx * invMA;
  a.vy += lambda * gy * invMA;
  b.vx -= lambda * gx * invMB;
  b.vy -= lambda * gy * invMB;
  a.omega += lambda * rA * invIA;
  b.omega += lambda * rB * invIB;
}
