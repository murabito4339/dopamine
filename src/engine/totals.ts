import { FORCE_LAWS, type ForceContext } from './forces';
import { computeBodyInertia } from './rigidBodyUtils';
import type { Particle, RigidBody, WorldState } from './types';

/** 系全体の保存量。固定点や、動きが決まっている剛体は「外」とみなして数えない */
export interface WorldTotals {
  kinetic: number;
  /** 運動エネルギーのうち回転の分 */
  rotational: number;
  potential: number;
  /** 位置エネルギーのうち弾性の分 */
  elastic: number;
  /** 位置エネルギーのうち、気体の内部エネルギーの分 */
  internal: number;
  /** 位置エネルギーのうち、物体の熱の分（300 K を 0 とする） */
  bodyHeat: number;
  energy: number;
  momentumX: number;
  momentumY: number;
  /** 原点のまわりの角運動量（反時計回りが正） */
  angularMomentum: number;
  /** 各物体の運動量・角運動量の大きさの和。保存しているかを判定する物差しに使う */
  momentumScale: number;
  angularScale: number;
}

export const isMovableParticle = (p: Particle) => !p.isFixed && p.mass > 0;
export const isMovableBody = (b: RigidBody) => b.motionType === 'dynamic' && b.mass > 0;

export function measureTotals(ctx: ForceContext): WorldTotals {
  const { particles, bodies }: WorldState = ctx.world;
  let kinetic = 0;
  let rotational = 0;
  let momentumX = 0;
  let momentumY = 0;
  let angularMomentum = 0;
  let momentumScale = 0;
  let angularScale = 0;

  const add = (o: Particle | RigidBody, spin: number) => {
    kinetic += 0.5 * o.mass * (o.vx * o.vx + o.vy * o.vy);
    momentumX += o.mass * o.vx;
    momentumY += o.mass * o.vy;
    const orbital = o.mass * (o.x * o.vy - o.y * o.vx);
    angularMomentum += orbital + spin;
    momentumScale += o.mass * Math.hypot(o.vx, o.vy);
    angularScale += Math.abs(orbital) + Math.abs(spin);
  };
  for (const p of particles) if (isMovableParticle(p)) add(p, 0);
  for (const b of bodies) {
    if (!isMovableBody(b)) continue;
    const spin = computeBodyInertia(b.shape, b.mass) * b.omega;
    add(b, spin);
    rotational += 0.5 * spin * b.omega;
  }
  kinetic += rotational;

  let potential = 0;
  let elastic = 0;
  let internal = 0;
  let bodyHeat = 0;
  for (const law of FORCE_LAWS) {
    if (!law.potential || !law.isActive(ctx)) continue;
    const v = law.potential(ctx);
    potential += v;
    if (law.isElastic) elastic += v;
    if (law.thermal === 'gas') internal += v;
    if (law.thermal === 'body') bodyHeat += v;
  }

  return {
    kinetic,
    rotational,
    potential,
    elastic,
    internal,
    bodyHeat,
    energy: kinetic + potential,
    momentumX,
    momentumY,
    angularMomentum,
    momentumScale,
    angularScale,
  };
}
