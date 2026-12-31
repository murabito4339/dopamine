import {
  AMBER,
  body,
  createFieldSettings,
  definePresets,
  DEG,
  G0,
  GREEN,
  PALE,
  pin,
  PINK,
  pt,
  pulleyPath,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { FieldSettings, Slider, WallLine, WorldState } from '../types';

export default definePresets({
  field: '座標系',
  category: '加速する乗り物の中',
  presets: [
    {
      id: 'veh-elevator-scale',
      name: 'エレベーターの中のはかり',
      description: '上へ 4.9 m/s² で加速するエレベーターの中です。ばねばかりは、静止しているときの緑の目盛りを通り越し、1.5 倍伸びた黄の目盛りで止まります。下向きの慣性力の分だけ、おもりが重く見えるためです。',
      build: elevatorScale,
    },
    {
      id: 'veh-free-fall',
      name: '落ちるエレベーターの無重力',
      description: '自由落下する箱の中では、重力と慣性力がちょうど打ち消し合います。手を離しただけの青い玉は浮いたまま、投げたピンクの玉は曲がらずに進み、糸の付いた黄の玉は同じ速さで回り続けます。',
      build: freeFall,
    },
    {
      id: 'veh-elevator-pendulum',
      name: 'エレベーターの中の振り子',
      description: '上へ 0.44g で加速するエレベーターの中です。横向きのばねは、地上での振り子と同じ周期に合わせてあります。見かけの重力が 1.44 倍になった振り子は周期が短くなり、ばねが 5 往復するあいだに 6 往復します。',
      build: elevatorPendulum,
    },
    {
      id: 'veh-elevator-spring',
      name: 'エレベーターの中のばね',
      description: '上へ加速し始めたエレベーターの中です。縦のばねの玉は、静止時のつり合い (緑の目盛り) から動き出し、下にずれた黄の目盛りを中心に振動します。周期は、慣性力を受けない向きに振れる横のばねと同じままです。',
      build: elevatorSpring,
    },
    {
      id: 'veh-elevator-atwood',
      name: 'エレベーターの中の滑車',
      description: '上へ 2.2 m/s² で加速するエレベーターの中で、2 kg と 3 kg のおもりを滑車に掛けました。中では g が 12 m/s² になったように見え、加速度は 2.4 m/s²、張力は 28.8 N です。右の緑の玉は、おもりの 5 倍の加速度で落ちます。',
      build: elevatorAtwood,
    },
    {
      id: 'veh-train-drop',
      name: '電車の中で落とした玉',
      description: '右へ加速する電車の中から見ると、手を離した玉は後ろ向きに傾いた直線に沿って落ちます。重力と慣性力を合わせた向きがいつも同じだからで、道すじは、隣で止まっている吊るしたおもりの糸と平行になります。',
      build: trainDrop,
    },
    {
      id: 'veh-train-pendulum',
      name: '電車の中の振り子の周期',
      description: '右へ加速する電車の中です。見かけの重力は 46° 傾いて 1.44 倍になり、振り子は真下ではなく、斜めの黄の糸の向きを中心に振れます。縦のばねは地上での振り子と同じ周期で、これが 5 往復するあいだに振り子は 6 往復します。',
      build: trainPendulum,
    },
    {
      id: 'veh-train-spring',
      name: '電車の中の、水平なばね',
      description: '右へ加速する電車の中で、自然長 (緑の目盛り) から手を離した玉です。後ろ向きの慣性力の分だけずれた黄の目盛りを中心に振動します。周期は変わらず、同じばねと玉を縦にしたものと、いつも歩調がそろいます。',
      build: trainSpring,
    },
    {
      id: 'veh-train-incline',
      name: '加速する台の斜面で止まる箱',
      description: '右へ g tan30° で加速する台の上の、なめらかな 3 つの斜面です。傾き 30° の箱だけが台の中で止まって見え、20° の箱は斜面を上り、40° の箱は下ります。',
      build: trainIncline,
    },
    {
      id: 'veh-train-slip',
      name: '電車の床で滑り出す箱',
      description: '右へ 3 m/s² で加速する電車の床に、摩擦係数の違う箱を置きました。μg が 3 より小さい上 2 つ (0.1 と 0.2) は後ろへ滑り、0.4 のいちばん下の箱は床と一緒に加速して動きません。',
      build: trainSlip,
    },
    {
      id: 'veh-train-topple',
      name: '電車の中で倒れる箱',
      description: '右へ 3 m/s² (約 0.31g) で加速する電車の床に、滑らない箱を置きました。幅 ÷ 高さが 0.2 の細長い箱だけが後ろへ倒れ、0.4 の太い箱と低い箱は立ったままです。倒れるのは、加速度が (幅 ÷ 高さ) × g を超えるときです。',
      build: trainTopple,
    },
    {
      id: 'veh-slope-pendulum',
      name: '坂を滑る箱の中の振り子',
      description: 'なめらかな 30° の坂を滑り下りる箱の中です。糸は鉛直ではなく、坂に垂直な向き (緑の印) に落ち着き、床の青い玉は転がり出しません。坂に沿った重力の成分を、慣性力がちょうど打ち消すためです。',
      build: slopePendulum,
    },
    {
      id: 'veh-train-throw',
      name: '加速する電車で真上に投げる',
      description: '右へ加速する電車の中で、玉を真上に投げ上げました。車内から見ると傾いた放物線を描き、投げた所 (緑の印) より後ろに落ちます。最も高い所までのずれは、床に着くまでのずれの 1/4 です。',
      build: trainThrow,
    },
    {
      id: 'veh-falling-monkey',
      name: '落ちる系で見るモンキーハンティング',
      description: '的と一緒に自由落下する系から見た、モンキーハンティングです。的は止まって見え、的を狙った玉は曲がらずにまっすぐ進むので、速い玉も遅い玉も必ず当たります。',
      build: fallingMonkey,
    },
    {
      id: 'veh-accelerometer',
      name: 'おもりとばねの加速度計',
      description: '右へ加速する電車の中で、2 本のばねに挟んだおもりが、加速度に比例した分だけ後ろへずれます。目盛り 1 つが 1 m/s² で、いまの 3 m/s² では中央の緑から 3 つ目で止まります。右の設定で加速度を変えると、ずれも変わります。',
      build: accelerometer,
    },
  ],
});

const accelerating = (accelX: number, accelY: number): FieldSettings['frame'] => ({
  ...createFieldSettings().frame,
  kind: 'accelerating',
  accelX,
  accelY,
});

/** 乗り物の壁。質点は止まるときに跳ねない */
function cabin(x1: number, y1: number, x2: number, y2: number, restitution = 0, friction = 1): WallLine[] {
  return [
    wall('w_floor', x1, y1, x2, y1, restitution, friction),
    wall('w_roof', x1, y2, x2, y2, restitution, friction),
    wall('w_left', x1, y1, x1, y2, restitution, friction),
    wall('w_right', x2, y1, x2, y2, restitution, friction),
  ];
}

/** 横向きの目盛り */
const levelMark = (id: string, x: number, y: number, color: string, length = 0.3) =>
  wall(id, x, y, x + length, y, 0, 0, color);

/** 質点を通す溝。angle は溝の向き */
const groove = (id: string, x: number, y: number, angle: number, reach: number): Slider => ({
  id: `sl_${id}`,
  targetId: id,
  x,
  y,
  angle,
  limitEnabled: true,
  minOffset: -reach,
  maxOffset: reach,
  lockRotation: false,
  restAngle: 0,
});

function elevatorScale(): WorldState {
  const a = G0 / 2;
  const mass = 2;
  const k = 40;
  const rest = 0.6;
  const top = 1.8;
  const hook = pin('hook', 0, top);
  const still = top - rest - (mass * G0) / k;
  const weight = pt('weight', 0, still, { mass, color: PINK, radius: 16 });
  const heavy = top - rest - (mass * (G0 + a)) / k;
  return world({
    particles: [hook, weight],
    springs: [springBetween(hook, weight, k, 5, rest)],
    walls: [
      ...cabin(-1.1, -1.2, 1.1, top),
      levelMark('m_natural', 0.2, top - rest, PALE),
      levelMark('m_still', 0.2, still, GREEN, 0.5),
      levelMark('m_heavy', 0.2, heavy, AMBER, 0.5),
    ],
    settings: { maxTrailLength: 0, frame: accelerating(0, a) },
  });
}

function freeFall(): WorldState {
  const hook = pin('hook', 0.75, 0.9);
  return world({
    particles: [
      pt('still', -0.8, 1.1),
      pt('thrown', -1.4, -1, { vx: 0.8, vy: 0.45, color: PINK }),
      hook,
      pt('swing', 0.75, 0.3, { vx: 1, color: AMBER }),
    ],
    ropes: [{ id: 'rope', aId: 'hook', bId: 'swing', length: 0.6 }],
    walls: cabin(-1.6, -1.3, 1.6, 1.8, 1, 0),
    settings: { frame: accelerating(0, -G0) },
  });
}

const PENDULUM_LENGTH = 1;
/** 振り子と同じ周期を地上で持つばね (1 kg) のばね定数 */
const CLOCK_K = G0 / PENDULUM_LENGTH;

function elevatorPendulum(): WorldState {
  const angle = 12 * DEG;
  const hook = pin('hook', 0, 1.6);
  const bob = pt('bob', PENDULUM_LENGTH * Math.sin(angle), 1.6 - PENDULUM_LENGTH * Math.cos(angle), {
    color: PINK,
  });
  const y = -0.7;
  const end = pin('end', -1.2, y);
  const clock = pt('clock', 0.21, y);
  return world({
    particles: [hook, bob, end, clock],
    ropes: [{ id: 'rope', aId: 'hook', bId: 'bob', length: PENDULUM_LENGTH }],
    springs: [springBetween(end, clock, CLOCK_K, 0, 1.2)],
    sliders: [groove('clock', 0, y, 0, 0.6)],
    walls: cabin(-1.5, -1.2, 1.5, 1.6),
    settings: { maxTrailLength: 30, frame: accelerating(0, 0.44 * G0) },
  });
}

function elevatorSpring(): WorldState {
  const a = 4;
  const k = 20;
  const shift = a / k;
  const top = 2.1;
  const rest = 1;
  const still = top - rest - G0 / k;
  const hook = pin('hook', -0.6, top);
  const bob = pt('bob', -0.6, still, { color: PINK });
  const y = -0.9;
  const end = pin('end', -1.1, y);
  const side = pt('side', 0.1 + shift, y);
  return world({
    particles: [hook, bob, end, side],
    springs: [springBetween(hook, bob, k, 0, rest), springBetween(end, side, k, 0, 1.2)],
    sliders: [groove('side', 0.1, y, 0, 0.6)],
    walls: [
      ...cabin(-1.4, -1.4, 1.4, top),
      levelMark('m_still', -0.4, still, GREEN, 0.5),
      levelMark('m_center', -0.4, still - shift, AMBER, 0.5),
    ],
    settings: { maxTrailLength: 0, frame: accelerating(0, a) },
  });
}

function elevatorAtwood(): WorldState {
  const axle = pin('axle', -0.4, 1.7);
  const light = pt('light', -0.65, -0.55, { mass: 2, radius: 13 });
  const heavy = pt('heavy', -0.15, 0.95, { mass: 3, color: PINK, radius: 16 });
  const radius = 0.25;
  return world({
    particles: [axle, light, heavy, pt('free', 0.8, 0.95, { color: GREEN })],
    pulleys: [
      {
        id: 'pulley',
        pulleyId: 'axle',
        aId: 'light',
        bId: 'heavy',
        length: pulleyPath(light, heavy, axle, radius)!.length,
        radius,
      },
    ],
    // 軽いほうが滑車に届く前に、重いほうを棚で受ける
    walls: [...cabin(-1.5, -1.6, 1.5, 2.1), wall('shelf', -0.4, -0.5, 0.1, -0.5, 0, 1)],
    settings: { maxTrailLength: 60, frame: accelerating(0, 2.2) },
  });
}

function trainDrop(): WorldState {
  const a = 4;
  const tilt = Math.atan(a / G0);
  const hook = pin('hook', 1.6, 1.8);
  const plumb = pt('plumb', 1.6 - 2 * Math.sin(tilt), 1.8 - 2 * Math.cos(tilt), { color: AMBER });
  return world({
    particles: [hook, plumb, pt('ball', 0.5, 1.5, { color: PINK })],
    ropes: [{ id: 'rope', aId: 'hook', bId: 'plumb', length: 2 }],
    walls: cabin(-2, -1.3, 2, 1.8),
    settings: { frame: accelerating(a, 0) },
  });
}

function trainPendulum(): WorldState {
  // 見かけの重力が g の 1.44 倍になる加速度
  const a = G0 * Math.sqrt(1.44 ** 2 - 1);
  const center = Math.atan(a / G0);
  const hang = (x: number, y: number, angle: number) => ({
    x: x - PENDULUM_LENGTH * Math.sin(angle),
    y: y - PENDULUM_LENGTH * Math.cos(angle),
  });
  const hook = pin('hook', 0.2, 1.5);
  const start = hang(0.2, 1.5, center - 12 * DEG);
  const mark = hang(0.2, 1.5, center);
  const markEnd = { x: 0.2 + (mark.x - 0.2) * 1.35, y: 1.5 + (mark.y - 1.5) * 1.35 };
  const near = { x: 0.2 + (mark.x - 0.2) * 1.15, y: 1.5 + (mark.y - 1.5) * 1.15 };
  const x = 1;
  const top = pin('top', x, 1.7);
  // 縦のつり合いから 0.21 m ずらして放す
  const rest = 0.6;
  const middle = 1.7 - rest - G0 / CLOCK_K;
  const clock = pt('clock', x, middle + 0.21);
  return world({
    particles: [hook, pt('bob', start.x, start.y, { color: PINK }), top, clock],
    ropes: [{ id: 'rope', aId: 'hook', bId: 'bob', length: PENDULUM_LENGTH }],
    springs: [springBetween(top, clock, CLOCK_K, 0, rest)],
    sliders: [groove('clock', x, middle, 90 * DEG, 0.6)],
    walls: [
      ...cabin(-1.6, -1, 1.6, 1.9),
      wall('m_center', near.x, near.y, markEnd.x, markEnd.y, 0, 0, AMBER),
    ],
    settings: { maxTrailLength: 30, frame: accelerating(a, 0) },
  });
}

function trainSpring(): WorldState {
  const a = 5;
  const k = 12;
  const shift = a / k;
  const y = -0.7;
  const left = pin('left', -1.5, y);
  const ball = pt('ball', 0, y, { color: PINK });
  const x = 1.1;
  const top = pin('top', x, 1.9);
  const middle = 1.9 - 0.7 - G0 / k;
  const upright = pt('upright', x, middle + shift);
  const post = (id: string, px: number, color: string) => wall(id, px, y - 0.45, px, y - 0.15, 0, 0, color);
  return world({
    particles: [left, ball, top, upright],
    springs: [springBetween(left, ball, k, 0), springBetween(top, upright, k, 0, 0.7)],
    sliders: [groove('ball', -shift, y, 0, 0.9), groove('upright', x, middle, 90 * DEG, 0.6)],
    walls: [
      ...cabin(-1.7, -1.4, 1.7, 1.9),
      post('m_natural', 0, GREEN),
      post('m_center', -shift, AMBER),
      levelMark('m_middle', x + 0.15, middle, AMBER),
    ],
    settings: { maxTrailLength: 0, frame: accelerating(a, 0) },
  });
}

function trainIncline(): WorldState {
  const a = G0 * Math.tan(30 * DEG);
  const floor = -0.9;
  const width = 1.4;
  const slopes = [
    { x: -2.45, tilt: 20 * DEG, color: SKY },
    { x: -0.7, tilt: 30 * DEG, color: PINK },
    { x: 1.05, tilt: 40 * DEG, color: AMBER },
  ];
  const size = 0.24;
  return world({
    bodies: slopes.flatMap(({ x, tilt, color }, i) => {
      const height = width * Math.tan(tilt);
      // 斜面のまん中に、面から厚みの半分だけ浮かせて置く
      const lift = size / 2 + 0.001;
      return [
        body(`slope${i}`, { kind: 'right-triangle', width, height }, x + width / 3, floor + height / 3, {
          motionType: 'static',
          restitution: 0,
          friction: 0,
          color: SLATE,
        }),
        body(
          `box${i}`,
          { kind: 'rect', width: size, height: size },
          x + width / 2 + lift * Math.sin(tilt),
          floor + height / 2 + lift * Math.cos(tilt),
          { angle: -tilt, restitution: 0, friction: 0, color }
        ),
      ];
    }),
    walls: [
      wall('floor', -2.6, floor, 2.6, floor, 0, 0),
      ...slopes.flatMap(({ x, tilt }, i) => {
        const height = width * Math.tan(tilt);
        return [
          // 斜面の上と下の端で止める。斜面に垂直に立てる
          wall(`top${i}`, x, floor + height, x + 0.3 * Math.sin(tilt), floor + height + 0.3 * Math.cos(tilt), 0, 0),
          wall(
            `end${i}`,
            x + width,
            floor,
            x + width + 0.3 * Math.sin(tilt),
            floor + 0.3 * Math.cos(tilt),
            0,
            0
          ),
        ];
      }),
    ],
    settings: { maxTrailLength: 0, frame: accelerating(a, 0) },
  });
}

function trainSlip(): WorldState {
  const floors = [
    { y: 1.1, mu: 0.1, color: SKY },
    { y: 0, mu: 0.2, color: PINK },
    { y: -1.1, mu: 0.4, color: AMBER },
  ];
  return world({
    // 床の摩擦を 1 にしたので、箱の摩擦を μ² にすると、組み合わせた値が μ になる
    bodies: floors.map(({ y, mu, color }, i) =>
      body(`box${i}`, { kind: 'rect', width: 0.4, height: 0.3 }, 1.2, y + 0.15, {
        friction: mu * mu,
        restitution: 0,
        color,
      })
    ),
    walls: floors.flatMap(({ y }, i) => [
      wall(`floor${i}`, -1.7, y, 1.7, y, 0, 1),
      wall(`back${i}`, -1.7, y, -1.7, y + 0.6, 0, 0),
    ]),
    settings: { maxTrailLength: 0, frame: accelerating(3, 0) },
  });
}

function trainTopple(): WorldState {
  const floor = -0.9;
  const box = (id: string, x: number, width: number, height: number, color: string) =>
    body(id, { kind: 'rect', width, height }, x, floor + height / 2, {
      restitution: 0,
      friction: 1,
      color,
    });
  return world({
    bodies: [
      box('thin', -0.9, 0.2, 1, PINK),
      box('wide', 0.3, 0.4, 1, SKY),
      box('low', 1.2, 0.2, 0.5, AMBER),
    ],
    walls: cabin(-2.4, floor, 1.8, 1.4),
    settings: { substeps: 60, maxTrailLength: 0, frame: accelerating(3, 0) },
  });
}

function slopePendulum(): WorldState {
  const tilt = 30 * DEG;
  const down = { x: Math.cos(tilt), y: -Math.sin(tilt) };
  const up = { x: Math.sin(tilt), y: Math.cos(tilt) };
  const slide = G0 * Math.sin(tilt);
  /** 箱の中の位置。s は坂に沿って下向き、h は床からの高さ */
  const at = (s: number, h: number) => ({
    x: -0.4 + s * down.x + h * up.x,
    y: -0.8 + s * down.y + h * up.y,
  });
  const line = (id: string, s1: number, h1: number, s2: number, h2: number, color = SLATE) => {
    const [a, b] = [at(s1, h1), at(s2, h2)];
    return wall(id, a.x, a.y, b.x, b.y, 0, 0, color);
  };
  const top = at(-0.2, 1.8);
  const hook = pin('hook', top.x, top.y);
  const length = 1.2;
  const ball = at(0.6, 10 / 130);
  return world({
    // 始めは鉛直に垂らす
    particles: [hook, pt('bob', top.x, top.y - length, { color: PINK }), pt('ball', ball.x, ball.y)],
    ropes: [{ id: 'rope', aId: 'hook', bId: 'bob', length }],
    walls: [
      line('slope', -2.1, -0.06, 2.5, -0.06, PALE),
      line('floor', -1.1, 0, 1.1, 0),
      line('roof', -1.1, 1.8, 1.1, 1.8),
      line('back', -1.1, 0, -1.1, 1.8),
      line('front', 1.1, 0, 1.1, 1.8),
      line('mark', -0.2, 0.18, -0.2, 0.45, GREEN),
    ],
    settings: {
      airDrag: 0.9,
      maxTrailLength: 60,
      frame: accelerating(slide * down.x, slide * down.y),
    },
  });
}

function trainThrow(): WorldState {
  const floor = -1.2;
  return world({
    particles: [pt('ball', 1.1, floor + 0.08, { vy: 6, color: PINK })],
    walls: [
      ...cabin(-1.9, floor, 1.9, 1.9),
      wall('mark', 1.1, floor - 0.3, 1.1, floor - 0.05, 0, 0, GREEN),
    ],
    settings: { frame: accelerating(3, 0) },
  });
}

function fallingMonkey(): WorldState {
  const shot = (id: string, y: number, speed: number, color: string) => {
    const [dx, dy] = [3.4, 1.3];
    const d = Math.hypot(dx, dy);
    return [
      pt(`shot${id}`, -1.8, y, { vx: (speed * dx) / d, vy: (speed * dy) / d, mass: 0.2, radius: 7, color }),
      pt(`target${id}`, -1.8 + dx, y + dy, { color: AMBER, radius: 16 }),
    ];
  };
  return world({
    particles: [...shot('1', 0.6, 2.4, PINK), ...shot('2', -1.2, 1.2, SKY)],
    walls: [wall('stop', 2.5, -1.6, 2.5, 2.5, 0, 1)],
    settings: {
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      frame: accelerating(0, -G0),
    },
  });
}

function accelerometer(): WorldState {
  // 1 m/s² につき 0.2 m ずれる
  const step = 0.2;
  const k = 1 / step / 2;
  const y = 0.3;
  const left = pin('left', -1.6, y);
  const right = pin('right', 1.6, y);
  const weight = pt('weight', 0, y, { color: PINK, radius: 14 });
  return world({
    particles: [left, right, weight],
    springs: [springBetween(left, weight, k, 0.8, 1.6), springBetween(weight, right, k, 0.8, 1.6)],
    sliders: [groove('weight', 0, y, 0, 1.4)],
    walls: [
      ...cabin(-1.8, -0.5, 1.8, 1.1),
      ...Array.from({ length: 13 }, (_, i) => {
        const x = (i - 6) * step;
        const isCenter = i === 6;
        return wall(`m${i}`, x, y - (isCenter ? 0.45 : 0.32), x, y - 0.2, 0, 0, isCenter ? GREEN : SLATE);
      }),
    ],
    settings: { maxTrailLength: 0, frame: accelerating(3, 0) },
  });
}
