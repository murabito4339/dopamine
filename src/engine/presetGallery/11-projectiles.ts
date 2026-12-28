import { AMBER, COLORS, definePresets, distance, INKS, pt, SKY, wall, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '落下・放物運動',
  presets: [
    {
      id: 'projectile-fan',
      name: '投げる角度くらべ (15°〜75°)',
      description: '同じ速さで角度だけ変えて投げます。45°が最も遠くへ飛び、30°と60°、15°と75°は同じ場所に落ちます。',
      build: projectileFan,
    },
    {
      id: 'monkey-hunting',
      name: 'モンキーハンティング',
      description: '玉を撃つと同時に的が落下を始めます。どちらも同じだけ落ちるので、まっすぐ狙った玉は必ず当たります。',
      build: monkeyHunting,
    },
    {
      id: 'projectile-split',
      name: '空中で分裂する玉',
      description: '青い玉は、いちばん高い所で2つに分かれます。灰色は分裂しない玉です。2つの真ん中は灰色と同じ放物線を進み、着地した2つの中点に灰色が落ちます。',
      build: projectileSplit,
    },
    {
      id: 'terminal-velocity',
      name: '終端速度 (重いほど速く落ちる)',
      description: '速度の2乗に比例する抵抗の中では、重力とつり合う速さ √(mg/c) で頭打ちになります。質量は左から 0.25・1・4 kg です。',
      build: terminalVelocity,
    },
  ],
});

function projectileFan(): WorldState {
  const v = 5.8;
  return world({
    particles: [15, 30, 45, 60, 75].map((deg, i) => {
      const a = (deg * Math.PI) / 180;
      return pt(`p${i}`, -1.8, -1.12, {
        vx: v * Math.cos(a),
        vy: v * Math.sin(a),
        color: COLORS[i],
        radius: 8,
      });
    }),
    walls: [wall('w_floor', -2.3, -1.2, 2.3, -1.2, 0, 1)],
    settings: { maxTrailLength: 400 },
  });
}

function monkeyHunting(): WorldState {
  const from = { x: -1.9, y: -1.0 };
  const target = { x: 1.5, y: 1.5 };
  const d = distance(from, target);
  const v = 9;
  return world({
    particles: [
      pt('bullet', from.x, from.y, {
        vx: (v * (target.x - from.x)) / d,
        vy: (v * (target.y - from.y)) / d,
        mass: 0.4,
        color: SKY,
        radius: 7,
      }),
      pt('monkey', target.x, target.y, { color: AMBER, radius: 14 }),
    ],
    walls: [wall('w_floor', -2.3, -1.3, 2.8, -1.3, 0.5, 0.3)],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0.4, maxTrailLength: 300 },
  });
}

function projectileSplit(): WorldState {
  const launch = { vx: 2, vy: 6.3 };
  return world({
    particles: [
      pt('whole', -2, -1.3, { ...launch, color: INKS.silver, radius: 8 }),
      pt('shell', -2, -1.3, { ...launch, color: SKY, radius: 10 }),
    ],
    walls: [wall('w_ground', -2.6, -1.4, 2.6, -1.4, 0, 1)],
    events: [
      {
        id: 'burst',
        // 頂点に着く時刻 v/g。エネルギー 2 J で、後ろの半分がちょうど止まる
        trigger: { kind: 'time', time: launch.vy / 9.8 },
        action: { kind: 'split', targetId: 'shell', ratio: 0.5, energy: 2, angle: 0 },
      },
    ],
    settings: { maxTrailLength: 200 },
  });
}

function terminalVelocity(): WorldState {
  return world({
    particles: [0.25, 1, 4].map((mass, i) =>
      pt(`m${i}`, (i - 1) * 0.9, 2.6, { mass, color: COLORS[i], radius: 6 + i * 4 })
    ),
    walls: [wall('w_ground', -2, -2.4, 2, -2.4, 0, 0.5)],
    settings: { quadraticDrag: 1, maxTrailLength: 200 },
  });
}
