import {
  AMBER,
  COLORS,
  definePresets,
  DEG,
  fieldRegion,
  GREEN,
  INKS,
  PALE,
  PINK,
  pt,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { FieldRegion, Particle, WallLine, WorldState } from '../types';

/** 重力も電荷どうしの力もない設定 */
const BEAM = { gravityEnabled: false, coulombEnabled: false };
/** 当たった粒子が止まる板 */
const plate = (id: string, x1: number, y1: number, x2: number, y2: number, color?: string): WallLine =>
  wall(id, x1, y1, x2, y2, 0, 0.9, color);

/** 電磁気学・加速器や質量分析器と、粒子の飛跡 */
export default definePresets({
  field: '電磁気学',
  category: '加速器・質量分析・検出',
  presets: [
    {
      id: 'acc-voltage-spectrometer',
      name: '加速電圧つきの質量分析器',
      description:
        '止まっていた 3 つのイオンを、左のせまい電場で同じ電圧だけ加速してから、磁場で曲げます。質量は青から順に 1・2・4 kg です。重いほど遅いので、半円の直径は質量の比ではなく、その平方根の比 1 : 1.41 : 2 になります。',
      camera: { x: -0.4, y: 0.1, pixelsPerMeter: 120, minWidth: 4.4 },
      build: voltageSpectrometer,
    },
    {
      id: 'acc-selector-spectrometer',
      name: '速度選別器つきの質量分析器',
      description:
        '速さが 1.5・2・2.5 m/s のイオンが、電場と磁場の重なった所へ入ります。すき間を通れるのは、2 つの力がつり合う 2 m/s のイオンだけです。速さがそろうので、右の磁場では青 (1 kg) と赤紫 (1.5 kg) の同位体が、質量に比例した直径で分かれます。',
      camera: { x: -0.5, y: 0, pixelsPerMeter: 110, minWidth: 4.8 },
      build: selectorSpectrometer,
    },
    {
      id: 'acc-time-of-flight',
      name: '飛行時間型の質量分析',
      description:
        '質量 1・4・9 kg のイオンを、左端の電場で同時に、同じ電圧だけ加速します。得るエネルギーが同じなので重いほど遅く、右の板に着くまでの時間は 1 : 2 : 3 になります。着いた時刻から、質量がわかります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 5 },
      build: timeOfFlight,
    },
    {
      id: 'acc-linac',
      name: '線形加速器の筒の長さ',
      description:
        '筒と筒のすき間にだけ、一定の周波数で向きの変わる電場があります。上は、速くなる分だけ筒を長くしたので、どのすき間でも加速されます。下は筒の長さが同じなので、すき間に着く時刻がずれ、加速されたり減速されたりして、速くなりません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100, minWidth: 5.5 },
      build: linac,
    },
    {
      id: 'acc-cyclotron-detuned',
      name: '周波数のずれたサイクロトロン',
      description:
        '左は、電場の周波数がイオンの回る周波数と同じで、すき間を通るたびに加速されます。右は、電場の周波数が 10 % 高いので、すき間を通る時刻が少しずつずれます。やがて減速に変わり、円が大きくなったり小さくなったりします。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 5 },
      build: () => cyclotronPair({ frequencyRatio: 1.1 }),
    },
    {
      id: 'acc-cyclotron-heavy-ion',
      name: 'サイクロトロンと重いイオン',
      description:
        '同じ磁場と同じ周波数の電場に、右だけ質量が 2 倍のイオンを入れました。重いイオンは半周するあいだに電場が 1 往復してしまい、すき間で加速と減速を交互に受けるので、円が大きくなりません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 5 },
      build: () => cyclotronPair({ mass: 2 }),
    },
    {
      id: 'acc-thomson',
      name: 'トムソンの実験 (比電荷)',
      description:
        '同じ速さの電子を、上は電場だけ、中は電場と磁場、下は磁場だけの所へ通します。中がまっすぐ進むので速さは v = E/B とわかり、上の曲がりの大きさ eEL/(mv²) と合わせて、比電荷 e/m が決まります。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 105, minWidth: 5 },
      build: thomson,
    },
    {
      id: 'acc-cloud-chamber',
      name: '霧箱の飛跡から符号を読む',
      description:
        '手前向きの磁場の中で、抵抗を受けながら進む粒子の飛跡です。遅くなるほど強く曲がるので、うずは進む向きに向かって小さくなります。右へ曲がる赤は正、左へ曲がる青は負の電荷です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 108, minWidth: 5 },
      build: cloudChamber,
    },
    {
      id: 'acc-alpha-decay',
      name: '磁場の中の α 崩壊',
      description:
        '静止していた核が、1 秒後に質量も電気量も 1 : 4 の 2 つに分かれます。運動量の大きさが等しいので、円の半径 p/(qB) は電気量に反比例して 4 : 1 になります。どちらも正の電荷で逆向きに飛び出すので、2 つの円は外側で接します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 3.8 },
      build: alphaDecay,
    },
    {
      id: 'acc-parallel-shift',
      name: '逆向きの磁場で横へずれるビーム',
      description:
        '左の磁場で曲がった粒子は、向きが逆で幅の等しい右の磁場で、同じ角度だけ曲げ戻されます。出たあとの向きは入る前と同じで、横の位置だけがずれます。遅い粒子ほど、ずれは大きくなります (遅い順に青・赤紫・緑)。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 4.8 },
      build: parallelShift,
    },
    {
      id: 'acc-chicane',
      name: 'オメガ形の磁場で束を縮める',
      description:
        '前に遅い粒子、後ろに速い粒子が並んだ束です。上の段の 4 つの磁場では、速い粒子ほど曲がりが小さく近道をするので、5 個がほぼ同時に板に着きます。磁場のない下の段では、速い粒子が追いつききれず、束が残ったまま着きます。',
      camera: { x: -0.55, y: 0, pixelsPerMeter: 88, minWidth: 6 },
      build: chicane,
    },
    {
      id: 'acc-electrostatic-lens',
      name: '静電レンズで絞るイオンの束',
      description:
        '2 つの正の電荷のあいだへ、正のイオンを平行に入れます。端を通るイオンほど近いほうの電荷に強く押されて中央へ曲がるので、束は電荷を過ぎたあとで細くなり、また広がります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105, minWidth: 5 },
      build: electrostaticLens,
    },
    {
      id: 'acc-space-charge',
      name: '反発で広がるビーム',
      description:
        '上は電荷のない粒子、下は同じ符号の電荷を持つ粒子を、同じ速さで平行に出しました。上は幅が変わりませんが、下は互いに反発して広がり、外側の粒子ほど大きくそれます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105, minWidth: 5 },
      build: spaceCharge,
    },
  ],
});

function voltageSpectrometer(): WorldState {
  const edge = -1;
  const start = -1.3;
  return world({
    particles: [1, 2, 4].map((mass, i) =>
      pt(`ion${i}`, -2.2, start, { mass, charge: 1, color: COLORS[i], radius: 6 })
    ),
    walls: [plate('w_plate', edge, start + 0.2, edge, 1.8)],
    fieldRegions: [
      // 加速電圧は 2 V。磁場での半径は √(2mV/q)/B
      fieldRegion('gun', -2.025, start, 0.45, 0.5, { electricX: 5 }),
      fieldRegion('magnet', edge + 1.5, 0.1, 3, 3.6, { magnetic: -3 }),
    ],
    settings: { ...BEAM, maxTrailLength: 600 },
  });
}

function selectorSpectrometer(): WorldState {
  const edge = -1;
  const start = -1.3;
  const slit = 0.1;
  const ions = [1, 1.5].flatMap((mass, k) =>
    [1.5, 2, 2.5].map((vx, i) =>
      pt(`ion${k}${i}`, -2.8, start, { vx, mass, charge: 1, color: COLORS[k], radius: 5 })
    )
  );
  return world({
    particles: ions,
    walls: [
      plate('w_plate', edge, start + slit, edge, 1.8),
      plate('w_low', edge, start - slit, edge, -2),
      // すき間の入口。外れた粒子が壁を伝って入り込むのを防ぐ
      plate('w_lip_up', edge - 0.3, start + slit, edge, start + slit),
      plate('w_lip_down', edge - 0.3, start - slit, edge, start - slit),
    ],
    fieldRegions: [
      fieldRegion('selector', -1.9, start, 1.6, 1.4, { electricY: 6, magnetic: 3 }),
      fieldRegion('magnet', edge + 1.5, 0, 3, 4, { magnetic: -3 }),
    ],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function timeOfFlight(): WorldState {
  const start = -2.2;
  return world({
    particles: [1, 4, 9].map((mass, i) =>
      pt(`ion${i}`, start, 0.8 - 0.8 * i, {
        mass,
        charge: 1,
        color: COLORS[i],
        radius: 7,
      })
    ),
    walls: [plate('w_detector', 2.2, -1.4, 2.2, 1.4)],
    fieldRegions: [fieldRegion('gun', start + 0.15, 0, 0.3, 2.6, { electricX: 6 })],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

/** 向きの変わる電場を、すき間ごとに逆向きに置く。粒子は半周期ごとに次のすき間へ着けばよい */
function linac(): WorldState {
  const [gap, field, halfPeriod, first] = [0.1, 6, 0.4, 0.8];
  const count = 6;
  // 1 周期たって電場がまた右向きの最大になる時に、最初のすき間へ着く
  const start = -2.55;
  const left = start + 2 * halfPeriod * first;
  // 1 つのすき間で、速さの 2 乗が 2qEd/m ずつ増える
  const speeds = Array.from({ length: count }, (_, i) =>
    Math.sqrt(first ** 2 + 2 * field * gap * (i + 1) * 0.97)
  );
  const matched = [left];
  for (let i = 1; i < count; i++) matched.push(matched[i - 1] + speeds[i - 1] * halfPeriod);
  const equal = matched.map((_, i) => left + (i * (matched[count - 1] - left)) / (count - 1));

  const lane = (key: string, y: number, gaps: number[], color: string) => ({
    particle: pt(`ion_${key}`, start, y, { vx: first, charge: 1, color, radius: 6 }),
    regions: gaps.map((x, i) =>
      fieldRegion(`${key}_gap${i}`, x, y, gap, 0.5, {
        electricX: i % 2 === 0 ? field : -field,
        electricFrequency: 1 / (2 * halfPeriod),
      })
    ),
    tubes: gaps.flatMap((x, i) => {
      const end = i + 1 < count ? gaps[i + 1] - gap / 2 : 2.45;
      return [-1, 1].map((side) =>
        wall(`w_${key}${i}_${side}`, x + gap / 2, y + side * 0.2, end, y + side * 0.2, 0, 0.9, PALE)
      );
    }),
  });
  const lanes = [lane('matched', 0.7, matched, SKY), lane('equal', -0.7, equal, PINK)];
  return world({
    particles: lanes.map((l) => l.particle),
    fieldRegions: lanes.flatMap((l) => l.regions),
    walls: [...lanes.flatMap((l) => l.tubes), plate('w_end', 2.6, -1.2, 2.6, 1.2)],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

/** 左は周波数の合ったサイクロトロン。右は、周波数の比か質量だけを変える */
function cyclotronPair({ frequencyRatio = 1, mass = 1 }): WorldState {
  const [B, radius, half] = [4, 1, 1.12];
  const machine = (key: string, x: number, m: number, ratio: number, color: string) => ({
    particle: pt(`ion_${key}`, x, 0, { mass: m, charge: 1, color, radius: 5 }),
    regions: [
      {
        ...fieldRegion(`${key}_magnet`, x, 0, 1, 1, { magnetic: B }),
        shape: { kind: 'circle', radius },
      } satisfies FieldRegion,
      fieldRegion(`${key}_gap`, x, 0, 0.12, 2 * radius, {
        electricX: 4,
        electricFrequency: (ratio * B) / (2 * Math.PI),
      }),
    ],
    walls: [
      plate(`w_${key}_b`, x - half, -half, x + half, -half),
      plate(`w_${key}_t`, x - half, half, x + half, half),
      plate(`w_${key}_l`, x - half, -half, x - half, half),
      plate(`w_${key}_r`, x + half, -half, x + half, half),
    ],
  });
  const pair = [
    machine('good', -1.25, 1, 1, SKY),
    machine('bad', 1.25, mass, frequencyRatio, PINK),
  ];
  return world({
    particles: pair.map((p) => p.particle),
    fieldRegions: pair.flatMap((p) => p.regions),
    walls: pair.flatMap((p) => p.walls),
    settings: { ...BEAM, maxTrailLength: 700 },
  });
}

function thomson(): WorldState {
  const [speed, E] = [2, 0.6];
  const rows = [
    { key: 'e', y: 1.6, electric: true, magnetic: false, color: SKY },
    { key: 'both', y: 0.2, electric: true, magnetic: true, color: GREEN },
    { key: 'b', y: -1.2, electric: false, magnetic: true, color: PINK },
  ];
  return world({
    particles: rows.map(({ key, y, color }) =>
      pt(`electron_${key}`, -2.2, y, { vx: speed, charge: -1, color, radius: 6 })
    ),
    // 負の電荷なので、下向きの電場で上へ、奥向きの磁場で下へ曲がる
    fieldRegions: rows.map(({ key, y, electric, magnetic }) =>
      fieldRegion(`plates_${key}`, -1.1, y, 1.2, 0.9, {
        electricY: electric ? -E : 0,
        magnetic: magnetic ? -E / speed : 0,
      })
    ),
    walls: [plate('w_screen', 2.2, -2, 2.2, 2.4)],
    settings: { ...BEAM, maxTrailLength: 300 },
  });
}

function cloudChamber(): WorldState {
  return world({
    particles: [
      pt('plus', -0.15, -1.8, { vy: 3.4, charge: 1, color: INKS.positive, radius: 5 }),
      pt('minus', 0.15, -1.8, { vy: 3.4, charge: -1, color: INKS.negative, radius: 5 }),
      pt('side', 2.1, 0.4, { vx: -3, charge: 1, color: INKS.positive, radius: 5 }),
    ],
    settings: { ...BEAM, magneticField: 2.4, airDrag: 0.35, maxTrailLength: 1500 },
  });
}

function alphaDecay(): WorldState {
  const B = 2;
  const [mass, charge, ratio] = [5, 5, 0.2];
  // 軽いほうの円の半径を 1.2 m にする運動量とエネルギー
  const p = 1.2 * charge * ratio * B;
  const energy = p ** 2 / (2 * mass * ratio * (1 - ratio));
  return world({
    particles: [pt('nucleus', -0.9, 0, { mass, charge, color: AMBER, radius: 12 })],
    events: [
      {
        id: 'decay',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'split', targetId: 'nucleus', ratio, energy, angle: 90 * DEG },
      },
    ],
    settings: { ...BEAM, magneticField: B, maxTrailLength: 260 },
  });
}

function parallelShift(): WorldState {
  const [B, width] = [3, 0.9];
  return world({
    particles: [3, 3.6, 4.8].map((vx, i) =>
      pt(`q${i}`, -2.2, 0.6, { vx, charge: 1, color: COLORS[i], radius: 6 })
    ),
    fieldRegions: [
      fieldRegion('first', -width / 2 - 0.2, 0, width, 2.8, { magnetic: B }),
      fieldRegion('second', width / 2 - 0.2, 0, width, 2.8, { magnetic: -B }),
    ],
    walls: [plate('w_screen', 2.2, -1.5, 2.2, 1.5)],
    settings: { ...BEAM, maxTrailLength: 260 },
  });
}

function chicane(): WorldState {
  const [B, width, start, middle] = [4, 0.85, -1.9, 0.3];
  const signs = [1, -1, -1, 1];
  const end = start + 4 * width + middle;
  const screen = end + 0.4;
  /** 磁場の入口から板までにかかる時間 */
  const travelTime = (v: number) => {
    const r = v / B;
    const bend = Math.asin(width / r);
    return (4 * r * bend + middle + (screen - end)) / v;
  };
  const speeds = [3.8, 4, 4.2, 4.4, 4.6];
  const slowest = travelTime(speeds[0]);
  const lane = (key: string, y: number): Particle[] =>
    speeds.map((vx, i) =>
      // 上の段で、同時に板へ着くように並べる
      pt(`${key}${i}`, start - 0.1 - vx * (slowest - travelTime(vx)), y, {
        vx,
        charge: 1,
        color: COLORS[i],
        radius: 5,
      })
    );
  return world({
    particles: [...lane('bent', 1.6), ...lane('free', -1.4)],
    fieldRegions: signs.map((sign, i) =>
      fieldRegion(`magnet${i}`, start + width * (i + 0.5) + (i >= 2 ? middle : 0), 0.7, width, 2.4, {
        magnetic: sign * B,
      })
    ),
    walls: [plate('w_screen', screen, -1.9, screen, 2)],
    settings: { ...BEAM, maxTrailLength: 300 },
  });
}

function electrostaticLens(): WorldState {
  const electrode = (id: string, y: number) =>
    pt(id, -0.8, y, { isFixed: true, charge: 800, color: INKS.positive, radius: 13 });
  return world({
    // イオンどうしの反発が効かないように、イオンの電気量はごく小さくする
    particles: [
      electrode('up', 1),
      electrode('down', -1),
      ...[-3, -2, -1, 0, 1, 2, 3].map((k, i) =>
        pt(`ion${i}`, -2.4, 0.12 * k, { vx: 3, charge: 0.001, color: SKY, radius: 4 })
      ),
    ],
    walls: [plate('w_screen', 2.3, -1.5, 2.3, 1.5)],
    settings: { gravityEnabled: false, coulombK: 1.5, maxTrailLength: 320 },
  });
}

function spaceCharge(): WorldState {
  const beam = (key: string, y: number, charge: number, color: string) =>
    [-3, -2, -1, 0, 1, 2, 3].map((k, i) =>
      pt(`${key}${i}`, -2.3, y + 0.1 * k, { vx: 2, charge, color, radius: 4 })
    );
  return world({
    particles: [...beam('neutral', 1.35, 0, PALE), ...beam('ion', -0.65, 0.035, SKY)],
    walls: [
      plate('w_neutral', 2.3, 0.9, 2.3, 1.8),
      // 当たったあとも反発し合うので、上下の縁で受け止める
      plate('w_ion', 2.3, -2.1, 2.3, 0.85),
      plate('w_low', 2, -2.1, 2.3, -2.1),
      plate('w_high', 2, 0.85, 2.3, 0.85),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 200 },
  });
}
