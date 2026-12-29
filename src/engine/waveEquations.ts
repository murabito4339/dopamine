import { jointReflection } from './waveLines';
import type { WaveLine, WorldState } from './types';

/** 波動方程式と、波長・固有振動数の式 (LaTeX) */

export interface WaveEquation {
  id: string;
  kind: 'wave-line' | 'wave-tank';
  label: string;
  latex: string;
}

const num = (v: number) => String(Number(v.toPrecision(3)));

/** 行を縦に並べる */
const rows = (lines: string[]) => `\\begin{aligned} ${lines.map((l) => `& ${l}`).join(' \\\\[3pt] ')} \\end{aligned}`;

const wavelength = (speed: number, frequency: number) =>
  `\\lambda = \\frac{v}{f} = \\frac{${num(speed)}}{${num(frequency)}} = ${num(speed / frequency)}\\,\\mathrm{m}`;

function lineEquation(line: WaveLine): string {
  const { speed, joint, source, left, right, length } = line;
  const lines = [
    `\\frac{\\partial^2 y}{\\partial t^2} = v^2 \\frac{\\partial^2 y}{\\partial x^2}, \\quad v = ${num(speed)}\\,\\mathrm{m/s}`,
  ];
  if (joint) {
    const r = jointReflection(speed, joint.speed);
    lines.push(
      `R = \\frac{v_2 - v_1}{v_2 + v_1} = ${num(r)}, \\quad T = \\frac{2 v_2}{v_2 + v_1} = ${num(1 + r)}`
    );
  }
  if (source && source.frequency > 0) lines.push(wavelength(speed, source.frequency));
  if (!joint && left !== 'absorbing' && right !== 'absorbing') {
    lines.push(
      left === right
        ? `f_n = \\frac{n v}{2L} = ${num(speed / (2 * length))}\\,n \\,\\mathrm{Hz} \\quad (n = 1, 2, 3, \\ldots)`
        : `f_n = \\frac{n v}{4L} = ${num(speed / (4 * length))}\\,n \\,\\mathrm{Hz} \\quad (n = 1, 3, 5, \\ldots)`
    );
  }
  return rows(lines);
}

export function waveEquations(world: WorldState): WaveEquation[] {
  const number = (i: number, all: readonly unknown[]) => (all.length > 1 ? ` ${i + 1}` : '');
  return [
    ...world.waveLines.map((line, i) => ({
      id: line.id,
      kind: 'wave-line' as const,
      label: `${line.kind === 'pipe' ? '気柱' : '弦'}${number(i, world.waveLines)}`,
      latex: lineEquation(line),
    })),
    ...world.waveTanks.map((tank, i) => {
      const lines = [
        `\\frac{\\partial^2 h}{\\partial t^2} = v^2 \\left( \\frac{\\partial^2 h}{\\partial x^2} + \\frac{\\partial^2 h}{\\partial y^2} \\right), \\quad v = ${num(tank.speed)}\\,\\mathrm{m/s}`,
      ];
      const frequencies = new Set(tank.sources.map((s) => s.frequency).filter((f) => f > 0));
      if (frequencies.size === 1) lines.push(wavelength(tank.speed, [...frequencies][0]));
      if (tank.regions.length === 1) {
        lines.push(
          `\\frac{\\sin\\theta_1}{\\sin\\theta_2} = \\frac{v_1}{v_2} = ${num(tank.speed / tank.regions[0].speed)}`
        );
      }
      return {
        id: tank.id,
        kind: 'wave-tank' as const,
        label: `水面${number(i, world.waveTanks)}`,
        latex: rows(lines),
      };
    }),
  ];
}
