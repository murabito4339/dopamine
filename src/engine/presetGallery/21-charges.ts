import {
  AMBER,
  body,
  COLORS,
  definePresets,
  INKS,
  PALE,
  pt,
  rodBetween,
  SKY,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '荷電粒子の基本',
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
    {
      id: 'rotating-ion-trap',
      name: '回る電場の罠 (イオントラップ)',
      description: '正 (赤) と負 (青) の電荷を交互に4つ並べ、中央の近くに小さな正電荷を置きました。左の止まった電荷では、すぐに負の電荷へ吸い寄せられます。右のように速く回すと、逃げる向きが次々に入れ替わり、中央に閉じ込められます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95 },
      build: rotatingIonTrap,
    },
    {
      id: 'cycloid-charge-wheel',
      name: '電荷と車輪が描く同じ曲線',
      description: '上向きの電場と手前向きの磁場の中で、静かに放した電荷 (上) と、転がる車輪のふちの点 (下) です。どちらも同じサイクロイドを描きます。電荷の動きは、一定の速さ E/B で進みながら回る運動だからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 88 },
      build: cycloidChargeWheel,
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

/** 四重極の電場は、中央でつり合うが安定ではない。(6kQq/ma³) の平方根より速く回すと閉じ込められる */
function rotatingIonTrap(): WorldState {
  const arm = 0.7;
  const spin = 5;
  const trap = (key: string, cx: number, omega: number) => {
    const electrodes = [0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2;
      return pt(`${key}${i}`, cx + arm * Math.cos(a), arm * Math.sin(a), {
        vx: -omega * arm * Math.sin(a),
        vy: omega * arm * Math.cos(a),
        isFixed: omega === 0,
        mass: 1000,
        charge: i % 2 === 0 ? -1 : 1,
        color: i % 2 === 0 ? NEGATIVE : POSITIVE,
        radius: 11,
      });
    });
    const ion = pt(`${key}_ion`, cx + 0.12, 0.08, { charge: 0.1, color: AMBER, radius: 6 });
    return { electrodes, ion };
  };
  const still = trap('still', -1.1, 0);
  const turning = trap('turning', 1.1, spin);
  const [a, b, c, d] = turning.electrodes;
  return world({
    particles: [...still.electrodes, still.ion, ...turning.electrodes, turning.ion],
    // 4 つの電荷を、形の変わらない枠にして回す
    rods: [rodBetween(a, b), rodBetween(b, c), rodBetween(c, d), rodBetween(d, a), rodBetween(a, c)],
    settings: {
      gravityEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      substeps: 32,
      maxTrailLength: 240,
    },
  });
}

function cycloidChargeWheel(): WorldState {
  const magneticField = 2;
  const radius = 0.35;
  // 静かに放した 1 kg・1 C の電荷は、半径 mE/(qB²) の車輪のふちと同じ動きになる
  const electricFieldY = radius * magneticField ** 2;
  const speed = electricFieldY / magneticField;
  const startX = -1.9;
  const chargeY = 0.6;
  const wheelBottom = -1.4;
  const wheelRadius = radius - 0.04;
  const wheel = body('b_wheel', { kind: 'circle', radius: wheelRadius }, startX, wheelBottom + radius, {
    motionType: 'kinematic',
    color: PALE,
    kinematic: { vx: speed, vy: 0, omega: -magneticField, ampX: 0, ampY: 0, freq: 1 },
  });
  const rimLink = (side: 1 | -1) => ({
    id: `r_rim${side}`,
    aId: 'b_wheel',
    aLocal: { x: side * 0.15, y: -0.2 },
    bId: 'rim',
    length: Math.hypot(0.15, radius - 0.2),
  });
  return world({
    bodies: [wheel],
    particles: [
      pt('charge', startX, chargeY, { charge: 1, color: POSITIVE, radius: 7 }),
      pt('rim', startX, wheelBottom, { mass: 0.1, color: SKY, radius: 4 }),
    ],
    rods: [rimLink(1), rimLink(-1)],
    walls: [wall('w_road', -2.3, wheelBottom - 0.05, 5, wheelBottom - 0.05)],
    settings: { gravityEnabled: false, electricFieldY, magneticField, maxTrailLength: 700 },
  });
}
