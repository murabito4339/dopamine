import { breakOverloadedLinks } from './breakage';
import { getParticlePhysicalRadius, resolveAllCollisions } from './collision';
import { allSliders, cylinderWalls } from './cylinders';
import { buildPointConstraints, preparePointConstraint, solvePointConstraint } from './constraints';
import { accumulateCoupledForces, accumulateForces, ForceBuffer } from './forces';
import { JointSolver } from './joints';
import { EntityIndex } from './links';
import { hasMolecularForce, molecularSubsteps } from './molecules';
import { CONTACT, JOINT, type ForceProbe } from './probe';
import { computeBodyInertia } from './rigidBodyUtils';
import { createSubsystems } from './subsystems';
import type { Particle, TrailPoint, Vec2, WorldState } from './types';

/** 位置の拘束は、ずれがこれより小さくなるまで繰り返す (m)。途中でやめるとエネルギーがずれる */
const CONSTRAINT_TOLERANCE = 1e-9;
const MAX_CONSTRAINT_ITERATIONS = 30;
/** 1 フレームで進める時間の上限 (s)。タブを切り替えて戻ったときの暴走を防ぐ */
export const MAX_FRAME_SECONDS = 1 / 30;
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
  // 端で外へ向かうときは、端が止める
  const isStoppedByEnd =
    (bestIdx === 0 && bestHit.t <= 0.0001 && vt < 0) ||
    (bestIdx === lastSeg && bestHit.t >= 0.9999 && vt > 0);
  const newVt =
    isStoppedByEnd || Math.abs(vt) <= maxFrictionImpulse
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

/** ワールドを 1 フレーム進める。probe を渡すと、力と保存量の変化を測る（動きは変わらない） */
export function stepPhysics(world: WorldState, rawDt: number, probe?: ForceProbe): void {
  const dt = Math.min(Math.max(rawDt, 0), MAX_FRAME_SECONDS);
  if (dt <= 0) return;

  const { particles, bodies, walls, curves, settings } = world;
  const substeps = Math.max(1, Math.floor(settings.substeps), molecularSubsteps(world, dt));
  const subDt = dt / substeps;

  const entities = new EntityIndex(world);
  const forces = new ForceBuffer(particles.length, bodies.length);
  const constraints = buildPointConstraints(world, entities);
  const invInertias = bodies.map((b) =>
    b.motionType === 'dynamic' && b.mass > 0 ? 1 / computeBodyInertia(b.shape, b.mass) : 0
  );

  const joints = new JointSolver(world, entities, invInertias);
  const rotationLocks = allSliders(world).flatMap(({ lockRotation, targetLocal, targetId, restAngle }) => {
    const body = lockRotation && targetLocal ? entities.body(targetId) : null;
    return body?.motionType === 'dynamic' ? [{ body, restAngle }] : [];
  });

  // 回路・気体など、独自の状態を持つもの
  const subsystems = createSubsystems(world, entities, invInertias, subDt);

  const isMolecular = hasMolecularForce(world);
  const contactLog = subsystems.find((s) => s.contactLog)?.contactLog;

  // 拘束を解く前の位置（拘束による速度変化の計算用）
  const predParticles = new Float64Array(particles.length * 2);
  const predBodies = new Float64Array(bodies.length * 3);

  probe?.begin({ world, entities, time: world.time }, constraints, dt, subDt);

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
    const ctx = { world, entities, time: simTime, dt: subDt };
    accumulateForces(ctx, forces);
    // 電流などは、ほかの力による速度の変化も見込んで決める
    for (const s of subsystems) s.beforeKick?.(forces, simTime);
    accumulateCoupledForces(ctx, forces);
    probe?.beginSubstep();
    probe?.measureLaws(ctx);

    for (const c of constraints) preparePointConstraint(c);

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

    probe?.captureKick();

    // 4. 棒・紐・滑車・スライダーの拘束 (constraints.ts)
    if (constraints.length > 0) {
      for (let iter = 0; iter < MAX_CONSTRAINT_ITERATIONS; iter++) {
        let error = 0;
        for (const c of constraints) error = Math.max(error, solvePointConstraint(c));
        for (const { body, restAngle } of rotationLocks) body.angle = restAngle;
        if (error < CONSTRAINT_TOLERANCE) break;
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
      probe?.captureConstraints();
    }

    // 分子間力は強いので、同じ区切りで測ると、壁や衝突の仕事に混ざってしまう
    if (isMolecular) {
      probe?.endSubstep();
      probe?.beginSubstep();
    }

    for (const s of subsystems) s.afterMove?.(simTime);

    // 5. 衝突解決（質点・剛体どうし、剛体と壁・曲線台）
    const solidWalls =
      bodies.length > 0
        ? [...walls, ...subsystems.flatMap((s) => s.solidWalls?.() ?? [])]
        : walls;
    resolveAllCollisions(world, solidWalls, contactLog);
    probe?.captureVelocityChange(CONTACT);

    // 6. 回転ジョイント・スライダー・歯車 (joints.ts)
    joints.solve(subDt);
    probe?.captureVelocityChange(JOINT);

    // 7. 質点と壁・有名曲線台（片面接触）、レール拘束（両側ビーズ拘束）
    const particleWalls = world.cylinders.length > 0 ? [...walls, ...cylinderWalls(world)] : walls;
    if (particleWalls.length > 0 || curves.length > 0) {
      for (const p of particles) {
        if (p.isFixed) continue;
        const pRadius = getParticlePhysicalRadius(p);

        for (const w of particleWalls) {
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
      probe?.captureVelocityChange(CONTACT);
    }

    // 8. 気体の箱の壁など。粒子どうしの衝突と仕事が混ざらないよう、分けて測る
    for (const { pushObjects } of subsystems) {
      if (!pushObjects) continue;
      probe?.endSubstep();
      probe?.beginSubstep();
      pushObjects.apply(probe);
      probe?.captureVelocityChange(pushObjects.cause);
    }
    // 分子間力の後半分の加速を、壁の仕事に混ぜないよう、測り終えてから呼ぶ
    probe?.endSubstep();
    for (const s of subsystems) s.finish?.(simTime);
  }

  const endCtx = { world, entities, time: world.time + dt };
  probe?.endMotion(endCtx);
  breakOverloadedLinks(world, entities, constraints, joints, dt, subDt);
  probe?.end(endCtx);
  probe?.addEnergyFlows(subsystems.flatMap((s) => s.energyFlows?.() ?? []));

  world.time += dt;
  const isRotating = settings.frame.kind === 'rotating';
  if (isRotating) world.frameAngle = (world.frameAngle ?? 0) + settings.frame.omega * dt;
  const trailPoint = ({ x, y }: Vec2): TrailPoint =>
    isRotating ? { x, y, a: world.frameAngle } : { x, y };

  // 9. 軌跡の記録
  if (settings.maxTrailLength > 0) {
    for (const p of particles) {
      if (p.isFixed || p.gasBoxId) continue;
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