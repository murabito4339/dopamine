import { circuitEnergy, forceDirection } from '../circuits';
import { conductorAngle, conductorCoupling } from '../conductors';
import { networkEnergy, partName } from '../networks';
import { averageMagneticField, averageRegionElectricField } from '../fields';
import type { Conductor, WorldState } from '../types';
import { formatNum, pushLeverTorque, targetSubscript, type ForceLaw } from './core';

/**
 * 電磁気学: 一様な場と区切った場、電荷どうしのクーロン力、電流どうしの力、
 * 磁場の中の電流が受ける力。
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
  vx: number;
  vy: number;
  mass: number;
  movable: boolean;
}

/** これから進む dt のあいだに通る道のりの終点 */
const pathEnd = (c: Charge, dt = 0) => ({ x: c.x + c.vx * dt, y: c.y + c.vy * dt });

function collectCharges(world: WorldState): Charge[] {
  const out: Charge[] = [];
  world.particles.forEach((p, index) => {
    if (p.charge) {
      const { x, y, vx, vy, mass } = p;
      out.push({ kind: 'particle', index, q: p.charge, x, y, vx, vy, mass, movable: !p.isFixed });
    }
  });
  world.bodies.forEach((b, index) => {
    if (b.charge) {
      const { x, y, vx, vy, mass } = b;
      out.push({
        kind: 'body',
        index,
        q: b.charge,
        x,
        y,
        vx,
        vy,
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

// --- 区切った電場 F = qE ---

/**
 * 範囲の端で電場が急に 0 になるので、位置エネルギーを決められない（極板の横から入ると、
 * 端を越えるだけで食い違う）。そのため、電場がした仕事として数える。
 */
const regionElectricField: ForceLaw = {
  id: 'region-electric-field',
  label: '区切った電場',
  isActive: ({ world }) =>
    world.fieldRegions.some((r) => r.electricX !== 0 || r.electricY !== 0) && hasCharge(world),
  apply({ world, time, dt }, out) {
    for (const c of collectCharges(world)) {
      const e = averageRegionElectricField(world, c, pathEnd(c, dt), time);
      if (c.kind === 'particle') out.addToParticle(c.index, c.q * e.x, c.q * e.y);
      else out.addToBody(c.index, c.q * e.x, c.q * e.y, 0);
    }
  },
  describe(_ctx, target, terms) {
    if (!target.item.charge) return;
    terms.force.push(
      `${formatNum(target.item.charge)}\\mathbf{E}_{\\text{region}}(\\mathbf{r}_{${targetSubscript(target)}})`
    );
  },
};

// --- 磁場 F = qv × B（B は紙面に垂直、手前向きが正） ---

const magneticField: ForceLaw = {
  id: 'magnetic-field',
  label: '磁場',
  isWorkless: true,
  isActive: ({ world }) =>
    (world.settings.magneticField !== 0 || world.fieldRegions.some((r) => r.magnetic !== 0)) &&
    hasCharge(world),
  apply({ world, dt }, out) {
    for (const c of collectCharges(world)) {
      if (c.movable && c.mass > 0) {
        const field = averageMagneticField(world, c, pathEnd(c, dt));
        out.addGyration(c.kind, c.index, (c.q * field) / c.mass);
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

// --- 紙面に垂直な、平行な電流どうしの力 F = k I₁I₂ / r（導線 1 m あたり） ---

interface Wire {
  index: number;
  current: number;
  x: number;
  y: number;
}

function collectWires(world: WorldState): Wire[] {
  return world.particles.flatMap(({ wireCurrent, x, y }, index) =>
    wireCurrent ? [{ index, current: wireCurrent, x, y }] : []
  );
}

const wireForce: ForceLaw = {
  id: 'wire-force',
  label: '電流どうしの力',
  isActive: ({ world }) =>
    world.settings.wireK !== 0 && world.particles.filter((p) => p.wireCurrent).length > 1,
  apply({ world }, out) {
    const wires = collectWires(world);
    wires.forEach((a, i) => {
      for (const b of wires.slice(i + 1)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        // 同じ向きの電流は引き合う
        const f =
          (world.settings.wireK * a.current * b.current) / (dx * dx + dy * dy + COULOMB_SOFTENING_SQ);
        out.addToParticle(a.index, f * dx, f * dy);
        out.addToParticle(b.index, -f * dx, -f * dy);
      }
    });
  },
  /** 電流を一定に保つ電源の仕事も含めた、力を導く位置エネルギー k I₁I₂ ln r */
  potential({ world }) {
    const wires = collectWires(world);
    let v = 0;
    wires.forEach((a, i) => {
      for (const b of wires.slice(i + 1)) {
        const distSq = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + COULOMB_SOFTENING_SQ;
        v += 0.5 * world.settings.wireK * a.current * b.current * Math.log(distSq);
      }
    });
    return v;
  },
  describe(_ctx, target, terms) {
    if (target.kind !== 'particle' || !target.item.wireCurrent) return;
    const sub = targetSubscript(target);
    terms.force.push(
      `\\sum_{j} \\frac{k\\,I_{${sub}}\\,I_j}{|\\mathbf{r}_j - \\mathbf{r}_{${sub}}|^2}(\\mathbf{r}_j - \\mathbf{r}_{${sub}})`
    );
  },
};

// --- 磁場の中の電流が受ける力 F = BℓI（電流は circuits.ts が決める） ---

const currentForce: ForceLaw = {
  id: 'current-force',
  label: '電流が受ける力',
  isCoupled: true,
  isActive: ({ world }) => world.circuits.length > 0 || world.circuitParts.length > 0,
  apply({ world, entities }, out) {
    const push = (c: Conductor, current: number) => {
      const anchor = entities.anchor(c.targetId, c.targetLocal);
      if (!anchor) return;
      const force = conductorCoupling(world, c, anchor) * current;
      const angle = conductorAngle(c, anchor);
      out.addAt(anchor, force * Math.cos(angle), force * Math.sin(angle));
    };
    for (const circuit of world.circuits) {
      if (circuit.closed) for (const c of circuit.conductors) push(c, circuit.current);
    }
    for (const p of world.circuitParts) if (p.kind === 'conductor') push(p.conductor, p.current);
  },
  /** コイルとコンデンサーにたまったエネルギー */
  potential: ({ world }) =>
    world.circuits.reduce((sum, c) => sum + circuitEnergy(c), networkEnergy(world.circuitParts)),
  isDissipative: ({ world }) =>
    world.circuits.some((c) => c.closed) || world.circuitParts.length > 0,
  describe({ world, entities }, target, terms) {
    world.circuits.forEach((circuit, i) => {
      if (!circuit.closed) return;
      for (const c of circuit.conductors) {
        const anchor = entities.anchor(c.targetId, c.targetLocal);
        if (anchor?.target !== target.item) continue;
        const coupling = conductorCoupling(world, c, anchor);
        if (coupling === 0) continue;
        const force = `${formatNum(coupling)}I_{${i + 1}}${forceDirection(circuit, c)}`;
        terms.force.push(force);
        pushLeverTorque(terms, anchor, force);
      }
    });
    for (const p of world.circuitParts) {
      if (p.kind !== 'conductor') continue;
      const anchor = entities.anchor(p.conductor.targetId, p.conductor.targetLocal);
      if (anchor?.target !== target.item) continue;
      const coupling = conductorCoupling(world, p.conductor, anchor);
      if (coupling === 0) continue;
      const force = `${formatNum(coupling)}I_{\\text{${partName(p)}}}\\hat{\\mathbf{e}}_{\\text{${partName(p)}}}`;
      terms.force.push(force);
      pushLeverTorque(terms, anchor, force);
    }
  },
};

export const ELECTROMAGNETIC_LAWS: readonly ForceLaw[] = [
  electricField,
  regionElectricField,
  magneticField,
  coulomb,
  wireForce,
  currentForce,
];
