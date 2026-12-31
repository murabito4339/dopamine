import {
  AMBER,
  body,
  CENTER,
  COLORS,
  definePresets,
  DEG,
  G0,
  GREEN,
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
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Rod, Spring, Vec2, WorldState } from '../types';

const WIDE = { x: 0, y: 0.25, pixelsPerMeter: 130, minWidth: 5.6 };

export default definePresets({
  field: '力学',
  category: '円運動',
  presets: [
    {
      id: 'circ-rod-and-string',
      name: '棒と糸で違う、回りきる速さ',
      description:
        '左の棒と中央の糸は、最下点で同じ速さ (v² = 4.1gl) です。棒は玉を支えられるので回りきりますが、糸は途中でたるみます。糸が回りきるには 5gl が要り、右は 5.1gl にしました。',
      camera: WIDE,
      build: rodAndString,
    },
    {
      id: 'circ-slack-string',
      name: '糸がたるんで放物運動に移る',
      description:
        '最下点で v² = 3.5gl の速さを与えた玉です。支点より糸の長さの半分だけ高い所 (右上の印) で張力が 0 になり、そこから円を離れて、糸がたるんだまま放物線を描きます。',
      build: slackString,
    },
    {
      id: 'circ-nail',
      name: '釘に引っかかる振り子',
      description:
        '同じ高さから放した、同じ長さの振り子です。左は途中の釘で糸が折れても、ほぼ放した高さまで上がります。右は釘が低く、放した高さが釘のまわりの円の頂上より十分高いので、釘のまわりを回って巻き付きます。',
      camera: WIDE,
      build: nailPendulum,
    },
    {
      id: 'circ-hole-weight',
      name: '穴を通した糸で吊るすおもり',
      description:
        '台の穴を通した糸に、おもりが付いています (台は真上から、下へ伸びる糸とおもりは横から見た図)。左は向心力がおもりの重さとちょうど同じで、半径が変わりません。右は 1.3 倍の速さで始めたので、半径が伸び縮みし、おもりが上下します。',
      camera: WIDE,
      build: holeAndWeight,
    },
    {
      id: 'circ-pull-string',
      name: '糸を引いて半径を縮める',
      description:
        '回る玉の糸を、中心の穴からゆっくり引いたり緩めたりします (真上から)。半径が 1 m から 0.5 m に縮むと、速さは 2 倍になります。引く力は中心へ向くので角運動量は変わらず、引いた仕事のぶんだけ運動エネルギーが増えます。',
      build: pullString,
    },
    {
      id: 'circ-breaking-pendulum',
      name: '切れる糸の振り子',
      description:
        '2 本とも、同じ力で切れる糸です。張力は最下点で最大になり、大きく振った青いほうが大きいので、青い玉の糸だけが最下点の近くで切れます。玉はほぼ水平に飛び出し、放物線を描いて落ちます。',
      camera: WIDE,
      build: breakingPendulum,
    },
    {
      id: 'circ-round-hill',
      name: '丸い丘を越える玉',
      description:
        '同じ形のなめらかな丘です。上の玉は頂上で遅いので、面に沿って下ります。下の玉は、頂上で必要な向心力 mv²/r が重力より大きくなるため、丘から離れて飛びます。',
      camera: WIDE,
      build: roundHill,
    },
    {
      id: 'circ-bucket',
      name: '回しても水がこぼれないバケツ',
      description:
        '水の代わりの箱を皿に載せて、縦に回します。左は頂上でも速く、必要な向心力が重力より大きいので、箱は皿に押し付けられたまま回ります。右は頂上に近づくと遅くなり、向心力が重力より小さくて済むので、箱は皿から離れて落ちます。',
      camera: WIDE,
      build: bucket,
    },
    {
      id: 'circ-dumbbell',
      name: '2 つのおもりを回す棒',
      description:
        '中心をばねで留めた棒の両端に、おもりを付けて回します (真上から)。左の 1 kg と 1 kg、中央の 2 kg と 1 kg は、質量 × 半径が両側で等しいので中心は動きません。右は半径が同じまま 2 kg と 1 kg にしたので、中心が振り回されます。',
      camera: WIDE,
      build: dumbbell,
    },
  ],
});

function rodAndString(): WorldState {
  const length = 0.72;
  const y = 0.4;
  const xs = [-1.8, 0, 1.8];
  const pins = xs.map((x, i) => pin(`pin${i}`, x, y));
  const balls = [4.1, 4.1, 5.1].map((ratio, i) =>
    pt(`ball${i}`, xs[i], y - length, { vx: Math.sqrt(ratio * G0 * length), color: COLORS[i] })
  );
  return world({
    particles: [...pins, ...balls],
    rods: [rodBetween(pins[0], balls[0])],
    ropes: [1, 2].map((i) => ({ id: `rope${i}`, aId: pins[i].id, bId: balls[i].id, length })),
    settings: { substeps: 60, maxTrailLength: 90 },
  });
}

function slackString(): WorldState {
  const length = 1.1;
  const top = pin('pin', 0, 0.5);
  const mark = 30 * DEG;
  const at = (r: number): Vec2 => ({ x: r * Math.cos(mark), y: top.y + r * Math.sin(mark) });
  const [p, q] = [at(length + 0.12), at(length + 0.3)];
  return world({
    particles: [
      top,
      pt('ball', 0, top.y - length, { vx: Math.sqrt(3.5 * G0 * length), color: SKY }),
    ],
    ropes: [{ id: 'rope', aId: 'pin', bId: 'ball', length }],
    walls: [wall('w_mark', p.x, p.y, q.x, q.y, 0, 0, PINK)],
    settings: { substeps: 60, maxTrailLength: 150 },
  });
}

/** 糸は、軽い粒をばねでつないだもの。釘 (固定した円盤) に巻き付く */
function nailPendulum(): WorldState {
  const length = 1.4;
  const count = 10;
  const topY = 1.6;
  const start = 70 * DEG;
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  const bodies: RigidBody[] = [];
  [0.45, 1.15].forEach((depth, i) => {
    const x = i === 0 ? -0.95 : 1.55;
    const nailRadius = 0.05;
    const chain = Array.from({ length: count + 1 }, (_, k) => {
      const s = (length * k) / count;
      const [px, py] = [x - s * Math.sin(start), topY - s * Math.cos(start)];
      if (k === 0) return pin(`pin${i}`, px, py);
      return k === count
        ? pt(`bob${i}`, px, py, { radius: 11, color: COLORS[i] })
        : pt(`c${i}_${k}`, px, py, { mass: 0.01, radius: 3, color: PALE });
    });
    particles.push(...chain);
    chain.slice(1).forEach((p, k) => springs.push(springBetween(chain[k], p, 20000, 0.6)));
    bodies.push(
      body(`nail${i}`, { kind: 'circle', radius: nailRadius }, x + nailRadius + 4 * PX, topY - depth, {
        motionType: 'static',
        friction: 0,
        restitution: 0,
        color: INKS.charcoal,
      })
    );
  });
  return world({
    particles,
    springs,
    bodies,
    settings: { substeps: 200, particleRestitution: 0, particleFriction: 0, maxTrailLength: 60 },
  });
}

function holeAndWeight(): WorldState {
  const radius = 0.65;
  const weight = 0.5 * G0;
  const holeY = 1.05;
  const depth = 1.7;
  const cases = [1, 1.3].map((ratio, i) => {
    const x = i === 0 ? -1.3 : 1.3;
    return {
      hole: pin(`hole${i}`, x, holeY),
      ball: pt(`ball${i}`, x, holeY + radius, { vx: ratio * Math.sqrt(radius * weight), color: COLORS[i] }),
      weight: pt(`weight${i}`, x, holeY - depth, { mass: 0.5, radius: 14, color: SLATE }),
    };
  });
  return world({
    particles: cases.flatMap((c) => [c.hole, c.ball, c.weight]),
    pulleys: cases.map((c, i) => ({
      id: `string${i}`,
      pulleyId: c.hole.id,
      aId: c.ball.id,
      bId: c.weight.id,
      length: radius + depth,
    })),
    // 台の上の玉には重力の影響がないので、おもりの重さだけを力で加える
    thrusters: cases.map((c, i) => ({
      id: `gravity${i}`,
      targetKind: 'particle' as const,
      targetId: c.weight.id,
      localOffset: CENTER,
      localAngle: -90 * DEG,
      mode: 'constant' as const,
      force: weight,
      oscAmplitude: 0,
      oscFreq: 1,
      manualActive: false,
    })),
    settings: { gravityEnabled: false, substeps: 60, maxTrailLength: 260 },
  });
}

function pullString(): WorldState {
  const hole = pin('hole', 0, 1.15);
  const radius = 0.75;
  const depth = 1.75;
  return world({
    particles: [hole, pt('ball', radius, hole.y, { vy: 2, color: SKY })],
    bodies: [
      body('hand', { kind: 'rect', width: 0.36, height: 0.14 }, 0, hole.y - depth, {
        motionType: 'kinematic',
        color: PINK,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: -0.25, freq: 0.08 },
      }),
    ],
    pulleys: [
      { id: 'string', pulleyId: 'hole', aId: 'ball', bId: 'hand', bLocal: CENTER, length: radius + depth },
    ],
    settings: { gravityEnabled: false, substeps: 40, maxTrailLength: 200 },
  });
}

function breakingPendulum(): WorldState {
  const length = 0.8;
  const topY = 1.95;
  const floorY = -1.6;
  const big = 75 * DEG;
  const maxTension = G0 * (3 - 2 * Math.cos(big));
  const cases = [
    { x: -0.35, angle: big, color: SKY },
    { x: -1.9, angle: 40 * DEG, color: PINK },
  ].map(({ x, angle, color }, i) => ({
    top: pin(`pin${i}`, x, topY),
    bob: pt(`bob${i}`, x - length * Math.sin(angle), topY - length * Math.cos(angle), { color }),
  }));
  return world({
    particles: cases.flatMap((c) => [c.top, c.bob]),
    ropes: cases.map((c, i) => ({
      id: `rope${i}`,
      aId: c.top.id,
      bId: c.bob.id,
      length,
      breakForce: maxTension * 0.997,
    })),
    walls: [
      wall('w_floor', -2.6, floorY, 2.6, floorY, 0.2, 0.6),
      wall('w_stop', 2.6, floorY, 2.6, floorY + 0.8, 0.2, 0),
    ],
    settings: { substeps: 40, maxTrailLength: 90 },
  });
}

function roundHill(): WorldState {
  const height = 0.5;
  const half = 1.1;
  const r = 10 * PX;
  const rows = [
    { base: 1.05, topSpeed: 1.1, color: SKY },
    { base: -1.2, topSpeed: 3.6, color: PINK },
  ];
  return world({
    particles: rows.map(({ base, topSpeed, color }, i) =>
      pt(`ball${i}`, -2.3, base + r, { vx: Math.sqrt(topSpeed ** 2 + 2 * G0 * height), color })
    ),
    curves: rows.map(({ base }, i) =>
      rampCurve(
        `hill${i}`,
        Array.from({ length: 131 }, (_, k) => {
          const x = -2.6 + k * 0.04;
          const y = Math.abs(x) < half ? (height / 2) * (1 + Math.cos((Math.PI * x) / half)) : 0;
          return { x, y: base + y };
        }),
        0,
        SLATE
      )
    ),
    walls: rows.map(({ base }, i) => wall(`w_stop${i}`, 2.6, base, 2.6, base + 0.7, 0, 0)),
    settings: { substeps: 60, maxTrailLength: 150 },
  });
}

/** 皿は、両端を棒で支点につないだ板。支点のまわりを一緒に回る速さで始める */
function bucket(): WorldState {
  const arm = 0.85;
  const y = 0.55;
  const thick = 0.08;
  const width = 0.5;
  const load = 0.16;
  const particles: Particle[] = [];
  const plates: RigidBody[] = [];
  const rods: Rod[] = [];
  [6.5, 4.4].forEach((ratio, i) => {
    const x = i === 0 ? -1.35 : 1.35;
    const omega = Math.sqrt((ratio * G0) / arm);
    const loadY = y - arm + (thick + load) / 2 + 0.001;
    plates.push(
      body(`plate${i}`, { kind: 'rect', width, height: thick }, x, y - arm, {
        vx: omega * arm,
        omega,
        mass: 3,
        restitution: 0,
        friction: 1,
        color: COLORS[i],
      }),
      body(`load${i}`, { kind: 'rect', width: 0.24, height: load }, x, loadY, {
        vx: omega * (y - loadY),
        omega,
        mass: 0.2,
        restitution: 0,
        friction: 1,
        color: AMBER,
      })
    );
    [-1, 1].forEach((side, k) =>
      rods.push({
        id: `rod${i}_${k}`,
        aId: `pin${i}`,
        bId: `plate${i}`,
        bLocal: { x: (side * width) / 2, y: 0 },
        length: Math.hypot(arm, width / 2),
      })
    );
    particles.push(pin(`pin${i}`, x, y));
  });
  return world({
    particles,
    bodies: plates,
    rods,
    walls: [wall('w_floor', -2.6, -1.3, 2.6, -1.3, 0.2, 0.4)],
    settings: { substeps: 60, maxTrailLength: 60 },
  });
}

function dumbbell(): WorldState {
  const omega = 4;
  const y = 0.3;
  const particles: Particle[] = [];
  const rods: Rod[] = [];
  const springs: Spring[] = [];
  [
    { m1: 1, r1: 0.65, m2: 1, r2: 0.65 },
    { m1: 2, r1: 0.35, m2: 1, r2: 0.7 },
    { m1: 2, r1: 0.65, m2: 1, r2: 0.65 },
  ].forEach(({ m1, r1, m2, r2 }, i) => {
    const x = -1.85 + i * 1.85;
    const turning = (id: string, px: number, py: number, opt: Partial<Particle>) =>
      pt(id, px, py, { vx: -omega * (py - y), vy: omega * (px - x), ...opt });
    const hole = pin(`pin${i}`, x, y);
    const hub = pt(`hub${i}`, x, y, { mass: 0.2, radius: 5, color: PINK });
    const a = turning(`a${i}`, x - r1, y, { mass: m1, radius: 10 * Math.sqrt(m1), color: SKY });
    const b = turning(`b${i}`, x + r2, y, { mass: m2, radius: 10 * Math.sqrt(m2), color: GREEN });
    // 棒が折れ曲がらないように、上下の軽い点で支える
    const braces = [0.22, -0.22].map((dy, k) =>
      turning(`c${i}_${k}`, x, y + dy, { mass: 0.05, radius: 3, color: PALE })
    );
    particles.push(hole, hub, a, b, ...braces);
    rods.push(rodBetween(hub, a), rodBetween(hub, b), rodBetween(hub, braces[0]));
    for (const c of braces) rods.push(rodBetween(a, c), rodBetween(b, c));
    springs.push(springBetween(hole, hub, 150, 0, 0));
  });
  return world({
    particles,
    rods,
    springs,
    settings: { gravityEnabled: false, maxTrailLength: 90 },
  });
}
