import { getParticlePhysicalRadius } from './collision';
import { computeBodyInertia } from './rigidBodyUtils';
import { getEffectiveThrusterForce } from './solver';
import type { Particle, RigidBody, Vec2, WallCurve, WorldState } from './types';

export interface EquationEntry {
  id: string;
  kind: 'particle' | 'body';
  label: string;
  color: string;
  latex: string;
}

export interface WorldAnalysis {
  kineticEnergy: number;
  rotationalEnergy: number;
  potentialEnergy: number;
  elasticEnergy: number;
  totalEnergy: number;
  hasNonConservativeForces: boolean;
  equations: EquationEntry[];
}

const SOFTENING_SQ = 1e-4;

function formatNum(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function wrapAngle(rad: number): number {
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

function distToSegment(
  px: number,
  py: number,
  a: Vec2,
  b: Vec2
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(px - a.x, py - a.y);
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lenSq));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function isParticleOnRail(p: Particle, curves: WallCurve[]): boolean {
  const captureDist = Math.max(getParticlePhysicalRadius(p) * 1.8, 0.12);
  for (const c of curves) {
    if (c.mode !== 'rail' || c.points.length < 2) continue;
    for (let i = 0; i < c.points.length - 1; i++) {
      if (distToSegment(p.x, p.y, c.points[i], c.points[i + 1]) <= captureDist) {
        return true;
      }
    }
  }
  return false;
}

export function analyzeWorld(world: WorldState): WorldAnalysis {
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

  const particleMap = new Map<string, Particle>();
  for (const p of particles) {
    particleMap.set(p.id, p);
  }
  const bodyMap = new Map<string, RigidBody>();
  for (const b of bodies) {
    bodyMap.set(b.id, b);
  }

  let kineticEnergy = 0;
  let rotationalEnergy = 0;
  let potentialEnergy = 0;
  let elasticEnergy = 0;

  // 1. 質点の運動エネルギー & 重力ポテンシャル
  for (const p of particles) {
    if (!p.isFixed) {
      const vSq = p.vx * p.vx + p.vy * p.vy;
      kineticEnergy += 0.5 * p.mass * vSq;
    }
    if (settings.gravityEnabled) {
      potentialEnergy += p.mass * settings.gravityY * p.y;
    }
  }

  // 2. 剛体の並進・回転運動エネルギー & 重力ポテンシャル
  for (const b of bodies) {
    if (b.motionType === 'dynamic') {
      const vSq = b.vx * b.vx + b.vy * b.vy;
      const inertia = computeBodyInertia(b.shape, b.mass);
      const rotK = 0.5 * inertia * b.omega * b.omega;
      kineticEnergy += 0.5 * b.mass * vSq + rotK;
      rotationalEnergy += rotK;
      if (settings.gravityEnabled) {
        potentialEnergy += b.mass * settings.gravityY * b.y;
      }
    }
  }

  // 3. バネの弾性エネルギー
  for (const s of springs) {
    const a = particleMap.get(s.aId);
    const b = particleMap.get(s.bId);
    if (!a || !b) continue;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const stretch = dist - s.restLength;
    const e = 0.5 * s.k * stretch * stretch;
    potentialEnergy += e;
    elasticEnergy += e;
  }

  // 3.5. ねじりばね（3質点）の弾性エネルギー
  for (const ts of torsionSprings) {
    const a = particleMap.get(ts.aId);
    const c = particleMap.get(ts.centerId);
    const b = particleMap.get(ts.bId);
    if (!a || !c || !b) continue;
    const ux = a.x - c.x;
    const uy = a.y - c.y;
    const vx = b.x - c.x;
    const vy = b.y - c.y;
    if (Math.hypot(ux, uy) < 1e-4 || Math.hypot(vx, vy) < 1e-4) continue;
    const theta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const dTheta = wrapAngle(theta - ts.restAngle);
    const e = 0.5 * ts.k * dTheta * dTheta;
    potentialEnergy += e;
    elasticEnergy += e;
  }

  // 3.6. 回転ジョイント内蔵角度ばねの弾性エネルギー
  for (const h of hinges) {
    if (!h.springEnabled) continue;
    const bA = bodyMap.get(h.bodyAId);
    if (!bA) continue;
    const bB = h.bodyBId ? bodyMap.get(h.bodyBId) ?? null : null;
    if (h.bodyBId && !bB) continue;
    const relAngle = bB ? bB.angle - bA.angle : bA.angle;
    const dTheta = wrapAngle(relAngle - h.restAngle);
    const e = 0.5 * h.springK * dTheta * dTheta;
    potentialEnergy += e;
    elasticEnergy += e;
  }

  // 4. 万有引力ポテンシャル
  if (settings.universalGravitationEnabled && settings.G !== 0) {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy + SOFTENING_SQ);
        potentialEnergy -= (settings.G * a.mass * b.mass) / dist;
      }
    }
  }

  const hasNonConservativeForces =
    settings.airDrag > 0 ||
    springs.some((s) => s.damping > 0) ||
    torsionSprings.some((ts) => ts.damping > 0) ||
    hinges.some((h) => h.motorEnabled || (h.springEnabled && h.springDamping > 0)) ||
    thrusters.some((th) => Math.abs(getEffectiveThrusterForce(th, world.time)) > 1e-4) ||
    bodies.some((b) => b.motionType === 'kinematic') ||
    walls.some((w) => w.friction > 0) ||
    curves.some((c) => c.friction > 0);

  const hasRampSurfaces =
    walls.length > 0 || curves.some((c) => c.mode === 'ramp') || bodies.length > 0;

  // 5. 質点の方程式
  const particleEqs: EquationEntry[] = particles.map((p) => {
    const sub = p.label;

    if (p.isFixed) {
      return {
        id: p.id,
        kind: 'particle',
        label: `P${p.label}`,
        color: p.color,
        latex: `\\mathbf{r}_{${sub}} = (${formatNum(p.x)},\\, ${formatNum(p.y)}) = \\text{const.}`,
      };
    }

    const terms: string[] = [];

    if (settings.gravityEnabled && settings.gravityY !== 0) {
      terms.push(`-m_{${sub}} g\\hat{\\mathbf{j}}`);
    }

    for (const s of springs) {
      const otherId = s.aId === p.id ? s.bId : s.bId === p.id ? s.aId : null;
      if (!otherId) continue;
      const other = particleMap.get(otherId);
      if (!other) continue;
      const oSub = other.label;
      terms.push(
        `${formatNum(s.k)}\\left(|\\mathbf{r}_{${oSub}} - \\mathbf{r}_{${sub}}| - ${formatNum(s.restLength)}\\right)\\hat{\\mathbf{u}}_{${sub}${oSub}}`
      );
      if (s.damping > 0) {
        terms.push(`${formatNum(s.damping)}(\\dot{\\mathbf{r}}_{${oSub}} - \\dot{\\mathbf{r}}_{${sub}})_{\\parallel}`);
      }
    }

    for (const r of rods) {
      const otherId = r.aId === p.id ? r.bId : r.bId === p.id ? r.aId : null;
      if (!otherId) continue;
      const other = particleMap.get(otherId);
      if (!other) continue;
      terms.push(`\\mathbf{T}_{${sub}${other.label}}`);
    }

    for (const rp of ropes) {
      const otherId = rp.aId === p.id ? rp.bId : rp.bId === p.id ? rp.aId : null;
      if (!otherId) continue;
      const other = particleMap.get(otherId);
      if (!other) continue;
      terms.push(`\\mathbf{T}_{${sub}${other.label}}^{\\text{rope}}`);
    }

    for (const pl of pulleys) {
      if (pl.pulleyId === p.id) {
        const pA = particleMap.get(pl.aId);
        const pB = particleMap.get(pl.bId);
        if (pA && pB) {
          terms.push(`\\mathbf{T}_{${sub}${pA.label}} + \\mathbf{T}_{${sub}${pB.label}}`);
        }
      } else if (pl.aId === p.id || pl.bId === p.id) {
        const ax = particleMap.get(pl.pulleyId);
        terms.push(`\\mathbf{T}_{\\text{pulley(${ax?.label ?? '?'})}}`);
      }
    }

    for (const ts of torsionSprings) {
      if (ts.aId === p.id || ts.bId === p.id || ts.centerId === p.id) {
        terms.push(`\\mathbf{F}_{\\theta}(k=${formatNum(ts.k)})`);
      }
    }

    for (const th of thrusters) {
      if (th.targetKind === 'particle' && th.targetId === p.id) {
        const fEff = getEffectiveThrusterForce(th, world.time);
        if (Math.abs(fEff) > 1e-3) {
          terms.push(`\\mathbf{F}_{\\text{thrust}}(${formatNum(fEff)}\\,\\text{N})`);
        }
      }
    }

    if (settings.universalGravitationEnabled && settings.G !== 0 && particles.length > 1) {
      terms.push(
        `\\sum_{j \\neq ${sub}} \\frac{G m_{${sub}} m_j}{|\\mathbf{r}_j - \\mathbf{r}_{${sub}}|^3}(\\mathbf{r}_j - \\mathbf{r}_{${sub}})`
      );
    }

    if (isParticleOnRail(p, curves)) {
      terms.push(`\\mathbf{N}_{\\text{rail}}`);
    }

    if (hasRampSurfaces || settings.particleCollisionsEnabled) {
      terms.push(`\\mathbf{F}_{\\text{contact}}`);
    }

    if (settings.airDrag > 0) {
      terms.push(`-${formatNum(settings.airDrag)}\\dot{\\mathbf{r}}_{${sub}}`);
    }

    const rhs = terms.length > 0 ? terms.join(' + ').replace(/\+ -/g, '- ') : '\\mathbf{0}';
    return {
      id: p.id,
      kind: 'particle',
      label: `P${p.label}`,
      color: p.color,
      latex: `${formatNum(p.mass)}\\ddot{\\mathbf{r}}_{${sub}} = ${rhs}`,
    };
  });

  // 6. 剛体の方程式（並進 + 回転オイラー方程式）
  const bodyEqs: EquationEntry[] = bodies.map((b) => {
    const sub = `B_{${b.label}}`;

    if (b.motionType === 'static') {
      return {
        id: b.id,
        kind: 'body',
        label: `剛体 B${b.label} (固定)`,
        color: b.color,
        latex: `\\mathbf{r}_{${sub}} = (${formatNum(b.x)},\\, ${formatNum(b.y)}),\\; \\theta_{${sub}} = ${formatNum(b.angle)}\\,\\text{rad} = \\text{const.}`,
      };
    }

    if (b.motionType === 'kinematic') {
      return {
        id: b.id,
        kind: 'body',
        label: `剛体 B${b.label} (運動壁)`,
        color: b.color,
        latex: `\\mathbf{v}_{${sub}} = (${formatNum(b.vx)},\\, ${formatNum(b.vy)}),\\; \\omega_{${sub}} = ${formatNum(b.kinematic.omega)}\\,\\text{rad/s}`,
      };
    }

    const inertia = computeBodyInertia(b.shape, b.mass);
    const transTerms: string[] = [];
    const rotTerms: string[] = [];

    if (settings.gravityEnabled && settings.gravityY !== 0) {
      transTerms.push(`-m_{${sub}} g\\hat{\\mathbf{j}}`);
    }

    const bodyHinges = hinges.filter((h) => h.bodyAId === b.id || h.bodyBId === b.id);
    if (bodyHinges.length > 0) {
      transTerms.push(`\\sum \\mathbf{R}_{\\text{hinge}}`);
      rotTerms.push(`\\sum (\\mathbf{r}_h \\times \\mathbf{R}_{\\text{hinge}})`);
    }

    for (const h of bodyHinges) {
      if (h.motorEnabled) {
        rotTerms.push(`\\tau_{\\text{motor}}(\\omega^*=${formatNum(h.motorSpeed)})`);
      }
      if (h.springEnabled) {
        rotTerms.push(`-${formatNum(h.springK)}\\Delta\\theta`);
      }
    }

    for (const th of thrusters) {
      if (th.targetKind === 'body' && th.targetId === b.id) {
        const fEff = getEffectiveThrusterForce(th, world.time);
        if (Math.abs(fEff) > 1e-3) {
          transTerms.push(`\\mathbf{F}_{\\text{thrust}}(${formatNum(fEff)}\\,\\text{N})`);
          if (Math.hypot(th.localOffset.x, th.localOffset.y) > 1e-3) {
            rotTerms.push(`(\\mathbf{r}_{\\text{th}} \\times \\mathbf{F}_{\\text{thrust}})`);
          }
        }
      }
    }

    transTerms.push(`\\sum \\mathbf{F}_{\\text{contact}}`);
    rotTerms.push(`\\sum \\tau_{\\text{contact}}`);

    if (settings.airDrag > 0) {
      transTerms.push(`-${formatNum(settings.airDrag)}\\dot{\\mathbf{r}}_{${sub}}`);
    }

    const transRhs = transTerms.join(' + ').replace(/\+ -/g, '- ');
    const rotRhs = rotTerms.join(' + ').replace(/\+ -/g, '- ');
    return {
      id: b.id,
      kind: 'body',
      label: `剛体 B${b.label}`,
      color: b.color,
      latex: `${formatNum(b.mass)}\\ddot{\\mathbf{r}}_{${sub}} = ${transRhs},\\quad ${formatNum(inertia)}\\dot{\\omega}_{${sub}} = ${rotRhs}`,
    };
  });

  return {
    kineticEnergy,
    rotationalEnergy,
    potentialEnergy,
    elasticEnergy,
    totalEnergy: kineticEnergy + potentialEnergy,
    hasNonConservativeForces,
    equations: [...particleEqs, ...bodyEqs],
  };
}