import { getParticlePhysicalRadius, resolveAllCollisions } from './collision';
import { computeBodyInertia } from './rigidBodyUtils';
import type { Particle, RigidBody, Thruster, Vec2, WorldState } from './types';

const CONSTRAINT_ITERATIONS = 6;
const HINGE_ITERATIONS = 8;
const SOFTENING_SQ = 1e-4;
const RESTING_VELOCITY_THRESHOLD = 0.22;

function wrapAngle(rad: number): number {
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

export function getEffectiveThrusterForce(th: Thruster, simTime: number): number {
  switch (th.mode) {
    case 'constant':
      return th.force;
    case 'oscillating':
      return th.force + th.oscAmplitude * Math.sin(2 * Math.PI * th.oscFreq * simTime);
    case 'manual':
      return th.manualActive ? th.force : 0;
  }
}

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

export function stepPhysics(world: WorldState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 1 / 30);
  if (dt <= 0) return;

  const {
    particles,
    bodies,
    springs,
    rods,
    ropes,
    pulleys,
    torsionSprings,
    hinges,
    thrusters,
    walls,
    curves,
    settings,
  } = world;
  const substeps = Math.max(1, Math.floor(settings.substeps));
  const subDt = dt / substeps;

  const particleMap = new Map<string, Particle>();
  const indexMap = new Map<string, number>();
  particles.forEach((p, idx) => {
    particleMap.set(p.id, p);
    indexMap.set(p.id, idx);
  });

  const bodyMap = new Map<string, RigidBody>();
  for (const b of bodies) {
    bodyMap.set(b.id, b);
  }

  const fx = new Float64Array(particles.length);
  const fy = new Float64Array(particles.length);
  const predX = new Float64Array(particles.length);
  const predY = new Float64Array(particles.length);
  const motorImpulses = new Float64Array(hinges.length);

  for (let step = 0; step < substeps; step++) {
    const simTime = world.time + step * subDt;
    fx.fill(0);
    fy.fill(0);

    // 1. 質点への一様重力 & 空気抵抗
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.isFixed) continue;

      if (settings.gravityEnabled) {
        fy[i] -= p.mass * settings.gravityY;
      }
      if (settings.airDrag > 0) {
        fx[i] -= settings.airDrag * p.vx;
        fy[i] -= settings.airDrag * p.vy;
      }
    }

    // 2. 万有引力
    if (settings.universalGravitationEnabled && settings.G !== 0) {
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy + SOFTENING_SQ;
          const dist = Math.sqrt(distSq);
          const forceMag = (settings.G * a.mass * b.mass) / distSq;
          const dirX = dx / dist;
          const dirY = dy / dist;

          if (!a.isFixed) {
            fx[i] += forceMag * dirX;
            fy[i] += forceMag * dirY;
          }
          if (!b.isFixed) {
            fx[j] -= forceMag * dirX;
            fy[j] -= forceMag * dirY;
          }
        }
      }
    }

    // 3. バネ・ダンパー力
    for (const s of springs) {
      const idxA = indexMap.get(s.aId);
      const idxB = indexMap.get(s.bId);
      if (idxA === undefined || idxB === undefined) continue;

      const a = particles[idxA];
      const b = particles[idxB];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-9) continue;

      const nx = dx / dist;
      const ny = dy / dist;

      const springForce = s.k * (dist - s.restLength);
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const dampingForce = s.damping * (relVx * nx + relVy * ny);
      const totalForce = springForce + dampingForce;

      if (!a.isFixed) {
        fx[idxA] += totalForce * nx;
        fy[idxA] += totalForce * ny;
      }
      if (!b.isFixed) {
        fx[idxB] -= totalForce * nx;
        fy[idxB] -= totalForce * ny;
      }
    }

    // 3.5. ねじりばね（3質点間の角度バネ）
    for (const ts of torsionSprings) {
      const idxA = indexMap.get(ts.aId);
      const idxC = indexMap.get(ts.centerId);
      const idxB = indexMap.get(ts.bId);
      if (idxA === undefined || idxC === undefined || idxB === undefined) continue;

      const a = particles[idxA];
      const c = particles[idxC];
      const b = particles[idxB];

      const ux = a.x - c.x;
      const uy = a.y - c.y;
      const vx = b.x - c.x;
      const vy = b.y - c.y;
      const lenU = Math.hypot(ux, uy);
      const lenV = Math.hypot(vx, vy);
      if (lenU < 1e-4 || lenV < 1e-4) continue;

      const theta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      const dTheta = wrapAngle(theta - ts.restAngle);

      const omegaCA = (ux * (a.vy - c.vy) - uy * (a.vx - c.vx)) / (lenU * lenU);
      const omegaCB = (vx * (b.vy - c.vy) - vy * (b.vx - c.vx)) / (lenV * lenV);
      const dOmega = omegaCB - omegaCA;

      const torque = -ts.k * dTheta - ts.damping * dOmega;
      const effLenU = Math.max(lenU, 0.05);
      const effLenV = Math.max(lenV, 0.05);

      const fAx = -(torque / effLenU) * (-uy / lenU);
      const fAy = -(torque / effLenU) * (ux / lenU);
      const fBx = (torque / effLenV) * (-vy / lenV);
      const fBy = (torque / effLenV) * (vx / lenV);

      if (!a.isFixed) {
        fx[idxA] += fAx;
        fy[idxA] += fAy;
      }
      if (!b.isFixed) {
        fx[idxB] += fBx;
        fy[idxB] += fBy;
      }
      if (!c.isFixed) {
        fx[idxC] -= fAx + fBx;
        fy[idxC] -= fAy + fBy;
      }
    }

    // 3.6. 質点スラスター推力
    for (const th of thrusters) {
      if (th.targetKind !== 'particle') continue;
      const idx = indexMap.get(th.targetId);
      if (idx === undefined || particles[idx].isFixed) continue;

      const fMag = getEffectiveThrusterForce(th, simTime);
      if (fMag === 0) continue;

      fx[idx] += fMag * Math.cos(th.localAngle);
      fy[idx] += fMag * Math.sin(th.localAngle);
    }

    // 4. 質点の Symplectic Euler 更新
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.isFixed) {
        p.vx = 0;
        p.vy = 0;
        predX[i] = p.x;
        predY[i] = p.y;
        continue;
      }

      const invMass = p.mass > 0 ? 1 / p.mass : 0;
      p.vx += fx[i] * invMass * subDt;
      p.vy += fy[i] * invMass * subDt;
      p.x += p.vx * subDt;
      p.y += p.vy * subDt;

      predX[i] = p.x;
      predY[i] = p.y;
    }

    // 5. 剛体の速度更新
    for (const b of bodies) {
      if (b.motionType === 'static') {
        b.vx = 0;
        b.vy = 0;
        b.omega = 0;
        continue;
      }

      if (b.motionType === 'kinematic') {
        const wOsc = 2 * Math.PI * b.kinematic.freq;
        const oscVx = b.kinematic.ampX * wOsc * Math.cos(wOsc * simTime);
        const oscVy = b.kinematic.ampY * wOsc * Math.cos(wOsc * simTime);
        b.vx = b.kinematic.vx + oscVx;
        b.vy = b.kinematic.vy + oscVy;
        b.omega = b.kinematic.omega;
        continue;
      }

      if (settings.gravityEnabled) {
        b.vy -= settings.gravityY * subDt;
      }
      if (settings.airDrag > 0) {
        const invM = b.mass > 0 ? 1 / b.mass : 0;
        b.vx -= settings.airDrag * b.vx * invM * subDt;
        b.vy -= settings.airDrag * b.vy * invM * subDt;
        b.omega -= settings.airDrag * 0.2 * b.omega * subDt;
      }
    }

    for (const th of thrusters) {
      if (th.targetKind !== 'body') continue;
      const b = bodyMap.get(th.targetId);
      if (!b || b.motionType !== 'dynamic' || b.mass <= 0) continue;

      const fMag = getEffectiveThrusterForce(th, simTime);
      if (fMag === 0) continue;

      const cosA = Math.cos(b.angle);
      const sinA = Math.sin(b.angle);
      const rx = th.localOffset.x * cosA - th.localOffset.y * sinA;
      const ry = th.localOffset.x * sinA + th.localOffset.y * cosA;
      const worldAngle = b.angle + th.localAngle;
      const fxTh = fMag * Math.cos(worldAngle);
      const fyTh = fMag * Math.sin(worldAngle);

      const invM = 1 / b.mass;
      const invI = 1 / computeBodyInertia(b.shape, b.mass);
      b.vx += fxTh * invM * subDt;
      b.vy += fyTh * invM * subDt;
      b.omega += (rx * fyTh - ry * fxTh) * invI * subDt;
    }

    for (const h of hinges) {
      if (!h.springEnabled) continue;
      const bA = bodyMap.get(h.bodyAId);
      if (!bA) continue;
      const bB = h.bodyBId ? bodyMap.get(h.bodyBId) ?? null : null;
      if (h.bodyBId && !bB) continue;

      const invIA =
        bA.motionType === 'dynamic' && bA.mass > 0
          ? 1 / computeBodyInertia(bA.shape, bA.mass)
          : 0;
      const invIB =
        bB && bB.motionType === 'dynamic' && bB.mass > 0
          ? 1 / computeBodyInertia(bB.shape, bB.mass)
          : 0;
      if (invIA === 0 && invIB === 0) continue;

      if (bB) {
        const dTheta = wrapAngle(bB.angle - bA.angle - h.restAngle);
        const dOmega = bB.omega - bA.omega;
        const tau = -h.springK * dTheta - h.springDamping * dOmega;
        bA.omega -= tau * invIA * subDt;
        bB.omega += tau * invIB * subDt;
      } else {
        const dTheta = wrapAngle(bA.angle - h.restAngle);
        const tau = -h.springK * dTheta - h.springDamping * bA.omega;
        bA.omega += tau * invIA * subDt;
      }
    }

    for (const b of bodies) {
      if (b.motionType === 'static') continue;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.angle += b.omega * subDt;
    }

    // 6. 距離・滑車拘束
    if (rods.length > 0 || ropes.length > 0 || pulleys.length > 0) {
      for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
        for (const rod of rods) {
          const a = particleMap.get(rod.aId);
          const b = particleMap.get(rod.bId);
          if (!a || !b) continue;

          const wA = a.isFixed || a.mass <= 0 ? 0 : 1 / a.mass;
          const wB = b.isFixed || b.mass <= 0 ? 0 : 1 / b.mass;
          const wSum = wA + wB;
          if (wSum === 0) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 1e-9) continue;

          const corr = (dist - rod.length) / dist;
          if (wA > 0) {
            const ratioA = wA / wSum;
            a.x += ratioA * dx * corr;
            a.y += ratioA * dy * corr;
          }
          if (wB > 0) {
            const ratioB = wB / wSum;
            b.x -= ratioB * dx * corr;
            b.y -= ratioB * dy * corr;
          }
        }

        for (const rope of ropes) {
          const a = particleMap.get(rope.aId);
          const b = particleMap.get(rope.bId);
          if (!a || !b) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= rope.length || dist < 1e-9) continue;

          const wA = a.isFixed || a.mass <= 0 ? 0 : 1 / a.mass;
          const wB = b.isFixed || b.mass <= 0 ? 0 : 1 / b.mass;
          const wSum = wA + wB;
          if (wSum === 0) continue;

          const corr = (dist - rope.length) / dist;
          if (wA > 0) {
            const ratioA = wA / wSum;
            a.x += ratioA * dx * corr;
            a.y += ratioA * dy * corr;
          }
          if (wB > 0) {
            const ratioB = wB / wSum;
            b.x -= ratioB * dx * corr;
            b.y -= ratioB * dy * corr;
          }
        }

        for (const pulley of pulleys) {
          const p = particleMap.get(pulley.pulleyId);
          const a = particleMap.get(pulley.aId);
          const b = particleMap.get(pulley.bId);
          if (!p || !a || !b) continue;

          const dAx = a.x - p.x;
          const dAy = a.y - p.y;
          const dBx = b.x - p.x;
          const dBy = b.y - p.y;
          const distA = Math.hypot(dAx, dAy);
          const distB = Math.hypot(dBx, dBy);
          const total = distA + distB;
          if (total <= pulley.length || distA < 1e-9 || distB < 1e-9) continue;

          const uAx = dAx / distA;
          const uAy = dAy / distA;
          const uBx = dBx / distB;
          const uBy = dBy / distB;
          const gPx = -(uAx + uBx);
          const gPy = -(uAy + uBy);

          const wA = a.isFixed || a.mass <= 0 ? 0 : 1 / a.mass;
          const wB = b.isFixed || b.mass <= 0 ? 0 : 1 / b.mass;
          const wP = p.isFixed || p.mass <= 0 ? 0 : 1 / p.mass;
          const denom = wA + wB + wP * (gPx * gPx + gPy * gPy);
          if (denom < 1e-12) continue;

          const lambda = -(total - pulley.length) / denom;
          if (wA > 0) {
            a.x += lambda * wA * uAx;
            a.y += lambda * wA * uAy;
          }
          if (wB > 0) {
            b.x += lambda * wB * uBx;
            b.y += lambda * wB * uBy;
          }
          if (wP > 0) {
            p.x += lambda * wP * gPx;
            p.y += lambda * wP * gPy;
          }
        }
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.isFixed) continue;
        p.vx += (p.x - predX[i]) / subDt;
        p.vy += (p.y - predY[i]) / subDt;
      }
    }

    // 7. 衝突解決
    resolveAllCollisions(world);

    // 8. 回転ジョイント＋モーター
    if (hinges.length > 0) {
      motorImpulses.fill(0);

      for (let iter = 0; iter < HINGE_ITERATIONS; iter++) {
        for (let hi = 0; hi < hinges.length; hi++) {
          const h = hinges[hi];
          const bA = bodyMap.get(h.bodyAId);
          if (!bA) continue;
          const bB = h.bodyBId ? bodyMap.get(h.bodyBId) ?? null : null;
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

    // 9. 壁・有名曲線台（片面接触） & レール拘束（両側ビーズ拘束）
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

  // 10. 軌跡の記録
  if (settings.maxTrailLength > 0) {
    for (const p of particles) {
      if (p.isFixed) continue;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > settings.maxTrailLength) p.trail.shift();
    }
    for (const b of bodies) {
      if (b.motionType === 'static') continue;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > settings.maxTrailLength) b.trail.shift();
    }
  }
}