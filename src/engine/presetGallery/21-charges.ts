import {
  AMBER,
  COLORS,
  definePresets,
  INKS,
  pt,
  SKY,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電磁気学',
  presets: [
    {
      id: 'cyclotron',
      name: 'サイクロトロン運動 (速くても周期は同じ)',
      description: '一様な磁場の中を、速さの違う4つの電荷が回ります。速いほど円は大きくなりますが、周期 2πm/qB は同じなので同時に出発点へ戻ります。',
      build: cyclotron,
    },
    {
      id: 'exb-drift',
      name: 'E×B ドリフト (直交する電場と磁場)',
      description: '上向きの電場と手前向きの磁場。電荷の符号や質量が違っても、平均ではどれも同じ速さ E/B で右へ流れます。',
      camera: { x: -0.6, y: 0, pixelsPerMeter: 130 },
      build: crossedFieldDrift,
    },
    {
      id: 'velocity-selector',
      name: '速度選別器',
      description: '電気力と磁気力がつり合うのは速さ v = E/B = 2 m/s のときだけ。緑の粒子だけがまっすぐ進んですき間を通り抜けます。',
      build: velocitySelector,
    },
    {
      id: 'rutherford',
      name: 'ラザフォード散乱',
      description: '正の電荷のビームを重い原子核に当てます。中心近くを狙った粒子ほど大きく曲がり、正面の粒子ははね返されます。',
      build: rutherford,
    },
    {
      id: 'charged-orbit',
      name: 'クーロン力でまわる負電荷',
      description: '中心の正電荷に引かれて負電荷が回ります。距離の2乗に反比例する力なので、惑星と同じ円や楕円の軌道になります。',
      build: chargedOrbit,
    },
  ],
});

function cyclotron(): WorldState {
  // 速さが違っても、どの粒子も周期 2πm/(qB) で出発点に戻る
  return world({
    particles: [1, 2, 3, 4].map((v, i) =>
      pt(`q${i}`, 0, -1.1, { vx: -v, charge: 1, color: COLORS[i], radius: 8 })
    ),
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      magneticField: 3.2,
      maxTrailLength: 110,
    },
  });
}

const POSITIVE = INKS.positive;

const NEGATIVE = INKS.negative;

function crossedFieldDrift(): WorldState {
  return world({
    particles: [
      pt('plus', -2, 0.9, { charge: 1, color: POSITIVE }),
      pt('heavy', -2, 0.1, { charge: 1, mass: 2.5, color: AMBER }),
      pt('minus', -2, -0.8, { charge: -1, color: NEGATIVE }),
    ],
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      electricFieldY: 2,
      magneticField: 5,
      maxTrailLength: 420,
    },
  });
}

function velocitySelector(): WorldState {
  const E = 6;
  const B = 3;
  // v = E/B = 2 m/s の粒子だけが、電気力と磁気力がつり合って直進する
  const speeds = [1.2, 1.6, 2, 2.4, 2.8];
  const slit = 0.13;
  return world({
    particles: speeds.map((v, i) =>
      pt(`v${i}`, -2, 0, { vx: v, charge: 1, mass: 3, color: COLORS[i], radius: 6 })
    ),
    walls: [
      wall('w_up', 1.2, slit, 1.2, 1.5, 0, 0.9),
      wall('w_down', 1.2, -slit, 1.2, -1.5, 0, 0.9),
      // すき間の入口。外れた粒子が壁を伝って入り込むのを防ぐ
      wall('w_lip_up', 0.75, slit, 1.2, slit, 0, 0.9),
      wall('w_lip_down', 0.75, -slit, 1.2, -slit, 0, 0.9),
      wall('w_top', -2.1, 1.5, 1.2, 1.5, 0, 0.9),
      wall('w_bottom', -2.1, -1.5, 1.2, -1.5, 0, 0.9),
    ],
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      electricFieldY: E,
      magneticField: B,
      maxTrailLength: 260,
    },
  });
}

function rutherford(): WorldState {
  const beam = Array.from({ length: 13 }, (_, i) => {
    const b = (i - 6) * 0.13;
    return pt(`a${i}`, -2.6, b, { vx: 3, charge: 0.04, color: COLORS[i % 6], radius: 5 });
  });
  const nucleus = pt('nucleus', 0, 0, {
    isFixed: true,
    charge: 20,
    color: POSITIVE,
    radius: 13,
  });
  return world({
    particles: [nucleus, ...beam],
    settings: { gravityEnabled: false, coulombK: 1.6, maxTrailLength: 320 },
  });
}

function chargedOrbit(): WorldState {
  const k = 5;
  const nucleusCharge = 20;
  const q = 0.02; // 負電荷どうしの反発が無視できるくらい小さくする
  const orbit = (id: string, r: number, direction: 1 | -1, speedRatio: number, color: string) =>
    pt(id, r, 0, {
      vy: direction * speedRatio * Math.sqrt((k * nucleusCharge * q) / r),
      charge: -q,
      color,
      radius: 6,
    });
  return world({
    particles: [
      pt('core', 0, 0, { isFixed: true, charge: nucleusCharge, color: POSITIVE, radius: 14 }),
      orbit('e1', 0.6, 1, 1, NEGATIVE),
      orbit('e2', 1.15, -1, 1, SKY),
      orbit('e3', 1.6, 1, 0.75, VIOLET),
    ],
    settings: { gravityEnabled: false, coulombK: k, maxTrailLength: 300 },
  });
}
