import { circuitEnergy, conductorCoupling } from '../circuits';
import type { WorldState } from '../types';
import { formatNum, pushLeverTorque, targetSubscript, type ForceLaw } from './core';

/**
 * 電磁気学: 一様な電場・磁場と、電荷どうしのクーロン力、磁場の中の電流が受ける力。
 * 剛体の電荷は重心に集まっているものとして扱う（一様に帯電していれば、一様な場からの
 * トルクは 0 になるので、電場・磁場についてはこの扱いで厳密）。
 */

/** 近づきすぎたときの発散を抑える長さの 2 乗 (m^2) */
const COULOMB_SOFTENING_SQ = 1e-3;

interface Charge {
  kind: 'particle' | 'body';
  index: number;
  q: number;
  x: number;
  y: number;
  mass: number;
  movable: boolean;
}

function collectCharges(world: WorldState): Charge[] {
  const out: Charge[] = [];
  world.particles.forEach((p, index) => {
    if (p.charge) {
      const { x, y, mass } = p;
      out.push({ kind: 'particle', index, q: p.charge, x, y, mass, movable: !p.isFixed });
    }
  });
  world.bodies.forEach((b, index) => {
    if (b.charge) {
      const { x, y, mass } = b;
      out.push({
        kind: 'body',
        index,
        q: b.charge,
        x,
        y,
        mass,
        movable: b.motionType === 'dynamic',
      });
    }
  });
  return out;
}

const hasCharge = (world: WorldState) =>
  world.particles.some((p) => p.charge) || world.bodies.some((b) => b.charge);

// --- 一様な電場 F = qE ---

const electricField: ForceLaw = {
  id: 'electric-field',
  label: '電場',
  isActive: ({ world }) =>
    (world.settings.electricFieldX !== 0 || world.settings.electricFieldY !== 0) &&
    hasCharge(world),
  apply({ world }, out) {
    const { electricFieldX: ex, electricFieldY: ey } = world.settings;
    for (const c of collectCharges(world)) {
      if (c.kind === 'particle') out.addToParticle(c.index, c.q * ex, c.q * ey);
      else out.addToBody(c.index, c.q * ex, c.q * ey, 0);
    }
  },
  potential({ world }) {
    const { electricFieldX: ex, electricFieldY: ey } = world.settings;
    let v = 0;
    for (const c of collectCharges(world)) if (c.movable) v -= c.q * (ex * c.x + ey * c.y);
    return v;
  },
  describe(_ctx, target, terms) {
    if (target.item.charge) terms.force.push(`${formatNum(target.item.charge)}\\mathbf{E}`);
  },
};

// --- 一様な磁場 F = qv × B（B は紙面に垂直、手前向きが正） ---

const magneticField: ForceLaw = {
  id: 'magnetic-field',
  label: '磁場',
  isWorkless: true,
  isActive: ({ world }) => world.settings.magneticField !== 0 && hasCharge(world),
  apply({ world }, out) {
    for (const c of collectCharges(world)) {
      if (c.movable && c.mass > 0) {
        out.addGyration(c.kind, c.index, (c.q * world.settings.magneticField) / c.mass);
      }
    }
  },
  describe(_ctx, target, terms) {
    if (!target.item.charge) return;
    terms.force.push(
      `${formatNum(target.item.charge)}\\dot{\\mathbf{r}}_{${targetSubscript(target)}} \\times \\mathbf{B}`
    );
  },
};

// --- クーロン力 ---

const coulomb: ForceLaw = {
  id: 'coulomb',
  label: 'クーロン力',
  isActive: ({ world }) =>
    world.settings.coulombEnabled && world.settings.coulombK !== 0 && hasCharge(world),
  apply({ world }, out) {
    const charges = collectCharges(world);
    for (let i = 0; i < charges.length; i++) {
      for (let j = i + 1; j < charges.length; j++) {
        const a = charges[i];
        const b = charges[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy + COULOMB_SOFTENING_SQ;
        // 同符号なら f > 0 で、互いに遠ざかる向き
        const f = (world.settings.coulombK * a.q * b.q) / (distSq * Math.sqrt(distSq));
        for (const [c, sign] of [
          [a, -1],
          [b, 1],
        ] as const) {
          if (c.kind === 'particle') out.addToParticle(c.index, sign * f * dx, sign * f * dy);
          else out.addToBody(c.index, sign * f * dx, sign * f * dy, 0);
        }
      }
    }
  },
  potential({ world }) {
    const charges = collectCharges(world);
    let v = 0;
    for (let i = 0; i < charges.length; i++) {
      for (let j = i + 1; j < charges.length; j++) {
        const a = charges[i];
        const b = charges[j];
        const distSq = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + COULOMB_SOFTENING_SQ;
        v += (world.settings.coulombK * a.q * b.q) / Math.sqrt(distSq);
      }
    }
    return v;
  },
  describe({ world }, target, terms) {
    if (!target.item.charge || collectCharges(world).length < 2) return;
    const r = `\\mathbf{r}_{${targetSubscript(target)}}`;
    terms.force.push(
      `\\sum_{j} \\frac{k\\,q_{${targetSubscript(target)}}\\,q_j}{|${r} - \\mathbf{r}_j|^3}(${r} - \\mathbf{r}_j)`
    );
  },
};

// --- 磁場の中の電流が受ける力 F = BℓI（電流は circuits.ts が決める） ---

const currentForce: ForceLaw = {
  id: 'current-force',
  label: '電流が受ける力',
  isCoupled: true,
  isActive: ({ world }) => world.circuits.length > 0,
  apply({ world, entities }, out) {
    for (const circuit of world.circuits) {
      if (!circuit.closed) continue;
      for (const c of circuit.conductors) {
        const anchor = entities.anchor(c.targetId, c.targetLocal);
        if (!anchor) continue;
        const force = conductorCoupling(world, c) * circuit.current;
        out.addAt(anchor, force * Math.cos(c.angle), force * Math.sin(c.angle));
      }
    }
  },
  /** コイルとコンデンサーにたまったエネルギー */
  potential: ({ world }) => world.circuits.reduce((sum, c) => sum + circuitEnergy(c), 0),
  isDissipative: ({ world }) => world.circuits.some((c) => c.closed),
  describe({ world, entities }, target, terms) {
    world.circuits.forEach((circuit, i) => {
      if (!circuit.closed) return;
      for (const c of circuit.conductors) {
        const anchor = entities.anchor(c.targetId, c.targetLocal);
        if (anchor?.target !== target.item) continue;
        const force = `${formatNum(conductorCoupling(world, c))}I_{${i + 1}}\\hat{\\mathbf{e}}`;
        terms.force.push(force);
        pushLeverTorque(terms, anchor, force);
      }
    });
  },
};

export const ELECTROMAGNETIC_LAWS: readonly ForceLaw[] = [
  electricField,
  magneticField,
  coulomb,
  currentForce,
];
