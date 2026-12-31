import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  distance,
  GREEN,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { RigidBody, Thruster, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '力のつり合いと糸',
  presets: [
    {
      id: 'stat-two-strings',
      name: '2 本の糸で吊るしたおもり',
      description: '1 kg のおもりを、水平から 30° と 60° の 2 本の糸で吊るします。「力の矢印」を入れておもりを選ぶと、張力はゆるい左の糸で 4.9 N、急な右の糸で 8.5 N と分かります。大きさは違っても、横向きの成分はどちらも 4.2 N で、打ち消し合っています。',
      build: twoStrings,
    },
    {
      id: 'stat-widening-strings',
      name: '糸を開くほど張力は増える',
      description: '1 kg のおもりを吊るす 2 本の糸を、ゆっくり左右へ開きます。糸が水平に近づくほど、重さを支える上向きの成分が減るので、張力が増えていきます。10 N まで耐える下の糸は鉛直から約 60° で、20 N まで耐える上の糸は約 76° で切れます。',
      build: wideningStrings,
    },
    {
      id: 'stat-three-weights',
      name: '3 つのおもりの力のつり合い',
      description: '2 つの滑車に掛けた 3 kg と 4 kg のおもりで、真ん中の 5 kg を支えます。揺れがおさまると、真ん中は灰色の印の所で止まり、左右の糸は直角になります。3 つの力を並べると、辺が 3:4:5 の直角三角形になるためです。',
      build: threeWeights,
    },
    {
      id: 'stat-spring-series-parallel',
      name: 'ばねの直列と並列',
      description: '同じばねに同じおもりを吊るします。揺れがおさまると、1 本の青に比べて、2 本を縦につないだピンクは 2 倍、横に並べた緑は半分だけ伸びます。灰色の印がばねの自然の長さ、色の付いた印が止まる位置です。直列ではどちらのばねにも同じ力がかかり、並列では力を半分ずつ受け持つためです。',
      build: springSeriesParallel,
    },
    {
      id: 'stat-spring-both-ends',
      name: 'ばねを両側から引く',
      description: '上のばねは両端に 1 kg のおもりを掛け、下のばねは左端を壁に留めて右端だけに 1 kg を掛けます。おさまると、どちらの伸びも約 0.49 m で同じになります。壁も、おもりと同じ大きさの力でばねを引いているためです。',
      build: springBothEnds,
    },
    {
      id: 'stat-pulled-boxes',
      name: '糸でつないだ箱を引く',
      description: '全体の質量が同じ 4 kg の箱を、2 N の力で右へ引きます。糸の張力は、2 N に後ろの箱の質量の割合を掛けた大きさです。後ろが 1 kg の上の糸は 0.5 N で済みますが、後ろが 3 kg の下の糸は 1.5 N になり、1.2 N までしか耐えられないので、引き始めてすぐ切れます。',
      build: pulledBoxes,
    },
    {
      id: 'stat-angled-pull',
      name: '斜め上に引くと楽になる',
      description: '摩擦係数 0.5 の床に置いた 1 kg の箱を、どれも 4.7 N で、水平・27° 上向き・60° 上向きに引きます。動くのは 27° のピンクだけです。少し持ち上げると摩擦が減りますが、上げ過ぎると横へ引く力が減ります。いちばん楽なのは tanθ = μ になる角度です。',
      build: angledPull,
    },
    {
      id: 'stat-wall-press',
      name: '壁に押し付けて支える箱',
      description: '重さ 4.9 N の箱を、左から 4 N・8 N・12 N の力で壁に押し付けます。摩擦係数は 0.5 です。摩擦力は最大でも押す力の半分なので、4.9 N に届かない左の 2 つは滑り落ち、強く押すほどゆっくり落ちます。12 N で押した緑は落ちません。',
      build: wallPress,
    },
    {
      id: 'stat-which-string-breaks',
      name: '上の糸と下の糸、どちらが切れるか',
      description: '同じ強さの、少し伸びる糸 (ばねで表しています) を、重いおもりの上と下に付けます。左のようにゆっくり引くと、おもりの重さもかかる上の糸が切れます。右のように急に引くと、おもりが動いて上の糸が伸びるより先に、下の糸が切れます。',
      build: whichStringBreaks,
    },
  ],
});

/** 剛体は、床にこれだけ沈んだ所で落ち着く (m)。始めから沈めておく */
const SINK = 0.0014;

const push = (id: string, targetId: string, force: number, angle = 0): Thruster => ({
  id,
  targetKind: 'body',
  targetId,
  localOffset: CENTER,
  localAngle: angle,
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

function twoStrings(): WorldState {
  const bob = pt('bob', 0, -0.4, { color: PINK, radius: 16 });
  const top = 1.6;
  const height = top - bob.y;
  const left = pin('left', -height / Math.tan(30 * DEG) + 1, top);
  const right = pin('right', height / Math.tan(60 * DEG) + 1, top);
  bob.x = 1;
  return world({
    particles: [left, right, bob],
    ropes: [left, right].map((hook) => ({
      id: `string_${hook.id}`,
      aId: hook.id,
      bId: 'bob',
      length: distance(hook, bob),
    })),
    settings: { maxTrailLength: 0 },
  });
}

function wideningStrings(): WorldState {
  const length = 1.2;
  const half = 0.3;
  const speed = 0.12;
  const rows = [
    { y: 2.2, strength: 20, color: SKY },
    { y: 0, strength: 10, color: PINK },
  ];
  const hook = (id: string, x: number, y: number, vx: number) =>
    body(id, { kind: 'circle', radius: 0.06 }, x, y, {
      motionType: 'kinematic',
      color: SLATE,
      kinematic: { vx, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
    });
  return world({
    particles: rows.map(({ y, color }, i) =>
      pt(`bob${i}`, 0, y - Math.sqrt(length * length - half * half), { color, radius: 13 })
    ),
    bodies: rows.flatMap(({ y }, i) => [
      hook(`left${i}`, -half, y, -speed),
      hook(`right${i}`, half, y, speed),
    ]),
    ropes: rows.flatMap(({ strength }, i) =>
      ['left', 'right'].map((side) => ({
        id: `string_${side}${i}`,
        aId: `${side}${i}`,
        aLocal: CENTER,
        bId: `bob${i}`,
        length,
        breakForce: strength,
      }))
    ),
    walls: [
      wall('floor', -2.4, -2, 2.4, -2, 0, 1),
      wall('side1', -2.4, -2, -2.4, 0.6, 0.1, 1),
      wall('side2', 2.4, -2, 2.4, 0.6, 0.1, 1),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function threeWeights(): WorldState {
  // 糸の傾きが sin = 3/5 と 4/5 になる位置でつり合う
  const depth = 0.9;
  const top = 1.8;
  const rest = { x: -0.15, y: top - depth };
  const left = pin('axle1', rest.x - (depth * 4) / 3, top);
  const right = pin('axle2', rest.x + (depth * 3) / 4, top);
  const middle = pt('middle', rest.x + 0.05, top - 0.35, { mass: 5, color: PINK, radius: 17 });
  const weights = [
    { axle: left, mass: 3, radius: 13, color: SKY },
    { axle: right, mass: 4, radius: 15, color: GREEN },
  ].map(({ axle, mass, radius, color }, i) => {
    // つり合ったときに、どちらのおもりも同じ高さに来る長さ
    const total = distance(rest, axle) + 1.9;
    return {
      weight: pt(`weight${i}`, axle.x, top - (total - distance(middle, axle)), { mass, radius, color }),
      pulley: { id: `pulley${i}`, pulleyId: axle.id, aId: 'middle', bId: `weight${i}`, length: total },
    };
  });
  return world({
    particles: [
      { ...pin('mark', rest.x, rest.y), color: PALE },
      left,
      right,
      middle,
      ...weights.map((w) => w.weight),
    ],
    pulleys: weights.map((w) => w.pulley),
    settings: { airDrag: 5, maxTrailLength: 90 },
  });
}

function springSeriesParallel(): WorldState {
  const [k, rest, mass, damping] = [20, 0.5, 1, 4];
  const stretch = (mass * 9.8) / k;
  const top = 2.2;
  const box = (id: string, x: number, y: number, color: string) =>
    body(id, { kind: 'rect', width: 0.44, height: 0.24 }, x, y - 0.12, { mass, color });
  const columns = [-1.6, 0, 1.6];
  const natural = [rest, 2 * rest, rest];
  const stretches = [stretch, 2 * stretch, stretch / 2];
  const spring = (id: string, aId: string, bId: string, dx?: number) => ({
    id,
    aId,
    bId,
    ...(dx !== undefined && { bLocal: { x: dx, y: 0.12 } }),
    k,
    damping,
    restLength: rest,
  });
  return world({
    particles: [
      pin('hook1', columns[0], top),
      pin('hook2', columns[1], top),
      pt('joint', columns[1], top - rest, { mass: 0.02, radius: 5, color: SLATE }),
      pin('hook3', columns[2] - 0.15, top),
      pin('hook4', columns[2] + 0.15, top),
    ],
    bodies: columns.map((x, i) => box(`box${i}`, x, top - natural[i], COLORS[i])),
    springs: [
      spring('single', 'hook1', 'box0', 0),
      spring('series1', 'hook2', 'joint'),
      spring('series2', 'joint', 'box1', 0),
      spring('parallel1', 'hook3', 'box2', -0.15),
      spring('parallel2', 'hook4', 'box2', 0.15),
    ],
    walls: columns.flatMap((x, i) => {
      const y = top - natural[i];
      return [
        wall(`natural${i}`, x + 0.3, y, x + 0.55, y, 0, 0, PALE),
        wall(`rest${i}`, x + 0.3, y - stretches[i], x + 0.55, y - stretches[i], 0, 0, COLORS[i]),
      ];
    }),
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function springBothEnds(): WorldState {
  const [k, rest, mass] = [20, 0.6, 1];
  const half = 0.3;
  const reach = 1.2;
  const drop = 0.6;
  // 端は、水平な溝に沿って動く軽い金具
  const end = (id: string, x: number, y: number) => pt(id, x, y, { mass: 0.05, radius: 5, color: SLATE });
  const groove = (id: string, x: number, y: number) => ({
    id: `groove_${id}`,
    targetId: id,
    x,
    y,
    angle: 0,
    limitEnabled: true,
    minOffset: -0.6,
    maxOffset: 0.6,
    lockRotation: false,
    restAngle: 0,
  });
  const [y1, y2] = [1.9, -0.2];
  const weight = (id: string, x: number, y: number, color: string) => pt(id, x, y, { mass, color, radius: 14 });
  const rope = (id: string, pulleyId: string, aId: string, bId: string) => ({
    id,
    pulleyId,
    aId,
    bId,
    length: reach - half + drop,
  });
  const [a, b, c, d] = [end('a', -half, y1), end('b', half, y1), pin('c', -half, y2), end('d', half, y2)];
  return world({
    particles: [
      pin('axle1', -reach, y1),
      pin('axle2', reach, y1),
      pin('axle3', reach, y2),
      a,
      b,
      c,
      d,
      weight('w1', -reach, y1 - drop, SKY),
      weight('w2', reach, y1 - drop, SKY),
      weight('w3', reach, y2 - drop, PINK),
    ],
    springs: [springBetween(a, b, k, 2, rest), springBetween(c, d, k, 2, rest)],
    pulleys: [rope('r1', 'axle1', 'a', 'w1'), rope('r2', 'axle2', 'b', 'w2'), rope('r3', 'axle3', 'd', 'w3')],
    sliders: [groove('a', -0.5, y1), groove('b', 0.5, y1), groove('d', 0.6, y2)],
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function pulledBoxes(): WorldState {
  const rows = [
    { y: 0.7, rear: 1, front: 3, color: SKY },
    { y: -0.7, rear: 3, front: 1, color: PINK },
  ];
  // 大きさ (面積) を質量に比例させる
  const box = (id: string, mass: number, x: number, floor: number, color: string): RigidBody => {
    const size = 0.26 * Math.sqrt(mass);
    return body(id, { kind: 'rect', width: size, height: size }, x, floor + size / 2 - SINK, {
      mass,
      friction: 0,
      restitution: 0,
      color,
    });
  };
  const bodies = rows.flatMap(({ y, rear, front, color }, i) => [
    box(`rear${i}`, rear, -2.1, y, color),
    box(`front${i}`, front, -1.2, y, color),
  ]);
  const widthOf = (b: RigidBody) => (b.shape.kind === 'rect' ? b.shape.width : 0);
  return world({
    bodies,
    ropes: rows.map((_, i) => {
      const [rear, front] = [bodies[i * 2], bodies[i * 2 + 1]];
      // 糸が水平になる高さに付ける
      const low = Math.min(rear.y, front.y);
      const [a, b] = [widthOf(rear) / 2, widthOf(front) / 2];
      return {
        id: `string${i}`,
        aId: rear.id,
        aLocal: { x: a, y: low - rear.y },
        bId: front.id,
        bLocal: { x: -b, y: low - front.y },
        length: front.x - b - (rear.x + a),
        breakForce: 1.2,
      };
    }),
    thrusters: rows.map((_, i) => push(`pull${i}`, `front${i}`, 2)),
    walls: rows.flatMap(({ y }, i) => [
      wall(`floor${i}`, -2.5, y, 2.5, y, 0, 0),
      wall(`stop${i}`, 2.5, y, 2.5, y + 0.6, 0, 0),
    ]),
    settings: { maxTrailLength: 0 },
  });
}

function angledPull(): WorldState {
  const mu = 0.5;
  const rows = [1.3, 0, -1.3];
  const angles = [0, Math.atan(mu), 60 * DEG];
  return world({
    bodies: rows.map((y, i) =>
      body(`box${i}`, { kind: 'rect', width: 0.6, height: 0.3 }, -1.6, y + 0.15 - SINK, {
        friction: mu * mu,
        restitution: 0,
        color: COLORS[i],
      })
    ),
    thrusters: angles.map((angle, i) => push(`pull${i}`, `box${i}`, 4.7, angle)),
    walls: rows.flatMap((y, i) => [
      wall(`floor${i}`, -2.3, y, 2.2, y, 0, 1),
      wall(`stop${i}`, 2.2, y, 2.2, y + 0.5, 0, 0),
    ]),
    settings: { maxTrailLength: 0 },
  });
}

function wallPress(): WorldState {
  const mu = 0.5;
  const columns = [-1.4, 0.2, 1.8];
  const size = 0.4;
  return world({
    bodies: columns.map((x, i) =>
      body(`box${i}`, { kind: 'rect', width: size, height: size }, x - size / 2 + SINK, 1.7, {
        mass: 0.5,
        friction: mu * mu,
        restitution: 0,
        color: COLORS[i],
      })
    ),
    thrusters: columns.map((_, i) => push(`push${i}`, `box${i}`, 4 * (i + 1))),
    walls: [
      ...columns.map((x, i) => wall(`wall${i}`, x, -1.7, x, 2.2, 0, 1)),
      wall('floor', -2.3, -1.7, 2.3, -1.7, 0, 1),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function whichStringBreaks(): WorldState {
  const [k, mass, strength] = [1000, 8, 130];
  const top = 2;
  const sag = (mass * 9.8) / k;
  const columns = [-1.1, 1.1];
  const y = top - 0.8 - sag - 0.2;
  const handY = y - 0.2 - 0.7 - 0.06;
  const hand = { kind: 'rect', width: 0.4, height: 0.12 } as const;
  return world({
    particles: columns.map((x, i) => pin(`hook${i}`, x, top)),
    bodies: [
      ...columns.map((x, i) =>
        body(`weight${i}`, { kind: 'rect', width: 0.4, height: 0.4 }, x, y, { mass, restitution: 0, color: COLORS[i] })
      ),
      body('hand0', hand, columns[0], handY, {
        motionType: 'kinematic',
        color: AMBER,
        kinematic: { vx: 0, vy: -0.05, omega: 0, ampX: 0, ampY: 0, freq: 1 },
      }),
      body('hand1', hand, columns[1], handY, { mass: 10, vy: -6, restitution: 0, color: AMBER }),
    ],
    springs: columns.flatMap((_, i) => [
      {
        id: `upper${i}`,
        aId: `hook${i}`,
        bId: `weight${i}`,
        bLocal: { x: 0, y: 0.2 },
        k,
        damping: 5,
        restLength: 0.8,
        breakForce: strength,
      },
      {
        id: `lower${i}`,
        aId: `weight${i}`,
        aLocal: { x: 0, y: -0.2 },
        bId: `hand${i}`,
        bLocal: { x: 0, y: 0.06 },
        k,
        damping: 5,
        restLength: 0.7,
        breakForce: strength,
      },
    ]),
    walls: [
      wall('ceiling', -1.6, top, 1.6, top, 0, 0, INKS.steel),
      wall('floor', 0.4, -1.9, 2, -1.9, 0, 1),
    ],
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}
