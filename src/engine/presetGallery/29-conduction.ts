import {
  addGasParticles,
  AMBER,
  barOn,
  body,
  circuit,
  createGasBox,
  definePresets,
  DEG,
  fieldRegion,
  gasWorld,
  INKS,
  PALE,
  pin,
  pt,
  seededRandom,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { Particle, WallLine, WorldState } from '../types';

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;
/** 重力も電荷どうしの力もない設定 */
const CARRIERS = { gravityEnabled: false, coulombEnabled: false };

export default definePresets({
  field: '電磁気学',
  category: '静電気と電気伝導',
  presets: [
    {
      id: 'cond-ohm',
      name: '電子の流れとオームの法則',
      description:
        '電子が、速さに比例する抵抗力 kv を受けながら、電場で右へ引かれます。始めは速くなりますが、2 秒ほどで eE = kv となり、一定の速さになります。下の導線は電圧が 2 倍で、電子の速さも 0.2 m/s の 2 倍の 0.4 m/s です。電流は速さに比例するので、電圧にも比例します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: electronDrift,
    },
    {
      id: 'cond-lattice',
      name: 'イオンにぶつかりながら進む電子',
      description:
        '灰色の陽イオンの間を、電子（青）が右向きの力を受けて進みます。ぶつかるたびに向きが変わり、エネルギーを失うので、速くなり続けることはなく、ジグザグに動きながら少しずつ右へ流れます。これが電気抵抗のもとです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: electronsInLattice,
    },
    {
      id: 'cond-hall',
      name: 'ホール効果',
      description:
        '電子（青）が右へ流れます。上の板には磁場がなく、電子は反発し合って両側へ同じように寄ります。下の板には磁場があり、電子は上側に多く集まります。集まった電子の作る電場の力と磁気力がつり合うと、それ以上は寄らず、板に沿ってまっすぐ流れます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105 },
      build: hallEffect,
    },
    {
      id: 'cond-hall-sign',
      name: 'ホール効果で担い手を見分ける',
      description:
        '上は正の担い手、下は負の担い手です。電場はどちらも右向きなので、電流の向きは同じ右ですが、担い手の動く向きは逆です。磁場からの力はどちらも下向きになり、上の板では下側が正に、下の板では下側が負に帯電します。電圧の符号から、担い手の符号がわかります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: hallSign,
    },
    {
      id: 'cond-mhd',
      name: '磁場で分かれる正負のイオン',
      description:
        '正（赤）と負（青）の電荷を含む熱い気体が、左から磁場へ流れ込みます。磁気力の向きが逆なので、正は上、負は下の極板に集まります。極板を導線でつなげば電流が取り出せます。タービンを使わない MHD 発電の原理です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: mhdGenerator,
    },
    {
      id: 'cond-flowmeter',
      name: '電磁流量計',
      description:
        '電気を通す液体が、磁場の中の 2 本の管を往復しています。管の両側の電極に出る電圧は Bℓv です。下の液体は上の 2 倍の速さなので、回路 2 の起電力も、いつも回路 1 の 2 倍になります。電圧を測るだけで、管の中に何も入れずに流れの速さがわかります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 105 },
      build: flowmeter,
    },
    {
      id: 'cond-boltzmann',
      name: '電場の中の気体の濃さの分布',
      description:
        '正の電荷を持つ粒子が、熱運動をしながら、左向きの電場の力を受けています。電位の低い左ほど濃く、右へ行くほど薄くなります。落ち着くと、左の 1/3 にいる数は、右の 1/3 の約 5 倍です。数は、位置エネルギーと温度の比で指数関数的に減ります（ボルツマン分布）。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: boltzmannGas,
    },
    {
      id: 'cond-bohr-van-leeuwen',
      name: '熱い荷電粒子と磁場',
      description:
        '磁場の中の荷電粒子です。1 個ずつは時計回りに回りますが、壁の近くの粒子は、はね返りながら壁に沿って反時計回りに進みます。2 つが打ち消し合うので、全体としての回転は、平均すると 0 です。古典力学では磁石の性質を説明できないという、ボーア–ファンリューエンの定理です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: magnetizedGas,
    },
    {
      id: 'cond-confinement',
      name: '電離した気体の閉じ込め',
      description:
        '3 つの箱の中央に、同じ速さの正イオンを同じように置きました。左は磁場がなく、中央、右の順に磁場が強くなります。左では、ほとんどがすぐに壁へ届いて止まります。磁場があると円を描いて回るので、ぶつかり合っても壁まで届きません。円の小さい右ほど、狭い範囲に集まったままです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105 },
      build: confinement,
    },
  ],
});

/** 上下の壁と、両端の壁 */
function strip(id: string, y: number, halfLength: number, halfWidth: number): WallLine[] {
  const [l, b, t] = [halfLength, y - halfWidth, y + halfWidth];
  return [
    wall(`${id}_b`, -l, b, l, b, 0, 0),
    wall(`${id}_t`, -l, t, l, t, 0, 0),
    wall(`${id}_l`, -l, b, -l, t, 0, 0),
    wall(`${id}_r`, l, b, l, t, 0, 0),
  ];
}

function electronDrift(): WorldState {
  const [halfLength, halfWidth] = [2.4, 0.42];
  const lanes = [
    { y: 0.7, field: 0.02 },
    { y: -0.7, field: 0.04 },
  ];
  const random = seededRandom(3);
  return world({
    particles: lanes.flatMap(({ y }, k) =>
      Array.from({ length: 12 }, (_, i) =>
        pt(`e${k}_${i}`, -2.2 + (i % 4) * 0.25 + random() * 0.1, y + (Math.floor(i / 4) - 1) * 0.24 + (random() - 0.5) * 0.1, {
          mass: 0.1,
          charge: -1,
          color: NEGATIVE,
          radius: 6,
        })
      )
    ),
    walls: lanes.flatMap(({ y }, k) => strip(`w${k}`, y, halfLength, halfWidth)),
    // 電子は負なので、左向きの電場で右へ引かれる
    fieldRegions: lanes.map(({ y, field }, k) =>
      fieldRegion(`f${k}`, 0, y, 2 * halfLength, 2 * halfWidth, { electricX: -field })
    ),
    settings: { ...CARRIERS, airDrag: 0.1, maxTrailLength: 60 },
  });
}

function electronsInLattice(): WorldState {
  const [halfLength, halfWidth] = [2.5, 1];
  const random = seededRandom(11);
  const ions: Particle[] = [];
  for (let column = 0; column < 9; column++) {
    for (let row = 0; row < 4; row++) {
      const y = -0.75 + row * 0.5 + (column % 2) * 0.25;
      if (y > 0.9) continue;
      ions.push({ ...pin(`ion${column}_${row}`, -1.8 + column * 0.5, y), color: PALE, radius: 13 });
    }
  }
  const electrons = Array.from({ length: 14 }, (_, i) => {
    const direction = 2 * Math.PI * random();
    return pt(`e${i}`, -2.35 + (i % 2) * 0.2, -0.85 + Math.floor(i / 2) * 0.28, {
      mass: 0.1,
      charge: -1,
      vx: 0.5 * Math.cos(direction),
      vy: 0.5 * Math.sin(direction),
      color: NEGATIVE,
      radius: 5,
    });
  });
  return world({
    particles: [...ions, ...electrons],
    walls: strip('w', 0, halfLength, halfWidth),
    fieldRegions: [fieldRegion('f', 0, 0, 2 * halfLength, 2 * halfWidth, { electricX: -0.012 })],
    settings: {
      ...CARRIERS,
      particleCollisionsEnabled: true,
      particleRestitution: 0.6,
      particleFriction: 0,
      maxTrailLength: 90,
    },
  });
}

function hallEffect(): WorldState {
  const [halfLength, halfWidth] = [2.7, 0.45];
  const lanes = [
    { y: 1.05, magnetic: 0 },
    { y: -1.05, magnetic: 0.4 },
  ];
  return world({
    particles: lanes.flatMap(({ y }, k) =>
      Array.from({ length: 48 }, (_, i) => {
        const [column, row] = [Math.floor(i / 4), i % 4];
        return pt(`e${k}_${i}`, -2.6 + column * 0.33 + (row % 2) * 0.16, y - 0.3 + row * 0.2, {
          mass: 0.05,
          charge: -1,
          color: NEGATIVE,
          radius: 5,
        });
      })
    ),
    walls: lanes.flatMap(({ y }, k) => strip(`w${k}`, y, halfLength, halfWidth)),
    fieldRegions: lanes.map(({ y, magnetic }, k) =>
      fieldRegion(`f${k}`, 0, y, 2 * halfLength, 2 * halfWidth, { electricX: -0.03, magnetic })
    ),
    settings: { gravityEnabled: false, coulombK: 0.001, airDrag: 0.2, substeps: 12, maxTrailLength: 40 },
  });
}

function hallSign(): WorldState {
  const [halfLength, halfWidth] = [2.4, 0.5];
  const lanes = [
    { y: 0.75, sign: 1, color: POSITIVE },
    { y: -0.75, sign: -1, color: NEGATIVE },
  ];
  return world({
    particles: lanes.flatMap(({ y, sign, color }, k) =>
      Array.from({ length: 20 }, (_, i) => {
        const [column, row] = [Math.floor(i / 4), i % 4];
        return pt(`q${k}_${i}`, sign * (-2.25 + column * 0.3), y - 0.3 + row * 0.2, {
          mass: 0.1,
          charge: sign,
          color,
          radius: 6,
        });
      })
    ),
    walls: lanes.flatMap(({ y }, k) => strip(`w${k}`, y, halfLength, halfWidth)),
    settings: { ...CARRIERS, electricFieldX: 0.1, magneticField: 0.08, airDrag: 0.4, maxTrailLength: 90 },
  });
}

function mhdGenerator(): WorldState {
  const random = seededRandom(5);
  const [left, right, half] = [-1, 1.9, 0.8];
  return world({
    particles: Array.from({ length: 40 }, (_, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      return pt(`q${i}`, -2.5 + (i % 5) * 0.28, -0.63 + Math.floor(i / 5) * 0.18, {
        vx: 1 + 0.2 * (random() - 0.5),
        vy: 0.2 * (random() - 0.5),
        mass: 0.1,
        charge: sign * 0.1,
        color: sign > 0 ? POSITIVE : NEGATIVE,
        radius: 5,
      });
    }),
    walls: [
      wall('w_top', left, half, right, half, 0, 0.9, POSITIVE),
      wall('w_bottom', left, -half, right, -half, 0, 0.9, NEGATIVE),
      wall('w_in_top', -2.6, half, left, half, 0, 0),
      wall('w_in_bottom', -2.6, -half, left, -half, 0, 0),
    ],
    fieldRegions: [fieldRegion('magnet', (left + right) / 2, 0, right - left, 2 * half, { magnetic: -0.5 })],
    settings: { ...CARRIERS, maxTrailLength: 160 },
  });
}

function flowmeter(): WorldState {
  const width = 0.5;
  const pipes = [
    { y: 1.5, amplitude: 0.35, color: SKY },
    { y: -0.7, amplitude: 0.7, color: AMBER },
  ];
  return world({
    bodies: pipes.map(({ y, amplitude, color }, i) =>
      body(`liquid${i}`, { kind: 'rect', width: 3, height: width }, 0, y, {
        motionType: 'kinematic',
        color,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: amplitude, ampY: 0, freq: 0.25 },
      })
    ),
    walls: pipes.flatMap(({ y }, i) =>
      [-1, 1].map((side) => {
        const edge = y + side * (width / 2 + 0.04);
        return wall(`w${i}_${side}`, -2.4, edge, 2.4, edge);
      })
    ),
    circuits: pipes.map(({ y }, i) =>
      circuit(`c${i}`, 0, y - 0.95, [{ ...barOn(`liquid${i}`, width, 180 * DEG), targetLocal: { x: 0, y: 0 } }], {
        closed: false,
      })
    ),
    settings: { gravityEnabled: false, magneticField: 1, maxTrailLength: 0 },
  });
}

/** 電荷を持たせた気体の粒子を詰める */
function chargedGas(count: number, kT: number, charge: number, settings: Partial<WorldState['settings']>, isHeated: boolean): WorldState {
  const box = createGasBox('gas', -2, -1.1, 4, 2.2);
  const w = gasWorld([box], { ...CARRIERS, ...settings });
  addGasParticles(w, box, count, kT, { mass: 0.1, radius: 4, color: POSITIVE });
  for (const p of w.particles) p.charge = charge;
  if (isHeated) box.wallTemperature = kT;
  return w;
}

function boltzmannGas(): WorldState {
  return chargedGas(150, 0.2, 0.1, { electricFieldX: -1.5, maxTrailLength: 0 }, true);
}

function magnetizedGas(): WorldState {
  return chargedGas(60, 0.2, 1, { magneticField: 0.8, maxTrailLength: 40 }, false);
}

function confinement(): WorldState {
  const [half, count] = [0.75, 24];
  const cells = [-1.75, 0, 1.75].map((x, k) => {
    const random = seededRandom(21);
    return {
      region: fieldRegion(`m${k}`, x, 0, 2 * half, 2 * half, { magnetic: [0, 3, 12][k] }),
      walls: [
        wall(`w${k}_b`, x - half, -half, x + half, -half, 0, 0.9),
        wall(`w${k}_t`, x - half, half, x + half, half, 0, 0.9),
        wall(`w${k}_l`, x - half, -half, x - half, half, 0, 0.9),
        wall(`w${k}_r`, x + half, -half, x + half, half, 0, 0.9),
      ],
      particles: Array.from({ length: count }, (_, i) => {
        const direction = 2 * Math.PI * random();
        return pt(`q${k}_${i}`, x + ((i % 5) - 2) * 0.1, (Math.floor(i / 5) - 2) * 0.1, {
          vx: 0.6 * Math.cos(direction),
          vy: 0.6 * Math.sin(direction),
          mass: 0.1,
          charge: 0.1,
          color: POSITIVE,
          radius: 4,
        });
      }),
    };
  });
  return world({
    particles: cells.flatMap((c) => c.particles),
    walls: cells.flatMap((c) => c.walls),
    fieldRegions: cells.map((c) => c.region),
    settings: {
      ...CARRIERS,
      particleCollisionsEnabled: true,
      particleRestitution: 1,
      particleFriction: 0,
      maxTrailLength: 60,
    },
  });
}
