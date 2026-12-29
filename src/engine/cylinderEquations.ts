import { energyChange } from './cylinderMonitor';
import {
  chamberLabel,
  chamberNumber,
  chamberVolumes,
  describeCycle,
  GAS_CONSTANT,
  isCyclePossible,
  isInsulated,
  pistonsOf,
  pressureOf,
} from './cylinders';
import type { Cylinder, GasChamber, WorldState } from './types';

/** 部屋ごとの、状態方程式と、いまの変化で成り立つ式 (LaTeX) */

export interface CylinderEquation {
  cylinderId: string;
  label: string;
  latex: string;
}

/** 有効数字 3 桁。大きい数と小さい数は 10 の累乗で書く */
function formatScientific(value: number): string {
  const size = Math.abs(value);
  if (size === 0) return '0';
  if (size >= 0.01 && size < 1e4) return String(Number(value.toPrecision(3)));
  const power = Math.floor(Math.log10(size));
  return `${(value / 10 ** power).toFixed(2)}\\times 10^{${power}}`;
}

/** いま一定に保たれている量。なければ null */
function describeProcess(world: WorldState, c: Cylinder, g: GasChamber, k: number): string | null {
  const i = chamberNumber(world, c, k);
  const adiabatic = `p_{${i}} V_{${i}}^{${g.freedom + 2}/${g.freedom}} = \\text{const.}`;
  const isothermal = `p_{${i}} V_{${i}} = \\text{const.}`;
  if (c.cycle) {
    const stage = isCyclePossible(c.cycle, g) ? describeCycle(c.cycle, g).stages[c.cycle.stage] : null;
    if (stage?.kind === 'adiabatic') return adiabatic;
    return stage?.kind === 'isothermal' ? isothermal : null;
  }
  if (isInsulated(c, g)) return c.partitionConductance > 0 && c.chambers.length > 1 ? null : adiabatic;
  return g.bath && g.bath.conductance === undefined ? isothermal : null;
}

export function cylinderEquations(world: WorldState): CylinderEquation[] {
  return world.cylinders.flatMap((c) => {
    const volumes = chamberVolumes(c, pistonsOf(world, c));
    return c.chambers.flatMap((g, k): CylinderEquation[] => {
      const label = chamberLabel(world, c, k);
      const entry = (text: string, latex: string) => ({
        cylinderId: c.id,
        label: `${label} の${text}`,
        latex,
      });
      if (g.amount <= 0) return [entry('状態', `p_{${chamberNumber(world, c, k)}} = 0`)];
      const i = chamberNumber(world, c, k);
      const p = formatScientific(pressureOf(g, volumes[k]));
      const v = formatScientific(volumes[k]);
      const process = describeProcess(world, c, g, k);
      const num = (x: number) => (Math.abs(x) < 0.05 ? '0' : x.toFixed(1));
      return [
        entry(
          '状態方程式',
          `p_{${i}} V_{${i}} = nRT_{${i}}:\\; ${p} \\cdot ${v} = ${formatScientific(g.amount)} \\cdot ${GAS_CONSTANT} \\cdot ${g.temperature.toFixed(0)}`
        ),
        entry(
          '熱力学第 1 法則',
          `\\Delta U = Q - W:\\; ${num(energyChange(g))} = ${num(g.heatIn - g.heatOut)} - ${g.work < -0.05 ? `(${num(g.work)})` : num(g.work)}`
        ),
        ...(process ? [entry('いまの変化', process)] : []),
      ];
    });
  });
}
