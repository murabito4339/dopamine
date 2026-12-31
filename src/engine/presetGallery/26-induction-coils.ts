import {
  body,
  CENTER,
  circuit,
  COLORS,
  createLoop,
  definePresets,
  DEG,
  fieldRegion,
  GREEN,
  hinge,
  INKS,
  PALE,
  pin,
  PINK,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { Conductor, RigidBody, Rod, WallLine, WorldSettings, WorldState } from '../types';

const ROWS = { x: 0, y: 0, pixelsPerMeter: 92, minWidth: 5.4 };
/** 電流が受ける力で遅くならない、重いコイルの質量 (kg) */
const HEAVY = 5000;

export default definePresets({
  field: '電磁気学',
  category: '電磁誘導（コイル）',
  presets: [
    {
      id: 'coil-widths',
      name: 'コイルと磁場の幅と電流',
      description:
        '同じ速さで磁場を横切る 2 つのコイルです。上は磁場よりずっと狭いので、全体が磁場に入っている間、電流が 0 になります。下は磁場と同じ幅なので、入り終わるとすぐに出始め、電流の向きが急に逆になります。',
      camera: ROWS,
      build: widths,
    },
    {
      id: 'coil-triangle',
      name: '三角形のコイルが磁場に入る',
      description:
        '頂点から磁場へ入る三角形のコイルです。磁場を横切る長さが進んだ距離に比例して伸びるので、電流は 0 から一定の割合で増えます。全体が入ると急に 0 になり、出るときは逆向きの電流が同じように増えます。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 105, minWidth: 5.2 },
      build: triangleCoil,
    },
    {
      id: 'coil-two-opposite-fields',
      name: '向きが逆の 2 つの磁場を横切るコイル',
      description:
        '左は手前向き、右は奥向きの、同じ強さの磁場です。境目を通る間は、コイルの左右の辺の起電力が同じ向きに足し合わされるので、入るときや出るときの 2 倍の電流が、逆向きに流れます。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 105, minWidth: 5.2 },
      build: twoOppositeFields,
    },
    {
      id: 'coil-pull-power',
      name: 'コイルを一定の速さで引く仕事率',
      description:
        '高さの違う 2 つのコイルを、同じ 0.4 m/s で磁場から引き出します。高さが 2 倍の下のコイルは、電流が 2 倍、引く力が 4 倍です。引く仕事率 Fv は、どちらもジュール熱 RI² と一致し、下が上の 4 倍になります。',
      camera: ROWS,
      build: pullPower,
    },
    {
      id: 'coil-turns',
      name: '巻き数を増やしたコイル',
      description:
        '同じ導線で、上は 1 回、下は 3 回巻いたコイルです。下は起電力が 3 倍ですが、導線の長さも 3 倍で、抵抗も 3 倍になります。そのため、同じ速さで磁場を横切るときの電流は、上と下で同じです。',
      camera: ROWS,
      build: turns,
    },
    {
      id: 'coil-resistance-fall',
      name: '抵抗の違うコイルを磁場に落とす',
      description:
        '大きさと質量が同じ 3 つのコイルを、同じ高さから落とします。抵抗の小さい左は、磁場に入るとすぐに遅くなり、ほぼ一定の速さで沈みます。抵抗の大きい右は電流が小さく、ほとんど遅れません。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 95, minWidth: 5.2 },
      build: resistanceFall,
    },
    {
      id: 'coil-charge-speed',
      name: '流れる電気量は速さによらない',
      description:
        '同じコイルを、下は上の 2 倍の速さで磁場に通します。下は電流が 2 倍ですが、流れる時間は半分です。電流と時間の積にあたる電気量は、磁束の変化 ÷ 抵抗で決まり、磁場に入る間に流れる量は、どちらも 0.6 C です。',
      camera: ROWS,
      build: chargeAndSpeed,
    },
    {
      id: 'coil-pendulum-brake',
      name: '磁場を振り抜けるコイルの振り子',
      description:
        '同じ磁場を通る 2 つの振り子です。閉じた左のコイルは、磁場に入るときと出るときに電流が流れ、そのたびに遅くなって振れが小さくなります。スイッチの開いた右は電流が流れず、同じ高さまで振れ続けます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 100, minWidth: 5 },
      build: pendulumBrake,
    },
    {
      id: 'coil-superconducting-bounce',
      name: '超伝導の輪が磁場の上で跳ねる',
      description:
        '左のコイルは抵抗が 0 です。貫く磁束が変わらないように電流が流れ続けるので、磁場の境目で押し返され、落とした高さまで戻ります。0.5 Ω の抵抗がある右は、ブレーキがかかるだけで、そのまま沈みます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 100, minWidth: 4 },
      build: superconductingBounce,
    },
    {
      id: 'coil-spinning-brake',
      name: '磁場の中で回るコイルの減速',
      description:
        'N 極 (赤) と S 極 (青) の間で自由に回るコイルを、軸の方向から見た図です。3 秒まではスイッチが開いていて、同じ速さで回り続けます。スイッチを閉じると電流が流れ、回転のエネルギーが熱に変わって止まります。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 125, minWidth: 3.6 },
      build: spinningBrake,
    },
    {
      id: 'coil-wheel-brake',
      name: '磁場で止まる車輪',
      description:
        '扇形のコイルを 3 つ付けた車輪が、下の一部だけにある磁場を通って回ります。コイルの半径にあたる線が磁場を横切るたびに電流が流れ、車輪が遅くなります。電車などで使う、触れずに止めるブレーキのしくみです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95, minWidth: 5 },
      build: wheelBrake,
    },
  ],
});

const NO_GRAVITY: Partial<WorldSettings> = { gravityEnabled: false, maxTrailLength: 0 };

/** 左右の壁の間を、同じ速さで往復させる重いコイル */
const heavyCoil = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  vx: number,
  color: string
): RigidBody =>
  body(id, { kind: 'rect', width, height }, x, y, { mass: HEAVY, vx, friction: 0, color });

const bounds = (key: string, y: number, half: number, x = 2.6): WallLine[] =>
  [-1, 1].map((side) => wall(`w_${key}${side}`, side * x, y - half, side * x, y + half, 1, 0));

function widths(): WorldState {
  const height = 0.6;
  const rows = [
    { y: 1.9, coil: 0.5, magnet: 1.6, color: SKY },
    { y: -0.6, coil: 1, magnet: 1, color: PINK },
  ];
  return world({
    bodies: rows.map(({ y, coil, color }, i) =>
      heavyCoil(`loop${i}`, -2.55 + coil / 2, y, coil, height, 0.6, color)
    ),
    walls: rows.flatMap(({ y }, i) => bounds(`r${i}`, y, 0.45)),
    fieldRegions: rows.map(({ y, magnet }, i) =>
      fieldRegion(`field${i}`, 0, y, magnet, 0.9, { magnetic: 3 })
    ),
    circuits: rows.map(({ y, coil }, i) =>
      circuit(`c${i}`, 0, y - 1.05, createLoop(`loop${i}`, coil, height))
    ),
    settings: NO_GRAVITY,
  });
}

/** 正三角形の剛体のふちを一周する、三角形のコイル */
function triangleLoop(id: string, size: number): Conductor[] {
  const height = (Math.sqrt(3) / 2) * size;
  const corners = [
    { x: -size / 2, y: -height / 3 },
    { x: size / 2, y: -height / 3 },
    { x: 0, y: (2 * height) / 3 },
  ];
  return corners.map((from, i) => {
    const to = corners[(i + 1) % 3];
    return {
      targetId: id,
      targetLocal: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
      angle: Math.atan2(to.y - from.y, to.x - from.x) - 90 * DEG,
      turnsWithBody: true,
      shape: { kind: 'bar', length: size },
    };
  });
}

function triangleCoil(): WorldState {
  const [size, y] = [1, 0.8];
  return world({
    bodies: [
      body('loop', { kind: 'equilateral-triangle', size }, -1.9, y, {
        mass: HEAVY,
        vx: 0.4,
        // 頂点を右へ向ける
        angle: -90 * DEG,
        friction: 0,
      }),
    ],
    walls: bounds('box', y, 0.7),
    fieldRegions: [fieldRegion('magnet', 0.2, y, 2, 1.5, { magnetic: 3 })],
    circuits: [circuit('c0', 0, -1.1, triangleLoop('loop', size))],
    settings: NO_GRAVITY,
  });
}

function twoOppositeFields(): WorldState {
  const [width, height, y] = [0.6, 0.7, 0.8];
  return world({
    bodies: [heavyCoil('loop', -2.1, y, width, height, 0.5, SKY)],
    walls: bounds('box', y, 0.7),
    fieldRegions: [
      fieldRegion('out', -0.6, y, 1.2, 1.4, { magnetic: 2.5 }),
      fieldRegion('in', 0.6, y, 1.2, 1.4, { magnetic: -2.5 }),
    ],
    circuits: [circuit('c0', 0, -1.1, createLoop('loop', width, height))],
    settings: NO_GRAVITY,
  });
}

function pullPower(): WorldState {
  const [width, speed, field, edge] = [2, 0.4, 1.5, 0];
  const rows = [
    { y: 1.8, height: 0.4, color: SKY },
    { y: -0.5, height: 0.8, color: PINK },
  ];
  return world({
    // 左の辺だけが磁場の中にある所から、終端速度で動かし始める
    bodies: rows.map(({ y, height, color }, i) =>
      body(`loop${i}`, { kind: 'rect', width, height }, edge - 1.7 + width / 2, y, {
        mass: 0.3,
        vx: speed,
        friction: 0,
        restitution: 0,
        color,
      })
    ),
    walls: rows.map(({ y }, i) => wall(`w_end${i}`, 1.95, y - 0.5, 1.95, y + 0.5, 0, 0)),
    fieldRegions: rows.map(({ y }, i) =>
      fieldRegion(`field${i}`, edge - 1.2, y, 2.4, 1, { magnetic: field })
    ),
    thrusters: rows.map(({ height }, i) => ({
      id: `pull${i}`,
      targetKind: 'body',
      targetId: `loop${i}`,
      localOffset: { x: width / 2, y: 0 },
      localAngle: 0,
      mode: 'constant',
      force: (field * height) ** 2 * speed,
      oscAmplitude: 0,
      oscFreq: 1,
      manualActive: false,
    })),
    circuits: rows.map(({ y, height }, i) =>
      circuit(`c${i}`, 0, y - 1.1, createLoop(`loop${i}`, width, height))
    ),
    settings: NO_GRAVITY,
  });
}

function turns(): WorldState {
  const [width, height] = [0.7, 0.6];
  const rows = [
    { y: 1.9, count: 1, color: SKY },
    { y: -0.6, count: 3, color: PINK },
  ];
  return world({
    bodies: rows.map(({ y, color }, i) =>
      heavyCoil(`loop${i}`, -2.2, y, width, height, 0.6, color)
    ),
    walls: rows.flatMap(({ y }, i) => bounds(`r${i}`, y, 0.45)),
    fieldRegions: rows.map(({ y }, i) =>
      fieldRegion(`field${i}`, 0, y, 1.6, 0.9, { magnetic: 3 })
    ),
    circuits: rows.map(({ y, count }, i) =>
      circuit(
        `c${i}`,
        0,
        y - 1.05,
        Array.from({ length: count }, () => createLoop(`loop${i}`, width, height)).flat(),
        { resistance: count }
      )
    ),
    settings: NO_GRAVITY,
  });
}

function resistanceFall(): WorldState {
  const [width, height] = [0.7, 0.6];
  const xs = [-1.65, 0, 1.65];
  return world({
    bodies: xs.map((x, i) =>
      body(`loop${i}`, { kind: 'rect', width, height }, x, 1, {
        mass: 0.3,
        restitution: 0,
        color: COLORS[i],
      })
    ),
    walls: [wall('w_floor', -2.5, -2.3, 2.5, -2.3, 0, 0.5)],
    fieldRegions: [fieldRegion('magnet', 0, -0.85, 5, 2.4, { magnetic: 3 })],
    circuits: [0.3, 2, 20].map((resistance, i) =>
      circuit(`c${i}`, xs[i], 2.1, createLoop(`loop${i}`, width, height), { resistance })
    ),
    settings: { maxTrailLength: 0 },
  });
}

function chargeAndSpeed(): WorldState {
  const [width, height] = [0.5, 0.6];
  const rows = [
    { y: 1.9, vx: 0.4, color: SKY },
    { y: -0.6, vx: 0.8, color: PINK },
  ];
  return world({
    bodies: rows.map(({ y, vx, color }, i) =>
      heavyCoil(`loop${i}`, -1.8, y, width, height, vx, color)
    ),
    walls: rows.flatMap(({ y }, i) => bounds(`r${i}`, y, 0.45)),
    // 磁束の変化は 2 × 0.5 × 0.6 = 0.6 Wb
    fieldRegions: rows.map(({ y }, i) =>
      fieldRegion(`field${i}`, 0, y, 2, 0.9, { magnetic: 2 })
    ),
    circuits: rows.map(({ y }, i) =>
      circuit(`c${i}`, 0, y - 1.05, createLoop(`loop${i}`, width, height))
    ),
    settings: NO_GRAVITY,
  });
}

function pendulumBrake(): WorldState {
  const [size, length, top, tilt] = [0.5, 1.5, 1.9, -40 * DEG];
  const cases = [
    { x: -1.2, closed: true, color: SKY },
    { x: 1.2, closed: false, color: PINK },
  ];
  // 軸から、コイルの上の 2 つの角へ棒を渡す
  const arms = (i: number): Rod[] =>
    [-1, 1].map((side) => ({
      id: `r${i}${side}`,
      aId: `pivot${i}`,
      bId: `loop${i}`,
      bLocal: { x: (side * size) / 2, y: size / 2 },
      length: Math.hypot(size / 2, length - size / 2),
    }));
  return world({
    particles: cases.map(({ x }, i) => pin(`pivot${i}`, x, top)),
    bodies: cases.map(({ x, color }, i) =>
      body(
        `loop${i}`,
        { kind: 'rect', width: size, height: size },
        x + length * Math.sin(tilt),
        top - length * Math.cos(tilt),
        { angle: tilt, mass: 0.5, color }
      )
    ),
    rods: cases.flatMap((_, i) => arms(i)),
    fieldRegions: cases.map(({ x }, i) =>
      fieldRegion(`field${i}`, x, top - length - 0.05, 0.5, 0.8, { magnetic: 1.5 })
    ),
    circuits: cases.map(({ x, closed }, i) =>
      circuit(`c${i}`, x, -1.1, createLoop(`loop${i}`, size, size), { closed })
    ),
    settings: { maxTrailLength: 0 },
  });
}

function superconductingBounce(): WorldState {
  const [width, height] = [0.7, 0.8];
  const cases = [
    { x: -1, resistance: 0, color: SKY },
    { x: 1, resistance: 0.5, color: PINK },
  ];
  return world({
    bodies: cases.map(({ x, color }, i) =>
      body(`loop${i}`, { kind: 'rect', width, height }, x, 0.9, {
        mass: 0.3,
        restitution: 0,
        color,
      })
    ),
    walls: [wall('w_floor', -1.9, -2.2, 1.9, -2.2, 0, 0.5)],
    fieldRegions: [fieldRegion('magnet', 0, -1, 3.8, 2.2, { magnetic: 2 })],
    circuits: cases.map(({ x, resistance }, i) =>
      circuit(`c${i}`, x, 2, createLoop(`loop${i}`, width, height), { resistance, inductance: 0.05 })
    ),
    // 磁場の境目を通るたびの、電流のずれを小さくする
    settings: { maxTrailLength: 0, substeps: 80 },
  });
}

function spinningBrake(): WorldState {
  const [half, y] = [0.55, 0.5];
  const pole = (id: string, x: number, color: string) =>
    body(id, { kind: 'rect', width: 0.6, height: 1.2 }, x, y, { motionType: 'static', color });
  return world({
    bodies: [
      pole('north', -1.25, INKS.positive),
      pole('south', 1.25, INKS.negative),
      body('coil', { kind: 'rect', width: 2 * half + 0.1, height: 0.08 }, 0, y, {
        mass: 2,
        omega: 6,
        color: PALE,
      }),
    ],
    hinges: [hinge('axis', 'coil', CENTER, { x: 0, y })],
    circuits: [
      circuit(
        'c0',
        0,
        -1.2,
        [-1, 1].map((side) => ({
          targetId: 'coil',
          targetLocal: { x: side * half, y: 0 },
          angle: side * 90 * DEG,
          shape: { kind: 'wire', length: 1, outward: side === 1 },
          field: 0.5,
        })),
        { resistance: 0.5, closed: false }
      ),
    ],
    events: [
      {
        id: 'on',
        trigger: { kind: 'time', time: 3 },
        action: { kind: 'switch', circuitId: 'c0', closed: true },
      },
    ],
    settings: NO_GRAVITY,
  });
}

function wheelBrake(): WorldState {
  const [radius, y] = [1, 1];
  // 円板の中心とふちを結ぶ線。direction は円板から見た向き、inward ならふちから中心への電流が正
  const spoke = (direction: number, inward: boolean): Conductor => ({
    targetId: 'wheel',
    targetLocal: {
      x: (radius / 2) * Math.cos(direction),
      y: (radius / 2) * Math.sin(direction),
    },
    angle: direction + (inward ? 90 : -90) * DEG,
    turnsWithBody: true,
    shape: { kind: 'bar', length: radius },
  });
  return world({
    bodies: [
      body('wheel', { kind: 'circle', radius }, 0, y, { mass: 4, omega: 6, color: GREEN }),
    ],
    hinges: [hinge('axis', 'wheel', CENTER, { x: 0, y })],
    fieldRegions: [fieldRegion('magnet', 0, y - 0.65, 0.7, 0.8, { magnetic: 3 })],
    circuits: [0, 1, 2].map((i) =>
      circuit(`c${i}`, 1.7 * (i - 1), -1.4, [
        spoke(120 * i * DEG, false),
        spoke((120 * i + 90) * DEG, true),
      ])
    ),
    settings: NO_GRAVITY,
  });
}
