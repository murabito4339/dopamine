import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  rampCurve,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Slider, Vec2, WallCurve, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '仕事とエネルギー',
  presets: [
    {
      id: 'work-any-path',
      name: '道が違っても終わりの速さは同じ',
      description: '形の違う 3 本のなめらかなレールを、同じ 1.4 m だけ滑り下ります。早く下る道ほど先に着きますが、着いたときの速さはどれも 5.3 m/s です。レールの力は進む向きに垂直で仕事をしないので、速さは下りた高さだけで決まります。',
      build: anyPath,
    },
    {
      id: 'work-coaster-hills',
      name: 'ジェットコースターの山',
      description: '静かに放した玉は、出発点より低い 1 つ目の山を越えますが、出発点より高い 2 つ目の山では、出発点と同じ高さ (灰色の印) まで上がって引き返します。位置エネルギーが、始めの力学的エネルギーを超えることはできません。',
      build: coasterHills,
    },
    {
      id: 'work-rough-valley',
      name: '途中に粗い床がある谷',
      description: 'なめらかな谷の底に、摩擦係数 0.25 の黄色い床があります。高さ 1 m から滑らせた小物体は、行き来するたびに低くなり、黄色い床の上だけを合計 h/μ = 4 m 進んだ所 (下の印) で止まります。始めの mgh が、すべて摩擦の仕事になります。',
      build: roughValley,
    },
    {
      id: 'work-spring-launch',
      name: 'ばねで打ち出す玉',
      description: '同じばねを、左は 0.15 m、右は 0.3 m 縮めておき、1 秒後に放します。ばねのエネルギーは縮めた長さの 2 乗に比例するので、玉が上がる高さは、放した所から測って、右が左の 4 倍になります。色の付いた印が、いちばん高い所です。',
      build: springLaunch,
    },
    {
      id: 'work-fall-on-spring',
      name: 'ばねの上に落ちる玉',
      description: '玉がばねの皿に落ちます。黄色の印は、ばねの力と重さがつり合う位置です。皿に触れた後も、ここまでは重さのほうが大きいので速くなり続け、速さはここで最大になります。ピンクの印まで縮んで一瞬止まるときには、ばねの力は重さの 4.3 倍です。',
      build: fallOnSpring,
    },
    {
      id: 'work-slope-pull',
      name: '坂を使う仕事',
      description: '1 kg の箱を、傾き 20°・35°・60° のなめらかな坂に沿って、同じ速さで 0.9 m の高さへ引き上げます。力は 3.4・5.6・8.5 N と急な坂ほど大きくなりますが、引く距離は短くなるので、力 × 距離 の仕事はどれも 8.8 J です。',
      build: slopePull,
    },
    {
      id: 'work-dome-slide',
      name: '丸い頂上から滑り落ちる小球',
      description: 'なめらかな半円の頂上から、小球がごくゆっくり滑り始めます。鉛直から約 48° (cosθ = 2/3、黄色の印) の所で面から離れ、あとは放物線を描きます。速くなって必要な向心力が増え、重力の中心向きの成分だけでは足りなくなるためです。',
      build: domeSlide,
    },
    {
      id: 'work-double-well',
      name: '谷の形は位置エネルギーのグラフ',
      description: '2 つの谷があるレールです。真ん中の山より高い所から放した青い玉は、両方の谷を行き来します。山より低い所から放したピンクの玉は、右の谷に閉じこめられます。レールの形が、そのまま位置エネルギーのグラフになっています。',
      build: doubleWell,
    },
    {
      id: 'work-nose-pendulum',
      name: '鼻先に戻る鉄球',
      description: '顔 (黄色) のすぐ前から鉄球を放します。左の静かに放した球は、始めの高さより上へは行けないので、鼻先で止まって引き返します。右の球は 1 m/s で押し出したので、そのエネルギーの分だけ高く戻ろうとして、顔に当たります。',
      build: nosePendulum,
    },
    {
      id: 'work-bow-arrow',
      name: '弓と矢',
      description: '引きしぼった弓 (ばね 2 本で表しています) を、1 秒後に放します (真上から見た図)。弦は軽いので、弓にたまった 8.2 J のうち 9 割以上が矢の運動エネルギーに移り、矢は弦が伸びきった所で離れて、約 7 m/s で飛んでいきます。',
      build: bowArrow,
    },
  ],
});

const G = 9.8;
const R = 10 * PX;
/** 剛体は、面にこれだけ沈んだ所で落ち着く (m)。始めから沈めておく */
const SINK = 0.0014;

const rail = (id: string, points: Vec2[], color: string): WallCurve => ({
  id,
  mode: 'rail',
  points,
  restitution: 0,
  friction: 0,
  color,
});

const sample = (count: number, at: (u: number) => Vec2): Vec2[] =>
  Array.from({ length: count + 1 }, (_, i) => at(i / count));

/** 上下にだけ動く皿の溝。基準点は (x, y) で、上は limit まで */
const vertical = (id: string, x: number, y: number, min: number, max: number): Slider => ({
  id: `groove_${id}`,
  targetId: id,
  targetLocal: CENTER,
  x,
  y,
  angle: 90 * DEG,
  limitEnabled: true,
  minOffset: min,
  maxOffset: max,
  lockRotation: true,
  restAngle: 0,
});

function anyPath(): WorldState {
  const drop = 1.4;
  const [left, run] = [-2.2, 3];
  // 下るのが遅い道・中くらいの道・早い道
  const warps = [(u: number) => u ** 2.2, (u: number) => u, (u: number) => 1 - (1 - u) ** 2.2];
  const tops = [2.3, 1.1, -0.1];
  return world({
    particles: tops.map((y, i) => pt(`ball${i}`, left, y, { vx: 1, color: COLORS[i] })),
    curves: tops.map((y, i) =>
      rail(
        `rail${i}`,
        [
          ...sample(80, (u) => {
            const w = warps[i](u);
            return { x: left + run * u, y: y - drop * w * w * (3 - 2 * w) };
          }),
          ...sample(10, (u) => ({ x: left + run + 0.05 + 1.3 * u, y: y - drop })),
        ],
        COLORS[i]
      )
    ),
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function coasterHills(): WorldState {
  // 谷と山の位置。あいだは、なめらかにつなぐ
  const nodes: [x: number, y: number][] = [
    [-2.6, 1],
    [-1.3, -0.9],
    [-0.2, 0.3],
    [0.9, -0.9],
    [2.4, 1.4],
  ];
  const points = nodes.slice(1).flatMap(([x1, y1], i) => {
    const [x0, y0] = nodes[i];
    return sample(120, (u) => ({ x: x0 + (x1 - x0) * u, y: y0 + ((y1 - y0) * (1 - Math.cos(Math.PI * u))) / 2 })).slice(
      i ? 1 : 0
    );
  });
  const start = points[24];
  return world({
    particles: [pt('ball', start.x, start.y, { color: PINK })],
    curves: [rail('track', points, VIOLET)],
    walls: [wall('level', 1.3, start.y, 1.75, start.y, 0, 0)],
    settings: { substeps: 80, maxTrailLength: 0 },
  });
}

function roughValley(): WorldState {
  const [height, mu, width] = [1, 0.25, 1.6];
  const floor = -1;
  const radius = 1.3;
  const arc = (side: 1 | -1) =>
    sample(150, (u) => {
      const a = u * 82 * DEG;
      return { x: side * (width / 2 + radius * Math.sin(a)), y: floor + radius * (1 - Math.cos(a)) };
    });
  // 小物体の中心は、半径 radius − R の円の上を動く
  const angle = Math.acos(1 - height / (radius - R));
  const start = { x: -width / 2 - (radius - R) * Math.sin(angle), y: floor + R + height };
  return world({
    particles: [pt('block', start.x, start.y, { color: PINK })],
    curves: [rampCurve('left', arc(-1), 0, SLATE), rampCurve('right', arc(1), 0, SLATE)],
    walls: [
      wall('rough', -width / 2, floor, width / 2, floor, 0, mu, AMBER),
      // 左の端から 1.6 m ずつ 2 回通った後、残りの 0.8 m
      wall('mark', 0, floor - 0.05, 0, floor - 0.3, 0, 0),
    ],
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

/** ばねに載った軽い皿 */
const plate = (id: string, x: number, y: number, opt: Partial<RigidBody> = {}) =>
  body(id, { kind: 'rect', width: 0.4, height: 0.05 }, x, y, {
    mass: 0.02,
    restitution: 0,
    friction: 0,
    color: SLATE,
    ...opt,
  });

const plateSpring = (id: string, base: string, k: number, restLength: number) => ({
  id: `spring_${id}`,
  aId: base,
  bId: id,
  bLocal: { x: 0, y: -0.025 },
  k,
  damping: 0,
  restLength,
});

function springLaunch(): WorldState {
  const [k, mass, rest] = [150, 0.38, 0.6];
  const floor = -1.7;
  const columns = [-1, 1];
  const natural = floor + rest + 0.025;
  const particles: Particle[] = [];
  const bodies: RigidBody[] = [];
  const marks = columns.map((x, i) => {
    const squeeze = 0.15 * (i + 1);
    const y = natural - squeeze;
    const start = y + 0.025 + R - SINK;
    particles.push(pin(`base${i}`, x, floor), pt(`ball${i}`, x, start, { mass, color: COLORS[i] }));
    // 皿は止めておき、1 秒後に放す
    bodies.push(plate(`plate${i}`, x, y, { motionType: 'static' }));
    const top = start + (k * squeeze * squeeze) / (2 * (mass + 0.02) * G);
    return [
      wall(`from${i}`, x + 0.3, start, x + 0.5, start, 0, 0, PALE),
      wall(`top${i}`, x + 0.3, top, x + 0.5, top, 0, 0, COLORS[i]),
    ];
  });
  return world({
    particles,
    bodies,
    springs: columns.map((_, i) => plateSpring(`plate${i}`, `base${i}`, k, rest)),
    sliders: columns.map((x, i) => vertical(`plate${i}`, x, natural, -0.5, 0)),
    events: columns.map((_, i) => ({
      id: `go${i}`,
      trigger: { kind: 'time', time: 1 },
      action: { kind: 'release', targetId: `plate${i}` },
    })),
    walls: [wall('floor', -2.2, floor - 0.04, 2.2, floor - 0.04, 0, 0), ...marks.flat()],
    settings: { particleRestitution: 0, particleFriction: 0, substeps: 40, maxTrailLength: 0 },
  });
}

function fallOnSpring(): WorldState {
  const [k, mass, rest, fall] = [60, 1, 1.3, 0.8];
  const floor = -1.7;
  const natural = floor + rest + 0.025;
  const touch = natural + 0.025 + R;
  const balance = (mass * G) / k;
  const deepest = balance + Math.sqrt(balance * balance + 2 * balance * fall);
  const mark = (id: string, y: number, color: string) => wall(id, 0.35, y, 0.65, y, 0, 0, color);
  return world({
    particles: [pin('base', 0, floor), pt('ball', 0, touch + fall, { mass })],
    bodies: [plate('plate', 0, natural)],
    springs: [plateSpring('plate', 'base', k, rest)],
    sliders: [vertical('plate', 0, natural, -1.2, 0)],
    // 印は、玉の中心の高さに合わせる
    walls: [
      wall('floor', -1.4, floor - 0.04, 1.4, floor - 0.04, 0, 0),
      mark('touch', touch, PALE),
      mark('balance', touch - balance, AMBER),
      mark('deepest', touch - deepest, PINK),
    ],
    settings: { particleRestitution: 0, particleFriction: 0, substeps: 40, maxTrailLength: 0 },
  });
}

function slopePull(): WorldState {
  const height = 0.9;
  const speed = 0.4;
  const [w, h] = [0.24, 0.18];
  const angles = [20, 35, 60].map((deg) => deg * DEG);
  const bottom = -0.9;
  let x = -2.72;
  const parts = angles.map((a, i) => {
    const left = x;
    const extra = w + 0.02;
    const total = height / Math.sin(a) + extra;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    x += total * c + 0.38;
    const at = (d: number, lift: number) => ({ x: left + d * c - lift * s, y: bottom + d * s + lift * c });
    const p = at(w / 2, h / 2 - SINK);
    const end = at(total, 0);
    const stop = at(total, 0.3);
    return {
      box: body(`box${i}`, { kind: 'rect', width: w, height: h }, p.x, p.y, {
        angle: a,
        vx: speed * c,
        vy: speed * s,
        friction: 0,
        restitution: 0,
        color: COLORS[i],
      }),
      thruster: {
        id: `pull${i}`,
        targetKind: 'body' as const,
        targetId: `box${i}`,
        localOffset: CENTER,
        localAngle: 0,
        mode: 'constant' as const,
        // 上に着いた後、滑り落ちないように、わずかに強くする
        force: G * s * 1.002,
        oscAmplitude: 0,
        oscFreq: 1,
        manualActive: false,
      },
      walls: [
        wall(`slope${i}`, left, bottom, end.x, end.y, 0, 0),
        wall(`stop${i}`, end.x, end.y, stop.x, stop.y, 0, 0),
        wall(`side${i}`, end.x, end.y, end.x, bottom, 0, 0),
      ],
    };
  });
  return world({
    bodies: parts.map((p) => p.box),
    thrusters: parts.map((p) => p.thruster),
    walls: parts.flatMap((p) => p.walls),
    settings: { maxTrailLength: 0 },
  });
}

function domeSlide(): WorldState {
  const radius = 1.6;
  const floor = -1.3;
  const leave = Math.acos(2 / 3);
  const at = (r: number) => ({ x: r * Math.sin(leave), y: floor + r * Math.cos(leave) });
  const [inner, outer] = [at(radius - 0.35), at(radius - 0.03)];
  return world({
    particles: [pt('ball', 0, floor + radius + R, { vx: 0.2, color: PINK })],
    curves: [
      rampCurve(
        'dome',
        sample(240, (u) => {
          const a = (u - 0.5) * Math.PI;
          return { x: radius * Math.sin(a), y: floor + radius * Math.cos(a) };
        }),
        0,
        SKY
      ),
    ],
    walls: [
      wall('floor', -2.4, floor, 2.7, floor, 0, 1),
      wall('mark', inner.x, inner.y, outer.x, outer.y, 0, 0, AMBER),
    ],
    settings: { substeps: 40, maxTrailLength: 300 },
  });
}

function doubleWell(): WorldState {
  const [a, hump, base] = [1.25, 1.1, -1.2];
  const y = (x: number) => base + hump * ((x * x) / (a * a) - 1) ** 2;
  // 高さ h になる、いちばん外側の x
  const xAt = (h: number) => a * Math.sqrt(1 + Math.sqrt(h / hump));
  const outer = xAt(1.8);
  const inner = xAt(0.7);
  return world({
    particles: [
      pt('free', -outer, y(outer), { color: SKY }),
      pt('trapped', inner, y(inner), { color: PINK }),
    ],
    curves: [rail('potential', sample(140, (u) => { const x = (2 * u - 1) * 2.05; return { x, y: y(x) }; }), VIOLET)],
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}

function nosePendulum(): WorldState {
  const [length, angle] = [2, 28 * DEG];
  const top = 2;
  const radius = 14;
  const face = 0.2;
  const particles: Particle[] = [];
  const faces = [-0.95, 1.55].map((x, i) => {
    const ball = pt(`ball${i}`, x - length * Math.sin(angle), top - length * Math.cos(angle), {
      mass: 5,
      radius,
      color: i ? PINK : SKY,
      vx: i * Math.cos(angle),
      vy: -i * Math.sin(angle),
    });
    particles.push(pin(`hook${i}`, x, top), ball);
    return body(`face${i}`, { kind: 'circle', radius: face }, ball.x - radius * PX - face - 0.01, ball.y, {
      motionType: 'static',
      restitution: 0,
      friction: 0,
      color: AMBER,
    });
  });
  return world({
    particles,
    bodies: faces,
    rods: [rodBetween(particles[0], particles[1]), rodBetween(particles[2], particles[3])],
    settings: { particleRestitution: 0.2, particleFriction: 0, maxTrailLength: 50 },
  });
}

function bowArrow(): WorldState {
  const [x, y, half, draw] = [-1.4, 0.2, 0.8, 0.5];
  const k = 400;
  const length = 0.9;
  const thick = 0.06;
  const nockRadius = 5;
  const tips = [pin('tip1', x, y + half), pin('tip2', x, y - half)];
  const nock = pt('nock', x - draw, y, { mass: 0.01, radius: nockRadius, color: SLATE });
  const hold = pin('hand', x - draw - 0.35, y);
  const bow = sample(30, (u) => {
    const a = (u - 0.5) * 2;
    return { x: x + 0.38 * (1 - a * a), y: y + half * a };
  });
  return world({
    particles: [...tips, hold, nock],
    bodies: [
      body('arrow', { kind: 'rect', width: length, height: thick }, nock.x + nockRadius * PX + length / 2, y, {
        mass: 0.3,
        friction: 0,
        restitution: 0,
        color: PINK,
      }),
      body('target', { kind: 'rect', width: 0.3, height: 1.2 }, 2.4, y, {
        motionType: 'static',
        restitution: 0,
        color: AMBER,
      }),
    ],
    rods: [rodBetween(hold, nock)],
    springs: tips.map((tip) => springBetween(tip, nock, k, 0, half)),
    // 弓の形。矢は当たらずに、真ん中の切れ目を通る
    curves: [rampCurve('bow1', bow.slice(0, 14), 0, INKS.brown), rampCurve('bow2', bow.slice(17), 0, INKS.brown)],
    events: [
      {
        id: 'shoot',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'remove', targetKind: 'rod', targetId: 'r_hand_nock' },
      },
    ],
    settings: {
      gravityEnabled: false,
      particleRestitution: 0,
      particleFriction: 0,
      substeps: 60,
      maxTrailLength: 0,
    },
  });
}
