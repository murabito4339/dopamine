import {
  AMBER,
  body,
  CENTER,
  definePresets,
  GREEN,
  hueInk,
  INKS,
  pin,
  PINK,
  pt,
  rampCurve,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Slider, Spring, Vec2, WorldEvent, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '日常と遊び',
  presets: [
    {
      id: 'day-seat-belt',
      name: '急停車とシートベルト',
      description:
        '荷台が台に当たって急に止まります。留めていないピンクの荷物は、止まる前の速さのまま前へ滑って飛び出します。紐で留めた青い荷物は、紐に引かれて荷台と一緒に止まります。',
      build: seatBelt,
    },
    {
      id: 'day-jenga',
      name: 'ジェンガ',
      description:
        '左の塔は、端の 1 本を抜いても、重心が残った 2 本の上にあるので立っています。右の塔は、続けて真ん中の 1 本も抜くと、重心が残った 1 本の外へ出て崩れます。',
      build: jenga,
    },
    {
      id: 'day-half-pipe',
      name: 'ハーフパイプ',
      description:
        '摩擦のない曲面の両側を行き来します。縁より高い所から始めたピンクの玉は、反対側の縁からまっすぐ上へ飛び出し、始めとほぼ同じ高さまで上がって、また同じ所へ戻ります。',
      build: halfPipe,
    },
    {
      id: 'day-domino-speed',
      name: 'ドミノの間隔と速さ',
      description: 
        '青と緑は同じ間隔で、緑は背の高さが半分です。ピンクは青と同じ背の高さで、間隔が 2 倍です。同時に倒し始めると、端まで届くのは、間隔の広いピンクがいちばん早く、背の低い緑がいちばん遅くなります。',
      build: dominoSpeed,
    },
    {
      id: 'day-growing-dominoes',
      name: 'だんだん大きくなるドミノ',
      description:
        'どの板も、1 つ前の板の 1.5 倍の大きさです。小さな板が倒れるだけで次の板が倒れ、7 枚目では高さが始めの約 11 倍、重さが約 130 倍の板が倒れます。',
      build: growingDominoes,
    },
    {
      id: 'day-bowling',
      name: 'ボウリングのピン (真上から)',
      description: 
        '同じ速さの玉を、1 番ピンに当てる所だけ変えて転がします。真ん中に当てた青は 6 本、5 cm ずらしたピンクは 10 本全部、20 cm ずらした緑は 7 本のピンをはじきます。',
      build: bowling,
    },
    {
      id: 'day-air-hockey',
      name: 'エアホッケー (真上から)',
      description:
        '摩擦のない台なので、円盤は何かに当たるまで同じ速さでまっすぐ進みます。前へ動いているマレットに当たると速くなり、引いているマレットに当たると遅くなります。',
      build: airHockey,
    },
    {
      id: 'day-double-bounce',
      name: '2 人で跳ぶトランポリン',
      description: 
        '低い所から始めた青が先に着地し、あとから着地するピンクが網を押し下げます。青はピンクのエネルギーをもらって始めの約 1.4 倍の高さまで跳び、ピンクは低くしか跳べません。少しあとには、逆にピンクが高く跳びます。',
      build: doubleBounce,
    },
  ],
});

const rect = (width: number, height: number) => ({ kind: 'rect' as const, width, height });
const disc = (radius: number) => ({ kind: 'circle' as const, radius });

function seatBelt(): WorldState {
  const floor = -0.9;
  const deck = floor + 0.36;
  const speed = 2.2;
  const cart = body('cart', rect(2, 0.36), -1.65, floor + 0.18, { mass: 20, vx: speed, restitution: 0, friction: 0.04, color: SLATE });
  const box = (id: string, x: number, color: string) =>
    body(id, rect(0.42, 0.42), x, deck + 0.21, { mass: 1, vx: speed, restitution: 0, friction: 0.04, color });
  const belted = box('belted', -2.05, SKY);
  const loose = box('loose', -1.2, PINK);
  return world({
    bodies: [
      cart,
      belted,
      loose,
      body('stopper', rect(0.2, 0.3), 0.7, floor + 0.15, { motionType: 'static', restitution: 0, friction: 0.04, color: INKS.steel }),
    ],
    ropes: [{ id: 'belt', aId: 'cart', aLocal: { x: -0.95, y: 0.18 }, bId: 'belted', bLocal: { x: -0.21, y: -0.1 }, length: Math.hypot(0.34, 0.11) }],
    walls: [wall('road', -2.7, floor, 0.8, floor, 0, 0), wall('ground', 0.8, floor, 2.7, floor, 0, 0.6), wall('end', 2.7, floor, 2.7, floor + 0.8, 0, 0)],
    settings: { substeps: 30, maxTrailLength: 120 },
  });
}

function jenga(): WorldState {
  const base = -0.8;
  const h = 0.3;
  const colors = [AMBER, GREEN];
  const bodies: RigidBody[] = [];
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  const events: WorldEvent[] = [];
  const opt = { restitution: 0, friction: 0.35 };
  const pull = (id: string, x: number, time: number) => {
    const block = bodies.find((b) => b.id === id)!;
    block.motionType = 'static';
    block.color = PINK;
    const hook = pin(`hook_${id}`, x, block.y);
    particles.push(hook);
    springs.push({ id: `s_${id}`, aId: hook.id, bId: id, bLocal: { x: -h / 2, y: 0 }, k: 6, damping: 0.6, restLength: 0 });
    events.push(
      { id: `go_${id}`, trigger: { kind: 'time', time }, action: { kind: 'release', targetId: id } },
      { id: `off_${id}`, trigger: { kind: 'time', time: time + 0.9 }, action: { kind: 'remove', targetKind: 'spring', targetId: `s_${id}` } }
    );
  };
  const tower = (id: string, x: number) => {
    bodies.push(body(`${id}_base`, rect(1.1, 0.3), x, base - 0.15, { ...opt, motionType: 'static', color: SLATE }));
    for (let layer = 0; layer < 2; layer++) {
      const y = base + h * (2 * layer + 0.5);
      for (let k = 0; k < 3; k++) {
        bodies.push(body(`${id}_${layer}_${k}`, rect(h - 0.01, h), x + (k - 1) * h, y, { ...opt, mass: 0.1, color: colors[0] }));
      }
      bodies.push(body(`${id}_${layer}_plank`, rect(3 * h, h), x, y + h, { ...opt, mass: 0.3, color: colors[1] }));
    }
  };
  tower('left', -1);
  tower('right', 1.6);
  pull('left_0_0', -2.35, 1);
  pull('right_0_0', 0.25, 1);
  pull('right_0_1', 0.25, 3);
  // 抜くばねの留め具は、1 つの所に 1 つだけ置く
  particles.pop();
  springs[2].aId = particles[1].id;
  return world({
    bodies,
    particles,
    springs,
    events,
    walls: [wall('ground', -2.7, -1.6, 2.7, -1.6, 0, 0.6)],
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}

function halfPipe(): WorldState {
  const R = 1.3;
  const flat = 0.5;
  const bottom = -1.7;
  const lip = 0.25;
  const points: Vec2[] = [{ x: -flat - R, y: bottom + R + lip }];
  for (let i = 0; i <= 240; i++) {
    const a = Math.PI + (Math.PI / 2) * (i / 240);
    points.push({ x: -flat + R * Math.cos(a), y: bottom + R + R * Math.sin(a) });
  }
  for (let i = 0; i <= 240; i++) {
    const a = 1.5 * Math.PI + (Math.PI / 2) * (i / 240);
    points.push({ x: flat + R * Math.cos(a), y: bottom + R + R * Math.sin(a) });
  }
  points.push({ x: flat + R, y: bottom + R + lip });
  const radius = 10;
  const r = radius / 130 + 0.003;
  const a = (205 * Math.PI) / 180;
  return world({
    particles: [
      pt('high', -flat - R + r, bottom + R + lip + 1, { radius, color: PINK }),
      pt('low', flat - (R - r) * Math.cos(a), bottom + R + (R - r) * Math.sin(a), { radius, color: SKY }),
    ],
    curves: [rampCurve('pipe', points, 0, SLATE)],
    settings: { particleRestitution: 0, particleFriction: 0, substeps: 40, maxTrailLength: 160 },
  });
}

/** 左端の板だけ、つり合う角度を少し越えて傾けたドミノの列 */
function dominoRow(id: string, left: number, floor: number, count: number, h: number, w: number, gap: number, mass: number, color: string, push = 0): RigidBody[] {
  const tilt = Math.atan(w / h) + 0.06;
  return Array.from({ length: count }, (_, i) => {
    const angle = i === 0 ? -tilt : 0;
    // 右下の角を床につけたまま傾ける
    const corner = left + i * gap + w / 2;
    const x = corner - (w / 2) * Math.cos(angle) - (h / 2) * Math.sin(angle);
    const y = floor - (w / 2) * Math.sin(angle) + (h / 2) * Math.cos(angle);
    const omega = i === 0 ? -push / h : 0;
    return body(`${id}${i}`, rect(w, h), x, y, {
      angle,
      omega,
      vx: -omega * (y - floor),
      vy: omega * (x - corner),
      mass, 
      restitution: 0,
      friction: 0.35,
      color,
    });
  });
}

function dominoSpeed(): WorldState {
  const rows = [
    { id: 'a', floor: 1.1, count: 9, h: 0.6, w: 0.06, gap: 0.2, mass: 0.3, color: SKY },
    { id: 'b', floor: -0.2, count: 5, h: 0.6, w: 0.06, gap: 0.4, mass: 0.3, color: PINK },
    { id: 'c', floor: -1.3, count: 9, h: 0.3, w: 0.03, gap: 0.2, mass: 0.075, color: GREEN },
  ];
  return world({
    bodies: rows.flatMap((r) => dominoRow(r.id, -1, r.floor, r.count, r.h, r.w, r.gap, r.mass, r.color, 2 * Math.sqrt(r.h))),
    walls: rows.map((r) => wall(`floor_${r.id}`, -1.6, r.floor, 1.8, r.floor, 0, 0.8)),
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function growingDominoes(): WorldState {
  const floor = -1.5;
  const bodies: RigidBody[] = [];
  let h = 0.15;
  let x = -2.3;
  for (let i = 0; i < 7; i++) {
    bodies.push(...dominoRow(`d${i}_`, x, floor, 1, h, h * 0.08, 1, 4 * h * h, hueInk(190 + i * 24)));
    const upright = bodies[i];
    if (i > 0) Object.assign(upright, { angle: 0, x, y: floor + h / 2 });
    x += h * 0.6;
    h *= 1.5;
  }
  return world({
    bodies,
    walls: [wall('floor', -2.7, floor, 2.7, floor, 0, 0.8)],
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}

function bowling(): WorldState {
  const pitch = 0.3;
  const lanes = [
    { id: 'a', y: 1.75, offset: 0, color: SKY },
    { id: 'b', y: 0.25, offset: 0.05, color: PINK },
    { id: 'c', y: -1.25, offset: 0.2, color: GREEN },
  ];
  const particles = lanes.flatMap((lane) => {
    const ball = pt(`${lane.id}_ball`, -2, lane.y + lane.offset, { vx: 5, mass: 6, radius: 14, color: lane.color });
    const pins = Array.from({ length: 4 }, (_, row) =>
      Array.from({ length: row + 1 }, (_, k) =>
        pt(`${lane.id}_pin${row}${k}`, 0.6 + row * pitch * 0.866, lane.y + (k - row / 2) * pitch, { mass: 1.5, radius: 8, color: AMBER })
      )
    ).flat();
    return [ball, ...pins];
  });
  return world({
    particles,
    walls: [
      ...[2.5, 1, -0.5, -2].map((y, i) => wall(`side${i}`, -2.4, y, 2.4, y, 0.2, 0)),
      wall('back', 2.4, -2, 2.4, 2.5, 0, 0),
    ],
    settings: { gravityEnabled: false, particleCollisionsEnabled: true, particleRestitution: 0.6, particleFriction: 0, airDrag: 1, maxTrailLength: 120 },
  });
}

function airHockey(): WorldState {
  const [hw, hh] = [2.4, 1.25];
  const y0 = 0.2;
  const mallet = (id: string, x: number, y: number, ampX: number, freq: number, color: string) =>
    body(id, disc(0.3), x, y, {
      motionType: 'kinematic',
      restitution: 0.9,
      friction: 0,
      mass: 5,
      color,
      kinematic: { vx: 0, vy: 0, omega: 0, ampX, ampY: 0, freq },
    });
  return world({
    bodies: [
      mallet('left', -1.7, y0, 0.3, 0.6, SKY),
      mallet('right', 1.7, y0, 0.3, 0.75, PINK),
      body('puck', disc(0.16), 0, y0 - 0.1, { vx: -1.8, vy: 0.35, mass: 0.2, restitution: 0.9, friction: 0, color: AMBER }),
    ],
    walls: [
      wall('b', -hw, y0 - hh, hw, y0 - hh, 0.9, 0),
      wall('t', -hw, y0 + hh, hw, y0 + hh, 0.9, 0),
      wall('l', -hw, y0 - hh, -hw, y0 + hh, 0.9, 0),
      wall('r', hw, y0 - hh, hw, y0 + hh, 0.9, 0),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 150 },
  });
}

function doubleBounce(): WorldState {
  const count = 13;
  const half = 1.5;
  const level = -0.6;
  const spacing = (2 * half) / (count - 1);
  const net = Array.from({ length: count }, (_, i) =>
    i === 0 || i === count - 1 ? pin(`n${i}`, -half + i * spacing, level) : pt(`n${i}`, -half + i * spacing, level, { mass: 0.05, radius: 6, color: SLATE })
  );
  const jumper = (id: string, x: number, height: number, color: string) =>
    body(id, disc(0.2), x, level + 0.24 + height, { mass: 1.5, restitution: 0, friction: 0, color });
  const left = jumper('left', -spacing, 0.7, SKY);
  const right = jumper('right', spacing, 1, PINK);
  // まっすぐ上へ跳ぶように、縦の直線に沿わせる
  const rail = (b: RigidBody): Slider => ({
    id: `rail_${b.id}`,
    targetId: b.id,
    targetLocal: CENTER,
    x: b.x,
    y: b.y,
    angle: Math.PI / 2,
    limitEnabled: false,
    minOffset: -3,
    maxOffset: 3,
    lockRotation: true,
    restAngle: 0,
  });
  return world({
    particles: net,
    springs: net.slice(1).map((p, i) => springBetween(net[i], p, 1500, 0, spacing * 0.8)),
    bodies: [left, right],
    sliders: [rail(left), rail(right)],
    settings: { particleRestitution: 0, particleFriction: 0, substeps: 40, maxTrailLength: 200 },
  });
}
