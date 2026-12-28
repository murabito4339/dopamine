import type { Anchor } from '../links';
import { computeBodyInertia } from '../rigidBodyUtils';
import type { Particle, RigidBody, Thruster } from '../types';
import {
  anchorSubscript,
  formatNum,
  pushLeverTorque,
  targetSubscript,
  wrapAngle,
  type ForceLaw,
} from './core';

/** 力学: 重力・抵抗・万有引力・ばね・スラスター */

const GRAVITY_SOFTENING_SQ = 1e-4;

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

// --- 一様重力 ---

const uniformGravity: ForceLaw = {
  id: 'uniform-gravity',
  label: '重力',
  isActive: ({ world }) => world.settings.gravityEnabled,
  apply({ world }, out) {
    const g = world.settings.gravityY;
    world.particles.forEach((p, i) => out.addToParticle(i, 0, -p.mass * g));
    world.bodies.forEach((b, i) => out.addToBody(i, 0, -b.mass * g, 0));
  },
  potential({ world }) {
    const g = world.settings.gravityY;
    let v = 0;
    for (const p of world.particles) v += p.mass * g * p.y;
    for (const b of world.bodies) if (b.motionType === 'dynamic') v += b.mass * g * b.y;
    return v;
  },
  describe({ world }, target, terms) {
    if (world.settings.gravityY === 0) return;
    terms.force.push(`-m_{${targetSubscript(target)}} g\\hat{\\mathbf{j}}`);
  },
};

// --- 空気抵抗（速度に比例） ---

const linearDrag: ForceLaw = {
  id: 'linear-drag',
  label: '空気抵抗（速度に比例）',
  isActive: ({ world }) => world.settings.airDrag > 0,
  apply({ world }, out) {
    const c = world.settings.airDrag;
    world.particles.forEach((p, i) => out.addToParticle(i, -c * p.vx, -c * p.vy));
    world.bodies.forEach((b, i) => {
      if (b.motionType !== 'dynamic') return;
      const inertia = computeBodyInertia(b.shape, b.mass);
      out.addToBody(i, -c * b.vx, -c * b.vy, -0.2 * c * inertia * b.omega);
    });
  },
  describe({ world }, target, terms) {
    const c = world.settings.airDrag;
    const sub = targetSubscript(target);
    terms.force.push(`-${formatNum(c)}\\dot{\\mathbf{r}}_{${sub}}`);
    if (target.kind === 'body') {
      terms.torque.push(`-${formatNum(0.2 * c)}I_{${sub}}\\omega_{${sub}}`);
    }
  },
};

// --- 空気抵抗（速度の 2 乗に比例） ---

const quadraticDrag: ForceLaw = {
  id: 'quadratic-drag',
  label: '空気抵抗（速度の2乗）',
  isActive: ({ world }) => world.settings.quadraticDrag > 0,
  apply({ world }, out) {
    const c = world.settings.quadraticDrag;
    world.particles.forEach((p, i) => {
      const k = -c * Math.hypot(p.vx, p.vy);
      out.addToParticle(i, k * p.vx, k * p.vy);
    });
    world.bodies.forEach((b, i) => {
      if (b.motionType !== 'dynamic') return;
      const k = -c * Math.hypot(b.vx, b.vy);
      out.addToBody(i, k * b.vx, k * b.vy, 0);
    });
  },
  describe({ world }, target, terms) {
    const v = `\\dot{\\mathbf{r}}_{${targetSubscript(target)}}`;
    terms.force.push(`-${formatNum(world.settings.quadraticDrag)}|${v}|${v}`);
  },
};

// --- 万有引力（質点どうし） ---

const universalGravitation: ForceLaw = {
  id: 'universal-gravitation',
  label: '万有引力',
  isActive: ({ world }) =>
    world.settings.universalGravitationEnabled && world.settings.G !== 0,
  apply({ world }, out) {
    const { particles, settings } = world;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy + GRAVITY_SOFTENING_SQ;
        const dist = Math.sqrt(distSq);
        const force = (settings.G * a.mass * b.mass) / distSq;
        const fx = force * (dx / dist);
        const fy = force * (dy / dist);
        out.addToParticle(i, fx, fy);
        out.addToParticle(j, -fx, -fy);
      }
    }
  },
  potential({ world }) {
    const { particles, settings } = world;
    let v = 0;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        v -= (settings.G * a.mass * b.mass) / Math.sqrt(dx * dx + dy * dy + GRAVITY_SOFTENING_SQ);
      }
    }
    return v;
  },
  describe({ world }, target, terms) {
    if (target.kind !== 'particle' || world.particles.length < 2) return;
    const sub = target.item.label;
    terms.force.push(
      `\\sum_{j \\neq ${sub}} \\frac{G m_{${sub}} m_j}{|\\mathbf{r}_j - \\mathbf{r}_{${sub}}|^3}(\\mathbf{r}_j - \\mathbf{r}_{${sub}})`
    );
  },
};

// --- バネ・ダンパー ---

/** 接続点の位置ベクトル。剛体では重心 r と区別して p と書く */
function anchorLatex(anchor: Anchor, quantity: 'position' | 'velocity'): string {
  const symbol = `\\mathbf{${anchor.kind === 'particle' ? 'r' : 'p'}}`;
  const dotted = quantity === 'velocity' ? `\\dot{${symbol}}` : symbol;
  return `${dotted}_{${anchorSubscript(anchor)}}`;
}

const springs: ForceLaw = {
  id: 'spring',
  label: 'ばね',
  isElastic: true,
  isActive: ({ world }) => world.springs.length > 0,
  apply({ world, entities }, out) {
    for (const s of world.springs) {
      const a = entities.anchor(s.aId, s.aLocal);
      const b = entities.anchor(s.bId, s.bLocal);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-9) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const stretchRate = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      const force = s.k * (dist - s.restLength) + s.damping * stretchRate;
      out.addAt(a, force * nx, force * ny);
      out.addAt(b, -(force * nx), -(force * ny));
    }
  },
  potential({ world, entities }) {
    let v = 0;
    for (const s of world.springs) {
      const a = entities.anchor(s.aId, s.aLocal);
      const b = entities.anchor(s.bId, s.bLocal);
      if (!a || !b) continue;
      const stretch = Math.hypot(b.x - a.x, b.y - a.y) - s.restLength;
      v += 0.5 * s.k * stretch * stretch;
    }
    return v;
  },
  isDissipative: ({ world }) => world.springs.some((s) => s.damping > 0),
  describe({ world, entities }, target, terms) {
    for (const s of world.springs) {
      const a = entities.anchor(s.aId, s.aLocal);
      const b = entities.anchor(s.bId, s.bLocal);
      if (!a || !b) continue;
      for (const [self, other] of [
        [a, b],
        [b, a],
      ]) {
        if (self.target !== target.item) continue;
        const rs = anchorLatex(self, 'position');
        const ro = anchorLatex(other, 'position');
        const pair = `${anchorSubscript(self)}${anchorSubscript(other)}`;
        terms.force.push(
          `${formatNum(s.k)}\\left(|${ro} - ${rs}| - ${formatNum(s.restLength)}\\right)\\hat{\\mathbf{u}}_{${pair}}`
        );
        if (s.damping > 0) {
          const vs = anchorLatex(self, 'velocity');
          const vo = anchorLatex(other, 'velocity');
          terms.force.push(`${formatNum(s.damping)}(${vo} - ${vs})_{\\parallel}`);
        }
        pushLeverTorque(terms, self, `\\mathbf{F}_{\\text{spring}}`);
      }
    }
  },
};

// --- ねじりばね（3 質点間の角度バネ） ---

/** 腕 A・B の、支点から見た位置と角度 */
function torsionGeometry(a: Particle, c: Particle, b: Particle) {
  const ux = a.x - c.x;
  const uy = a.y - c.y;
  const vx = b.x - c.x;
  const vy = b.y - c.y;
  const lenU = Math.hypot(ux, uy);
  const lenV = Math.hypot(vx, vy);
  if (lenU < 1e-4 || lenV < 1e-4) return null;
  const theta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  return { ux, uy, vx, vy, lenU, lenV, theta };
}

const torsionSprings: ForceLaw = {
  id: 'torsion-spring',
  label: 'ねじりばね',
  isElastic: true,
  isActive: ({ world }) => world.torsionSprings.length > 0,
  apply({ world, entities }, out) {
    for (const ts of world.torsionSprings) {
      const a = entities.particle(ts.aId);
      const c = entities.particle(ts.centerId);
      const b = entities.particle(ts.bId);
      if (!a || !b || !c) continue;
      const geo = torsionGeometry(a, c, b);
      if (!geo) continue;
      const { ux, uy, vx, vy, lenU, lenV, theta } = geo;

      const omegaA = (ux * (a.vy - c.vy) - uy * (a.vx - c.vx)) / (lenU * lenU);
      const omegaB = (vx * (b.vy - c.vy) - vy * (b.vx - c.vx)) / (lenV * lenV);
      const torque =
        -ts.k * wrapAngle(theta - ts.restAngle) - ts.damping * (omegaB - omegaA);
      const armA = Math.max(lenU, 0.05);
      const armB = Math.max(lenV, 0.05);

      const fAx = -(torque / armA) * (-uy / lenU);
      const fAy = -(torque / armA) * (ux / lenU);
      const fBx = (torque / armB) * (-vy / lenV);
      const fBy = (torque / armB) * (vx / lenV);
      out.addToParticle(entities.particleIndex.get(ts.aId)!, fAx, fAy);
      out.addToParticle(entities.particleIndex.get(ts.bId)!, fBx, fBy);
      out.addToParticle(entities.particleIndex.get(ts.centerId)!, -(fAx + fBx), -(fAy + fBy));
    }
  },
  potential({ world, entities }) {
    let v = 0;
    for (const ts of world.torsionSprings) {
      const a = entities.particle(ts.aId);
      const c = entities.particle(ts.centerId);
      const b = entities.particle(ts.bId);
      const geo = a && b && c ? torsionGeometry(a, c, b) : null;
      if (!geo) continue;
      const dTheta = wrapAngle(geo.theta - ts.restAngle);
      v += 0.5 * ts.k * dTheta * dTheta;
    }
    return v;
  },
  isDissipative: ({ world }) => world.torsionSprings.some((ts) => ts.damping > 0),
  describe({ world }, target, terms) {
    if (target.kind !== 'particle') return;
    const id = target.item.id;
    for (const ts of world.torsionSprings) {
      if (ts.aId === id || ts.bId === id || ts.centerId === id) {
        terms.force.push(`\\mathbf{F}_{\\theta}(k=${formatNum(ts.k)})`);
      }
    }
  },
};

// --- 回転ジョイント内蔵の角度ばね ---

const hingeSprings: ForceLaw = {
  id: 'hinge-spring',
  label: '回転軸のばね',
  isElastic: true,
  isActive: ({ world }) => world.hinges.some((h) => h.springEnabled),
  apply({ world, entities }, out) {
    for (const h of world.hinges) {
      if (!h.springEnabled) continue;
      const a = entities.body(h.bodyAId);
      const b = h.bodyBId ? entities.body(h.bodyBId) : null;
      if (!a || (h.bodyBId && !b)) continue;
      const iA = entities.bodyIndex.get(h.bodyAId)!;

      if (b) {
        const dTheta = wrapAngle(b.angle - a.angle - h.restAngle);
        const torque = -h.springK * dTheta - h.springDamping * (b.omega - a.omega);
        out.addToBody(iA, 0, 0, -torque);
        out.addToBody(entities.bodyIndex.get(b.id)!, 0, 0, torque);
      } else {
        const dTheta = wrapAngle(a.angle - h.restAngle);
        out.addToBody(iA, 0, 0, -h.springK * dTheta - h.springDamping * a.omega);
      }
    }
  },
  potential({ world, entities }) {
    let v = 0;
    for (const h of world.hinges) {
      if (!h.springEnabled) continue;
      const a = entities.body(h.bodyAId);
      const b = h.bodyBId ? entities.body(h.bodyBId) : null;
      if (!a || (h.bodyBId && !b)) continue;
      const dTheta = wrapAngle((b ? b.angle - a.angle : a.angle) - h.restAngle);
      v += 0.5 * h.springK * dTheta * dTheta;
    }
    return v;
  },
  isDissipative: ({ world }) =>
    world.hinges.some((h) => h.springEnabled && h.springDamping > 0),
  describe({ world }, target, terms) {
    if (target.kind !== 'body') return;
    for (const h of world.hinges) {
      if (h.springEnabled && (h.bodyAId === target.item.id || h.bodyBId === target.item.id)) {
        terms.torque.push(`-${formatNum(h.springK)}\\Delta\\theta`);
      }
    }
  },
};

// --- スラスター ---

const thrusters: ForceLaw = {
  id: 'thruster',
  label: 'スラスター',
  isActive: ({ world, time }) =>
    world.thrusters.some((th) => Math.abs(getEffectiveThrusterForce(th, time)) > 1e-4),
  apply({ world, entities, time }, out) {
    for (const th of world.thrusters) {
      const force = getEffectiveThrusterForce(th, time);
      if (force === 0) continue;
      const anchor =
        th.targetKind === 'body'
          ? entities.anchor(th.targetId, th.localOffset)
          : entities.anchor(th.targetId);
      if (!anchor) continue;
      const angle =
        th.targetKind === 'body'
          ? (anchor.target as RigidBody).angle + th.localAngle
          : th.localAngle;
      out.addAt(anchor, force * Math.cos(angle), force * Math.sin(angle));
    }
  },
  describe({ world, entities, time }, target, terms) {
    for (const th of world.thrusters) {
      if (th.targetKind !== target.kind || th.targetId !== target.item.id) continue;
      const force = getEffectiveThrusterForce(th, time);
      if (Math.abs(force) <= 1e-3) continue;
      terms.force.push(`\\mathbf{F}_{\\text{thrust}}(${formatNum(force)}\\,\\text{N})`);
      const anchor =
        th.targetKind === 'body' ? entities.anchor(th.targetId, th.localOffset) : null;
      if (anchor) pushLeverTorque(terms, anchor, `\\mathbf{F}_{\\text{thrust}}`);
    }
  },
};

export const MECHANICS_LAWS: readonly ForceLaw[] = [
  uniformGravity,
  linearDrag,
  universalGravitation,
  springs,
  torsionSprings,
  hingeSprings,
  thrusters,
  quadraticDrag,
];
