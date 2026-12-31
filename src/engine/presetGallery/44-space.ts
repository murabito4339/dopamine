import {
  AMBER,
  body,
  COLORS,
  definePresets,
  DEG,
  distance,
  GREEN,
  hueInk,
  PALE,
  pin,
  PINK,
  pt,
  rampCurve,
  rodBetween,
  rotatingFrame,
  SKY,
  SLATE,
  springBetween,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { Particle, Spring, Vec2, WallCurve, WallLine, WorldState } from '../types';

export default definePresets({
  field: '座標系',
  category: '宇宙ステーションと地球',
  presets: [
    {
      id: 'spc-station',
      name: '宇宙ステーションの人工重力',
      description: '回る輪と一緒に動く系です。遠心力が外向きの「重力」になり、箱は輪の内側を床にして立ち、右の振り子は中心から外へ向かう向きを「下」にして振れます。遠心力は中心からの距離に比例するので、中心の青い玉は浮いたままです。',
      build: station,
    },
    {
      id: 'spc-station-drop',
      name: '人工重力の中で落とした玉',
      description: '反時計回りに回る輪の中で、手を離した玉は、緑の印を付けた真下ではなく、回転と逆の向きへずれて床に着きます。外から見れば接線の向きへまっすぐ進むだけなので、床から高い所で離したピンクの玉ほど大きくずれます。',
      build: stationDrop,
    },
    {
      id: 'spc-station-throw',
      name: '人工重力の中で真上に投げる',
      description: '反時計回りに回る輪の床 (緑の印) から、中心へ向けて真上に投げます。玉は曲がった道を通り、投げた所より回転の向きの前方に落ちます。速く投げた玉ほど大きくずれ、手もとへは戻りません。',
      build: stationThrow,
    },
    {
      id: 'spc-station-run',
      name: '輪の中を走ると体重が変わる',
      description: '反時計回りに回る輪の中で、中心を通る腕の両端に、同じおもりを吊るしたばねばかりです。回転と同じ向きに走る黄のばねは、止まっている青より長く伸び、逆に走る緑はあまり伸びません。遠心力が、回転と走る速さを合わせた角速度の 2 乗で決まるためです。',
      build: stationRun,
    },
    {
      id: 'spc-cyclone',
      name: '低気圧へ吹き込む風の渦',
      description: '北半球のように反時計回りに回る地面から見た、中心へ引かれる空気です。止まっていた空気は、進む向きの右へコリオリ力を受けて中心からそれ、反時計回りに渦を巻きながら吹き込みます。',
      build: cyclone,
    },
    {
      id: 'spc-inertial-circles',
      name: '慣性円',
      description: '遠心力を、中心へ引くばねでちょうど打ち消した回転面です。残るコリオリ力だけで、玉は時計回りの円を描きます。半径 v/2Ω は速さに比例しますが、1 周の時間はどれも同じなので、同時に出発点へ戻ります。',
      build: inertialCircles,
    },
    {
      id: 'spc-tower-drop',
      name: '高い塔から落とした玉は東へ',
      description: '北極の上空から見た、反時計回りに自転する惑星です (左が東)。塔の真ん中と頂上から玉を同時に放すと、どちらも真下の塔の根もとより東に落ちます。高い所ほど自転で速く東へ動いているためで、頂上からのピンクの玉のほうが大きくずれます。',
      camera: { x: 0, y: 1.35, pixelsPerMeter: 190, minWidth: 2.6 },
      build: towerDrop,
    },
    {
      id: 'spc-throw-up',
      name: '真上に打ち上げた玉は西へ',
      description: '北極の上空から見た、反時計回りに自転する惑星です (右が西)。真上に打ち上げた玉は、高く上がるほど地面の回転に遅れ、打ち上げた所 (緑の印) より西に落ちます。速く打ち上げたピンクの玉のほうが大きくずれます。',
      camera: { x: 0, y: 1.35, pixelsPerMeter: 190, minWidth: 2.6 },
      build: throwUp,
    },
    {
      id: 'spc-geostationary',
      name: '静止衛星',
      description: '自転する惑星と一緒に回る系から見た、3 つの円軌道の衛星です。自転と同じ周期の黄の衛星だけが止まって見えます。周期の短い低い青の衛星は東 (反時計回り) へ、周期の長い高いピンクの衛星は西へ動きます。',
      build: geostationary,
    },
    {
      id: 'spc-eotvos',
      name: '東へ走る列車は軽くなる',
      description: '反時計回りに自転する惑星の赤道を回る、同じおもりのばねばかりです (自転は誇張してあります)。東 (反時計回り) へ走る黄はばねの伸びが止まっている青より短く、西へ走る緑は長くなります。東へ走ると遠心力が増え、重力を多く打ち消すためです (エトベシュ効果)。',
      build: eotvos,
    },
    {
      id: 'spc-horseshoe',
      name: '惑星の前と後ろを行き来する小惑星',
      description: '惑星と一緒に回る系から見た、惑星とほとんど同じ軌道の小惑星です。惑星に近づくたびに、引かれて軌道の大きさが変わり、追いつく前に引き返します。およそ 20 秒で 1 往復し、軌跡は惑星の所だけが切れた、馬のひづめの形になります。',
      build: horseshoe,
    },
    {
      id: 'spc-lagrange-gate',
      name: '2 つの天体のあいだを抜ける軌道',
      description: '2 つの天体と一緒に回る系です。あいだにあるつり合いの点 (ラグランジュ点、白い印) から、ピンクは小さい天体へ、緑は大きい天体へ向かいます。どちらも約 5 秒まわったあと、同じすき間を通り抜けて、もう一方の天体のまわりへ移ります。',
      build: lagrangeGate,
    },
  ],
});

const RIM = 2.1;

function polar(r: number, angle: number): Vec2 {
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

/** 輪の床。内側に物が立つ */
const ring = (): WallCurve => ({
  ...rampCurve('ring', Array.from({ length: 97 }, (_, i) => polar(RIM, (i / 96) * 2 * Math.PI)), 0, SLATE),
  friction: 1,
});

/** 中心から見た angle の向きに引いた印 */
function mark(id: string, angle: number, from: number, to: number, color = GREEN): WallLine {
  const [a, b] = [polar(from, angle), polar(to, angle)];
  return wall(id, a.x, a.y, b.x, b.y, 0, 0, color);
}

function station(): WorldState {
  const height = 0.5;
  const stand = (id: string, angle: number, color: string) => {
    const { x, y } = polar(RIM - height / 2 - 0.012, angle);
    return body(id, { kind: 'rect', width: 0.26, height }, x, y, {
      angle: angle + 90 * DEG,
      restitution: 0,
      friction: 1,
      mass: 0.2,
      color,
    });
  };
  const hookAt = polar(0.6, 0);
  const bobAt = { x: hookAt.x + 0.9 * Math.cos(20 * DEG), y: 0.9 * Math.sin(20 * DEG) };
  return world({
    particles: [
      pt('floating', 0, 0),
      pin('hook', hookAt.x, hookAt.y),
      pt('bob', bobAt.x, bobAt.y, { color: AMBER, mass: 5, radius: 14 }),
    ],
    ropes: [{ id: 'rope', aId: 'hook', bId: 'bob', length: 0.9 }],
    bodies: [
      stand('box1', 90 * DEG, PINK),
      stand('box2', 200 * DEG, GREEN),
      stand('box3', -60 * DEG, VIOLET),
    ],
    curves: [ring()],
    settings: {
      gravityEnabled: false,
      airDrag: 1,
      substeps: 40,
      maxTrailLength: 30,
      frame: rotatingFrame(Math.sqrt(9.8 / RIM)),
    },
  });
}

function stationDrop(): WorldState {
  const low = -90 * DEG;
  const high = 90 * DEG;
  const a = polar(0.9, low);
  const b = polar(1.5, high);
  return world({
    particles: [pt('far', a.x, a.y, { color: PINK }), pt('near', b.x, b.y)],
    curves: [ring()],
    walls: [mark('m1', low, RIM + 0.03, RIM + 0.2), mark('m2', high, RIM + 0.03, RIM + 0.2)],
    settings: { gravityEnabled: false, maxTrailLength: 400, frame: rotatingFrame(1) },
  });
}

function stationThrow(): WorldState {
  const foot = -RIM + 0.08;
  return world({
    particles: [0.9, 1.6, 2.4].map((vy, i) => pt(`ball${i}`, 0, foot, { vy, color: COLORS[i] })),
    curves: [ring()],
    walls: [mark('m1', -90 * DEG, RIM + 0.03, RIM + 0.2)],
    settings: { gravityEnabled: false, maxTrailLength: 400, frame: rotatingFrame(1) },
  });
}

interface Runner {
  id: string;
  angle: number;
  /** 回る系から見た角速度 */
  spin: number;
  color: string;
}

/**
 * 中心から伸びる腕の先に、ばねばかりを吊るす。腕は一定の角速度で回る。
 * settle は、ばねの先のおもりの、つり合う距離
 */
function runningScales(
  center: Particle,
  arm: number,
  rest: number,
  k: number,
  runners: Runner[],
  settle: (spin: number) => number
): { particles: Particle[]; springs: Spring[]; rods: ReturnType<typeof rodBetween>[] } {
  const made = runners.map(({ id, angle, spin, color }) => {
    const place = (name: string, r: number, opt: Partial<Particle>) => {
      const { x, y } = polar(r, angle);
      return pt(`${name}_${id}`, x, y, { vx: -spin * y, vy: spin * x, ...opt });
    };
    // 止まっている腕は、固定した点にする
    const tip = place('tip', arm, { color: PALE, radius: 7, mass: 5, isFixed: spin === 0 });
    const weight = place('weight', settle(spin), { color, radius: 12 });
    return { tip, weight };
  });
  return {
    particles: [center, ...made.flatMap(({ tip, weight }) => [tip, weight])],
    rods: made.filter(({ tip }) => !tip.isFixed).map(({ tip }) => rodBetween(center, tip)),
    springs: made.map(({ tip, weight }) => springBetween(tip, weight, k, 0, rest)),
  };
}

function stationRun(): WorldState {
  const omega = 1.6;
  const [arm, rest, k] = [1, 0.3, 20];
  const runners: Runner[] = [
    { id: 'still', angle: 90 * DEG, spin: 0, color: SKY },
    { id: 'with', angle: 30 * DEG, spin: 0.7, color: AMBER },
    { id: 'against', angle: -30 * DEG, spin: -0.7, color: GREEN },
  ];
  const made = runners.map(({ id, angle, spin, color }) => {
    const bar = body(`bar_${id}`, { kind: 'rect', width: 2 * arm, height: 0.06 }, 0, 0, {
      angle,
      motionType: 'kinematic',
      kinematic: { vx: 0, vy: 0, omega: spin, ampX: 0, ampY: 0, freq: 1 },
      color: PALE,
    });
    // k(r − arm − rest) = (Ω + spin)² r でつり合う
    const r = (k * (arm + rest)) / (k - (omega + spin) ** 2);
    const weights = [0, 1].map((end) => {
      const { x, y } = polar(r, angle + end * Math.PI);
      return pt(`weight_${id}${end}`, x, y, { vx: -spin * y, vy: spin * x, color, radius: 11 });
    });
    const springs = weights.map((weight, end) => ({
      id: `s_${id}${end}`,
      aId: bar.id,
      aLocal: { x: end === 0 ? arm : -arm, y: 0 },
      bId: weight.id,
      k,
      damping: 1,
      restLength: rest,
    }));
    return { bar, weights, springs };
  });
  return world({
    bodies: made.map(({ bar }) => bar),
    particles: made.flatMap(({ weights }) => weights),
    springs: made.flatMap(({ springs }) => springs),
    curves: [ring()],
    settings: { gravityEnabled: false, substeps: 60, maxTrailLength: 0, frame: rotatingFrame(omega) },
  });
}

function cyclone(): WorldState {
  const count = 28;
  return world({
    particles: [
      pt('low', 0, 0, { isFixed: true, mass: 8, color: SLATE, radius: 20 }),
      ...Array.from({ length: count }, (_, i) => {
        const { x, y } = polar([2.2, 1.75, 1.3, 1.95][i % 4], (i / count) * 2 * Math.PI);
        return pt(`air${i}`, x, y, { mass: 0.01, radius: 5, color: hueInk(185 + (i % 4) * 22) });
      }),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      G: 1,
      airDrag: 0.012,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      particleFriction: 1,
      substeps: 40,
      maxTrailLength: 260,
      frame: rotatingFrame(0.8),
    },
  });
}

function inertialCircles(): WorldState {
  const omega = 0.8;
  const center = pin('center', 0, 0);
  const start = { x: 0, y: 1.6 };
  // 出発点から右へ出す。時計回りの円なので、中心は出発点の真下にある
  const balls = [0.3, 0.6, 0.9].map((r, i) =>
    pt(`ball${i}`, start.x, start.y, { vx: 2 * omega * r, color: COLORS[i], radius: 8 })
  );
  return world({
    particles: [center, ...balls],
    springs: balls.map((ball) => springBetween(center, ball, omega * omega, 0, 0)),
    settings: { gravityEnabled: false, substeps: 40, maxTrailLength: 300, frame: rotatingFrame(omega) },
  });
}

/** 原点に置く、動かない惑星。引力は G·質量 = gm になる */
const planet = (gm: number, radius: number, color = AMBER): Particle =>
  pt('planet', 0, 0, { isFixed: true, mass: gm / GRAVITY, radius: radius * 130, color });

/** 軽い物どうしの引力を無視できるように、万有引力定数を小さく、天体を重くする */
const GRAVITY = 1e-3;

const ORBIT_SETTINGS = {
  gravityEnabled: false,
  universalGravitationEnabled: true,
  G: GRAVITY,
};

const GROUND = {
  particleCollisionsEnabled: true,
  particleRestitution: 0,
  particleFriction: 1,
};

function towerDrop(): WorldState {
  const surface = 1.2;
  const top = 2.1;
  const x = -0.07;
  return world({
    particles: [
      planet(4.3, surface, PALE),
      pt('middle', x, (surface + top) / 2 + 0.05, { radius: 6 }),
      pt('top', x, top, { radius: 6, color: PINK }),
    ],
    walls: [wall('tower', 0, surface, 0, top, 0, 0, SLATE)],
    settings: { ...ORBIT_SETTINGS, ...GROUND, maxTrailLength: 400, frame: rotatingFrame(0.4) },
  });
}

function throwUp(): WorldState {
  const surface = 1.2;
  const launch = (id: string, side: number, speed: number, color: string) => {
    const angle = 90 * DEG + side * 0.07;
    const { x, y } = polar(surface + 7 / 130, angle);
    return pt(id, x, y, { vx: speed * Math.cos(angle), vy: speed * Math.sin(angle), radius: 6, color });
  };
  return world({
    particles: [
      planet(4.3, surface, PALE),
      launch('slow', -1, 1.3, SKY),
      launch('fast', 1, 1.65, PINK),
    ],
    walls: [mark('m1', 90 * DEG, surface - 0.3, surface - 0.08)],
    settings: { ...ORBIT_SETTINGS, ...GROUND, maxTrailLength: 400, frame: rotatingFrame(0.45) },
  });
}

function geostationary(): WorldState {
  const omega = 1;
  const gm = 1.4 ** 3;
  const orbit = (id: string, r: number, angle: number, color: string) => {
    const { x, y } = polar(r, angle);
    const spin = Math.sqrt(gm / r ** 3) - omega;
    return pt(id, x, y, { vx: -spin * y, vy: spin * x, color, radius: 8, mass: 0.1 });
  };
  return world({
    particles: [
      planet(gm, 0.4, PALE),
      orbit('low', 0.95, 60 * DEG, SKY),
      orbit('same', 1.4, 90 * DEG, AMBER),
      orbit('high', 2.05, 120 * DEG, PINK),
    ],
    walls: [mark('m1', 90 * DEG, 0.42, 0.6)],
    settings: { ...ORBIT_SETTINGS, maxTrailLength: 240, frame: rotatingFrame(omega) },
  });
}

function eotvos(): WorldState {
  const omega = 0.5;
  const gm = 5;
  const [arm, rest, k] = [2, 0.4, 9];
  const runners: Runner[] = [
    { id: 'still', angle: 90 * DEG, spin: 0, color: SKY },
    { id: 'east', angle: 210 * DEG, spin: 0.4, color: AMBER },
    { id: 'west', angle: 330 * DEG, spin: -0.4, color: GREEN },
  ];
  // k(arm − rest − r) = GM/r² − (Ω + spin)² r。伸びは重力が決めるので、繰り返して求める
  const settle = (spin: number) => {
    let r = arm - rest;
    for (let i = 0; i < 200; i++) r = arm - rest - (gm / r ** 2 - (omega + spin) ** 2 * r) / k;
    return r;
  };
  return world({
    ...runningScales(planet(gm, 0.6, PALE), arm, rest, k, runners, settle),
    settings: { ...ORBIT_SETTINGS, substeps: 60, maxTrailLength: 0, frame: rotatingFrame(omega) },
  });
}

/** 重心を原点に、一緒に回る 2 つの天体。間隔は d、質量は合わせて 1 とし、小さいほうが share */
function twoBodies(d: number, omega: number, share: number, radii: [number, number]): Particle[] {
  const total = (omega * omega * d ** 3) / GRAVITY;
  return [
    pt('sun', -d * share, 0, { isFixed: true, mass: total * (1 - share), radius: radii[0], color: AMBER }),
    pt('planet', d * (1 - share), 0, { isFixed: true, mass: total * share, radius: radii[1], color: SKY }),
  ];
}

function horseshoe(): WorldState {
  const d = 1.9;
  const omega = 8;
  const [sun, small] = twoBodies(d, omega, 0.00095, [20, 9]);
  const r = d * 1.03;
  const spin = omega * (1.03 ** -1.5 - 1);
  return world({
    particles: [sun, small, pt('asteroid', sun.x - r, 0, { vy: -spin * r, color: PINK, radius: 5, mass: 0.001 })],
    settings: { ...ORBIT_SETTINGS, substeps: 40, maxTrailLength: 2400, frame: rotatingFrame(omega) },
  });
}

function lagrangeGate(): WorldState {
  const d = 2.4;
  const omega = 1.5;
  const [sun, small] = twoBodies(d, omega, 0.2, [18, 12]);
  const mid = innerPoint(sun, small, omega);
  const leave = (id: string, speed: number, angle: number, color: string) =>
    pt(id, mid, 0, { vx: speed * Math.cos(angle), vy: speed * Math.sin(angle), color, radius: 6, mass: 0.001 });
  return world({
    particles: [
      sun,
      small,
      leave('pink', 0.6, -12 * DEG, PINK),
      leave('green', 0.7, 156 * DEG, GREEN),
    ],
    walls: [wall('m1', mid, -0.35, mid, -0.15, 0, 0, PALE)],
    settings: { ...ORBIT_SETTINGS, substeps: 60, maxTrailLength: 700, frame: rotatingFrame(omega) },
  });
}

/** 2 つの天体のあいだで、引力と遠心力がつり合う点の x */
function innerPoint(sun: Particle, small: Particle, omega: number): number {
  let [low, high] = [sun.x + 0.1 * distance(sun, small), small.x - 0.01 * distance(sun, small)];
  for (let i = 0; i < 60; i++) {
    const x = (low + high) / 2;
    const pull = (GRAVITY * small.mass) / (small.x - x) ** 2 - (GRAVITY * sun.mass) / (x - sun.x) ** 2 + omega * omega * x;
    if (pull > 0) high = x;
    else low = x;
  }
  return (low + high) / 2;
}
