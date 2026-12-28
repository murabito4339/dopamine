import { getParticlePhysicalRadius, resolveAllCollisions } from './collision';
import { buildPointConstraints, solvePointConstraint } from './constraints';
import { accumulateForces, ForceBuffer } from './forces';
import { EntityIndex } from './links';
import { computeBodyInertia } from './rigidBodyUtils';
import type { Particle, TrailPoint, Vec2, WorldState } from './types';

const CONSTRAINT_ITERATIONS = 6;
const HINGE_ITERATIONS = 8;
const RESTING_VELOCITY_THRESHOLD = 0.22;

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 1e-12) {
    const d = Math.hypot(px - x1, py - y1);
    return {
      qx: x1,
      qy: y1,
      t: 0,
      dist: d,
      nx: d > 1e-9 ? (px - x1) / d : 0,
      ny: d > 1e-9 ? (py - y1) / d : 1,
    };
  }

  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const qx = x1 + t * dx;
  const qy = y1 + t * dy;
  const vx = px - qx;
  const vy = py - qy;
  const dist = Math.hypot(vx, vy);

  if (dist > 1e-9) {
    return { qx, qy, t, dist, nx: vx / dist, ny: vy / dist };
  }

  const len = Math.sqrt(lenSq);
  return { qx, qy, t, dist: 0, nx: -dy / len, ny: dx / len };
}

function getSegmentUnitTangent(points: Vec2[], idx: number): Vec2 {
  const a = points[idx];
  const b = points[idx + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-12) return { x: 1, y: 0 };
  return { x: dx / len, y: dy / len };
}

function getSmoothCurveTangent(points: Vec2[], segIdx: number, segT: number): Vec2 {
  const tCur = getSegmentUnitTangent(points, segIdx);
  if (segT < 0.5 && segIdx > 0) {
    const tPrev = getSegmentUnitTangent(points, segIdx - 1);
    const w = 0.5 + segT;
    const tx = tPrev.x * (1 - w) + tCur.x * w;
    const ty = tPrev.y * (1 - w) + tCur.y * w;
    const len = Math.hypot(tx, ty);
    if (len > 1e-9) return { x: tx / len, y: ty / len };
  } else if (segT > 0.5 && segIdx < points.length - 2) {
    const tNext = getSegmentUnitTangent(points, segIdx + 1);
    const w = segT - 0.5;
    const tx = tCur.x * (1 - w) + tNext.x * w;
    const ty = tCur.y * (1 - w) + tNext.y * w;
    const len = Math.hypot(tx, ty);
    if (len > 1e-9) return { x: tx / len, y: ty / len };
  }
  return tCur;
}

function resolveSurfaceCollision(
  p: Particle,
  radius: number,
  qx: number,
  qy: number,
  dist: number,
  nx: number,
  ny: number,
  restitution: number,
  friction: number
): void {
  if (dist >= radius) return;

  p.x = qx + nx * radius;
  p.y = qy + ny * radius;

  const vn = p.vx * nx + p.vy * ny;
  if (vn >= 0) return;

  const tx = -ny;
  const ty = nx;
  const vt = p.vx * tx + p.vy * ty;

  const e = Math.abs(vn) < RESTING_VELOCITY_THRESHOLD ? 0 : restitution;
  const newVn = -e * vn;

  const normalImpulse = (1 + e) * (-vn);
  const maxFrictionImpulse = friction * normalImpulse;
  const newVt =
    Math.abs(vt) <= maxFrictionImpulse
      ? 0
      : vt - Math.sign(vt) * maxFrictionImpulse;

  p.vx = newVn * nx + newVt * tx;
  p.vy = newVn * ny + newVt * ty;
}

function resolveRailConstraint(
  p: Particle,
  pRadius: number,
  points: Vec2[],
  friction: number
): void {
  if (points.length < 2) return;

  let bestIdx = 0;
  let bestHit = closestPointOnSegment(
    p.x,
    p.y,
    points[0].x,
    points[0].y,
    points[1].x,
    points[1].y
  );

  for (let i = 1; i < points.length - 1; i++) {
    const ptA = points[i];
    const ptB = points[i + 1];
    const hit = closestPointOnSegment(p.x, p.y, ptA.x, ptA.y, ptB.x, ptB.y);
    if (hit.dist < bestHit.dist) {
      bestHit = hit;
      bestIdx = i;
    }
  }

  const captureDist = Math.max(pRadius * 1.8, 0.12);
  if (bestHit.dist > captureDist) return;

  // レール両端の外側へ飛び出した場合は拘束を解除
  if (bestIdx === 0 && bestHit.t <= 0.0001) {
    const tStart = getSegmentUnitTangent(points, 0);
    const along = (p.x - points[0].x) * tStart.x + (p.y - points[0].y) * tStart.y;
    if (along < -pRadius * 0.25) return;
  }
  const lastSeg = points.length - 2;
  if (bestIdx === lastSeg && bestHit.t >= 0.9999) {
    const tEnd = getSegmentUnitTangent(points, lastSeg);
    const lastPt = points[points.length - 1];
    const along = (p.x - lastPt.x) * tEnd.x + (p.y - lastPt.y) * tEnd.y;
    if (along > pRadius * 0.25) return;
  }

  // ビーズ中心をレール上へ拘束し、速度を滑らかな接線方向へ射影
  p.x = bestHit.qx;
  p.y = bestHit.qy;

  const tangent = getSmoothCurveTangent(points, bestIdx, bestHit.t);
  const nx = -tangent.y;
  const ny = tangent.x;

  const vt = p.vx * tangent.x + p.vy * tangent.y;
  const vn = p.vx * nx + p.vy * ny;

  const maxFrictionImpulse = friction * Math.abs(vn);
  const newVt =
    Math.abs(vt) <= maxFrictionImpulse
      ? 0
      : vt - Math.sign(vt) * maxFrictionImpulse;

  p.vx = newVt * tangent.x;
  p.vy = newVt * tangent.y;
}

/**
 * 力積による速度変化。速度に垂直な力 (gyration) があるときは、
 * 半分加速 → 速度を回転 → 半分加速 の順に行い、回転で速さが変わらないようにする（Boris 法）。
 */
function kickVelocity(
  target: { vx: number; vy: number },
  dvx: number,
  dvy: number,
  gyration: number,
  dt: number
): void {
  if (gyration === 0) {
    target.vx += dvx;
    target.vy += dvy;
    return;
  }
  const cos = Math.cos(gyration * dt);
  const sin = Math.sin(gyration * dt);
  const vx = target.vx + dvx / 2;
  const vy = target.vy + dvy / 2;
  target.vx = vx * cos + vy * sin + dvx / 2;
  target.vy = -vx * sin + vy * cos + dvy / 2;
}

export function stepPhysics(world: WorldState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 1 / 30);
  if (dt <= 0) return;

  const { particles, bodies, hinges, walls, curves, settings } = world;
  const substeps = Math.max(1, Math.floor(settings.substeps));
  const subDt = dt / substeps;

  const entities = new EntityIndex(world);
  const forces = new ForceBuffer(particles.length, bodies.length);
  const constraints = buildPointConstraints(world, entities);
  const invInertias = bodies.map((b) =>
    b.motionType === 'dynamic' && b.mass > 0 ? 1 / computeBodyInertia(b.shape, b.mass) : 0
  );

  // 拘束を解く前の位置（拘束による速度変化の計算用）
  const predParticles = new Float64Array(particles.length * 2);
  const predBodies = new Float64Array(bodies.length * 3);
  const motorImpulses = new Float64Array(hinges.length);

  for (let step = 0; step < substeps; step++) {
    const simTime = world.time + step * subDt;

    // 1. 固定要素と、動きが決まっている剛体の速度
    for (const p of particles) {
      if (!p.isFixed) continue;
      p.vx = 0;
      p.vy = 0;
    }
    for (const b of bodies) {
      if (b.motionType === 'static') {
        b.vx = 0;
        b.vy = 0;
        b.omega = 0;
      } else if (b.motionType === 'kinematic') {
        const wOsc = 2 * Math.PI * b.kinematic.freq;
        b.vx = b.kinematic.vx + b.kinematic.ampX * wOsc * Math.cos(wOsc * simTime);
        b.vy = b.kinematic.vy + b.kinematic.ampY * wOsc * Math.cos(wOsc * simTime);
        b.omega = b.kinematic.omega;
      }
    }

    // 2. すべての力を合計 (forces/ の FORCE_LAWS)
    accumulateForces({ world, entities, time: simTime }, forces);

    // 3. Symplectic Euler: 速度を更新してから位置を更新
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.isFixed) {
        const invMass = p.mass > 0 ? 1 / p.mass : 0;
        kickVelocity(
          p,
          forces.particleFx[i] * invMass * subDt,
          forces.particleFy[i] * invMass * subDt,
          forces.particleGyration[i],
          subDt
        );
        p.x += p.vx * subDt;
        p.y += p.vy * subDt;
      }
      predParticles[i * 2] = p.x;
      predParticles[i * 2 + 1] = p.y;
    }
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.motionType === 'dynamic' && b.mass > 0) {
        kickVelocity(
          b,
          (forces.bodyFx[i] / b.mass) * subDt,
          (forces.bodyFy[i] / b.mass) * subDt,
          forces.bodyGyration[i],
          subDt
        );
        b.omega += forces.bodyTorque[i] * invInertias[i] * subDt;
      }
      if (b.motionType !== 'static') {
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;
      }
      predBodies[i * 3] = b.x;
      predBodies[i * 3 + 1] = b.y;
      predBodies[i * 3 + 2] = b.angle;
    }

    // 4. 棒・紐・滑車の拘束 (constraints.ts)
    if (constraints.length > 0) {
      for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
        for (const c of constraints) solvePointConstraint(c);
      }
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.isFixed) continue;
        p.vx += (p.x - predParticles[i * 2]) / subDt;
        p.vy += (p.y - predParticles[i * 2 + 1]) / subDt;
      }
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.motionType !== 'dynamic') continue;
        b.vx += (b.x - predBodies[i * 3]) / subDt;
        b.vy += (b.y - predBodies[i * 3 + 1]) / subDt;
        b.omega += (b.angle - predBodies[i * 3 + 2]) / subDt;
      }
    }

    // 5. 衝突解決（質点・剛体どうし、剛体と壁・曲線台）
    resolveAllCollisions(world);

    // 6. 回転ジョイント＋モーター
    if (hinges.length > 0) {
      motorImpulses.fill(0);

      for (let iter = 0; iter < HINGE_ITERATIONS; iter++) {
        for (let hi = 0; hi < hinges.length; hi++) {
          const h = hinges[hi];
          const bA = entities.body(h.bodyAId);
          if (!bA) continue;
          const bB = h.bodyBId ? entities.body(h.bodyBId) : null;
          if (h.bodyBId && !bB) continue;

          const dynA = bA.motionType === 'dynamic' && bA.mass > 0;
          const dynB = bB !== null && bB.motionType === 'dynamic' && bB.mass > 0;
          const invMA = dynA ? 1 / bA.mass : 0;
          const invMB = dynB && bB ? 1 / bB.mass : 0;
          const invIA = dynA ? 1 / computeBodyInertia(bA.shape, bA.mass) : 0;
          const invIB = dynB && bB ? 1 / computeBodyInertia(bB.shape, bB.mass) : 0;
          if (invMA === 0 && invMB === 0 && invIA === 0 && invIB === 0) continue;

          if (h.motorEnabled) {
            const kRot = invIA + invIB;
            if (kRot > 0) {
              const relOmega = bB ? bB.omega - bA.omega : bA.omega;
              const dLambda = (h.motorSpeed - relOmega) / kRot;
              const maxImp = Math.max(0, h.maxMotorTorque) * subDt;
              const prevImp = motorImpulses[hi];
              const nextImp = Math.max(-maxImp, Math.min(maxImp, prevImp + dLambda));
              const applied = nextImp - prevImp;
              motorImpulses[hi] = nextImp;

              if (bB) {
                bA.omega -= applied * invIA;
                bB.omega += applied * invIB;
              } else {
                bA.omega += applied * invIA;
              }
            }
          }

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
          const biasX = (0.28 / subDt) * errX;
          const biasY = (0.28 / subDt) * errY;

          const cDotX = vBx - vAx + biasX;
          const cDotY = vBy - vAy + biasY;

          const k00 = invMA + invMB + invIA * rAy * rAy + invIB * rBy * rBy;
          const k01 = -invIA * rAx * rAy - invIB * rBx * rBy;
          const k11 = invMA + invMB + invIA * rAx * rAx + invIB * rBx * rBx;
          const det = k00 * k11 - k01 * k01;

          if (Math.abs(det) > 1e-12) {
            const jx = -(k11 * cDotX - k01 * cDotY) / det;
            const jy = -(-k01 * cDotX + k00 * cDotY) / det;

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
      }
    }

    // 7. 質点と壁・有名曲線台（片面接触）、レール拘束（両側ビーズ拘束）
    if (walls.length > 0 || curves.length > 0) {
      for (const p of particles) {
        if (p.isFixed) continue;
        const pRadius = getParticlePhysicalRadius(p);

        for (const w of walls) {
          const hit = closestPointOnSegment(p.x, p.y, w.x1, w.y1, w.x2, w.y2);
          if (hit.dist < pRadius) {
            resolveSurfaceCollision(
              p,
              pRadius,
              hit.qx,
              hit.qy,
              hit.dist,
              hit.nx,
              hit.ny,
              w.restitution,
              w.friction
            );
          }
        }

        for (const c of curves) {
          if (c.points.length < 2) continue;

          if (c.mode === 'rail') {
            resolveRailConstraint(p, pRadius, c.points, c.friction);
            continue;
          }

          let bestHit: ReturnType<typeof closestPointOnSegment> | null = null;
          for (let i = 0; i < c.points.length - 1; i++) {
            const ptA = c.points[i];
            const ptB = c.points[i + 1];
            const hit = closestPointOnSegment(p.x, p.y, ptA.x, ptA.y, ptB.x, ptB.y);
            if (!bestHit || hit.dist < bestHit.dist) bestHit = hit;
          }
          if (bestHit && bestHit.dist < pRadius) {
            resolveSurfaceCollision(
              p,
              pRadius,
              bestHit.qx,
              bestHit.qy,
              bestHit.dist,
              bestHit.nx,
              bestHit.ny,
              c.restitution,
              c.friction
            );
          }
        }
      }
    }
  }

  world.time += dt;
  const isRotating = settings.frame.kind === 'rotating';
  if (isRotating) world.frameAngle = (world.frameAngle ?? 0) + settings.frame.omega * dt;
  const trailPoint = ({ x, y }: Vec2): TrailPoint =>
    isRotating ? { x, y, a: world.frameAngle } : { x, y };

  // 8. 軌跡の記録
  if (settings.maxTrailLength > 0) {
    for (const p of particles) {
      if (p.isFixed) continue;
      p.trail.push(trailPoint(p));
      if (p.trail.length > settings.maxTrailLength) p.trail.shift();
    }
    for (const b of bodies) {
      if (b.motionType === 'static') continue;
      b.trail.push(trailPoint(b));
      if (b.trail.length > settings.maxTrailLength) b.trail.shift();
    }
  }
}