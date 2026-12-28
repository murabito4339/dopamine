import {
  AMBER,
  body,
  definePresets,
  PALE,
  PINK,
  pt,
  rampCurve,
  seededRandom,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '気体の温度と圧力',
  presets: [
    {
      id: 'tidally-locked-climate',
      name: '潮汐ロック惑星の昼夜気候',
      description:
        '昼の側（左）と夜の側（右）が入れ替わらない惑星の、大気の循環をまねた模型です。昼の熱い地表にはね上げられた空気（青）は、上空を夜へ流れて冷え、氷の斜面をすべって昼へ戻ります。重い砂塵（黄土色）は動きが遅く、昼の側に長くとどまります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 115 },
      build: tidallyLockedClimate,
    },
  ],
});

function tidallyLockedClimate(): WorldState {
  const rand = seededRandom(42);

  // 昼側の上昇気流を右（夜側）へ導く対流圏の天井 (x: -1.42 -> -0.10)
  const daySkyPoints = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return {
      x: -1.42 + 1.32 * t,
      y: 0.25 + 0.93 * t + 0.18 * Math.sin(Math.PI * t),
    };
  });

  // 夜側の冷たい上空 (x: -0.10 -> 1.42)
  const nightSkyPoints = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return {
      x: -0.1 + 1.52 * t,
      y: 1.18 - 0.28 * t + 0.06 * Math.sin(Math.PI * t),
    };
  });

  // 昼側の熱い地表（上下振動で粒子に熱エネルギーを与える）
  const hotGround = body('hot-ground', { kind: 'rect', width: 1.0, height: 0.12 }, -0.9, -1.0, {
    motionType: 'kinematic',
    color: PINK,
    kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0.06, freq: 5.5 },
  });

  const particles = [];
  let idx = 0;

  // 昼側エリアに初期配置（4列 x 4段 = 16個：空気12個 + 重い砂塵4個）
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      const x = -1.2 + col * 0.21 + (rand() - 0.5) * 0.03;
      const y = -0.65 + row * 0.22 + (rand() - 0.5) * 0.03;
      const isDust = row < 2 && (col + row) % 2 === 0;
      particles.push(
        pt(`air${idx++}`, x, y, {
          mass: isDust ? 1.8 : 0.5,
          radius: isDust ? 11 : 9,
          color: isDust ? AMBER : SKY,
        })
      );
    }
  }

  // 夜側の氷河斜面の上に初期配置（6列 x 2段 = 12個：空気10個 + 砂塵2個）
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 2; row++) {
      const x = -0.1 + col * 0.25 + (rand() - 0.5) * 0.03;
      const slopeY = -0.85 + ((x + 0.38) * 0.8) / 1.8;
      const y = slopeY + 0.22 + row * 0.25;
      const isDust = row === 0 && col % 3 === 1;
      particles.push(
        pt(`air${idx++}`, x, y, {
          mass: isDust ? 1.8 : 0.5,
          radius: isDust ? 11 : 9,
          color: isDust ? AMBER : SKY,
        })
      );
    }
  }

  return world({
    particles,
    bodies: [hotGround],
    walls: [
      // 昼側の左壁・底の受け皿・段差壁
      wall('left-wall', -1.42, -1.15, -1.42, 0.25, 0.85, 0.01),
      wall('hot-guard-bottom', -1.42, -1.15, -0.38, -1.15, 0.8, 0.01),
      wall('step-wall', -0.38, -1.15, -0.38, -0.85, 0.5, 0.01),
      // 夜側の冷たい氷河斜面と右壁（低い反発係数で粒子を冷却する）
      wall('cold-slope', 1.42, -0.05, -0.38, -0.85, 0.1, 0.01),
      wall('right-wall', 1.42, -0.05, 1.42, 0.9, 0.1, 0.01),
    ],
    curves: [
      rampCurve('day-sky', daySkyPoints, 0.9, SLATE),
      rampCurve('night-sky', nightSkyPoints, 0.15, PALE),
    ],
    settings: {
      particleCollisionsEnabled: true,
      particleRestitution: 0.9,
      particleFriction: 0.02,
      maxTrailLength: 45,
      substeps: 24,
    },
  });
}