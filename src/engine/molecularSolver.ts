import type { ForceBuffer } from './forces';
import { molecularForces } from './molecules';
import type { Subsystem } from './subsystems';
import type { WorldState } from './types';

/**
 * 分子間力の速度の更新を、サブステップの始めと終わりに半分ずつ分ける（速度ベルレ法）。
 * 力の一覧 (forces/) が始めに 1 回分をまとめて加えるので、半分を差し引き、動かした後の位置での
 * 力を半分加える。まとめて加えると、フレームの長さが変わるたびにエネルギーがずれていく。
 */
export class MolecularSolver implements Subsystem {
  constructor(
    private readonly world: WorldState,
    private readonly dt: number
  ) {}

  beforeKick(forces: ForceBuffer): void {
    const { fx, fy } = molecularForces(this.world);
    fx.forEach((f, i) => forces.addToParticle(i, -f / 2, -fy[i] / 2));
  }

  finish(): void {
    const { fx, fy } = molecularForces(this.world);
    this.world.particles.forEach((p, i) => {
      if (p.isFixed || p.mass <= 0) return;
      p.vx += ((fx[i] / 2) * this.dt) / p.mass;
      p.vy += ((fy[i] / 2) * this.dt) / p.mass;
    });
  }
}
