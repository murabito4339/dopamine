import {
  AMBER,
  body,
  COLORS,
  DEG,
  definePresets,
  GREEN,
  hueInk,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  rampCurve,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { Particle, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '曲線・放物運動',
  presets: [
    {
      id: 'proj-horizontal-and-drop',
      name: '水平投射と自由落下',
      description: '青い玉は真下へ落とし、ピンクと緑の玉は同じ高さから水平に 1.5 m/s・3 m/s で投げます。横の速さは縦の動きに影響しないので、3 つはいつも同じ高さにあり、同時に床へ着きます。',
      build: horizontalAndDrop,
    },
    {
      id: 'proj-uphill',
      name: '坂へ向けて投げる最大の距離',
      description: '30° の坂の下から、同じ速さで 45°・60°・75° の向きに投げます。坂の上で最も遠くへ届くのは 60° のピンクで、坂と鉛直線のあいだをちょうど半分に分ける向きです。45° と 75° は、その向きから同じだけずれているので、同じ所に落ちます。',
      build: uphill,
    },
    {
      id: 'proj-from-height',
      name: '台の上から投げる角度',
      description: '高さ 1.6 m の台から、4 m/s で 15°・30°・45°・60° の向きに投げます。最も遠くへ届くのは 45° の緑ではなく、30° のピンクです。落ちるのにかかる時間が長いので、横の速さを大きくしたほうが得になります。',
      build: fromHeight,
    },
    {
      id: 'proj-wall-bounce',
      name: '壁ではね返る放物運動',
      description: '上下の玉を同じ速さで投げます。上の玉は、なめらかな壁ではね返ります。壁は横の速さの向きを変えるだけで縦の動きを変えないので、2 つはいつも床から同じ高さにあり、同時に着地します。落ちる所は、壁を鏡にして折り返した位置です。',
      build: wallBounce,
    },
    {
      id: 'proj-slope-bounces',
      name: 'なめらかな坂で弾む玉',
      description: '15° のなめらかな坂で、玉が弾性衝突をくり返します。坂に垂直な速さは変わらないので、玉は約 0.53 秒ごとに坂へ当たります。坂に沿っては加速し続けるので、当たる点 (黄色の印) の間隔は 1:2:3 と伸びます。',
      build: slopeBounces,
    },
    {
      id: 'proj-cart-throw',
      name: '動く台車から真上へ投げた玉',
      description: '止まった台車と、1.1 m/s で進む台車から、玉を真上へ同じ速さで投げます。下の玉は台車と同じ横の速さを持ったまま放物線を描くので、いつも台車の真上にあり、何度弾んでも同じ所へ戻ってきます。',
      build: cartThrow,
    },
    {
      id: 'proj-heavy-light-drag',
      name: '重い玉と軽い玉の空気抵抗',
      description: '大きさの同じ 5 kg・0.5 kg・0.1 kg の玉を、同じ速さと向きで投げます。受ける抵抗は同じでも、軽い玉ほど大きく減速します。軽い緑の軌道は左右対称でなくなり、上りより急な角度で落ちます。',
      build: heavyLightDrag,
    },
    {
      id: 'proj-ramp-height',
      name: '飛び出す高さと届く距離',
      description: '床から 3 m の所で玉を放し、高さ 2.25 m・1.5 m・0.75 m の台の端から水平に飛び出させます。最も遠くへ届くのは、ちょうど半分の 1.5 m で飛び出すピンクです。高い台は飛び出す速さが足りず、低い台は落ちるまでの時間が足りません。残りの 2 つは、ほぼ同じ所に落ちます。',
      camera: { x: 0.6, y: 0.1, pixelsPerMeter: 105 },
      build: rampHeight,
    },
    {
      id: 'proj-safety-parabola',
      name: '安全放物線 (届く範囲の境目)',
      description: '同じ速さで、角度を 10° ずつ変えて投げます。どの玉の軌道も灰色の放物線の内側に収まり、外側へは届きません。上向きの角度の軌道は、それぞれ 1 点でこの線に触れます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 5.6 },
      build: safetyParabola,
    },
    {
      id: 'proj-falling-circle',
      name: '同時に四方へ投げた玉は円になる',
      description: '1 点から 24 個の玉を、同じ速さで四方へ投げます。どの玉も、重力がないときの位置から同じ距離だけ落ちるので、いつも 1 つの円の上に並びます。円の中心は、同時に静かに放した灰色の玉です。',
      camera: { x: 0, y: 0.3, pixelsPerMeter: 70 },
      build: fallingCircle,
    },
    {
      id: 'proj-min-speed-shot',
      name: 'シュートの最小の速さ',
      description: '2 つの灰色の点のあいだの輪をねらいます。7 m/s なら、青 (約 68°) と黄 (約 40°) の 2 通りの角度で入ります。約 6.4 m/s まで遅くすると、入る角度はピンクの 54° の 1 つだけになり、6 m/s の緑はどの角度でも届きません。',
      build: minSpeedShot,
    },
  ],
});

const R = 10 * PX;

const launch = (id: string, x: number, y: number, v: number, angle: number, opt: Partial<Particle> = {}) =>
  pt(id, x, y, { vx: v * Math.cos(angle), vy: v * Math.sin(angle), ...opt });

function horizontalAndDrop(): WorldState {
  const floor = -1.7;
  return world({
    particles: [0, 1.5, 3].map((vx, i) => pt(`ball${i}`, -1.7 + i * 0.25, 2, { vx, color: COLORS[i] })),
    walls: [wall('floor', -2.4, floor, 2.4, floor, 0, 1)],
    settings: { maxTrailLength: 300 },
  });
}

function uphill(): WorldState {
  const tilt = 30 * DEG;
  const from = { x: -1.7, y: -1.5 };
  const length = 4;
  const start = { x: from.x - R * Math.sin(tilt), y: from.y + R * Math.cos(tilt) };
  return world({
    particles: [45, 60, 75].map((deg, i) => launch(`ball${i}`, start.x, start.y, 6.8, deg * DEG, { color: COLORS[i] })),
    walls: [
      wall(
        'slope',
        from.x - 0.3 * Math.cos(tilt),
        from.y - 0.3 * Math.sin(tilt),
        from.x + length * Math.cos(tilt),
        from.y + length * Math.sin(tilt),
        0,
        1
      ),
    ],
    settings: { maxTrailLength: 400 },
  });
}

function fromHeight(): WorldState {
  const floor = -1.6;
  const edge = -1.4;
  return world({
    particles: [15, 30, 45, 60].map((deg, i) =>
      launch(`ball${i}`, edge, floor + 1.6 + R, 4, deg * DEG, { color: COLORS[i] })
    ),
    walls: [
      wall('floor', edge, floor, 2.3, floor, 0, 1),
      wall('side', edge, floor, edge, floor + 1.6, 0, 1),
      wall('top', -2.2, floor + 1.6, edge, floor + 1.6, 0, 1),
    ],
    settings: { maxTrailLength: 400 },
  });
}

function wallBounce(): WorldState {
  const floors = [0.7, -1.7];
  const mirror = -0.2;
  return world({
    particles: floors.map((y, i) => pt(`ball${i}`, -2, y + R, { vx: 3, vy: 5.6, color: COLORS[i] })),
    walls: [
      ...floors.map((y, i) => wall(`floor${i}`, -2.4, y, i ? 2.4 : mirror + R, y, 0, 1)),
      // 玉の中心が mirror で折り返す
      wall('mirror', mirror + R, floors[0], mirror + R, floors[0] + 1.9, 1, 0, AMBER),
      wall('mark', mirror + R, floors[1] - 0.02, mirror + R, floors[1] - 0.2, 0, 0, AMBER),
    ],
    settings: { maxTrailLength: 300 },
  });
}

function slopeBounces(): WorldState {
  const tilt = 15 * DEG;
  const top = { x: -2.2, y: 0.2 };
  const length = 4.75;
  const drop = 0.35;
  const at = (s: number, lift: number): Vec2 => ({
    x: top.x + s * Math.cos(tilt) + lift * Math.sin(tilt),
    y: top.y - s * Math.sin(tilt) + lift * Math.cos(tilt),
  });
  const first = at(0.15, R);
  const hop = 8 * drop * Math.sin(tilt);
  const end = at(length, 0);
  return world({
    particles: [pt('ball', first.x, first.y + drop)],
    walls: [
      wall('slope', top.x, top.y, end.x, end.y, 1, 0),
      wall('stop', end.x, end.y, end.x, end.y + 1.2, 0.3, 0),
      ...[0, 1, 3, 6].map((n, i) => {
        const [a, b] = [at(0.15 + n * hop, -0.03), at(0.15 + n * hop, -0.25)];
        return wall(`mark${i}`, a.x, a.y, b.x, b.y, 0, 0, AMBER);
      }),
    ],
    settings: { substeps: 40, maxTrailLength: 300 },
  });
}

function cartThrow(): WorldState {
  const floors = [0.6, -1.7];
  const cart = { kind: 'rect', width: 0.6, height: 0.2 } as const;
  const start = [0, -2.1];
  const speeds = [0, 1.1];
  return world({
    particles: floors.map((y, i) =>
      pt(`ball${i}`, start[i], y + 0.2 + R + 0.002, { vx: speeds[i], vy: 5.2, mass: 0.1, color: COLORS[i] })
    ),
    bodies: floors.map((y, i) =>
      body(`cart${i}`, cart, start[i], y + 0.1 - 0.0014, {
        vx: speeds[i],
        mass: 5,
        friction: 0,
        restitution: 0,
        color: SLATE,
      })
    ),
    walls: [
      ...floors.map((y, i) => wall(`floor${i}`, -2.5, y, 2.5, y, 0, 0)),
      wall('stop', 2.5, floors[1], 2.5, floors[1] + 1.8, 0, 0),
    ],
    settings: { particleRestitution: 1, particleFriction: 0, substeps: 40, maxTrailLength: 260 },
  });
}

function heavyLightDrag(): WorldState {
  const floor = -1.5;
  return world({
    particles: [5, 0.5, 0.1].map((mass, i) =>
      launch(`ball${i}`, -2.2, floor + R, 6.6, 50 * DEG, { mass, color: COLORS[i] })
    ),
    walls: [wall('floor', -2.5, floor, 2.6, floor, 0, 1)],
    settings: { quadraticDrag: 0.1, maxTrailLength: 400 },
  });
}

function rampHeight(): WorldState {
  const floor = -1.7;
  const total = 3;
  const particles: Particle[] = [];
  const curves = [0.75, 1.5, 2.25].map((drop, i) => {
    const run = 0.6 + 0.55 * i;
    const exit = floor + total - drop;
    // 端で水平になる坂。u = 1 が端
    const surface = (u: number): Vec2 => ({ x: -run * (1 - u), y: exit + drop * (1 - u) ** 2 });
    const center = (u: number): Vec2 => {
      const slope = (-2 * drop * (1 - u)) / run;
      const n = Math.hypot(slope, 1);
      const p = surface(u);
      return { x: p.x - (slope / n) * R, y: p.y + R / n };
    };
    // 玉の中心が、床に着いたときよりちょうど 3 m 高くなる所から放す
    let [lo, hi] = [-0.3, 0.5];
    for (let k = 0; k < 50; k++) {
      const mid = (lo + hi) / 2;
      if (center(mid).y > floor + total + R) lo = mid;
      else hi = mid;
    }
    const start = center(lo);
    particles.push(pt(`ball${i}`, start.x, start.y, { color: COLORS[i] }));
    const points = Array.from({ length: 71 }, (_, k) => surface(lo - 0.02 + (k / 70) * (1.02 - lo)));
    return rampCurve(`ramp${i}`, points, 0, COLORS[i]);
  });
  return world({
    particles,
    curves,
    walls: [wall('floor', -0.1, floor, 3.4, floor, 0, 10)],
    settings: { substeps: 40, maxTrailLength: 400 },
  });
}

function safetyParabola(): WorldState {
  const v = 5;
  const floor = -1;
  const y0 = floor + R;
  const g = 9.8;
  const reach = (v * v) / g;
  // 玉の中心の限界の線を、玉の半径だけ外側へずらして描く
  const envelope = Array.from({ length: 81 }, (_, i) => {
    const x = reach * (i / 40 - 1);
    const slope = (-g * x) / (v * v);
    const n = Math.hypot(slope, 1);
    const lift = R + 0.012;
    return { x: x - (slope / n) * lift, y: y0 + reach / 2 - (g * x * x) / (2 * v * v) + lift / n };
  });
  const angles = Array.from({ length: 17 }, (_, i) => 10 + 10 * i);
  return world({
    particles: angles.map((deg, i) => launch(`ball${i}`, 0, y0, v, deg * DEG, { color: hueInk(i * 20) })),
    curves: [rampCurve('envelope', envelope, 0, SLATE)],
    walls: [wall('floor', -2.8, floor, 2.8, floor, 0, 10)],
    settings: { maxTrailLength: 400 },
  });
}

function fallingCircle(): WorldState {
  const [x, y] = [0, 3];
  const count = 24;
  return world({
    particles: [
      pt('center', x, y, { color: PALE }),
      ...Array.from({ length: count }, (_, i) =>
        launch(`ball${i}`, x, y, 3, (i / count) * 2 * Math.PI, { color: hueInk((i / count) * 360), radius: 9 })
      ),
    ],
    walls: [wall('floor', -4.5, -3.6, 4.5, -3.6, 0, 1)],
    settings: { maxTrailLength: 25 },
  });
}

function minSpeedShot(): WorldState {
  const g = 9.8;
  const [d, h] = [3, 1];
  const from = { x: -2, y: -1.2 };
  // (d, h) を通る角度の tan
  const solve = (v: number, sign: 1 | -1) => {
    const root = Math.sqrt(Math.max(0, v ** 4 - g * (g * d * d + 2 * h * v * v)));
    return Math.atan((v * v + sign * root) / (g * d));
  };
  const least = Math.sqrt(g * (h + Math.hypot(d, h)));
  const best = 45 * DEG + Math.atan(h / d) / 2;
  const hoop = { x: from.x + d, y: from.y + h };
  return world({
    particles: [
      pin('rim1', hoop.x - 0.24, hoop.y),
      pin('rim2', hoop.x + 0.24, hoop.y),
      launch('high', from.x, from.y, 7, solve(7, 1), { color: SKY }),
      launch('low', from.x, from.y, 7, solve(7, -1), { color: AMBER }),
      launch('least', from.x, from.y, least, best, { color: PINK }),
      launch('short', from.x, from.y, 6, best, { color: GREEN }),
    ],
    walls: [wall('floor', -2.5, -1.7, 2.5, -1.7, 0, 1), wall('net', 2.5, -1.7, 2.5, 0.8, 0.1, 0)],
    settings: { maxTrailLength: 400 },
  });
}
