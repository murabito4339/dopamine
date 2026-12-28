import { AMBER, COLORS, definePresets, fieldRegion, INKS, pt, wall, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電場・磁場の中の荷電粒子',
  presets: [
    {
      id: 'deflection-plates',
      name: '極板の間を通る電荷',
      description: '極板の間だけに上向きの電場があります。中では放物線、出た後はまっすぐ進みます。曲がる角度の傾きは qEL/mv² なので、速い粒子ほど曲がりません。',
      build: deflectionPlates,
    },
    {
      id: 'cyclotron',
      name: 'サイクロトロン運動 (速くても周期は同じ)',
      description: '一様な磁場の中を、速さの違う4つの電荷が回ります。速いほど円は大きくなりますが、周期 2πm/qB は同じなので同時に出発点へ戻ります。',
      build: cyclotron,
    },
    {
      id: 'velocity-selector',
      name: '速度選別器',
      description: '電気力と磁気力がつり合うのは速さ v = E/B = 2 m/s のときだけ。緑の粒子だけがまっすぐ進んですき間を通り抜けます。',
      build: velocitySelector,
    },
    {
      id: 'mass-spectrometer',
      name: '質量分析器',
      description: '同じ速さの粒子が、右側だけにある磁場へ入ります。半円を描いて左の板に当たり、入口からの距離は質量に比例するので、当たった所から質量がわかります。質量は青から順に1・1.5・2kgです。',
      build: massSpectrometer,
    },
    {
      id: 'cyclotron-accelerator',
      name: 'サイクロトロン (加速器)',
      description: '円形の磁場の中で回る粒子を、中央のすき間の電場が通るたびに加速します。速くなっても半周の時間は変わらないので、一定の周波数で電場の向きを入れ替えれば加速し続けられます。',
      build: cyclotronAccelerator,
    },
    {
      id: 'exb-drift',
      name: 'E×B ドリフト (直交する電場と磁場)',
      description: '上向きの電場と手前向きの磁場。電荷の符号や質量が違っても、平均ではどれも同じ速さ E/B で右へ流れます。',
      camera: { x: -0.6, y: 0, pixelsPerMeter: 130 },
      build: crossedFieldDrift,
    },
  ],
});

/** 重力も電荷どうしの力もない設定 */
const BEAM = { gravityEnabled: false, coulombEnabled: false };

function deflectionPlates(): WorldState {
  const [left, right, half] = [-1.5, 0.1, 0.65];
  return world({
    particles: [3, 4, 5].map((v, i) =>
      pt(`e${i}`, -2.4, 0, { vx: v, charge: 1, color: COLORS[i], radius: 6 })
    ),
    walls: [
      wall('w_minus', left, half, right, half, 0, 0.9, INKS.negative),
      wall('w_plus', left, -half, right, -half, 0, 0.9, INKS.positive),
      wall('w_screen', 2.2, -1.8, 2.2, 1.8, 0, 0.9),
    ],
    fieldRegions: [
      fieldRegion('plates', (left + right) / 2, 0, right - left, 2 * half, { electricY: 3 }),
    ],
    settings: { ...BEAM, maxTrailLength: 260 },
  });
}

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

function massSpectrometer(): WorldState {
  const edge = -1;
  const start = -1.3;
  return world({
    particles: [1, 1.5, 2].map((mass, i) =>
      pt(`ion${i}`, -2.2, start, { vx: 2, mass, charge: 1, color: COLORS[i], radius: 6 })
    ),
    // 粒子の入口のすぐ上から、板を立てる
    walls: [wall('w_plate', edge, start + 0.2, edge, 1.8, 0, 0.9)],
    // 半径は mv/qB なので、質量 1 kg で 2/3 m
    fieldRegions: [fieldRegion('magnet', edge + 1.5, 0.1, 3, 3.6, { magnetic: -3 })],
    settings: { ...BEAM, maxTrailLength: 300 },
  });
}

function cyclotronAccelerator(): WorldState {
  const B = 4;
  const gap = 0.16;
  return world({
    particles: [pt('ion', 0, 0, { charge: 1, color: INKS.positive, radius: 6 })],
    fieldRegions: [
      { ...fieldRegion('magnet', 0, 0, 1, 1, { magnetic: B }), shape: { kind: 'circle', radius: 1.8 } },
      // 1 周の時間 2πm/qB に合わせて、電場の向きを入れ替える
      fieldRegion('gap', 0, 0, gap, 3.6, {
        electricX: 12,
        electricFrequency: B / (2 * Math.PI),
      }),
    ],
    // 外へ出た粒子を受け止める囲い
    walls: [
      wall('w_bottom', -2.1, -2.1, 2.1, -2.1, 0, 0.9),
      wall('w_top', -2.1, 2.1, 2.1, 2.1, 0, 0.9),
      wall('w_left', -2.1, -2.1, -2.1, 2.1, 0, 0.9),
      wall('w_right', 2.1, -2.1, 2.1, 2.1, 0, 0.9),
    ],
    settings: { ...BEAM, maxTrailLength: 500 },
  });
}

function crossedFieldDrift(): WorldState {
  return world({
    particles: [
      pt('plus', -2, 0.9, { charge: 1, color: INKS.positive }),
      pt('heavy', -2, 0.1, { charge: 1, mass: 2.5, color: AMBER }),
      pt('minus', -2, -0.8, { charge: -1, color: INKS.negative }),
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
