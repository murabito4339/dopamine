import { CircuitSolver } from './circuits';
import type { ContactRecord } from './collision';
import { CylinderSolver } from './cylinderSolver';
import type { ForceBuffer } from './forces';
import { GasSolver } from './gasSolver';
import { HeatSolver } from './heatSolver';
import type { EntityIndex } from './links';
import { MolecularSolver } from './molecularSolver';
import { hasMolecularForce } from './molecules';
import { NetworkSolver } from './networkSolver';
import type { ForceProbe } from './probe';
import type { WallLine, WorldState } from './types';

/**
 * 独自の状態（電流・気体など）を持ち、物体と力やエネルギーをやりとりするもの。
 * solver は 1 サブステップの中で、下の順に呼ぶ。必要な段階だけを書けばよい。
 */
export interface Subsystem {
  /** 剛体がぶつかる壁。動く壁もあるので、サブステップごとに読む */
  solidWalls?(): SolidWall[];
  /** 触れた物どうしの力積を、サブステップごとに受け取る入れ物 */
  contactLog?: ContactRecord[];
  /** 1. ほかの力 forces が決まった後、物体を動かす前。isCoupled の力の大きさを決める */
  beforeKick?(forces: ForceBuffer, time: number): void;
  /** 2. 物体を動かして棒や紐の拘束を解いた後、衝突の前 */
  afterMove?(time: number): void;
  /** 3. 衝突の後。物体の速度を直接変える。原因は cause (FORCE_CAUSES の添字) として数える */
  pushObjects?: { cause: number; apply(probe?: ForceProbe): void };
  /** 4. サブステップの終わり */
  finish?(time: number): void;
  /** このフレームでの、エネルギーの出入り。系のエネルギーが増える向きが正 */
  energyFlows?(): EnergyFlow[];
}

export interface SolidWall extends WallLine {
  /** この壁にぶつからない剛体 */
  ignoredIds?: readonly string[];
}

export interface EnergyFlow {
  /** 「変化の内訳」に出す名前 */
  label: string;
  amount: number;
}

/** ワールドにあるものの分だけ作る。新しい種類を足すときは、ここに 1 行加える */
export function createSubsystems(
  world: WorldState,
  entities: EntityIndex,
  invInertias: number[],
  subDt: number
): Subsystem[] {
  const out: Subsystem[] = [];
  if (world.circuits.length > 0) out.push(new CircuitSolver(world, entities, invInertias, subDt));
  if (world.circuitParts.length > 0) {
    out.push(new NetworkSolver(world, entities, invInertias, subDt));
  }
  if (world.cylinders.length > 0) out.push(new CylinderSolver(world, subDt));
  if (world.heatLinks.length > 0 || world.bodies.some((b) => b.heat)) {
    out.push(new HeatSolver(world, subDt));
  }
  if (hasMolecularForce(world)) out.push(new MolecularSolver(world, subDt));
  if (world.gasBoxes.length > 0) out.push(new GasSolver(world, subDt));
  return out;
}
