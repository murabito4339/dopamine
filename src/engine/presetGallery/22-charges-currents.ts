import { COLORS, definePresets, INKS, pin, pt, SKY, VIOLET, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電荷・電流が及ぼし合う力',
  presets: [
    {
      id: 'dipole-lines',
      name: '正負の電荷の電気力線と等電位線',
      description: '実線の電気力線は正の電荷から出て負の電荷に入り、破線の等電位線とどこでも直角に交わります。電荷をドラッグしたり、設定で電気量を変えたりすると、線も変わります。',
      show: { fieldLines: true, equipotentials: true },
      build: dipole,
    },
    {
      id: 'charged-orbit',
      name: 'クーロン力でまわる負電荷',
      description: '中心の正電荷に引かれて負電荷が回ります。距離の2乗に反比例する力なので、惑星と同じ円や楕円の軌道になります。',
      build: chargedOrbit,
    },
    {
      id: 'rutherford',
      name: 'ラザフォード散乱',
      description: '正の電荷のビームを重い原子核に当てます。中心近くを狙った粒子ほど大きく曲がり、正面の粒子ははね返されます。',
      build: rutherford,
    },
    {
      id: 'hanging-currents',
      name: '反発する平行電流',
      description: '糸で吊るした2本の導線を、端から見た図です。逆向きの電流は反発し、重力・張力とつり合う角度まで開いて止まります。片方の電流の符号を設定で変えると、引き合います。',
      show: { fieldLines: true },
      build: hangingCurrents,
    },
  ],
});

function dipole(): WorldState {
  return world({
    particles: [
      pt('plus', -0.8, 0.25, { isFixed: true, charge: 1, color: INKS.positive }),
      pt('minus', 0.8, 0.25, { isFixed: true, charge: -1, color: INKS.negative }),
    ],
    settings: { gravityEnabled: false },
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
      pt('core', 0, 0, { isFixed: true, charge: nucleusCharge, color: INKS.positive, radius: 14 }),
      orbit('e1', 0.6, 1, 1, INKS.negative),
      orbit('e2', 1.15, -1, 1, SKY),
      orbit('e3', 1.6, 1, 0.75, VIOLET),
    ],
    settings: { gravityEnabled: false, coulombK: k, maxTrailLength: 300 },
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
    color: INKS.positive,
    radius: 13,
  });
  return world({
    particles: [nucleus, ...beam],
    settings: { gravityEnabled: false, coulombK: 1.6, maxTrailLength: 320 },
  });
}

function hangingCurrents(): WorldState {
  const length = 1.3;
  const top = 1.7;
  const xs = [-0.2, 0.2];
  return world({
    particles: [
      ...xs.map((x, i) => pin(`hook${i}`, x, top)),
      ...xs.map((x, i) =>
        pt(`wire${i}`, x, top - length, {
          mass: 0.2,
          wireCurrent: i === 0 ? 2 : -2,
          color: INKS.ochre,
        })
      ),
    ],
    ropes: xs.map((_, i) => ({ id: `string${i}`, aId: `hook${i}`, bId: `wire${i}`, length })),
    // 揺れをおさめて、つり合いの位置で止める
    settings: { airDrag: 0.25, maxTrailLength: 0 },
  });
}
