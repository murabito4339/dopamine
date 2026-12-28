import {
  body,
  circuit,
  COLORS,
  createLoop,
  definePresets,
  fieldRegion,
  INKS,
  pin,
  PINK,
  pt,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '場の範囲と力線',
  presets: [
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
      id: 'deflection-plates',
      name: '極板の間を通る電荷',
      description: '極板の間だけに上向きの電場があります。中では放物線、出た後はまっすぐ進みます。曲がる角度の傾きは qEL/mv² なので、速い粒子ほど曲がりません。',
      build: deflectionPlates,
    },
    {
      id: 'loop-through-field',
      name: '磁場を横切るコイル',
      description: 'ほぼ一定の速さで往復する重いコイルです。電流が流れるのは、磁場に入るときと出るときだけです。中を貫く磁場の量が変わらない間は流れません。入るときと出るときでは、向きが逆になります。',
      camera: { x: 0, y: -0.35, pixelsPerMeter: 125 },
      build: loopThroughField,
    },
    {
      id: 'loops-falling',
      name: '磁場に落ちるコイル (ブレーキ)',
      description: '左の回路は閉じ、右はスイッチが開いています。磁場に入ると左だけに電流が流れ、上向きの力を受けて急に遅くなります。全体が磁場に入ると電流が止まり、また加速します。',
      camera: { x: 0, y: 0.35, pixelsPerMeter: 105 },
      build: loopsFalling,
    },
    {
      id: 'dipole-lines',
      name: '正負の電荷の電気力線と等電位線',
      description: '実線の電気力線は正の電荷から出て負の電荷に入り、破線の等電位線とどこでも直角に交わります。電荷をドラッグしたり、設定で電気量を変えたりすると、線も変わります。',
      show: { fieldLines: true, equipotentials: true },
      build: dipole,
    },
    {
      id: 'hanging-currents',
      name: '反発する平行電流',
      description: '糸で吊るした2本の導線を、端から見た図です。逆向きの電流は反発し、重力・張力とつり合う角度まで開いて止まります。片方の電流の符号を設定で変えると、引き合います。',
      show: { fieldLines: true },
      build: hangingCurrents,
    },
    {
      id: 'field-boundary-drift',
      name: '磁場の境目を縫って進む電荷',
      description: '上の段は、境目の下の磁場が上の2倍です。大きい半円と小さい半円をつなぎながら、直径の差だけ右へずれていきます。下の段は、上下で磁場の向きが逆です。曲がる向きが入れ替わるので、蛇行しながら速く進みます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 90 },
      build: fieldBoundaryDrift,
    },
  ],
});

/** 重力も電荷どうしの力もない設定 */
const BEAM = { gravityEnabled: false, coulombEnabled: false };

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

function loopThroughField(): WorldState {
  const [width, height] = [0.7, 0.6];
  return world({
    bodies: [
      body('loop', { kind: 'rect', width, height }, -1.9, 0.5, {
        // 重くして、電流が受ける力で遅くならないようにする
        mass: 5000,
        vx: 0.5,
        friction: 0,
      }),
    ],
    walls: [wall('w_left', -2.5, -0.5, -2.5, 1.5, 1, 0), wall('w_right', 2.5, -0.5, 2.5, 1.5, 1, 0)],
    circuits: [circuit('coil', 0, -1.4, createLoop('loop', width, height))],
    fieldRegions: [fieldRegion('magnet', 0, 0.5, 1.6, 1.6, { magnetic: 4 })],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function loopsFalling(): WorldState {
  const [width, height] = [0.7, 0.6];
  const xs = [-1.1, 1.1];
  return world({
    bodies: xs.map((x, i) =>
      body(`loop${i}`, { kind: 'rect', width, height }, x, 1.1, {
        mass: 0.3,
        color: i === 0 ? SKY : PINK,
        restitution: 0,
      })
    ),
    walls: [wall('w_floor', -2.2, -1.9, 2.2, -1.9, 0, 0.5)],
    circuits: xs.map((x, i) =>
      circuit(`c${i}`, x, 2.4, createLoop(`loop${i}`, width, height), { closed: i === 0 })
    ),
    fieldRegions: [fieldRegion('magnet', 0, -0.75, 4.4, 1.7, { magnetic: 3 })],
    settings: { maxTrailLength: 0 },
  });
}

function dipole(): WorldState {
  return world({
    particles: [
      pt('plus', -0.8, 0.25, { isFixed: true, charge: 1, color: INKS.positive }),
      pt('minus', 0.8, 0.25, { isFixed: true, charge: -1, color: INKS.negative }),
    ],
    settings: { gravityEnabled: false },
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

function fieldBoundaryDrift(): WorldState {
  const [halfWidth, depth] = [2.1, 0.8];
  const speed = 1.5;
  // 1 kg・1 C の電荷の半径は v/B
  const lane = (key: string, y: number, above: number, below: number, color: string) => ({
    particle: pt(`q_${key}`, -1.8, y, { vy: speed, charge: 1, color, radius: 6 }),
    regions: [
      fieldRegion(`${key}_above`, 0, y + depth / 2, 2 * halfWidth, depth, { magnetic: above }),
      fieldRegion(`${key}_below`, 0, y - depth / 2, 2 * halfWidth, depth, { magnetic: below }),
    ],
  });
  const lanes = [lane('strength', 1, 3, 6, SKY), lane('direction', -1, 3, -3, PINK)];
  return world({
    particles: lanes.map((l) => l.particle),
    fieldRegions: lanes.flatMap((l) => l.regions),
    walls: [wall('w_end', halfWidth, -1.8, halfWidth, 1.8, 0, 0.9)],
    settings: { ...BEAM, maxTrailLength: 1000 },
  });
}
