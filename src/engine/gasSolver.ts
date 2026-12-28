import { bounceInGasBox, bounceOffGasBox, gasBoxWalls, isInGasBox, movePiston } from './gas';
import { GAS_WALL, type ForceProbe } from './probe';
import type { Subsystem } from './subsystems';
import type { WallLine, WorldState } from './types';

/** 気体の箱の壁とピストン。箱の中と外の粒子をはね返す */
export class GasSolver implements Subsystem {
  readonly pushObjects = {
    cause: GAS_WALL,
    apply: (probe?: ForceProbe) => this.bounceParticles(probe),
  };

  constructor(
    private readonly world: WorldState,
    private readonly dt: number
  ) {}

  solidWalls(): WallLine[] {
    return this.world.gasBoxes.flatMap(gasBoxWalls);
  }

  private bounceParticles(probe?: ForceProbe): void {
    const { particles, gasBoxes, settings } = this.world;
    for (const box of gasBoxes) {
      const isInside = particles.map((p) => isInGasBox(box, p));
      const pistonVelocity = movePiston(box, this.dt);
      let impulse = 0;
      particles.forEach((p, i) => {
        if (p.isFixed) return;
        if (isInside[i]) impulse += bounceInGasBox(box, p, pistonVelocity);
        else bounceOffGasBox(box, p, pistonVelocity, settings.particleRestitution);
      });
      probe?.addBoxImpulse(box.id, impulse);
    }
  }
}
