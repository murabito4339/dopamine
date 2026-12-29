import { createFieldSettings } from './fieldSettings';
import { DEFAULT_MOLECULAR_ENERGY } from './molecules';
import { convertLegacyColors } from './palette';
import type { FieldSettings, WorldSettings, WorldState } from './types';

/** 何も置いていないワールド。新しい種類の要素を types.ts に足したら、ここにも足す */
export function createEmptyWorld(settings: WorldSettings): WorldState {
  return {
    time: 0,
    particles: [],
    bodies: [],
    springs: [],
    rods: [],
    ropes: [],
    pulleys: [],
    torsionSprings: [],
    hinges: [],
    sliders: [],
    gears: [],
    thrusters: [],
    walls: [],
    curves: [],
    gasBoxes: [],
    cylinders: [],
    gasPipes: [],
    heatLinks: [],
    circuits: [],
    circuitParts: [],
    fieldRegions: [],
    waveLines: [],
    waveTanks: [],
    events: [],
    settings,
  };
}

/** 古い JSON には無い、場と座標系の設定を初期値で補う */
function importFieldSettings(saved: Partial<FieldSettings>): FieldSettings {
  const base = createFieldSettings();
  return {
    quadraticDrag: saved.quadraticDrag ?? base.quadraticDrag,
    electricFieldX: saved.electricFieldX ?? base.electricFieldX,
    electricFieldY: saved.electricFieldY ?? base.electricFieldY,
    magneticField: saved.magneticField ?? base.magneticField,
    coulombEnabled: saved.coulombEnabled ?? base.coulombEnabled,
    coulombK: saved.coulombK ?? base.coulombK,
    wireK: saved.wireK ?? base.wireK,
    frame: { ...base.frame, ...saved.frame },
  };
}

/** 保存したファイルを読む。古い版に無い項目は初期値で補う。ワールドでなければ null */
export function importWorld(json: string): WorldState | null {
  const parsed = JSON.parse(json) as Partial<WorldState>;
  if (!Array.isArray(parsed.particles) || !parsed.settings) return null;
  const s = parsed.settings;
  const world = createEmptyWorld({
    gravityY: s.gravityY ?? 9.8,
    gravityEnabled: s.gravityEnabled ?? true,
    universalGravitationEnabled: s.universalGravitationEnabled ?? false,
    G: s.G ?? 1.0,
    airDrag: s.airDrag ?? 0,
    substeps: s.substeps ?? 20,
    maxTrailLength: s.maxTrailLength ?? 180,
    particleCollisionsEnabled: s.particleCollisionsEnabled ?? true,
    particleRestitution: s.particleRestitution ?? 0.8,
    particleFriction: s.particleFriction ?? 0.05,
    molecularForceEnabled: s.molecularForceEnabled ?? false,
    molecularEnergy: s.molecularEnergy ?? DEFAULT_MOLECULAR_ENERGY,
    ...importFieldSettings(s),
  });
  const known = world as unknown as Record<string, unknown>;
  const saved = parsed as Record<string, unknown>;
  for (const key of Object.keys(known)) {
    if (key !== 'settings') known[key] = saved[key] ?? known[key];
  }
  world.frameAngle = parsed.frameAngle;
  world.curves = world.curves.map((c) => ({ ...c, mode: c.mode ?? 'ramp' }));
  // sliders が無いのは、暗い背景の配色だったころのファイル
  if (!parsed.sliders) convertLegacyColors(world);
  return world;
}
