import { hasBreakableLinks } from './breakage';
import { forceDirection } from './circuits';
import { conductorCoupling } from './conductors';
import { getParticlePhysicalRadius } from './collision';
import { cylinderEquations } from './cylinderEquations';
import { allSliders } from './cylinders';
import { heatEquations } from './heat';
import {
  anchorSubscript,
  FORCE_LAWS,
  formatNum,
  hasNonConservativeForce,
  pushLeverTorque,
  type EquationTerms,
  type ForceContext,
  type ForceTarget,
} from './forces';
import { areDiscsTouching } from './joints';
import { EntityIndex, type Anchor } from './links';
import { networkEquations } from './networkEquations';
import { computeBodyInertia } from './rigidBodyUtils';
import { measureTotals } from './totals';
import { INKS } from './palette';
import type { Circuit, Particle, Vec2, WallCurve, WorldState } from './types';
import { waveEquations } from './waveEquations';

export interface EquationEntry {
  id: string;
  kind: 'particle' | 'body' | 'circuit' | 'circuit-part' | 'cylinder' | 'wave-line' | 'wave-tank';
  label: string;
  color: string;
  latex: string;
}

export interface WorldAnalysis {
  kineticEnergy: number;
  rotationalEnergy: number;
  potentialEnergy: number;
  elasticEnergy: number;
  /** 位置エネルギーのうち、気体の内部エネルギーの分 */
  internalEnergy: number;
  /** 位置エネルギーのうち、物体の熱の分。温度を考える物体がなければ null */
  bodyHeat: number | null;
  totalEnergy: number;
  hasNonConservativeForces: boolean;
  equations: EquationEntry[];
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

/** 棒・紐・滑車の張力など、拘束力の項 */
function describeConstraints(ctx: ForceContext, target: ForceTarget, terms: EquationTerms): void {
  const { world, entities } = ctx;
  const isSelf = (a: Anchor) => a.target === target.item;

  const describePair = (a: Anchor | null, b: Anchor | null, suffix: string) => {
    if (!a || !b) return;
    for (const [self, other] of [
      [a, b],
      [b, a],
    ]) {
      if (!isSelf(self)) continue;
      const tension = `\\mathbf{T}_{${anchorSubscript(self)}${anchorSubscript(other)}}${suffix}`;
      terms.force.push(tension);
      pushLeverTorque(terms, self, tension);
    }
  };

  for (const r of world.rods) {
    describePair(entities.anchor(r.aId, r.aLocal), entities.anchor(r.bId, r.bLocal), '');
  }
  for (const rp of world.ropes) {
    describePair(
      entities.anchor(rp.aId, rp.aLocal),
      entities.anchor(rp.bId, rp.bLocal),
      '^{\\text{rope}}'
    );
  }

  for (const sl of allSliders(world)) {
    const a = entities.anchor(sl.targetId, sl.targetLocal);
    if (!a || !isSelf(a)) continue;
    const normal = `\\mathbf{N}_{\\text{slider}}`;
    terms.force.push(normal);
    if (sl.lockRotation) terms.torque.push(`\\tau_{\\text{slider}}`);
    else pushLeverTorque(terms, a, normal);
  }
  for (const g of world.gears) {
    if (g.bodyAId !== target.item.id && g.bodyBId !== target.item.id) continue;
    const a = entities.body(g.bodyAId);
    const b = entities.body(g.bodyBId);
    if (!a || !b || (g.kind === 'mesh' && !areDiscsTouching(a, b))) continue;
    terms.torque.push(`\\tau_{\\text{${g.kind === 'mesh' ? 'gear' : 'belt'}}}`);
  }

  for (const pl of world.pulleys) {
    const axle = entities.anchor(pl.pulleyId, pl.pulleyLocal);
    const a = entities.anchor(pl.aId, pl.aLocal);
    const b = entities.anchor(pl.bId, pl.bLocal);
    if (!axle || !a || !b) continue;
    if (isSelf(axle)) {
      const sub = anchorSubscript(axle);
      const tension = `\\mathbf{T}_{${sub}${anchorSubscript(a)}} + \\mathbf{T}_{${sub}${anchorSubscript(b)}}`;
      terms.force.push(tension);
      pushLeverTorque(terms, axle, `(${tension})`);
    }
    for (const end of [a, b]) {
      if (!isSelf(end)) continue;
      const tension = `\\mathbf{T}_{\\text{pulley(${axle.target.label})}}`;
      terms.force.push(tension);
      pushLeverTorque(terms, end, tension);
    }
  }
}

/** 回路の式 L dI/dt = E − RI − Q/C − Bℓv。L が 0 なら左辺を RI にする */
function describeCircuit(world: WorldState, entities: EntityIndex, c: Circuit, sub: string): string {
  if (!c.closed) return `I_{${sub}} = 0`;
  const terms: string[] = [];
  if (c.source.kind === 'dc') terms.push(formatNum(c.source.voltage));
  if (c.source.kind === 'ac') {
    const { amplitude, frequency } = c.source;
    terms.push(`${formatNum(amplitude)}\\sin(2\\pi \\cdot ${formatNum(frequency)}\\,t)`);
  }
  if (c.source.kind === 'position') {
    terms.push(`-${formatNum(c.source.maxVoltage)}\\sin(${formatNum(c.source.k)}\\,z)`);
  }
  for (const wire of c.conductors) {
    const anchor = entities.anchor(wire.targetId, wire.targetLocal);
    if (!anchor) continue;
    const coupling = conductorCoupling(world, wire, anchor);
    if (coupling === 0) continue;
    terms.push(
      `${coupling > 0 ? '-' : ''}${formatNum(Math.abs(coupling))}\\,${forceDirection(c, wire)} \\cdot \\mathbf{v}_{${anchorSubscript(anchor)}}`
    );
  }
  if (c.capacitance) terms.push(`-\\frac{Q_{${sub}}}{${formatNum(c.capacitance)}}`);
  const drop = `${formatNum(c.resistance)}I_{${sub}}`;
  if (c.inductance <= 0) return `${drop} = ${joinTerms(terms).replace('\\mathbf{0}', '0')}`;
  if (c.resistance > 0) terms.push(`-${drop}`);
  return `${formatNum(c.inductance)}\\dot{I}_{${sub}} = ${joinTerms(terms).replace('\\mathbf{0}', '0')}`;
}

function joinTerms(terms: string[]): string {
  return terms.length > 0 ? terms.join(' + ').replace(/\+ -/g, '- ') : '\\mathbf{0}';
}

export function analyzeWorld(world: WorldState): WorldAnalysis {
  const { particles, bodies, hinges, walls, curves, settings } = world;
  const ctx: ForceContext = { world, entities: new EntityIndex(world), time: world.time };
  const activeLaws = FORCE_LAWS.filter((law) => law.isActive(ctx));

  // 1. 系全体のエネルギー
  const totals = measureTotals(ctx);

  // 2. エネルギーが保存しない要因（力のほか、モーター・可動範囲の端・破断・運動壁・摩擦）
  const hasNonConservativeForces =
    hasNonConservativeForce(ctx) ||
    hinges.some((h) => h.motorEnabled || h.limitEnabled) ||
    world.sliders.some((sl) => sl.limitEnabled) ||
    hasBreakableLinks(world) ||
    bodies.some(
      (b) =>
        b.motionType === 'kinematic' ||
        (b.heat && (b.heat.isReservoir || b.heat.surroundings || b.heat.heaterPower !== 0))
    ) ||
    walls.some((w) => w.friction > 0) ||
    curves.some((c) => c.friction > 0) ||
    world.gasBoxes.some((b) => b.wallTemperature !== undefined || b.width !== b.targetWidth);

  const hasRampSurfaces =
    walls.length > 0 || curves.some((c) => c.mode === 'ramp') || bodies.length > 0;

  const describeTarget = (target: ForceTarget): EquationTerms => {
    const terms: EquationTerms = { force: [], torque: [] };
    for (const law of activeLaws) law.describe(ctx, target, terms);
    describeConstraints(ctx, target, terms);
    return terms;
  };

  // 3. 質点の方程式
  // 気体の粒子はどれも同じ形の式になるので、箱と質量ごとに 1 つだけ出す
  const gasCounts = new Map<string, number>();
  const gasKind = (p: Particle) => p.gasBoxId && `${p.gasBoxId}|${p.mass}`;
  const listed = particles.filter((p) => {
    const kind = gasKind(p);
    if (!kind) return true;
    const count = gasCounts.get(kind) ?? 0;
    gasCounts.set(kind, count + 1);
    return count === 0;
  });
  const particleEqs: EquationEntry[] = listed.map((p) => {
    const sub = p.label;
    const kind = gasKind(p);

    if (p.isFixed) {
      return {
        id: p.id,
        kind: 'particle',
        label: `P${p.label}`,
        color: p.color,
        latex: `\\mathbf{r}_{${sub}} = (${formatNum(p.x)},\\, ${formatNum(p.y)}) = \\text{const.}`,
      };
    }

    const terms = describeTarget({ kind: 'particle', item: p }).force;

    if (isParticleOnRail(p, curves)) {
      terms.push(`\\mathbf{N}_{\\text{rail}}`);
    }

    if (hasRampSurfaces || settings.particleCollisionsEnabled || kind) {
      terms.push(`\\mathbf{F}_{\\text{contact}}`);
    }

    return {
      id: p.id,
      kind: 'particle',
      label: kind ? `P${p.label}（気体の粒子 ${gasCounts.get(kind)} 個に共通）` : `P${p.label}`,
      color: p.color,
      latex: `${formatNum(p.mass)}\\ddot{\\mathbf{r}}_{${sub}} = ${joinTerms(terms)}`,
    };
  });

  // 4. 剛体の方程式（並進 + 回転オイラー方程式）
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
    const { force: transTerms, torque: rotTerms } = describeTarget({ kind: 'body', item: b });

    const bodyHinges = hinges.filter((h) => h.bodyAId === b.id || h.bodyBId === b.id);
    if (bodyHinges.length > 0) {
      transTerms.push(`\\sum \\mathbf{R}_{\\text{hinge}}`);
      rotTerms.push(`\\sum (\\mathbf{r}_h \\times \\mathbf{R}_{\\text{hinge}})`);
    }

    for (const h of bodyHinges) {
      if (h.motorEnabled) {
        rotTerms.push(`\\tau_{\\text{motor}}(\\omega^*=${formatNum(h.motorSpeed)})`);
      }
      if (h.limitEnabled) rotTerms.push(`\\tau_{\\text{limit}}`);
    }

    transTerms.push(`\\sum \\mathbf{F}_{\\text{contact}}`);
    rotTerms.push(`\\sum \\tau_{\\text{contact}}`);

    return {
      id: b.id,
      kind: 'body',
      label: `剛体 B${b.label}`,
      color: b.color,
      latex: `${formatNum(b.mass)}\\ddot{\\mathbf{r}}_{${sub}} = ${joinTerms(transTerms)},\\quad ${formatNum(inertia)}\\dot{\\omega}_{${sub}} = ${joinTerms(rotTerms)}`,
    };
  });

  // 5. 回路の方程式
  const circuitEqs: EquationEntry[] = world.circuits.map((c, i) => ({
    id: c.id,
    kind: 'circuit',
    label: `回路 ${i + 1}`,
    color: INKS.charcoal,
    latex: describeCircuit(world, ctx.entities, c, `${i + 1}`),
  }));
  const networkEqs: EquationEntry[] = networkEquations(world, ctx.entities).map((eq) => ({
    id: eq.partId,
    kind: 'circuit-part',
    label: eq.label,
    color: INKS.charcoal,
    latex: eq.latex,
  }));

  // 6. シリンダーの気体の式
  const cylinderEqs: EquationEntry[] = cylinderEquations(world).map((eq) => ({
    id: eq.cylinderId,
    kind: 'cylinder',
    label: eq.label,
    color: INKS.charcoal,
    latex: eq.latex,
  }));

  // 7. 物体の温度の式
  const heatEqs: EquationEntry[] = heatEquations(world).map(({ body, latex }) => ({
    id: body.id,
    kind: 'body',
    label: `剛体 B${body.label} の熱`,
    color: body.color,
    latex,
  }));

  return {
    kineticEnergy: totals.kinetic,
    rotationalEnergy: totals.rotational,
    potentialEnergy: totals.potential,
    elasticEnergy: totals.elastic,
    internalEnergy: totals.internal,
    bodyHeat: bodies.some((b) => b.heat) ? totals.bodyHeat : null,
    totalEnergy: totals.energy,
    hasNonConservativeForces,
    equations: [
      ...waveEquations(world).map((eq) => ({ ...eq, color: INKS.blue })),
      ...cylinderEqs,
      ...heatEqs,
      ...particleEqs,
      ...bodyEqs,
      ...circuitEqs,
      ...networkEqs,
    ],
  };
}