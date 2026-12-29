import {
  axisOf,
  chamberNumber,
  heatCapacity,
  internalEnergy,
  isInsulated,
  pistonsOf,
  positionOn,
  pressuresOf,
  ROOM_TEMPERATURE,
  thicknessOf,
} from '../cylinders';
import { bodyHeatCapacity } from '../heat';
import { hasMolecularForce, molecularForces } from '../molecules';
import type { Cylinder, RigidBody } from '../types';
import { formatNum, type ForceContext, type ForceLaw } from './core';

/** 気体がピストンを押す力。熱と仕事の出入りは cylinderSolver.ts が数える */

const hasCylinder = ({ world }: ForceContext) => world.cylinders.length > 0;

/** ピストンごとに、軸の向きの力 force(c, i) を加える */
function pushPistons(
  { world, entities }: ForceContext,
  out: Parameters<ForceLaw['apply']>[1],
  force: (c: Cylinder, piston: RigidBody, i: number, pressures: number[]) => number
): void {
  for (const c of world.cylinders) {
    const pistons = pistonsOf(world, c);
    const pressures = pressuresOf(c, pistons);
    const { x, y } = axisOf(c);
    pistons.forEach((b, i) => {
      const f = force(c, b, i, pressures);
      out.addToBody(entities.bodyIndex.get(b.id)!, f * x, f * y, 0);
    });
  }
}

/** 大気に触れているピストンか（口の開いた筒の、いちばん外のもの） */
const touchesOutside = (c: Cylinder, i: number) => !c.isClosed && i === c.pistonIds.length - 1;

/** target がピストンなら、その筒と、底から数えた番号 */
function findPiston({ world }: ForceContext, id: string): { c: Cylinder; i: number } | null {
  const c = world.cylinders.find((item) => item.pistonIds.includes(id));
  return c ? { c, i: c.pistonIds.indexOf(id) } : null;
}

const NORMAL = '\\hat{\\mathbf{n}}';

const gasPressure: ForceLaw = {
  id: 'gas-pressure',
  label: '気体の圧力',
  isActive: hasCylinder,
  isAccountedElsewhere: true,
  thermal: 'gas',
  apply(ctx, out) {
    pushPistons(ctx, out, (c, _, i, p) => (p[i] - (touchesOutside(c, i) ? 0 : p[i + 1])) * c.area);
  },
  /** 気体の内部エネルギー */
  potential: ({ world }) =>
    world.cylinders.reduce((sum, c) => c.chambers.reduce((t, g) => t + internalEnergy(g), sum), 0),
  isDissipative: ({ world }) =>
    world.cylinders.some(
      (c) =>
        c.chambers.some((g) => heatCapacity(g) > 0 && !isInsulated(c, g)) ||
        pistonsOf(world, c).some((b) => b.motionType === 'kinematic')
    ),
  describe(ctx, target, terms) {
    const found = findPiston(ctx, target.item.id);
    if (!found) return;
    const { c, i } = found;
    const area = formatArea(c.area);
    const number = chamberNumber(ctx.world, c, i);
    terms.force.push(`p_{${number}}\\cdot ${area}\\,${NORMAL}`);
    if (!touchesOutside(c, i)) terms.force.push(`-p_{${number + 1}}\\cdot ${area}\\,${NORMAL}`);
  },
};

const atmosphere: ForceLaw = {
  id: 'atmosphere',
  label: '大気圧',
  isActive: ({ world }) =>
    world.cylinders.some((c) => !c.isClosed && c.outsidePressure > 0 && c.pistonIds.length > 0),
  isAccountedElsewhere: true,
  apply(ctx, out) {
    pushPistons(ctx, out, (c, _, i) => (touchesOutside(c, i) ? -c.outsidePressure * c.area : 0));
  },
  /** 大気を押しのけるのに要した仕事 p₀V */
  potential: ({ world }) =>
    world.cylinders.reduce((sum, c) => {
      const last = pistonsOf(world, c).at(-1);
      if (c.isClosed || !last) return sum;
      return sum + c.outsidePressure * c.area * (positionOn(c, last) + thicknessOf(last) / 2);
    }, 0),
  describe(ctx, target, terms) {
    const found = findPiston(ctx, target.item.id);
    if (!found || !touchesOutside(found.c, found.i) || found.c.outsidePressure <= 0) return;
    terms.force.push(`-p_0\\cdot ${formatArea(found.c.area)}\\,${NORMAL}`);
  },
};

/** 1 回の刻みで速さの向きが変わらないように抑えた、抵抗の係数 */
export function effectiveDamping(c: Cylinder, piston: RigidBody, dt?: number): number {
  return dt ? Math.min(c.damping, (0.5 * piston.mass) / dt) : c.damping;
}

/** 物体の熱。力は及ぼさず、エネルギーの合計に加わるだけ */
const bodyHeat: ForceLaw = {
  id: 'body-heat',
  label: '物体の熱',
  isActive: ({ world }) => world.bodies.some((b) => b.heat),
  isAccountedElsewhere: true,
  thermal: 'body',
  apply() {},
  potential: ({ world }) =>
    world.bodies.reduce(
      (sum, b) => sum + (b.heat ? bodyHeatCapacity(b) * (b.heat.temperature - ROOM_TEMPERATURE) : 0),
      0
    ),
  describe() {},
};

const pistonDrag: ForceLaw = {
  id: 'piston-drag',
  label: 'ピストンの抵抗',
  isActive: ({ world }) => world.cylinders.some((c) => c.damping > 0 && c.pistonIds.length > 0),
  isAccountedElsewhere: true,
  apply(ctx, out) {
    pushPistons(ctx, out, (c, b) => {
      const { x, y } = axisOf(c);
      return -effectiveDamping(c, b, ctx.dt) * (b.vx * x + b.vy * y);
    });
  },
  describe(ctx, target, terms) {
    const found = findPiston(ctx, target.item.id);
    if (!found || found.c.damping <= 0) return;
    terms.force.push(`-${formatNum(found.c.damping)}\\mathbf{v}_{B_{${target.item.label}}}`);
  },
};

/** 0.01 のような小さい面積を、有効数字を落とさずに書く */
const formatArea = (area: number) => String(Number(area.toPrecision(3)));

// --- 分子間力（質点どうし） ---

const molecularForce: ForceLaw = {
  id: 'molecular-force',
  label: '分子間力',
  isActive: ({ world }) => hasMolecularForce(world),
  apply({ world }, out) {
    const { fx, fy } = molecularForces(world);
    fx.forEach((f, i) => out.addToParticle(i, f, fy[i]));
  },
  potential: ({ world }) => molecularForces(world).energy,
  describe(_, target, terms) {
    if (target.kind !== 'particle') return;
    const r = `r_{${target.item.label}j}`;
    terms.force.push(
      `\\sum_j \\frac{24\\varepsilon}{${r}}\\left[2\\left(\\frac{\\sigma}{${r}}\\right)^{12} - \\left(\\frac{\\sigma}{${r}}\\right)^{6}\\right]\\hat{\\mathbf{r}}_{j${target.item.label}}`
    );
  },
};

export const THERMODYNAMIC_LAWS: readonly ForceLaw[] = [
  gasPressure,
  atmosphere,
  pistonDrag,
  bodyHeat,
  molecularForce,
];
