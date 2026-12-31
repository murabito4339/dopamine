import {
  AMBER,
  body,
  COLORS,
  definePresets,
  DEG,
  GREEN,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Rod, WallLine, WorldSettings, WorldState } from '../types';

const WIDE = { x: 0, y: 0.25, pixelsPerMeter: 130, minWidth: 5.6 };

export default definePresets({
  field: '力学',
  category: '衝突・たくさんの玉',
  presets: [
    {
      id: 'imp-mass-ratio',
      name: '質量の比と、ぶつかった後の動き',
      description:
        '止まっている 1 kg の灰色の玉に、上から 1/3 kg・1 kg・3 kg の玉を同じ速さでぶつけます (真上から)。軽い玉ははね返り、同じ重さの玉は止まり、重い玉はそのまま進み続けます。',
      camera: WIDE,
      build: massRatio,
    },
    {
      id: 'imp-sticking',
      name: 'くっついて進む衝突',
      description:
        '反発係数 0 の衝突です (真上から)。1 kg の箱が同じ速さで、上から 1 kg・2 kg・3 kg の箱にぶつかり、一緒に進む速さは 1/2・1/3・1/4 になります。運動量の合計は変わらないのに、運動エネルギーは減ることを「解析」で確かめられます。',
      camera: WIDE,
      build: sticking,
    },
    {
      id: 'imp-bounce-heights',
      name: '反発係数と弾む高さ',
      description:
        '同じ高さから、反発係数が左から 0.9・0.7・0.5 の床へ落とします。はね返る高さは 1 回ごとに e² 倍になり、1 回目は横の目盛り (落とした高さの 0.81 倍・0.49 倍・0.25 倍) まで玉の下の端が届きます。',
      build: bounceHeights,
    },
    {
      id: 'imp-bounce-total-time',
      name: '弾むのが止まるまでの時間',
      description:
        '横へ動きながら、反発係数 0.8 の床で弾む玉です。弾む間隔は 1 回ごとに 0.8 倍になるので、限りなく弾いても、かかる時間の合計は有限です。約 5 秒後、床の下の印のあたりで弾み終わり、あとは床を滑ります。',
      camera: WIDE,
      build: bounceTotalTime,
    },
    {
      id: 'imp-oblique-floor',
      name: 'なめらかな床への斜めの衝突',
      description:
        '重力のない所で、3 つの玉を 45° で床に当てます。床の反発係数は左から 1・0.6・0.3 です。床に平行な速さは変わらず、垂直な速さだけが e 倍になるので、e が小さいほど浅い角度ではね返ります。',
      camera: WIDE,
      build: obliqueFloor,
    },
    {
      id: 'imp-right-angle',
      name: '同じ質量の斜めの衝突は直角',
      description:
        '止まった玉に、同じ質量の青い玉を少しずらして当てます (真上から)。ずれの大きさで飛ぶ向きは変わりますが、弾性衝突なら、2 つの軌跡のあいだの角はどちらの組でも 90° になります。',
      camera: WIDE,
      build: rightAngle,
    },
    {
      id: 'imp-three-balls',
      name: '3 つの玉の対称な衝突',
      description:
        '並んで触れ合う 2 つの玉の真ん中へ、同じ質量の青い玉を当てます (真上から)。力は玉の中心を結ぶ向きに働くので、2 つは左右対称に 30° ずつ開いて飛び、青い玉は元の速さの 1/5 で戻ります。',
      camera: WIDE,
      build: threeBalls,
    },
    {
      id: 'imp-pendulum-pair',
      name: '2 つの振り子の衝突',
      description:
        '同じ重さの振り子どうしの衝突で、反発係数は左から 1・0.5・0 です。1 では動きがすべて移って赤紫が元の高さまで上がり、0 では 2 つが一緒に、元の高さの 1/4 まで上がります。',
      camera: WIDE,
      build: pendulumPair,
    },
    {
      id: 'imp-bullet-block',
      name: '木片が受け止める弾丸',
      description:
        '木片と弾丸の質量の合計は、どれも 1 kg です (真上から)。弾丸は上から 0.05 kg で 20 m/s、0.1 kg で 10 m/s、0.2 kg で 5 m/s。運動量はどれも 1 kg·m/s なので、受け止めた後はすべて同じ 1 m/s で進みます。',
      camera: WIDE,
      build: bulletBlock,
    },
    {
      id: 'imp-ball-in-box',
      name: '箱の中を往復する玉',
      description:
        'なめらかな床に置いた箱の中で、玉が往復します (真上から)。両端の板は、硬いばねでつないで箱にしました。1 回ぶつかるたびに箱と玉の速さの差が 0.75 倍に縮み、最後は同じ速さで一緒に進みます。',
      camera: WIDE,
      build: ballInBox,
    },
    {
      id: 'imp-moving-wall',
      name: '動く壁ではね返る玉',
      description:
        '1 m/s の玉を、とても重い壁に当てます (真上から)。上の壁は 0.5 m/s で向かってくるので玉は 2 m/s で戻り、中の止まった壁では 1 m/s のまま戻り、下の 0.5 m/s で逃げる壁では玉が止まります。壁の速さの 2 倍だけ変わります。',
      camera: WIDE,
      build: movingWall,
    },
    {
      id: 'imp-middle-ball',
      name: '間に挟む玉で伝わり方が変わる',
      description:
        '16 kg の玉から 1 kg の玉へ、勢いを伝えます (真上から)。いちばん上は直接、下の 3 つは 2 kg・4 kg・8 kg の玉を挟みました。相乗平均の 4 kg (緑) を挟んだときに、右端の玉がいちばん速く飛び出します。',
      camera: WIDE,
      build: middleBall,
    },
    {
      id: 'imp-pi-collisions',
      name: '衝突の回数に円周率が現れる',
      description:
        '壁の前の小さい玉に、大きい玉をぶつけます。小さい玉が壁に当たる回数も数えると、質量が同じ (上) なら 3 回、100 倍 (下) なら 31 回で終わり、円周率 3.14… の桁が並びます。遅い再生にすると、下の玉の細かい往復が見えます。終わった後、玉は右へ去ります。',
      camera: WIDE,
      build: piCollisions,
    },
    {
      id: 'imp-pile-up',
      name: '玉突き事故',
      description:
        '反発係数 0 の玉の列へ、青い玉が 3 m/s でぶつかります (真上から)。ぶつかるたびにかたまりが重くなり、速さは 1/2・1/3・1/4 と遅くなって、最後は 6 個が一緒に 0.5 m/s で進みます。',
      camera: WIDE,
      build: pileUp,
    },
    {
      id: 'imp-chain-pulse',
      name: '玉の列を伝わる衝撃',
      description:
        '左端の玉を、上下とも同じ速さで動かします (真上から)。どの玉も隣までのすき間だけ動いて止まり、衝撃だけが端まで一定の速さで進みます。玉が動く距離の短い、すき間のせまい上の列のほうが、速く伝わります。',
      camera: WIDE,
      build: chainPulse,
    },
  ],
});

/** 重力も摩擦もない、真上から見た台 */
const TABLE: Partial<WorldSettings> = {
  gravityEnabled: false,
  particleCollisionsEnabled: true,
  particleRestitution: 1,
  particleFriction: 0,
};

/** 当たったものを受け止めて止める壁 */
const catcher = (id: string, x1: number, y1: number, x2: number, y2: number): WallLine =>
  wall(id, x1, y1, x2, y2, 0, 20);

const catcherBox = (id: string, x1: number, y1: number, x2: number, y2: number): WallLine[] => [
  catcher(`${id}_b`, x1, y1, x2, y1),
  catcher(`${id}_t`, x1, y2, x2, y2),
  catcher(`${id}_l`, x1, y1, x1, y2),
  catcher(`${id}_r`, x2, y1, x2, y2),
];

/** 横に走る列。上下に線を引いて区切り、両端で受け止める */
function lanes(ys: number[], half: number, hw = 2.6): WallLine[] {
  return ys.flatMap((y, i) => [
    catcher(`w_l${i}`, -hw, y - half, -hw, y + half),
    catcher(`w_r${i}`, hw, y - half, hw, y + half),
    wall(`w_u${i}`, -hw, y - half, hw, y - half, 0, 0, PALE),
  ]);
}

function massRatio(): WorldState {
  const ys = [1.5, 0.3, -0.9];
  const particles = [1 / 3, 1, 3].flatMap((mass, i) => [
    pt(`hit${i}`, -2, ys[i], { vx: 1.5, mass, radius: [10, 14, 20][i], color: COLORS[i] }),
    pt(`rest${i}`, 0, ys[i], { radius: 14, color: SLATE }),
  ]);
  return world({ particles, walls: lanes(ys, 0.35), settings: { ...TABLE, maxTrailLength: 120 } });
}

function sticking(): WorldState {
  const ys = [1.5, 0.3, -0.9];
  const box = (id: string, x: number, y: number, mass: number, color: string, vx = 0): RigidBody =>
    body(id, { kind: 'rect', width: 0.3 + 0.15 * (mass - 1), height: 0.4 }, x, y, {
      mass,
      vx,
      color,
      restitution: 0,
      friction: 0,
    });
  return world({
    bodies: ys.flatMap((y, i) => [
      box(`hit${i}`, -2.2, y, 1, COLORS[i], 2),
      box(`rest${i}`, -0.6 + 0.075 * i, y, i + 1, SLATE),
    ]),
    walls: lanes(ys, 0.35),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function bounceHeights(): WorldState {
  const floorY = -1.6;
  const height = 3.2;
  const radius = 11;
  const cases = [0.9, 0.7, 0.5];
  return world({
    particles: cases.map((_, i) =>
      pt(`ball${i}`, -0.95 + i * 0.95, floorY + height + radius * PX, { radius, color: COLORS[i] })
    ),
    walls: cases.flatMap((e, i) => {
      const x = -0.95 + i * 0.95;
      return [
        wall(`w_floor${i}`, x - 0.38, floorY, x + 0.38, floorY, e, 0, COLORS[i]),
        wall(`w_mark${i}`, x + 0.16, floorY + height * e * e, x + 0.36, floorY + height * e * e, 0, 0, COLORS[i]),
      ];
    }),
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function bounceTotalTime(): WorldState {
  const floorY = -0.8;
  const radius = 10;
  const height = 1.5;
  const e = 0.8;
  const vx = 0.9;
  const total = (Math.sqrt((2 * height) / 9.8) * (1 + e)) / (1 - e);
  const endX = -2.4 + vx * total;
  return world({
    particles: [pt('ball', -2.4, floorY + height + radius * PX, { vx, radius, color: SKY })],
    walls: [
      wall('w_floor', -2.6, floorY, 2.6, floorY, e, 0),
      wall('w_mark', endX, floorY - 0.1, endX, floorY - 0.4, 0, 0, PINK),
      catcher('w_stop', 2.6, floorY, 2.6, floorY + 0.4),
    ],
    settings: { maxTrailLength: 400, substeps: 40 },
  });
}

function obliqueFloor(): WorldState {
  const floorY = -0.8;
  const r = 10 * PX;
  const cases = [1, 0.6, 0.3];
  return world({
    particles: cases.map((_, i) =>
      pt(`ball${i}`, -1.8 + i * 1.8 - 0.8, floorY + r + 0.8, { vx: 0.8, vy: -0.8, color: COLORS[i] })
    ),
    walls: cases.flatMap((e, i) => {
      const x = -1.8 + i * 1.8;
      return [
        wall(`w_floor${i}`, x - 0.85, floorY, x + 0.85, floorY, e, 0, COLORS[i]),
        catcher(`w_stop${i}`, x + 0.88, floorY, x + 0.88, floorY + 1.4),
      ];
    }),
    settings: { gravityEnabled: false, maxTrailLength: 400 },
  });
}

function rightAngle(): WorldState {
  const radius = 15;
  const gap = 2 * radius * PX;
  // 当たる瞬間に、中心を結ぶ線が進む向きとなす角
  const particles = [45, 20].flatMap((angle, i) => {
    const x = i === 0 ? -1.35 : 1.35;
    return [
      pt(`cue${i}`, x, -1.7, { vy: 1.5, radius, color: SKY }),
      pt(`rest${i}`, x + gap * Math.sin(angle * DEG), -0.2, { radius, color: PINK }),
    ];
  });
  return world({
    particles,
    walls: [
      ...catcherBox('w_a', -2.65, -2, -0.05, 2.1),
      ...catcherBox('w_b', 0.05, -2, 2.65, 2.1),
    ],
    settings: { ...TABLE, substeps: 40, maxTrailLength: 400 },
  });
}

function threeBalls(): WorldState {
  const radius = 17;
  const r = radius * PX;
  return world({
    particles: [
      pt('cue', -1.9, 0.25, { vx: 1.5, radius, color: SKY }),
      pt('up', 0, 0.25 + r + 1e-6, { radius, color: PINK }),
      pt('down', 0, 0.25 - r - 1e-6, { radius, color: AMBER }),
    ],
    walls: catcherBox('w', -2.6, -1.6, 2.6, 2.1),
    settings: { ...TABLE, substeps: 40, maxTrailLength: 500 },
  });
}

function pendulumPair(): WorldState {
  const length = 1.2;
  const topY = 1.5;
  const r = 0.11;
  const start = 45 * DEG;
  const particles: Particle[] = [];
  const bodies: RigidBody[] = [];
  const rods: Rod[] = [];
  [1, 0.5, 0].forEach((e, i) => {
    const x = -1.85 + i * 1.85;
    [-1, 1].forEach((side, k) => {
      const pivot = pin(`pin${i}_${k}`, x + side * (r + 0.0005), topY);
      const angle = k === 0 ? start : 0;
      const bob = body(
        `bob${i}_${k}`,
        { kind: 'circle', radius: r },
        pivot.x - length * Math.sin(angle),
        topY - length * Math.cos(angle),
        { restitution: e, friction: 0, color: k === 0 ? SKY : PINK }
      );
      particles.push(pivot);
      bodies.push(bob);
      rods.push({ id: `rod${i}_${k}`, aId: pivot.id, bId: bob.id, bLocal: { x: 0, y: 0 }, length });
    });
  });
  return world({ particles, bodies, rods, settings: { substeps: 40, maxTrailLength: 40 } });
}

function bulletBlock(): WorldState {
  const ys = [1.5, 0.3, -0.9];
  const bullets = [
    { mass: 0.05, v: 20, radius: 6 },
    { mass: 0.1, v: 10, radius: 8 },
    { mass: 0.2, v: 5, radius: 11 },
  ];
  return world({
    particles: bullets.map(({ mass, v, radius }, i) =>
      pt(`bullet${i}`, -2.4, ys[i], { mass, vx: v, radius, color: COLORS[i] })
    ),
    bodies: bullets.map(({ mass }, i) =>
      body(`block${i}`, { kind: 'rect', width: 0.6, height: 0.4 }, -1, ys[i], {
        mass: 1 - mass,
        restitution: 0,
        friction: 0,
        color: INKS.brown,
      })
    ),
    walls: lanes(ys, 0.35),
    settings: { ...TABLE, particleRestitution: 0, substeps: 40, maxTrailLength: 30 },
  });
}

function ballInBox(): WorldState {
  const y = 0.3;
  const left = -2.2;
  const inner = 1.1;
  const thickness = 0.14;
  const ends = [left, left + inner + thickness].map((x, i) =>
    body(`end${i}`, { kind: 'rect', width: thickness, height: 0.9 }, x, y, {
      mass: 0.95,
      restitution: 0,
      friction: 0,
      color: AMBER,
    })
  );
  return world({
    bodies: ends,
    particles: [pt('ball', left + 0.25, y, { mass: 0.05, vx: 4, radius: 11, color: SKY })],
    springs: [-0.38, 0.38].map((dy, i) => ({
      id: `side${i}`,
      aId: 'end0',
      aLocal: { x: thickness / 2, y: dy },
      bId: 'end1',
      bLocal: { x: -thickness / 2, y: dy },
      k: 2000,
      damping: 40,
      restLength: inner,
    })),
    // 当たった板だけが先に動くぶんを見込んだ値。箱全体では 0.75 になる
    settings: { ...TABLE, particleRestitution: 0.795, maxTrailLength: 0 },
  });
}

function movingWall(): WorldState {
  const ys = [1.5, 0.3, -0.9];
  const hw = 2.6;
  const height = 0.8;
  return world({
    particles: ys.map((y, i) => pt(`ball${i}`, -1.6, y, { vx: 1, color: COLORS[i] })),
    bodies: [-0.5, 0, 0.5].map((vx, i) =>
      body(`wall${i}`, { kind: 'rect', width: 0.24, height }, [1.4, 0.65, -0.1][i], ys[i], {
        vx,
        mass: 2000,
        restitution: 0,
        friction: 0,
        color: SLATE,
      })
    ),
    walls: [
      catcher('w_l0', -hw, ys[0] - 0.2, -hw, ys[0] + 0.2),
      catcher('w_l1', -hw, ys[1] - 0.2, -hw, ys[1] + 0.2),
      // 上の列の重い壁だけを止める
      catcher('w_a', -1.4, ys[0] + 0.3, -1.4, ys[0] + 0.5),
      catcher('w_b', -1.4, ys[0] - 0.5, -1.4, ys[0] - 0.3),
      catcher('w_r', hw, ys[2] - 0.4, hw, ys[2] + 0.4),
    ],
    settings: { ...TABLE, maxTrailLength: 200 },
  });
}

function middleBall(): WorldState {
  const ys = [1.75, 0.8, -0.15, -1.1];
  const size = (mass: number) => 9 * Math.cbrt(mass);
  const middles = [0, 2, 4, 8];
  const colors = [SKY, PINK, GREEN, AMBER];
  return world({
    particles: middles.flatMap((mass, i) => [
      pt(`heavy${i}`, -2, ys[i], { mass: 16, vx: 1, radius: size(16), color: SLATE }),
      ...(mass > 0 ? [pt(`middle${i}`, -1.1, ys[i], { mass, radius: size(mass), color: PALE })] : []),
      pt(`light${i}`, -0.5, ys[i], { mass: 1, radius: size(1), color: colors[i] }),
    ]),
    walls: lanes(ys, 0.35),
    settings: { ...TABLE, maxTrailLength: 60 },
  });
}

function piCollisions(): WorldState {
  const ys = [1, -0.6];
  const wallX = -2.3;
  return world({
    particles: [1, 100].flatMap((ratio, i) => [
      pt(`small${i}`, wallX + 1.5, ys[i], { mass: 1, radius: 10, color: SKY }),
      pt(`big${i}`, 0.6, ys[i], { mass: ratio, vx: -2, radius: i === 0 ? 10 : 36, color: PINK }),
    ]),
    walls: ys.flatMap((y, i) => [
      wall(`w_l${i}`, wallX, y - 0.4, wallX, y + 0.4, 1, 0),
      wall(`w_u${i}`, wallX, y - 0.4, 2.6, y - 0.4, 0, 0, PALE),
    ]),
    settings: { ...TABLE, substeps: 120, maxTrailLength: 0 },
  });
}

function pileUp(): WorldState {
  const radius = 14;
  return world({
    particles: Array.from({ length: 6 }, (_, i) =>
      pt(`p${i}`, i === 0 ? -2.3 : -1.7 + (i - 1) * 0.6, 0.3, {
        vx: i === 0 ? 3 : 0,
        radius,
        color: i === 0 ? SKY : SLATE,
      })
    ),
    walls: lanes([0.3], 0.35),
    settings: { ...TABLE, particleRestitution: 0, maxTrailLength: 0 },
  });
}

function chainPulse(): WorldState {
  const count = 9;
  const radius = 13;
  const d = 2 * radius * PX;
  const row = (id: string, y: number, gap: number, color: string) => {
    const pitch = d + gap;
    const x0 = -((count - 1) * pitch) / 2;
    const particles = Array.from({ length: count }, (_, i) =>
      pt(`${id}${i}`, x0 + i * pitch, y, { vx: i === 0 ? 1 : 0, radius, color: i === 0 ? color : SLATE })
    );
    const end = -x0 + d / 2 + gap;
    return {
      particles,
      walls: [wall(`w_${id}l`, -end, y - 0.3, -end, y + 0.3, 1, 0), wall(`w_${id}r`, end, y - 0.3, end, y + 0.3, 1, 0)],
    };
  };
  const rows = [row('a', 0.9, 0.12, SKY), row('b', -0.3, 0.34, PINK)];
  return world({
    particles: rows.flatMap((r) => r.particles),
    walls: rows.flatMap((r) => r.walls),
    settings: { ...TABLE, maxTrailLength: 0 },
  });
}
