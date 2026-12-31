import {
  AMBER,
  body,
  CENTER,
  circuit,
  COLORS,
  definePresets,
  DEG,
  GREEN,
  hinge,
  INKS,
  PALE,
  part,
  PINK,
  pt,
  SKY,
  SLATE,
  wall,
  wires,
  world,
} from '../presetKit';
import type { Conductor, RigidBody, Thruster, WorldSettings, WorldState } from '../types';

const PAIR = { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 4 };

export default definePresets({
  field: '電磁気学',
  category: '発電機とモーター',
  presets: [
    {
      id: 'gen-faraday-disc',
      name: '単極発電機 (ファラデーの円板)',
      description:
        '手前向きの磁場の中で、2 枚の円板が逆向きに同じ速さで回ります。中心とふちをつなぐ線に起電力が生じ、交流発電機と違って、向きも大きさも変わらない電流が流れます。回る向きを逆にすると、電流も逆向きになります。',
      camera: PAIR,
      build: faradayDiscs,
    },
    {
      id: 'gen-unipolar-motor',
      name: '単極モーター',
      description:
        '円板の中心とふちの間に電流を流すと、磁場から力を受けて回り出します。力はいつも円板の回る向きに働くので、電流の向きを入れ替えなくても回り続けます。軸の抵抗とつり合うと、速さが一定になります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 120, minWidth: 3.4 },
      build: unipolarMotor,
    },
    {
      id: 'gen-back-emf',
      name: 'モーターの逆起電力',
      description:
        '摩擦も負荷もない 2 つのモーターを、3 V と 6 V の電池につなぎました。速く回るほど逆起電力が大きくなって電流が減り、電池の電圧とつり合うと 0 になります。このときの回転の速さは、電圧に比例して 2 倍です。',
      camera: PAIR,
      build: backEmf,
    },
    {
      id: 'gen-motor-load',
      name: 'モーターの負荷と電流',
      description:
        '同じモーターのふちに、回転を妨げる一定の力をかけました。力は右が左の 3 倍です。右は回転が遅く、逆起電力が小さいので、左の 3 倍の電流が流れます。大きな電流が、大きな負荷に負けない力を生みます。',
      camera: PAIR,
      build: motorLoad,
    },
    {
      id: 'gen-generator-to-motor',
      name: '発電機でモーターを回す',
      description:
        '2 枚の円板を 1 つの回路につなぎました。左の円板を一定の速さで回すと、起電力で電流が流れ、右の円板も回り出します。速くなるほど右の逆起電力が大きくなり、電流が減って、左に近い速さで落ち着きます。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 115, minWidth: 3.8 },
      build: generatorToMotor,
    },
    {
      id: 'gen-bulb-makes-heavy',
      name: '発電機に電球をつなぐと重くなる',
      description:
        '発電機のふちを、いつも同じ力で押して回します。4 秒でスイッチを閉じると、電球が光り、流れた電流がブレーキになって、回転の速さが半分以下に落ちます。元の速さで回し続けるには、もっと大きな力が要ります。',
      camera: { x: 0.2, y: 0.2, pixelsPerMeter: 100, minWidth: 4.4 },
      build: bulbLoad,
    },
    {
      id: 'gen-flux-and-emf',
      name: '回るコイルの磁束と起電力の位相',
      description:
        '右向きの磁場の中で回るコイルを、軸の方向から見た図です。右の緑の印の高さが、コイルを貫く磁束を表します。印がいちばん上や下で止まる瞬間に起電力は 0 になり、中央を最も速く通る瞬間に最大になります。',
      camera: { x: 0.2, y: -0.2, pixelsPerMeter: 115, minWidth: 4 },
      build: fluxAndEmf,
    },
    {
      id: 'gen-double-speed',
      name: '回転数を 2 倍にした発電機',
      description:
        '右向きの磁場の中で、同じコイルを 0.5 Hz と 1 Hz で回します。右は、電圧の向きが入れ替わる回数が 2 倍になるだけでなく、導線が磁場を切る速さも 2 倍なので、電圧の最大値も 3.1 V から 6.3 V へ 2 倍になります。',
      camera: PAIR,
      build: doubleSpeed,
    },
    {
      id: 'gen-three-phase',
      name: '三相交流発電機',
      description:
        '120° ずつずれた 3 本の導線が、右向きの磁場の中で回ります。電流計 A1〜A3 の交流は、最大になる時刻が 1/3 周期ずつずれます。3 つの和はいつも 0 なので、3 本をまとめた帰り道の A4 には、電流が流れません。',
      camera: { x: 0.3, y: 0, pixelsPerMeter: 88, minWidth: 4.8 },
      build: threePhase,
    },
    {
      id: 'gen-synchronous-motor',
      name: '同期モーター',
      description:
        '右向きの磁場の中のコイルに、1 Hz の交流を流します。始めから 1 秒に 1 回転で回した左は、交流と足並みがそろい、平均で同じ速さを保って回り続けます。半分の速さで始めた右は足並みがそろわず、軸の抵抗で遅くなります。',
      camera: PAIR,
      build: synchronousMotor,
    },
    {
      id: 'gen-rectified',
      name: '発電機の出力を整流する',
      description:
        '回るコイルの起電力は、半回転ごとに向きが変わります。4 つのダイオードを通すと、流れる道が半回転ごとに入れ替わるので、右の電流計 A1 には、大きさは変わっても、いつも同じ向きの電流が流れます。',
      camera: { x: 0.3, y: 0, pixelsPerMeter: 88, minWidth: 4.8 },
      build: rectified,
    },
    {
      id: 'gen-regenerative-brake',
      name: '電気自動車の回生ブレーキ',
      description:
        '1 秒でスイッチを閉じると、車輪に付けた発電機がコンデンサーを充電し、車が遅くなります。コンデンサーの電圧が起電力とつり合うと電流が止まり、車は右端の壁まで一定の速さで進みます。失った運動エネルギーの一部は、コンデンサーに残ります。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 100, minWidth: 5.2 },
      build: regenerativeBrake,
    },
    {
      id: 'gen-vibration',
      name: 'リニア振動発電機',
      description:
        'ばねで支えたコイルを、台ごと上下に揺らします。揺れの幅は同じで、周波数は左から 0.6・1・1.4 Hz です。コイルとばねの固有の振動数 1 Hz に合う中央だけが大きく揺れ、最も大きい電圧を出します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95, minWidth: 5.2 },
      build: vibration,
    },
  ],
});

const NO_GRAVITY: Partial<WorldSettings> = { gravityEnabled: false, maxTrailLength: 0 };
const DISC = 0.7;

/** 円板の中心からふちへの線。inward なら、正の電流がふちから中心へ流れる */
const spoke = (id: string, radius = DISC, inward = false): Conductor => ({
  targetId: id,
  targetLocal: { x: radius / 2, y: 0 },
  angle: (inward ? 90 : -90) * DEG,
  turnsWithBody: true,
  shape: { kind: 'bar', length: radius },
});

/** 向かい合う 2 本のスポーク。車輪が進むことで生じる起電力は、2 本で打ち消し合う */
const diameter = (id: string, radius: number): Conductor[] => [
  spoke(id, radius),
  { ...spoke(id, radius, true), targetLocal: { x: -radius / 2, y: 0 } },
];

/** 右向きの磁場の中の、紙面に垂直な導線。正の電流が手前向きなら、力は上向き */
const throughWire = (id: string, x: number, y: number, coupling: number, outward: boolean): Conductor => ({
  targetId: id,
  targetLocal: { x, y },
  angle: (outward ? 90 : -90) * DEG,
  shape: { kind: 'wire', length: 1, outward },
  field: coupling,
});

/** 回転軸をはさんで向かい合う 2 本の導線でできたコイル */
const coilSides = (id: string, half: number, coupling: number): Conductor[] => [
  throughWire(id, half, 0, coupling, true),
  throughWire(id, -half, 0, coupling, false),
];

const disc = (id: string, x: number, y: number, color: string, opt: Partial<RigidBody> = {}) =>
  body(id, { kind: 'circle', radius: DISC }, x, y, { mass: 2, color, ...opt });

const spinning = (omega: number): Partial<RigidBody> => ({
  motionType: 'kinematic',
  kinematic: { vx: 0, vy: 0, omega, ampX: 0, ampY: 0, freq: 1 },
});

/** 速さに比例する抵抗のある回転軸 */
const axis = (id: string, x: number, y: number, drag = 0) =>
  hinge(`axis_${id}`, id, CENTER, { x, y }, { springEnabled: drag > 0, springDamping: drag });

/** 円板のふちを、回る向き (負なら逆向き) に押し続ける力 */
const rimForce = (id: string, force: number): Thruster => ({
  id: `push_${id}`,
  targetKind: 'body',
  targetId: id,
  localOffset: { x: 0, y: DISC },
  localAngle: force > 0 ? Math.PI : 0,
  mode: 'constant',
  force: Math.abs(force),
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

function faradayDiscs(): WorldState {
  const discs = [
    { x: -1, omega: 3, color: SKY },
    { x: 1, omega: -3, color: PINK },
  ];
  return world({
    bodies: discs.map(({ x, omega, color }, i) => disc(`disc${i}`, x, 0.8, color, spinning(omega))),
    circuits: discs.map(({ x }, i) => circuit(`c${i}`, x, -1, [spoke(`disc${i}`)], { resistance: 1 })),
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

function unipolarMotor(): WorldState {
  return world({
    bodies: [disc('disc', 0, 0.8, GREEN)],
    hinges: [axis('disc', 0, 0.8, 0.15)],
    circuits: [
      circuit('c0', 0, -1.1, [spoke('disc', DISC, true)], {
        source: { kind: 'dc', voltage: 3 },
      }),
    ],
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

function backEmf(): WorldState {
  const motors = [
    { x: -1, voltage: 3, color: SKY },
    { x: 1, voltage: 6, color: PINK },
  ];
  return world({
    bodies: motors.map(({ x, color }, i) => disc(`disc${i}`, x, 0.8, color)),
    hinges: motors.map(({ x }, i) => axis(`disc${i}`, x, 0.8)),
    circuits: motors.map(({ x, voltage }, i) =>
      circuit(`c${i}`, x, -1, [spoke(`disc${i}`, DISC, true)], {
        source: { kind: 'dc', voltage },
      })
    ),
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

function motorLoad(): WorldState {
  const motors = [
    { x: -1, load: 0.4, color: SKY },
    { x: 1, load: 1.2, color: PINK },
  ];
  return world({
    bodies: motors.map(({ x, color }, i) => disc(`disc${i}`, x, 0.8, color)),
    hinges: motors.map(({ x }, i) => axis(`disc${i}`, x, 0.8)),
    // 正の電流は、円板を反時計回りに回す
    thrusters: motors.map(({ load }, i) => rimForce(`disc${i}`, -load)),
    circuits: motors.map(({ x }, i) =>
      circuit(`c${i}`, x, -1, [spoke(`disc${i}`, DISC, true)], {
        source: { kind: 'dc', voltage: 3 },
      })
    ),
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

function generatorToMotor(): WorldState {
  const y = 0.8;
  return world({
    bodies: [
      disc('generator', -0.95, y, SKY, spinning(6)),
      disc('motor', 0.95, y, PINK, { mass: 1.5 }),
    ],
    hinges: [axis('motor', 0.95, y, 0.03)],
    circuits: [circuit('c0', 0, -1.1, [spoke('generator'), spoke('motor', DISC, true)])],
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

function bulbLoad(): WorldState {
  const [x, y] = [-0.9, 0.6];
  return world({
    bodies: [disc('disc', x, y, SKY, { mass: 1, omega: 8 })],
    hinges: [axis('disc', x, y, 0.07)],
    // 軸の抵抗とつり合う力なので、始めは同じ速さで回る
    thrusters: [rimForce('disc', (0.07 * 8) / DISC)],
    circuitParts: [
      part('K1', 'conductor', [0.4, 1.4], [0.4, -0.2], { conductor: spoke('disc') }),
      ...wires('w', [0.4, 1.4], [1.8, 1.4]),
      part('S1', 'switch', [1.8, 1.4], [1.8, 0.6], { closed: false }),
      part('M1', 'bulb', [1.8, 0.6], [1.8, -0.2], { resistance: 1, warmCurrent: 0.5 }),
      part('A1', 'ammeter', [1.8, -0.2], [0.4, -0.2]),
    ],
    events: [
      {
        id: 'on',
        trigger: { kind: 'time', time: 4 },
        action: { kind: 'switch', circuitId: 'S1', closed: true },
      },
    ],
    settings: { ...NO_GRAVITY, magneticField: 2 },
  });
}

const coilBar = (id: string, x: number, y: number, half: number, color: string, opt: Partial<RigidBody>) =>
  body(id, { kind: 'rect', width: 2 * half + 0.1, height: 0.08 }, x, y, { color, ...opt });

function fluxAndEmf(): WorldState {
  const [half, y, omega] = [0.6, 0.6, 1.5];
  const pole = (id: string, x: number, color: string) =>
    body(id, { kind: 'rect', width: 0.5, height: 1.3 }, x, y, { motionType: 'static', color });
  return world({
    bodies: [
      pole('north', -1.15, INKS.positive),
      pole('south', 1.15, INKS.negative),
      coilBar('coil', 0, y, half, PALE, spinning(omega)),
      // 右側の導線と、いつも同じ高さにある印
      body('flux', { kind: 'circle', radius: 0.1 }, 1.8, y, {
        motionType: 'kinematic',
        color: GREEN,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: half, freq: omega / (2 * Math.PI) },
      }),
    ],
    circuits: [circuit('c0', 0, -1.1, coilSides('coil', half, 1), { closed: false })],
    settings: NO_GRAVITY,
  });
}

function doubleSpeed(): WorldState {
  const half = 0.5;
  const coils = [
    { x: -1, frequency: 0.5, color: SKY },
    { x: 1, frequency: 1, color: PINK },
  ];
  return world({
    bodies: coils.map(({ x, frequency, color }, i) =>
      coilBar(`coil${i}`, x, 0.8, half, color, spinning(2 * Math.PI * frequency))
    ),
    circuits: coils.map(({ x }, i) =>
      circuit(`c${i}`, x, -1, coilSides(`coil${i}`, half, 1), { resistance: 2 })
    ),
    settings: NO_GRAVITY,
  });
}

function threePhase(): WorldState {
  const [radius, y] = [0.6, 1.4];
  const phases = [0, 1, 2].map((i) => ({ n: i + 1, x: Number((-1.2 + 1.2 * i).toFixed(1)), a: 120 * i * DEG }));
  return world({
    bodies: [body('rotor', { kind: 'circle', radius: 0.7 }, 0, y, { color: PALE, ...spinning(2) })],
    circuitParts: [
      ...phases.flatMap(({ n, x, a }) => [
        part(`K${n}`, 'conductor', [x, 0], [x, -0.4], {
          conductor: throughWire('rotor', radius * Math.cos(a), radius * Math.sin(a), 2, true),
        }),
        part(`R${n}`, 'resistor', [x, -0.4], [x, -1], { resistance: 1 }),
        part(`A${n}`, 'ammeter', [x, -1], [x, -1.6]),
      ]),
      ...wires('w', [-1.2, 0], [0, 0], [1.2, 0], [2.2, 0]),
      ...wires('v', [-1.2, -1.6], [0, -1.6], [1.2, -1.6], [2.2, -1.6]),
      part('A4', 'ammeter', [2.2, -1.6], [2.2, 0]),
    ],
    settings: NO_GRAVITY,
  });
}

function synchronousMotor(): WorldState {
  const half = 0.6;
  const frequency = 1;
  const motors = [
    { x: -1, omega: 2 * Math.PI * frequency, color: SKY },
    { x: 1, omega: Math.PI * frequency, color: PINK },
  ];
  return world({
    bodies: motors.map(({ x, omega, color }, i) =>
      disc(`rotor${i}`, x, 0.8, color, { mass: 0.5, omega })
    ),
    hinges: motors.map(({ x }, i) => axis(`rotor${i}`, x, 0.8, 0.008)),
    circuits: motors.map(({ x }, i) =>
      circuit(`c${i}`, x, -1, coilSides(`rotor${i}`, half, 0.25), {
        resistance: 5,
        source: { kind: 'ac', amplitude: 10, frequency },
      })
    ),
    settings: { ...NO_GRAVITY, substeps: 80 },
  });
}

function rectified(): WorldState {
  const [half, x, y] = [0.6, -0.6, 1.5];
  const [side1, side2] = coilSides('coil', half, 2);
  return world({
    bodies: [coilBar('coil', x, y, half, GREEN, spinning(2.5))],
    circuitParts: [
      part('K1', 'conductor', [-1.2, -0.8], [-0.6, -0.8], { conductor: side1 }),
      part('K2', 'conductor', [-0.6, -0.8], [0, -0.8], { conductor: side2 }),
      part('D1', 'diode', [-1.2, -0.8], [-1.2, 0.2]),
      part('D2', 'diode', [0, -0.8], [0, 0.2]),
      part('D3', 'diode', [-1.2, -1.8], [-1.2, -0.8]),
      part('D4', 'diode', [0, -1.8], [0, -0.8]),
      part('R1', 'resistor', [1.6, 0.2], [1.6, -0.8], { resistance: 2 }),
      part('A1', 'ammeter', [1.6, -0.8], [1.6, -1.8]),
      ...wires('w', [-1.2, 0.2], [0, 0.2], [1.6, 0.2]),
      ...wires('v', [-1.2, -1.8], [0, -1.8], [1.6, -1.8]),
    ],
    settings: NO_GRAVITY,
  });
}

function regenerativeBrake(): WorldState {
  const [radius, floorY, speed, x] = [0.32, 0, 1, -1.9];
  const ground = floorY + 0.14 - 0.0014;
  const axle = ground + radius;
  const wheels = [-0.4, 0.4];
  return world({
    bodies: [
      body('car', { kind: 'rect', width: 1.3, height: 0.3 }, x + 0.2, axle + 0.2, {
        // 重さの大部分は、発電機のある車輪が受け持つ
        mass: 0.1,
        vx: speed,
        color: SKY,
      }),
      ...wheels.map((dx, i) =>
        body(`wheel${i}`, { kind: 'circle', radius }, x + 0.2 + dx, axle, {
          mass: 0.8,
          vx: speed,
          omega: -speed / radius,
          restitution: 0,
          friction: 1,
          color: PALE,
        })
      ),
      body('b_end', { kind: 'rect', width: 0.12, height: 1 }, 2.54, ground + 0.5, {
        motionType: 'static',
        restitution: 0,
        color: SLATE,
      }),
    ],
    walls: [wall('road', -2.6, floorY + 0.14, 2.6, floorY + 0.14, 0, 1)],
    hinges: wheels.map((dx, i) =>
      hinge(`axle${i}`, 'car', { x: dx, y: -0.2 }, CENTER, { bodyBId: `wheel${i}`, noCollide: true })
    ),
    circuits: [
      circuit('c0', 0, -1.3, wheels.flatMap((_, i) => diameter(`wheel${i}`, radius)), {
        resistance: 2,
        capacitance: 0.4,
        closed: false,
      }),
    ],
    events: [
      {
        id: 'brake',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'switch', circuitId: 'c0', closed: true },
      },
    ],
    settings: { magneticField: 4, maxTrailLength: 0, substeps: 120 },
  });
}

function vibration(): WorldState {
  const [y, length] = [-0.3, 1];
  const units = [0.6, 1, 1.4].map((frequency, i) => ({ frequency, x: 1.7 * (i - 1), color: COLORS[i] }));
  return world({
    bodies: units.map(({ x, frequency }, i) =>
      body(`base${i}`, { kind: 'rect', width: 0.8, height: 0.14 }, x, y, {
        motionType: 'kinematic',
        color: AMBER,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0.05, freq: frequency },
      })
    ),
    particles: units.map(({ x, color }, i) => pt(`coil${i}`, x, y + 0.07 + length, { color, radius: 14 })),
    springs: units.map((_, i) => ({
      id: `spring${i}`,
      aId: `base${i}`,
      aLocal: { x: 0, y: 0.07 },
      bId: `coil${i}`,
      k: (2 * Math.PI) ** 2,
      damping: 0,
      restLength: length,
    })),
    circuits: units.map(({ x }, i) =>
      circuit(
        `c${i}`,
        x,
        -1.4,
        [
          {
            targetId: `coil${i}`,
            angle: 90 * DEG,
            shape: { kind: 'coil', turns: 10, radius: 0.1 },
            field: 1 / (2 * Math.PI),
          },
        ],
        { resistance: 1 }
      )
    ),
    settings: NO_GRAVITY,
  });
}
