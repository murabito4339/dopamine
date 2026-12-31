import {
  barOn,
  body,
  CENTER,
  circuit,
  COLORS,
  definePresets,
  DEG,
  G0,
  hinge,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { Conductor, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電流が磁場から受ける力',
  presets: [
    {
      id: 'frc-hanging-wire',
      name: '磁場の中に吊るした導線の傾き',
      description:
        '上向きの磁場の中に糸で吊るした導線を、端から見た図です。電流の力 IBℓ は水平に、重さ mg は下に働くので、tanθ = IBℓ/mg の傾きで止まります。電流を 1・2・4 A にすると、tanθ は 0.5・1・2 で、傾きは 27°・45°・63° です。',
      camera: { x: 0.2, y: 0.1, pixelsPerMeter: 105, minWidth: 5 },
      build: hangingWires,
    },
    {
      id: 'frc-slope-balance',
      name: '斜面の上で止まる通電導体棒',
      description:
        '傾き 30° のなめらかな斜面に置いた棒を、端から見た図です。磁場は上向きで、電流の力は水平に働きます。IBℓ = mg tan30° となる中央の棒だけが止まり、電流の小さい左は滑り下り、大きい右は上っていきます。',
      camera: { x: 0, y: 0.05, pixelsPerMeter: 100, minWidth: 5.2 },
      build: slopeBalance,
    },
    {
      id: 'frc-friction-threshold',
      name: '摩擦のある台の上の通電導体棒',
      description:
        '台に置いた 2 本の棒を、端から見た図です。磁場は上向きで、電流をゆっくり増やします。力が最大摩擦力 μmg を超えると滑り出すので、μ = 0.3 の上の棒は 1 A、μ = 0.6 の下の棒は 2 A で動き始めます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100, minWidth: 5 },
      build: frictionThreshold,
    },
    {
      id: 'frc-bar-support',
      name: '重さを支える電流',
      description:
        '手前向きの磁場の中の水平な棒に、電流の力が上向きに働きます。電流は左から順に 1.6・2・2.4 A です。IBℓ = mg となる 2 A の棒だけが空中に止まり、左は下り、右は上ります。',
      camera: { x: 0, y: 0.05, pixelsPerMeter: 100, minWidth: 5.2 },
      build: barSupport,
    },
    {
      id: 'frc-coil-torque',
      name: '四角いコイルにはたらくトルク',
      description:
        '左の N 極 (赤) と右の S 極 (青) の間のコイルを、軸の方向から見た図です。左右の導線は上下逆向きの力を受け、偶力になってコイルを回します。面が磁場に垂直な縦向きになると、力の腕の長さが 0 になります。そこを少し行き過ぎては戻り、軸の抵抗で揺れがおさまって止まります。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 130, minWidth: 3.4 },
      build: coilTorque,
    },
    {
      id: 'frc-coil-oscillation',
      name: '通電コイルの小さな振動',
      description:
        '電流を流したコイルを、つり合いの縦向きから 15° ずらして放しました。元に戻す偶力が角度にほぼ比例するので、単振動をします。電流が 4 倍の右のコイルは、周期が左の半分です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 3.8 },
      build: coilOscillation,
    },
    {
      id: 'frc-ac-swing',
      name: '交流を流した導線のブランコ',
      description:
        '上向きの磁場の中に、糸で吊るした同じ導線が 2 本あります。流す交流の大きさは同じです。周波数が振り子の周期と合う左は、振れがどんどん大きくなり、周波数が 1.5 倍の右は、少ししか揺れません。',
      camera: { x: 0, y: 0.05, pixelsPerMeter: 110, minWidth: 4 },
      build: acSwing,
    },
    {
      id: 'frc-railgun',
      name: 'コンデンサーの放電で棒を撃ち出す',
      description:
        'レールを上から見た図です。1 秒後にスイッチを閉じると、コンデンサーの電気が棒を通って流れ、短い時間だけ力が働きます。電気量が 2 倍の下の棒は、2 倍の速さで進みます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95, minWidth: 5.2 },
      build: railgun,
    },
    {
      id: 'frc-discharge-jump',
      name: '放電で跳び上がる導体棒',
      description:
        '1 秒後に、コンデンサーを一気に放電します。棒は力積 BℓQ を受けて跳び上がります。速さは電気量に、高さは速さの 2 乗に比例するので、電気量が 2 倍の右の棒は、4 倍の高さまで上がります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 120, minWidth: 3.6 },
      build: dischargeJump,
    },
  ],
});

/** 質点に付けた、紙面に垂直な導線。磁場は紙面に平行で、force は手前向きの電流が受ける力の向き */
const throughWire = (id: string, field: number, force: number): Conductor => ({
  targetId: id,
  angle: force,
  shape: { kind: 'wire', length: 1, outward: true },
  field,
});

const ballRadius = 10 * PX;

function hangingWires(): WorldState {
  const [top, length, mass, field] = [1.8, 1.1, 0.1, 1];
  // 1 A で、力が重さの半分になる
  const coupling = (0.5 * mass * G0) / field;
  const wires = [1, 2, 4].map((current, i) => ({ current, x: -1.9 + 1.7 * i, color: COLORS[i] }));
  return world({
    particles: [
      ...wires.map(({ x }, i) => pin(`hook${i}`, x, top)),
      ...wires.map(({ x, color }, i) => pt(`wire${i}`, x, top - length, { mass, color })),
    ],
    ropes: wires.map((_, i) => ({ id: `string${i}`, aId: `hook${i}`, bId: `wire${i}`, length })),
    circuits: wires.map(({ current, x }, i) =>
      circuit(`c${i}`, x + 0.4, -1.3, [throughWire(`wire${i}`, coupling, 0)], {
        resistance: 2,
        source: { kind: 'dc', voltage: 2 * current },
      })
    ),
    settings: { airDrag: 0.2, maxTrailLength: 0 },
  });
}

function slopeBalance(): WorldState {
  const [tilt, run, bottom, mass] = [30 * DEG, 1.3, 0.2, 0.1];
  const rise = run * Math.tan(tilt);
  const balance = mass * G0 * Math.tan(tilt);
  const cases = [0.75, 1, 1.25].map((ratio, i) => ({ ratio, x: 1.7 * (i - 1), color: COLORS[i] }));
  return world({
    particles: cases.map(({ x, color }, i) =>
      pt(
        `bar${i}`,
        x - ballRadius * Math.sin(tilt),
        bottom + rise / 2 + ballRadius * Math.cos(tilt),
        { mass, color }
      )
    ),
    walls: cases.flatMap(({ x }, i) => [
      wall(`w_slope${i}`, x - run / 2, bottom, x + run / 2, bottom + rise, 0, 0),
      wall(`w_low${i}`, x - run / 2, bottom, x - run / 2, bottom + 0.35, 0, 0),
      wall(`w_high${i}`, x + run / 2, bottom + rise, x + run / 2, bottom + rise + 0.35, 0, 0),
    ]),
    // 2 A でつり合う
    circuits: cases.map(({ ratio, x }, i) =>
      circuit(`c${i}`, x, -1, [throughWire(`bar${i}`, balance / 2, 0)], {
        resistance: 0.2,
        source: { kind: 'dc', voltage: 0.4 * ratio },
      })
    ),
    settings: { maxTrailLength: 0 },
  });
}

function frictionThreshold(): WorldState {
  const mass = 0.1;
  const rows = [
    { y: 1.3, mu: 0.3, color: SKY },
    { y: -0.9, mu: 0.6, color: PINK },
  ];
  return world({
    particles: rows.map(({ y, color }, i) => pt(`bar${i}`, -1.7, y + ballRadius, { mass, color })),
    walls: rows.flatMap(({ y, mu }, i) => [
      wall(`w_table${i}`, -2.2, y, 2.2, y, 0, mu),
      wall(`w_end${i}`, 2.2, y, 2.2, y + 0.4, 0, 0),
      wall(`w_left${i}`, -2.2, y, -2.2, y + 0.4, 0, 0),
    ]),
    // どちらも同じ電源。1 A の力が、上の棒の最大摩擦力と等しい
    circuits: rows.map(({ y }, i) =>
      circuit(`c${i}`, 0, y - 0.75, [throughWire(`bar${i}`, 0.3 * mass * G0, 0)], {
        resistance: 1,
        source: { kind: 'ac', amplitude: 3, frequency: 0.02 },
      })
    ),
    settings: { maxTrailLength: 0 },
  });
}

function barSupport(): WorldState {
  const [length, field, y] = [0.8, 1, 0.6];
  const mass = (2 * field * length) / G0;
  const cases = [1.6, 2, 2.4].map((current, i) => ({ current, x: 1.7 * (i - 1), color: COLORS[i] }));
  return world({
    particles: cases.map(({ x, color }, i) => pt(`bar${i}`, x, y, { mass, color, radius: 7 })),
    walls: cases.flatMap(({ x }, i) => [
      wall(`w_low${i}`, x - 0.5, -0.4, x + 0.5, -0.4, 0),
      wall(`w_high${i}`, x - 0.5, 1.6, x + 0.5, 1.6, 0),
    ]),
    circuits: cases.map(({ current, x }, i) =>
      circuit(`c${i}`, x, -1.2, [barOn(`bar${i}`, length, 90 * DEG)], {
        resistance: 0.3,
        source: { kind: 'dc', voltage: 0.3 * current },
      })
    ),
    settings: { magneticField: field, maxTrailLength: 0 },
  });
}

/** 右向きの磁場の中のコイルの、紙面に垂直な 2 本の導線。angle = 0 のとき、面が水平になる */
const coilSides = (id: string, half: number, field: number): Conductor[] =>
  [-1, 1].map((side) => ({
    targetId: id,
    targetLocal: { x: side * half, y: 0 },
    // 左は手前向き、右は奥向きの電流
    angle: -side * 90 * DEG,
    shape: { kind: 'wire', length: 1, outward: side === -1 },
    field,
  }));

function coilTorque(): WorldState {
  const half = 0.55;
  const pole = (id: string, x: number, color: string) =>
    body(id, { kind: 'rect', width: 0.6, height: 1.2 }, x, 0.5, { motionType: 'static', color });
  return world({
    bodies: [
      pole('north', -1.25, INKS.positive),
      pole('south', 1.25, INKS.negative),
      body('coil', { kind: 'rect', width: 2 * half + 0.1, height: 0.08 }, 0, 0.5, {
        mass: 0.5,
        color: PALE,
      }),
    ],
    // 軸に弱い抵抗を付けて、揺れをおさめる
    hinges: [
      hinge('axis', 'coil', CENTER, { x: 0, y: 0.5 }, { springEnabled: true, springDamping: 0.12 }),
    ],
    circuits: [
      circuit('c0', 0, -1.2, coilSides('coil', half, 0.3), {
        resistance: 0.4,
        source: { kind: 'dc', voltage: 0.8 },
      }),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function coilOscillation(): WorldState {
  const half = 0.5;
  const cases = [
    { x: -1, current: 1, color: SKY },
    { x: 1, current: 4, color: PINK },
  ];
  return world({
    bodies: cases.map(({ x, color }, i) =>
      body(`coil${i}`, { kind: 'rect', width: 2 * half + 0.1, height: 0.08 }, x, 0.8, {
        mass: 5,
        angle: -75 * DEG,
        color,
      })
    ),
    hinges: cases.map(({ x }, i) => hinge(`axis${i}`, `coil${i}`, CENTER, { x, y: 0.8 })),
    // 電圧を起電力より大きくして、動いても電流がほとんど変わらないようにする
    circuits: cases.map(({ x, current }, i) =>
      circuit(`c${i}`, x, -0.9, coilSides(`coil${i}`, half, 1), {
        resistance: 5,
        source: { kind: 'dc', voltage: 5 * current },
      })
    ),
    settings: { gravityEnabled: false, maxTrailLength: 0, substeps: 80 },
  });
}

function acSwing(): WorldState {
  const [top, length, mass] = [1.9, 1.2, 0.1];
  const natural = Math.sqrt(G0 / length) / (2 * Math.PI);
  const cases = [
    { x: -1, frequency: natural, color: PINK },
    { x: 1, frequency: 1.5 * natural, color: SKY },
  ];
  return world({
    particles: [
      ...cases.map(({ x }, i) => pin(`hook${i}`, x, top)),
      ...cases.map(({ x, color }, i) => pt(`wire${i}`, x, top - length, { mass, color })),
    ],
    ropes: cases.map((_, i) => ({ id: `string${i}`, aId: `hook${i}`, bId: `wire${i}`, length })),
    circuits: cases.map(({ x, frequency }, i) =>
      circuit(`c${i}`, x, -1.1, [throughWire(`wire${i}`, 0.05, 0)], {
        resistance: 2,
        source: { kind: 'ac', amplitude: 2, frequency },
      })
    ),
    settings: { airDrag: 0.02, maxTrailLength: 40 },
  });
}

function railgun(): WorldState {
  const [length, mass] = [0.7, 0.2];
  const rows = [
    { y: 1.6, volts: 6, color: SKY },
    { y: -0.7, volts: 12, color: PINK },
  ];
  const capacitance = 0.05;
  return world({
    particles: rows.map(({ y, color }, i) => pt(`bar${i}`, -2.2, y, { mass, color, radius: 7 })),
    walls: rows.map(({ y }, i) => wall(`w_end${i}`, 2.4, y - 0.4, 2.4, y + 0.4, 0, 0)),
    circuits: rows.map(({ y, volts }, i) =>
      circuit(`c${i}`, 0, y - 1, [barOn(`bar${i}`, length, 180 * DEG)], {
        resistance: 2,
        capacitance,
        charge: capacitance * volts,
        closed: false,
      })
    ),
    events: rows.map((_, i) => ({
      id: `on${i}`,
      trigger: { kind: 'time', time: 1 },
      action: { kind: 'switch', circuitId: `c${i}`, closed: true },
    })),
    settings: { gravityEnabled: false, magneticField: 0.6, maxTrailLength: 0 },
  });
}

function dischargeJump(): WorldState {
  const [length, mass, y] = [0.8, 0.05, -0.2];
  const capacitance = 0.002;
  const cases = [
    { x: -0.9, volts: 45, color: SKY },
    { x: 0.9, volts: 90, color: PINK },
  ];
  const radius = 6;
  return world({
    particles: cases.map(({ x, color }, i) =>
      pt(`bar${i}`, x, y + radius * PX, { mass, color, radius })
    ),
    walls: cases.map(({ x }, i) => wall(`w_rest${i}`, x - 0.5, y, x + 0.5, y, 0)),
    circuits: cases.map(({ x, volts }, i) =>
      circuit(`c${i}`, x, y - 0.9, [barOn(`bar${i}`, length, -90 * DEG)], {
        resistance: 1,
        capacitance,
        charge: capacitance * volts,
        closed: false,
      })
    ),
    events: cases.map((_, i) => ({
      id: `on${i}`,
      trigger: { kind: 'time', time: 1 },
      action: { kind: 'switch', circuitId: `c${i}`, closed: true },
    })),
    settings: { magneticField: 1.25, maxTrailLength: 0 },
  });
}
