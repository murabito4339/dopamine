import {
  AMBER,
  barOn,
  body,
  CENTER,
  circuit,
  COLORS,
  definePresets,
  DEG,
  fieldRegion,
  G0,
  GREEN,
  hinge,
  INKS,
  PALE,
  part,
  pin,
  PINK,
  pt,
  PX,
  seededRandom,
  SKY,
  SLATE,
  springBetween,
  wall,
  wires,
  world,
} from '../presetKit';
import type { Conductor, Thruster, WorldSettings, WorldState } from '../types';

const ROWS = { x: 0, y: 0, pixelsPerMeter: 95, minWidth: 5.2 };

export default definePresets({
  field: '電磁気学',
  category: '電磁誘導（導体棒）',
  presets: [
    {
      id: 'rod-constant-force',
      name: '一定の力で引く導体棒の仕事率',
      description:
        'レールの上の棒を、右へ 0.6 N の力で引きます。速くなるほど誘導電流のブレーキが強まり、0.6 m/s で一定になります。このとき電流は 0.6 A で、引く力の仕事率 Fv とジュール熱 RI² は、どちらも 0.36 W です。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 105, minWidth: 5 },
      build: constantForce,
    },
    {
      id: 'rod-falling-weight',
      name: 'おもりで引かれる導体棒',
      description:
        '上向きの磁場の中の棒を、端から見た図です。滑車にかけたおもりと一緒に速くなりますが、電流の力がおもりの重さ mg と等しくなると、0.65 m/s で一定になります。このとき、重力の仕事率とジュール熱が等しくなります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 100, minWidth: 5 },
      build: () => tableWithWeight('falling'),
    },
    {
      id: 'rod-motor-lift',
      name: '電池で棒を動かしておもりを上げる',
      description:
        '上向きの磁場の中の棒を、端から見た図です。1.5 V の電池の電流が棒を左へ押し、滑車のおもりを引き上げます。速さは約 0.5 m/s で一定になり、電池の仕事が、ジュール熱とおもりの位置エネルギーに分かれます。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 100, minWidth: 5 },
      build: () => tableWithWeight('lifting'),
    },
    {
      id: 'rod-slope-vertical-field',
      name: '斜面を滑り下りる導体棒',
      description:
        '傾き 30° のなめらかな斜面を下る棒を、端から見た図です。磁場の強さは同じで、上の青は斜面に垂直、下の赤紫は鉛直です。鉛直な磁場では、斜面に垂直な成分だけが効くので、終端速度 mgR sinθ/(Bℓcosθ)² が青の 1/cos²θ ≒ 1.33 倍になります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 95, minWidth: 5.2 },
      build: slopes,
    },
    {
      id: 'rod-initial-speed-distance',
      name: '初速を与えた導体棒が止まるまで',
      description:
        '摩擦のないレールの上の棒に、右向きの初速を与えました。誘導電流のブレーキは速さに比例するので、少しずつ止まります。止まるまでに進む距離は mv₀R/(Bℓ)² で、初速が 2 倍の下の棒は、2 倍の距離を進みます。',
      camera: ROWS,
      build: initialSpeeds,
    },
    {
      id: 'rod-two-on-slope',
      name: '斜面に置いた 2 本の導体棒',
      description:
        '斜面に置いた 2 本の棒を、端から見た図です。青い棒はなめらかな所から滑り下り、赤紫の棒は摩擦の大きい茶色の所に止まっています。誘導電流は赤紫を下向きに押し、0.5 A を超えると、最大摩擦力に勝って動き出します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100, minWidth: 5 },
      build: twoOnSlope,
    },
    {
      id: 'rod-two-rail-widths',
      name: '幅の違うレールの上の 2 本の棒',
      description:
        '左の長い棒に初速を与えると、右の半分の長さの棒も動き出します。速さはそろわず、起電力 Bℓv がそろった所で電流が 0 になります。長さの比が 2 : 1 なので、短い棒は長い棒の 2 倍の速さで進みます。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 100, minWidth: 5 },
      build: railWidths,
    },
    {
      id: 'rod-coasting-capacitor',
      name: '水平に走る棒とコンデンサー',
      description:
        '初速 1.2 m/s の棒が、コンデンサーを充電しながら遅くなります。コンデンサーの電圧が起電力 Bℓv と等しくなると電流が止まり、棒は半分の 0.6 m/s のまま進みます。始めの運動エネルギーの 1/4 がコンデンサーに残ります。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 105, minWidth: 5 },
      build: coastingCapacitor,
    },
    {
      id: 'rod-pull-with-friction',
      name: '摩擦のあるレールで引く導体棒',
      description:
        '同じ 0.6 N で引く 2 本の棒を、端から見た図です。上はなめらかで、下には 0.2 N の摩擦力が働きます。終端速度は、上が 1 m/s、下が 0.67 m/s です。下では、引く仕事が摩擦熱とジュール熱に 1 : 2 で分かれます。',
      camera: ROWS,
      build: pullWithFriction,
    },
    {
      id: 'rod-through-two-fields',
      name: '磁場の範囲を出入りする導体棒',
      description:
        '同じ磁場の範囲が 2 つあります。棒は磁場の中だけで遅くなり、外では等速で進みます。失う速さは通った長さで決まるので、1.8 m/s の棒は、どちらでも 0.6 m/s ずつ遅くなります。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 105, minWidth: 5 },
      build: throughTwoFields,
    },
    {
      id: 'rod-opposite-fields',
      name: '向きが逆の磁場に置いた 2 本の棒',
      description:
        '左半分と右半分で、磁場の向きが逆です。左の青い棒を左へ走らせると、電流は 2 本の棒を同じ右向きに押します。青は遅くなり、止まっていた赤紫は右へ動き出し、逆向きの同じ速さになります。2 本の運動量の合計は保たれません。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 105, minWidth: 5 },
      build: oppositeFields,
    },
    {
      id: 'rod-rotating-emf',
      name: '回転する導体棒の起電力',
      description:
        '手前向きの磁場の中で、中心から円のふちまでの棒が、同じ角速度で回ります。起電力は棒の中心の速さで決まり、Bℓ²ω/2 の一定の値です。棒の長さが 2 倍の右では、起電力が 4 倍になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 4 },
      build: rotatingEmf,
    },
    {
      id: 'rod-rotating-brake',
      name: '回る棒と抵抗でかかるブレーキ',
      description:
        '同じ速さで回る円板に、中心からふちまでの棒を付け、抵抗につなぎました。回転の速さに比例するブレーキがかかり、角速度は一定の時間ごとに半分になります。抵抗が 2 倍の右は、半分になるまでの時間も 2 倍です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 4 },
      build: rotatingBrake,
    },
    {
      id: 'rod-sector-coil',
      name: '半分だけ磁場に入る扇形コイル',
      description:
        '中心角 90° の扇形の、2 本の半径にあたる棒が回ります。磁場は右半分だけです。1 本だけが磁場を通る間は一定の電流が流れ、2 本とも中か外にある間は 0 なので、電流は + → 0 → − → 0 の方形の波になります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 120, minWidth: 3.6 },
      build: sectorCoil,
    },
    {
      id: 'rod-spring-damping',
      name: '導体棒とばねと抵抗',
      description:
        'ばねにつないだ棒を、同じだけ引いて放しました。抵抗が 5 Ω の上の棒は、電磁ブレーキで少しずつ弱まりながら振動します。抵抗が 0.25 Ω の下の棒は、ブレーキが強く、振動せずにゆっくり戻ります。',
      camera: ROWS,
      build: springDamping,
    },
    {
      id: 'rod-diode',
      name: 'ダイオードを通す導体棒',
      description:
        '同じ回路の棒を、同じ速さで逆向きに走らせました。右へ走る上の棒では、ダイオードを通って電流が流れ、ブレーキがかかって止まります。左へ走る下の棒では、電流が流れず、速さは変わりません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 88, minWidth: 5.4 },
      build: diodeRails,
    },
    {
      id: 'rod-two-loops',
      name: '棒の左右にできる 2 つの閉回路',
      description:
        '一定の力で右へ引く棒の左右に、2 Ω と 4 Ω の抵抗があります。棒が電池の役をして、1.5 A の電流が 1 A と 0.5 A に分かれます。左右の抵抗には、同じ電圧 Bℓv がかかるからです。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 88, minWidth: 5.4 },
      build: twoLoops,
    },
    {
      id: 'rod-electrons-inside',
      name: '動く棒の中で偏る電子',
      description:
        '手前向きの磁場の中を、電子 (青) の入った筒が左右に往復します。右へ動く間は電子が磁気力で上の端に集まり、左へ動く間は下の端に集まります。電子が端に偏ることが、棒の両端に生じる起電力の正体です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4 },
      build: electronsInside,
    },
    {
      id: 'rod-airplane-wings',
      name: '翼の両端の電圧 (地磁気の中の飛行機)',
      description:
        '飛行機を上から見た図で、地磁気の鉛直な成分の中を、2 機が同じ速さで旋回します。閉じた回路がないので電流は流れず、翼の両端に電圧 vBℓ だけが出ます。翼の長さが 2 倍の赤紫では、電圧も 2 倍です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95, minWidth: 4.6 },
      build: airplanes,
    },
    {
      id: 'rod-slow-and-fast-work',
      name: 'ゆっくり引くと仕事が減る',
      description:
        '2 本の棒を、下は上の 2 倍の力で、同じ距離だけ引きます。下は速さも電流も 2 倍です。引く仕事はすべてジュール熱になるので、棒が右の端に着くまでの熱は、時間が半分でも、下が上の 2 倍になります。',
      camera: ROWS,
      build: slowAndFast,
    },
    {
      id: 'rod-coil-capacitor-oscillation',
      name: 'コイルとコンデンサーと棒の振動',
      description:
        '左はコイルとコンデンサー、中央はコイルと動く棒の回路で、どちらも周期 3.1 秒で電流が振動します。棒の質量が、コンデンサーと同じ役をするからです。両方をつないだ右は、周期が 1/√2 倍の 2.2 秒になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95, minWidth: 5.2 },
      build: threeOscillations,
    },
  ],
});

const NO_GRAVITY: Partial<WorldSettings> = { gravityEnabled: false, maxTrailLength: 0 };
const ballRadius = 10 * PX;

/** 質点を一定の力で引く */
const pull = (id: string, force: number, angle = 0): Thruster => ({
  id: `pull_${id}`,
  targetKind: 'particle',
  targetId: id,
  localOffset: CENTER,
  localAngle: angle,
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

/** 質点に付けた、紙面に垂直な導線。force は、正の電流が受ける力の向き */
const throughWire = (id: string, coupling: number, force: number, outward = true): Conductor => ({
  targetId: id,
  angle: force,
  shape: { kind: 'wire', length: 1, outward },
  field: coupling,
});

/** 円板の中心からふちまでの棒。direction は円板から見た棒の向き。inward なら、正の電流がふちから中心へ流れる */
const spoke = (id: string, radius: number, direction = 0, inward = false): Conductor => ({
  targetId: id,
  targetLocal: { x: (radius / 2) * Math.cos(direction), y: (radius / 2) * Math.sin(direction) },
  angle: direction + (inward ? 90 : -90) * DEG,
  turnsWithBody: true,
  shape: { kind: 'bar', length: radius },
});

const stop = (id: string, x: number, y: number) => wall(id, x, y - 0.4, x, y + 0.4, 0, 0);

function constantForce(): WorldState {
  return world({
    particles: [pt('bar', -2.1, 0.7, { mass: 0.4, radius: 8 })],
    thrusters: [pull('bar', 0.6)],
    walls: [stop('w_end', 2.2, 0.7)],
    circuits: [circuit('c0', 0, -0.9, [barOn('bar', 1, 0)])],
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}

/** 台の上の棒とおもりを、滑車にかけた糸でつなぐ */
function tableWithWeight(mode: 'falling' | 'lifting'): WorldState {
  const isFalling = mode === 'falling';
  const [y, edge] = [0.8, 1.4];
  const weightMass = 0.1;
  const start = isFalling ? -1.9 : 0.9;
  const drop = isFalling ? 0.4 : 2.1;
  // 棒に働く正の電流の力は左向き
  const coupling = isFalling ? 1.23 : 1;
  return world({
    particles: [
      pt('bar', start, y + ballRadius, { mass: 0.1 }),
      pin('axle', edge + 0.25, y + ballRadius),
      pt('weight', edge + 0.25, y + ballRadius - drop, { mass: weightMass, color: PINK, radius: 12 }),
    ],
    pulleys: [
      {
        id: 'string',
        aId: 'bar',
        pulleyId: 'axle',
        bId: 'weight',
        length: edge + 0.25 - start + drop,
      },
    ],
    walls: [
      wall('w_table', -2.3, y, edge, y, 0, 0),
      wall('w_leg', edge, y, edge, -1.6, 0, 0),
      wall('w_left', -2.3, y, -2.3, y + 0.4, 0, 0),
      wall('w_right', edge, y, edge, y + 0.03, 0, 0),
      wall('w_floor', edge, -1.75, edge + 0.6, -1.75, 0, 0),
    ],
    circuits: [
      circuit('c0', -0.5, -0.6, [throughWire('bar', coupling, Math.PI)], {
        source: isFalling ? { kind: 'none' } : { kind: 'dc', voltage: 1.5 },
      }),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function slopes(): WorldState {
  const [tilt, run, mass] = [30 * DEG, 3.6, 0.1];
  const rise = run * Math.tan(tilt);
  const left = -2.2;
  const cases = [
    // 正の電流の力は、磁場に垂直な向き
    { top: 2.1, force: -tilt, color: SKY, at: [1.6, 1.7] },
    { top: 0.45, force: 0, color: PINK, at: [-1.5, -1.6] },
  ];
  return world({
    particles: cases.map(({ top, color }, i) =>
      pt(
        `bar${i}`,
        left + 0.15 + ballRadius * Math.sin(tilt),
        top - 0.15 * Math.tan(tilt) + ballRadius * Math.cos(tilt),
        { mass, color }
      )
    ),
    walls: cases.flatMap(({ top }, i) => [
      wall(`w_slope${i}`, left, top, left + run, top - rise, 0, 0),
      wall(`w_end${i}`, left + run, top - rise, left + run + 0.15, top - rise + 0.26, 0, 0),
    ]),
    circuits: cases.map(({ force, at }, i) =>
      circuit(`c${i}`, at[0], at[1], [throughWire(`bar${i}`, 1, force)], { resistance: 1.4 })
    ),
    settings: { maxTrailLength: 0 },
  });
}

function initialSpeeds(): WorldState {
  const rows = [
    { y: 1.6, vx: 1, color: SKY },
    { y: -0.7, vx: 2, color: PINK },
  ];
  // 止まるまでの距離は初速 × mR/(Bℓ)² = 2 秒分
  return world({
    particles: rows.map(({ y, vx, color }, i) =>
      pt(`bar${i}`, -2.1, y, { vx, mass: 0.72, radius: 7, color })
    ),
    circuits: rows.map(({ y }, i) => circuit(`c${i}`, 0, y - 1.05, [barOn(`bar${i}`, 0.8, 0)])),
    settings: { ...NO_GRAVITY, magneticField: 0.75 },
  });
}

function twoOnSlope(): WorldState {
  const [tilt, mass, mu] = [30 * DEG, 0.1, 0.9];
  const [left, top, run] = [-2.2, 1.7, 4.2];
  const at = (s: number, lift = 0) => ({
    x: left + s * Math.cos(tilt) + lift * Math.sin(tilt),
    y: top - s * Math.sin(tilt) + lift * Math.cos(tilt),
  });
  const [from, enter, leave, to] = [at(0), at(1.9), at(2.6), at(run / Math.cos(tilt))];
  const [upper, lower] = [at(0.2, ballRadius), at(2.2, ballRadius)];
  // 0.5 A で、赤紫に働く力が最大摩擦力に届く
  const margin = mass * G0 * (mu * Math.cos(tilt) - Math.sin(tilt));
  const coupling = margin / 0.5;
  return world({
    particles: [
      pt('upper', upper.x, upper.y, { mass, color: SKY }),
      pt('lower', lower.x, lower.y, { mass, color: PINK }),
    ],
    walls: [
      wall('w_smooth1', from.x, from.y, enter.x, enter.y, 0, 0),
      wall('w_rough', enter.x, enter.y, leave.x, leave.y, 0, mu, INKS.brown),
      wall('w_smooth2', leave.x, leave.y, to.x, to.y, 0, 0),
      wall('w_end', to.x, to.y, to.x + 0.15, to.y + 0.26, 0, 0),
    ],
    circuits: [
      circuit(
        'c0',
        -1.4,
        -1.1,
        [throughWire('upper', coupling, -tilt), throughWire('lower', coupling, Math.PI - tilt, false)],
        { resistance: 2 }
      ),
    ],
    settings: { maxTrailLength: 0, particleCollisionsEnabled: true, particleRestitution: 0 },
  });
}

function railWidths(): WorldState {
  const [y, wide, narrow, step] = [0.8, 1.2, 0.6, -0.5];
  const rail = (id: string, x1: number, x2: number, dy: number) => wall(id, x1, y + dy, x2, y + dy);
  return world({
    particles: [
      pt('long', -2.1, y, { vx: 1.5, mass: 0.4, radius: 7 }),
      pt('short', step + 0.3, y, { mass: 0.4, radius: 7, color: PINK }),
    ],
    walls: [
      rail('w_1', -2.4, step, wide / 2),
      rail('w_2', -2.4, step, -wide / 2),
      rail('w_3', step, 2.4, narrow / 2),
      rail('w_4', step, 2.4, -narrow / 2),
      wall('w_end', 2.4, y - narrow / 2, 2.4, y + narrow / 2, 0, 0),
      // 長い棒は、幅の変わる所で止まる
      wall('w_step', step, y + narrow / 2, step, y + wide / 2, 0, 0),
    ],
    circuits: [
      circuit('c0', 0, -1, [barOn('long', wide, 0), barOn('short', narrow, Math.PI)], {
        resistance: 1.2,
      }),
    ],
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}

function coastingCapacitor(): WorldState {
  return world({
    particles: [pt('bar', -2.1, 0.7, { vx: 1.2, mass: 0.5, radius: 8 })],
    walls: [stop('w_end', 2.2, 0.7)],
    // C(Bℓ)² が棒の質量と同じ
    circuits: [circuit('c0', 0, -0.9, [barOn('bar', 1, 0)], { resistance: 1, capacitance: 0.5 })],
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}

function pullWithFriction(): WorldState {
  const mass = 0.1;
  const rows = [
    { y: 1.4, friction: 0, color: SKY },
    { y: -0.9, friction: 0.2 / (mass * G0), color: PINK },
  ];
  return world({
    particles: rows.map(({ y, color }, i) => pt(`bar${i}`, -2.1, y + ballRadius, { mass, color })),
    thrusters: rows.map((_, i) => pull(`bar${i}`, 0.6)),
    walls: rows.flatMap(({ y, friction }, i) => [
      wall(`w_rail${i}`, -2.4, y, 2.3, y, 0, friction, friction ? INKS.brown : SLATE),
      wall(`w_end${i}`, 2.3, y, 2.3, y + 0.4, 0, 0),
    ]),
    circuits: rows.map(({ y }, i) =>
      circuit(`c${i}`, 0, y - 0.8, [throughWire(`bar${i}`, Math.sqrt(0.6), 0)])
    ),
    settings: { maxTrailLength: 0 },
  });
}

function throughTwoFields(): WorldState {
  const [y, length, width] = [0.8, 0.8, 0.8];
  return world({
    particles: [pt('bar', -2.1, y, { vx: 1.8, mass: (length ** 2 * width) / 0.6, radius: 8 })],
    fieldRegions: [-0.9, 0.9].map((x, i) =>
      fieldRegion(`field${i}`, x, y, width, 1.2, { magnetic: 1 })
    ),
    walls: [stop('w_end', 2.2, y)],
    circuits: [circuit('c0', 0, -0.9, [barOn('bar', length, 0)])],
    settings: NO_GRAVITY,
  });
}

function oppositeFields(): WorldState {
  const y = 0.8;
  return world({
    particles: [
      pt('left', -0.4, y, { vx: -1, mass: 0.4, radius: 7 }),
      pt('right', 0.4, y, { mass: 0.4, radius: 7, color: PINK }),
    ],
    fieldRegions: [
      fieldRegion('out', -1.2, y, 2.4, 1.3, { magnetic: 1 }),
      fieldRegion('in', 1.2, y, 2.4, 1.3, { magnetic: -1 }),
    ],
    walls: [stop('w_left', -2.35, y), stop('w_right', 2.35, y)],
    circuits: [
      circuit('c0', 0, -0.9, [barOn('left', 1, 0), barOn('right', 1, Math.PI)], { resistance: 2 }),
    ],
    settings: NO_GRAVITY,
  });
}

function rotatingEmf(): WorldState {
  const discs = [
    { x: -1, radius: 0.4, color: SKY },
    { x: 1, radius: 0.8, color: PINK },
  ];
  return world({
    bodies: discs.map(({ x, radius, color }, i) =>
      body(`disc${i}`, { kind: 'circle', radius }, x, 0.8, {
        motionType: 'kinematic',
        color,
        kinematic: { vx: 0, vy: 0, omega: 2, ampX: 0, ampY: 0, freq: 1 },
      })
    ),
    circuits: discs.map(({ x, radius }, i) =>
      circuit(`c${i}`, x, -1, [spoke(`disc${i}`, radius)], { closed: false })
    ),
    settings: { ...NO_GRAVITY, magneticField: 1.5 },
  });
}

function rotatingBrake(): WorldState {
  const radius = 0.7;
  const discs = [
    { x: -1, resistance: 1, color: SKY },
    { x: 1, resistance: 2, color: PINK },
  ];
  return world({
    bodies: discs.map(({ x, color }, i) =>
      body(`disc${i}`, { kind: 'circle', radius }, x, 0.8, { mass: 3, omega: 6, color })
    ),
    hinges: discs.map(({ x }, i) => hinge(`axis${i}`, `disc${i}`, CENTER, { x, y: 0.8 })),
    circuits: discs.map(({ x, resistance }, i) =>
      circuit(`c${i}`, x, -1, [spoke(`disc${i}`, radius)], { resistance })
    ),
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

function sectorCoil(): WorldState {
  const [radius, y] = [0.9, 0.7];
  return world({
    bodies: [
      body('disc', { kind: 'circle', radius }, 0, y, {
        motionType: 'kinematic',
        color: PALE,
        // 6 秒で 1 周
        angle: 135 * DEG,
        kinematic: { vx: 0, vy: 0, omega: -Math.PI / 3, ampX: 0, ampY: 0, freq: 1 },
      }),
    ],
    fieldRegions: [fieldRegion('magnet', 0.6, y, 1.2, 2.2, { magnetic: 2.5 })],
    circuits: [circuit('c0', 0, -1.2, [spoke('disc', radius), spoke('disc', radius, 90 * DEG, true)])],
    settings: NO_GRAVITY,
  });
}

function springDamping(): WorldState {
  const rows = [
    { y: 1.6, resistance: 5, color: SKY },
    { y: -0.7, resistance: 0.25, color: PINK },
  ];
  const parts = rows.map(({ y, resistance, color }, i) => {
    const hook = pin(`hook${i}`, -2.3, y);
    const bar = pt(`bar${i}`, 1, y, { mass: 0.5, radius: 7, color });
    return {
      particles: [hook, bar],
      spring: springBetween(hook, bar, 4, 0, 2.3),
      circuit: circuit(`c${i}`, 0.2, y - 1.05, [barOn(bar.id, 0.8, 0)], { resistance }),
    };
  });
  return world({
    particles: parts.flatMap((p) => p.particles),
    springs: parts.map((p) => p.spring),
    circuits: parts.map((p) => p.circuit),
    settings: { ...NO_GRAVITY, magneticField: 1.25 },
  });
}

function diodeRails(): WorldState {
  const rows = [
    { y: 1.2, x: -1, vx: 1, color: SKY },
    { y: -1.2, x: 2.2, vx: -1, color: PINK },
  ];
  return world({
    particles: rows.map(({ y, x, vx, color }, i) =>
      pt(`bar${i}`, x, y, { vx, mass: 0.6, radius: 7, color })
    ),
    walls: rows.map(({ y }, i) => wall(`w_left${i}`, -1.35, y - 0.4, -1.35, y + 0.4, 0, 0)),
    circuitParts: rows.flatMap(({ y }, i) => {
      const n = i + 1;
      const [top, bottom] = [Number((y + 0.4).toFixed(1)), Number((y - 0.4).toFixed(1))];
      return [
        part(`R${n}`, 'resistor', [-2.4, bottom], [-2.4, top], { resistance: 1 }),
        part(`D${n}`, 'diode', [-2.4, top], [-1.4, top]),
        // 右へ動くと、棒の中を上から下へ電流が流れる
        part(`K${n}`, 'conductor', [-1.4, top], [-1.4, bottom], {
          conductor: barOn(`bar${i}`, 0.8, Math.PI),
        }),
        ...wires(`w${n}`, [-2.4, bottom], [-1.4, bottom]),
      ];
    }),
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}

function twoLoops(): WorldState {
  const [length, coupling] = [1.2, 4];
  return world({
    particles: [pt('bar', -1.2, 0.2, { mass: 1, radius: 8 })],
    thrusters: [pull('bar', 1.5 * coupling)],
    walls: [wall('w_end', 1.4, -0.3, 1.4, 0.7, 0, 0)],
    circuitParts: [
      part('R1', 'resistor', [-2, 0.8], [-2, -0.4], { resistance: 2 }),
      part('R2', 'resistor', [2, 0.8], [2, -0.4], { resistance: 4 }),
      part('A1', 'ammeter', [-2, -0.4], [-2, -1.2]),
      part('A2', 'ammeter', [2, -0.4], [2, -1.2]),
      ...wires('w', [-2, 0.8], [-1.6, 0.8], [2, 0.8]),
      ...wires('v', [-2, -1.2], [-1.6, -1.2], [2, -1.2]),
      ...wires('u', [-1.6, -1.2], [-1.6, -0.4]),
      part('K1', 'conductor', [-1.6, -0.4], [-1.6, 0.8], { conductor: barOn('bar', length, 0) }),
    ],
    settings: { ...NO_GRAVITY, magneticField: coupling / length },
  });
}

function electronsInside(): WorldState {
  const [width, height, thickness] = [0.36, 1.7, 0.08];
  const motion = { vx: 0, vy: 0, omega: 0, ampX: 1.4, ampY: 0, freq: 0.06 };
  const side = (id: string, w: number, h: number, x: number, y: number) =>
    body(id, { kind: 'rect', width: w, height: h }, x, y, {
      motionType: 'kinematic',
      color: AMBER,
      restitution: 0,
      friction: 0,
      kinematic: motion,
    });
  const random = seededRandom(5);
  return world({
    bodies: [
      side('left', thickness, height, -(width + thickness) / 2, 0),
      side('right', thickness, height, (width + thickness) / 2, 0),
      side('top', width + 2 * thickness, thickness, 0, (height + thickness) / 2),
      side('bottom', width + 2 * thickness, thickness, 0, -(height + thickness) / 2),
    ],
    particles: Array.from({ length: 7 }, (_, i) =>
      pt(`e${i}`, 0.12 * (random() - 0.5), -0.6 + 0.2 * i, {
        mass: 0.02,
        charge: -0.1,
        radius: 6,
        color: INKS.negative,
      })
    ),
    settings: {
      gravityEnabled: false,
      magneticField: 1,
      coulombEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      substeps: 60,
      maxTrailLength: 0,
    },
  });
}

function airplanes(): WorldState {
  const [orbit, speed] = [1.35, 0.7];
  const planes = [
    { side: -1, span: 0.5, color: SKY },
    { side: 1, span: 1, color: PINK },
  ];
  return world({
    bodies: planes.map(({ side, color }, i) =>
      body(`plane${i}`, { kind: 'rect', width: 0.12, height: 0.6 }, side * orbit, 0.6, {
        vy: side * speed,
        omega: speed / orbit,
        color,
      })
    ),
    particles: [pin('center', 0, 0.6)],
    // 中心から棒 2 本で支えて、いつも進む向きに機首を向ける
    rods: planes.flatMap((_, i) =>
      [-0.2, 0.2].map((dy) => ({
        id: `r${i}${dy}`,
        aId: 'center',
        bId: `plane${i}`,
        bLocal: { x: 0, y: dy },
        length: Math.hypot(orbit, dy),
      }))
    ),
    circuits: planes.map(({ span, side }, i) =>
      circuit(
        `c${i}`,
        side,
        -1.9,
        [
          {
            targetId: `plane${i}`,
            targetLocal: CENTER,
            angle: -side * 90 * DEG,
            turnsWithBody: true,
            shape: { kind: 'bar', length: span },
          },
        ],
        { closed: false }
      )
    ),
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}

function slowAndFast(): WorldState {
  const rows = [
    { y: 1.6, force: 0.3, color: SKY },
    { y: -0.7, force: 0.6, color: PINK },
  ];
  return world({
    // 始めから終端速度で動かす
    particles: rows.map(({ y, force, color }, i) =>
      pt(`bar${i}`, -2.1, y, { vx: force / 0.64, mass: 0.3, radius: 7, color })
    ),
    thrusters: rows.map(({ force }, i) => pull(`bar${i}`, force)),
    walls: rows.map(({ y }, i) => stop(`w_end${i}`, 2.2, y)),
    circuits: rows.map(({ y }, i) => circuit(`c${i}`, 0, y - 1.05, [barOn(`bar${i}`, 0.8, 0)])),
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}

function threeOscillations(): WorldState {
  const [inductance, capacitance, mass, y] = [0.5, 0.5, 0.5, 1];
  const [volts, vx] = [0.6, 0.6];
  // 棒の質量は、容量 m/(Bℓ)² = 0.5 F のコンデンサーにあたる
  const loop = (i: number, bar: boolean, capacitor: boolean) =>
    circuit(`c${i}`, 1.75 * (i - 1), -0.8, bar ? [barOn(`bar${i}`, 1, 0)] : [], {
      resistance: 0,
      inductance,
      ...(capacitor && { capacitance, charge: capacitance * volts }),
    });
  return world({
    particles: [
      pt('bar1', 0, y, { vx, mass, radius: 7, color: COLORS[1] }),
      pt('bar2', 1.75, y, { vx, mass, radius: 7, color: GREEN }),
    ],
    circuits: [loop(0, false, true), loop(1, true, false), loop(2, true, true)],
    settings: { ...NO_GRAVITY, magneticField: 1 },
  });
}
