import { conductorCoupling } from './conductors';
import { anchorSubscript } from './forces';
import type { EntityIndex } from './links';
import { connectParts, coupledCoils, isLead, isOpen, partName } from './networks';
import type { CircuitPart, WorldState } from './types';

/**
 * キルヒホッフの法則の式。
 * 分岐点ごとに「流れ込む電流の和 = 流れ出る電流の和」、
 * 独立な閉路ごとに「起電力の和 = 電圧の降下の和」を書く。
 */

interface Branch {
  part: CircuitPart;
  a: number;
  b: number;
  /** 枝分かれせずに並ぶ部品は、同じ電流の記号を使う */
  symbol: string;
  /** symbol の正の向きが、端 1 から端 2 への向きと同じなら 1 */
  sign: 1 | -1;
}

/** 係数の符号と、符号を除いた式 */
interface Term {
  sign: number;
  text: string;
}

export interface NetworkEquation {
  /** 式を選んだときに選ばれる部品 */
  partId: string;
  label: string;
  latex: string;
}

const named = (letter: string, p: CircuitPart) => `${letter}_{\\text{${partName(p)}}}`;

/** 有効数字 3 桁。電気容量のような小さな値も、0 に丸めない */
const digits = (value: number) => String(Number(value.toPrecision(3)));
/** 係数の 1 は書かない */
const times = (value: number, text: string) => (digits(value) === '1' ? text : `${digits(value)}\\,${text}`);
/** 電流の時間変化 */
const rate = (symbol: string) => symbol.replace('I', '\\dot{I}');

function joinTerms(terms: readonly Term[]): string {
  if (terms.length === 0) return '0';
  return terms
    .map(({ sign, text }, i) => (i === 0 ? (sign < 0 ? '-' : '') : sign < 0 ? ' - ' : ' + ') + text)
    .join('');
}

export function networkEquations(world: WorldState, entities: EntityIndex): NetworkEquation[] {
  if (world.circuitParts.length === 0) return [];
  const branches = findBranches(world.circuitParts);
  return [...junctionEquations(branches), ...loopEquations(world, entities, branches)];
}

function branchesByNode(branches: readonly Branch[]): Map<number, Branch[]> {
  const map = new Map<number, Branch[]>();
  for (const branch of branches) {
    for (const node of [branch.a, branch.b]) map.set(node, [...(map.get(node) ?? []), branch]);
  }
  return map;
}

/** 電流の流れうる部品。行き止まりの先は除き、枝ごとに電流の記号を決める */
function findBranches(parts: readonly CircuitPart[]): Branch[] {
  const { ends, nodeOf } = connectParts(parts);
  const isSource = (p: CircuitPart) => p.kind === 'battery' || p.kind === 'ac';
  let branches: Branch[] = parts
    .filter((p) => !isLead(p) && !isOpen(p))
    .map((part): Branch => {
      const [a, b] = ends.get(part)!.map((point) => nodeOf[point]);
      return { part, a, b, symbol: '', sign: 1 };
    })
    .filter(({ a, b }) => a !== b);

  for (;;) {
    const byNode = branchesByNode(branches);
    const rest = branches.filter(({ a, b }) => byNode.get(a)!.length > 1 && byNode.get(b)!.length > 1);
    if (rest.length === branches.length) break;
    branches = rest;
  }

  const byNode = branchesByNode(branches);
  // 電流の正の向きは、電源のある枝では電源の向きにそろえる
  const ordered = [...branches].sort((p, q) => Number(isSource(q.part)) - Number(isSource(p.part)));
  for (const first of ordered) {
    if (first.symbol) continue;
    first.symbol = named('I', first.part);
    for (const isForward of [true, false]) {
      let branch = first;
      let node = isForward ? first.b : first.a;
      for (;;) {
        const next = byNode.get(node)!.find((other) => other !== branch);
        if (byNode.get(node)!.length !== 2 || !next || next.symbol) break;
        next.symbol = first.symbol;
        next.sign = (next.a === node) === isForward ? 1 : -1;
        node = next.a === node ? next.b : next.a;
        branch = next;
      }
    }
  }
  return branches;
}

function junctionEquations(branches: readonly Branch[]): NetworkEquation[] {
  const groups = spanningTree(branches).islands;
  const equations: NetworkEquation[] = [];
  const byNode = branchesByNode(branches);
  for (const nodes of groups) {
    // 1 つのまとまりの中では、最後の 1 点の式は、ほかの式から導ける
    const junctions = nodes.filter((node) => byNode.get(node)!.length > 2).slice(0, -1);
    for (const node of junctions) {
      const flowsIn: string[] = [];
      const flowsOut: string[] = [];
      for (const { a, symbol, sign } of byNode.get(node)!) {
        (a === node === sign > 0 ? flowsOut : flowsIn).push(symbol);
      }
      equations.push({
        partId: byNode.get(node)![0].part.id,
        label: '分岐点の電流',
        latex: `${flowsIn.join(' + ') || '0'} = ${flowsOut.join(' + ') || '0'}`,
      });
    }
  }
  return equations;
}

/** 節点を結ぶ木。木に入らない枝が 1 本あるごとに、独立な閉路が 1 つできる */
function spanningTree(branches: readonly Branch[]) {
  const byNode = branchesByNode(branches);
  const parent = new Map<number, { branch: Branch; node: number } | null>();
  const inTree = new Set<Branch>();
  const islands: number[][] = [];
  // 枝の多い点から広げると、閉路が短くなる
  const starts = [...byNode.keys()].sort((p, q) => byNode.get(q)!.length - byNode.get(p)!.length);
  for (const start of starts) {
    if (parent.has(start)) continue;
    parent.set(start, null);
    const queue = [start];
    for (const node of queue) {
      for (const branch of byNode.get(node)!) {
        const other = branch.a === node ? branch.b : branch.a;
        if (parent.has(other)) continue;
        parent.set(other, { branch, node });
        inTree.add(branch);
        queue.push(other);
      }
    }
    islands.push(queue);
  }
  return { parent, inTree, islands };
}

function loopEquations(
  world: WorldState,
  entities: EntityIndex,
  branches: readonly Branch[]
): NetworkEquation[] {
  const { parent, inTree } = spanningTree(branches);
  const pathToRoot = (start: number) => {
    const path: { branch: Branch; from: number }[] = [];
    let node = start;
    for (let up = parent.get(node); up; up = parent.get(node)) {
      path.push({ branch: up.branch, from: node });
      node = up.node;
    }
    return path;
  };

  return branches
    .filter((branch) => !inTree.has(branch))
    .map((closing) => {
      // 端 2 から木をたどって端 1 に戻る。両方の道に共通の部分は通らない
      const back = pathToRoot(closing.b);
      const ahead = pathToRoot(closing.a);
      while (back.length > 0 && ahead.length > 0 && back.at(-1)!.branch === ahead.at(-1)!.branch) {
        back.pop();
        ahead.pop();
      }
      const steps = [
        { branch: closing, direction: 1 },
        ...back.map(({ branch, from }) => ({ branch, direction: branch.a === from ? 1 : -1 })),
        ...ahead
          .reverse()
          .map(({ branch, from }) => ({ branch, direction: branch.b === from ? 1 : -1 })),
      ];
      const sources: Term[] = [];
      const drops: Term[] = [];
      for (const { branch, direction } of steps) {
        describePart(world, entities, branches, branch, direction, sources, drops);
      }
      const first = sources[0] ?? drops[0];
      if (first && first.sign < 0) for (const term of [...sources, ...drops]) term.sign *= -1;
      return {
        partId: closing.part.id,
        label: `${steps.map(({ branch }) => partName(branch.part)).join('–')} の閉路`,
        latex: `${joinTerms(sources)} = ${joinTerms(drops)}`,
      };
    });
}

/** 部品を direction の向きに通るときの、起電力と電圧の降下 */
function describePart(
  world: WorldState,
  entities: EntityIndex,
  branches: readonly Branch[],
  { part, symbol, sign: along }: Branch,
  direction: number,
  sources: Term[],
  drops: Term[]
): void {
  const dropBy = (resistance: number) => {
    if (resistance > 0) drops.push({ sign: direction * along, text: times(resistance, symbol) });
  };
  switch (part.kind) {
    case 'resistor':
      dropBy(part.resistance);
      break;
    case 'battery':
      sources.push({
        sign: part.voltage < 0 ? -direction : direction,
        text: digits(Math.abs(part.voltage)),
      });
      dropBy(part.resistance);
      break;
    case 'ac':
      sources.push({
        sign: direction,
        text: `${digits(part.amplitude)}\\sin(2\\pi \\cdot ${digits(part.frequency)}\\,t)`,
      });
      break;
    case 'capacitor':
      drops.push({
        sign: direction,
        text: `\\frac{${named('Q', part)}}{${digits(part.capacitance / part.separation)}}`,
      });
      break;
    case 'inductor': {
      drops.push({ sign: direction * along, text: times(part.inductance, rate(symbol)) });
      for (const { a, b, mutual } of coupledCoils(world.circuitParts)) {
        const other = a === part ? b : b === part ? a : null;
        const partner = branches.find((branch) => branch.part === other);
        if (!partner || mutual === 0) continue;
        drops.push({
          sign: direction * partner.sign * Math.sign(mutual),
          text: times(Math.abs(mutual), rate(partner.symbol)),
        });
      }
      dropBy(part.resistance);
      break;
    }
    case 'bulb':
    case 'diode':
      drops.push({ sign: direction, text: named('V', part) });
      break;
    case 'conductor': {
      dropBy(part.resistance);
      const anchor = entities.anchor(part.conductor.targetId, part.conductor.targetLocal);
      const coupling = anchor ? conductorCoupling(world, part.conductor, anchor) : 0;
      if (!anchor || coupling === 0) break;
      sources.push({
        sign: -direction * Math.sign(coupling),
        text: `${digits(Math.abs(coupling))}\\,\\hat{\\mathbf{e}}_{\\text{${partName(part)}}} \\cdot \\mathbf{v}_{${anchorSubscript(anchor)}}`,
      });
    }
  }
}
