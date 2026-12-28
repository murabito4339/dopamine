import {
  AMBER,
  body,
  COLORS,
  createFieldSettings,
  definePresets,
  pin,
  PINK,
  pt,
  rotatingFrame,
  wall,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '座標系',
  category: '回転系・加速系',
  presets: [
    {
      id: 'accelerating-train',
      name: '発進する電車の中',
      description: '右へ加速する電車の中の系です。後ろ向きの慣性力でつり革は tanθ = A/g だけ傾き、ボールは後ろへ転がります。摩擦のある箱は動きません。',
      build: acceleratingTrain,
    },
    {
      id: 'coriolis-throw',
      name: '回転台から投げたボール (コリオリ力)',
      description: '回転台の上で見ると、力を受けないボールが渦を描いて曲がります。右の「慣性系から見た姿で描く」を入れると、同じ動きが直線に見えます。',
      build: coriolisThrow,
    },
    {
      id: 'foucault',
      name: 'フーコーの振り子 (真上から)',
      description: '回転する地面から見ると、振り子の振れる面が少しずつ回り、花のような軌跡を描きます。地球の自転を示した有名な実験です。',
      build: foucault,
    },
  ],
});

function acceleratingTrain(): WorldState {
  const hook = pin('hook', -0.7, 1.35);
  const bob = pt('bob', -0.7, 0.25, { color: AMBER, radius: 11 });
  return world({
    particles: [hook, bob],
    ropes: [{ id: 'rp_bob', aId: 'hook', bId: 'bob', length: 1.1 }],
    bodies: [
      body('b_ball', { kind: 'circle', radius: 0.13 }, 0.6, -0.57, { friction: 0.6 }),
      body('b_box', { kind: 'rect', width: 0.34, height: 0.3 }, 1.2, -0.55, {
        color: PINK,
        friction: 0.6,
      }),
    ],
    walls: [
      wall('w_floor', -1.9, -0.7, 1.9, -0.7, 0, 0.6),
      wall('w_roof', -1.9, 1.35, 1.9, 1.35, 0.3, 0),
      wall('w_back', -1.9, -0.7, -1.9, 1.35, 0.3, 0),
      wall('w_front', 1.9, -0.7, 1.9, 1.35, 0.3, 0),
    ],
    settings: {
      airDrag: 0.12,
      maxTrailLength: 120,
      frame: { ...createFieldSettings().frame, kind: 'accelerating', accelX: 3, accelY: 0 },
    },
  });
}

function coriolisThrow(): WorldState {
  // 回転台の中心から 6 方向へ投げる。慣性系では等速直線運動
  return world({
    particles: Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      return pt(`b${i}`, 0, 0, {
        vx: 0.3 * Math.cos(a),
        vy: 0.3 * Math.sin(a),
        color: COLORS[i],
        radius: 7,
      });
    }),
    settings: { gravityEnabled: false, maxTrailLength: 420, frame: rotatingFrame(0.9) },
  });
}

function foucault(): WorldState {
  const omega = 0.35;
  const x0 = 1.6;
  // 真上から見た振り子。中心へ引くばねで、小さな振れの復元力を表す
  return world({
    particles: [pin('center', 0, 0), pt('bob', x0, 0, { color: AMBER, radius: 11 })],
    springs: [{ id: 's_bob', aId: 'center', bId: 'bob', k: 9.8, damping: 0, restLength: 0 }],
    settings: { gravityEnabled: false, maxTrailLength: 500, frame: rotatingFrame(omega) },
  });
}
