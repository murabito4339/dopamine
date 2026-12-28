import {
  AMBER,
  bareWorld,
  body,
  CENTER,
  COLORS,
  definePresets,
  DEG,
  G0,
  hueInk,
  INKS,
  pin,
  PINK,
  pt,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  world,
} from '../presetKit';
import type { Rod, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '振り子・カオス',
  presets: [
    {
      id: 'double-pendulum',
      name: '二重振り子 (カオス)',
      description: '2本の剛体棒で連結された振り子。初期値に敏感な美しいカオス軌道を描きます。',
      build: doublePendulum,
    },
    {
      id: 'pendulum-wave',
      name: 'ペンデュラムウェーブ (13連振り子)',
      description: '長さが少しずつ違う13個の振り子。そろった動きがほどけて波やらせん模様になり、約40秒でまた全員がそろいます。',
      build: pendulumWave,
    },
    {
      id: 'chaos-fan',
      name: 'バタフライ効果 (6つの二重振り子)',
      description: '初期角度が0.002radずつ違うだけの6つの二重振り子。最初はぴったり重なっていますが、やがて全く別の動きになります。',
      build: chaosFan,
    },
    {
      id: 'triple-pendulum',
      name: '三重振り子',
      description: '二重振り子よりさらに激しいカオス。先端の軌跡は二度と同じ形になりません。',
      build: triplePendulum,
    },
    {
      id: 'swinging-atwood',
      name: '揺れるアトウッドの滑車',
      description: '滑車の片側だけを揺らすと、重い側のおもりが遠心力で引き上げられ、軽い側が複雑な模様を描き続けます。',
      build: swingingAtwood,
    },
    {
      id: 'kapitza',
      name: 'カピッツァの逆立ち振り子',
      description: '支点を高速で上下に振動させると、棒は逆立ちしたまま安定します (左)。振動しない棒は倒れてしまいます (右)。',
      build: kapitza,
    },
    {
      id: 'beat-pendulums',
      name: '共鳴する2つの振り子 (うなり)',
      description: '弱いばねでつないだ2つの振り子。片方の揺れがもう片方へ完全に移り、また戻ってきます。',
      build: beatPendulums,
    },
    {
      id: 'whip-rope',
      name: 'しなるロープ (16連結)',
      description: '水平に伸ばしたロープを放すと、エネルギーが先端に集まり、ムチのように加速します。',
      build: whipRope,
    },
    {
      id: 'parametric-swing',
      name: 'ブランコのこぎ方 (2倍の振動数で育つ揺れ)',
      description: '支点を上下に揺らします。左は振り子の固有振動数の2倍、右は1.5倍です。左だけ、始めのわずかな揺れがどんどん大きくなります。1往復に2回、体を上げ下げするブランコのこぎ方と同じ仕組みです。',
      camera: { x: 0, y: 0.25, pixelsPerMeter: 110 },
      build: parametricSwing,
    },
  ],
});

function doublePendulum(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p0', label: '0', x: 0, y: 1.2, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 6, trail: [] },
      { id: 'p1', label: '1', x: 1.0, y: 1.2, vx: 0, vy: 0, mass: 1, isFixed: false, color: INKS.blue, radius: 10, trail: [] },
      { id: 'p2', label: '2', x: 2.0, y: 1.35, vx: 0, vy: 0, mass: 1, isFixed: false, color: INKS.magenta, radius: 10, trail: [] },
    ],
    rods: [
      { id: 'r1', aId: 'p0', bId: 'p1', length: 1.0 },
      { id: 'r2', aId: 'p1', bId: 'p2', length: Math.hypot(1.0, 0.15) },
    ],
    settings: { maxTrailLength: 240 },
  });
}

function pendulumWave(): WorldState {
  const pivot = pin('p0', 0, 1.55);
  const particles = [pivot];
  const rods: Rod[] = [];
  const count = 13;
  const cycle = 40; // この秒数で全員がちょうど整数回振れる
  const theta = (25 * Math.PI) / 180;
  for (let i = 0; i < count; i++) {
    const period = cycle / (18 + i);
    const len = G0 * (period / (2 * Math.PI)) ** 2 * 1.75;
    const bob = pt(`p${i + 1}`, pivot.x + len * Math.sin(theta), pivot.y - len * Math.cos(theta), {
      color: hueInk(190 + i * 13),
      radius: 7,
    });
    particles.push(bob);
    rods.push(rodBetween(pivot, bob));
  }
  return world({ particles, rods, settings: { gravityY: G0 * 1.75, maxTrailLength: 14 } });
}

function chaosFan(): WorldState {
  const pivot = pin('p0', 0, 0.9);
  const particles = [pivot];
  const rods: Rod[] = [];
  for (let i = 0; i < 6; i++) {
    const a1 = 2.1 + i * 0.002;
    const a2 = 2.5;
    const p1 = pt(`a${i}`, pivot.x + 0.95 * Math.sin(a1), pivot.y - 0.95 * Math.cos(a1), {
      color: COLORS[i],
      radius: 6,
    });
    const p2 = pt(`b${i}`, p1.x + 0.95 * Math.sin(a2), p1.y - 0.95 * Math.cos(a2), {
      color: COLORS[i],
      radius: 9,
    });
    particles.push(p1, p2);
    rods.push(rodBetween(pivot, p1), rodBetween(p1, p2));
  }
  return world({ particles, rods, settings: { substeps: 40, maxTrailLength: 70 } });
}

function triplePendulum(): WorldState {
  const particles = [
    pin('p0', 0, 0.9),
    pt('p1', 0.7, 1.0, { color: SKY }),
    pt('p2', 1.35, 1.25, { color: AMBER }),
    pt('p3', 1.95, 1.6, { color: PINK }),
  ];
  const rods = [0, 1, 2].map((i) => rodBetween(particles[i], particles[i + 1]));
  return world({ particles, rods, settings: { substeps: 24, maxTrailLength: 260 } });
}

function swingingAtwood(): WorldState {
  return world({
    particles: [
      pin('p0', 0, 1.1),
      pt('p1', 1.1, 1.1, { color: SKY, mass: 1 }),
      pt('p2', 0, 0.0, { color: AMBER, mass: 2, radius: 15 }),
    ],
    pulleys: [{ id: 'pl', pulleyId: 'p0', aId: 'p1', bId: 'p2', length: 2.2 }],
    settings: { substeps: 240, maxTrailLength: 500 },
  });
}

function kapitza(): WorldState {
  const gap = 0.08;
  const len = 0.8;
  const arm = gap + len / 2;
  const make = (key: string, px: number, tilt: number, shaken: boolean, color: string) => ({
    pivot: body(`b_piv_${key}`, { kind: 'circle', radius: 0.05 }, px, -0.4, {
      motionType: shaken ? 'kinematic' : 'static',
      color: SLATE,
      kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: shaken ? 0.07 : 0, freq: 16 },
    }),
    rod: body(
      `b_rod_${key}`,
      { kind: 'rect', width: 0.08, height: len },
      px - arm * Math.sin(tilt),
      -0.4 + arm * Math.cos(tilt),
      { angle: tilt, color, friction: 0 }
    ),
    hinge: {
      id: `h_${key}`,
      bodyAId: `b_rod_${key}`,
      bodyBId: `b_piv_${key}`,
      localAnchorA: { x: 0, y: -arm },
      localAnchorB: { x: 0, y: 0 },
      motorEnabled: false,
      motorSpeed: 0,
      maxMotorTorque: 0,
      springEnabled: false,
      springK: 0,
      springDamping: 0,
      restAngle: 0,
    },
  });
  const a = make('a', -1.0, 0.3, true, SKY);
  const b = make('b', 1.0, -0.3, false, PINK);
  return world({
    bodies: [a.pivot, a.rod, b.pivot, b.rod],
    hinges: [a.hinge, b.hinge],
    settings: { substeps: 32, airDrag: 0.6, maxTrailLength: 60 },
  });
}

function beatPendulums(): WorldState {
  const len = 1.6;
  const theta = 0.42;
  const a0 = pin('a0', -0.6, 1.5);
  const b0 = pin('b0', 0.6, 1.5);
  const a = pt('a1', a0.x - len * Math.sin(theta), a0.y - len * Math.cos(theta), { radius: 14 });
  const b = pt('b1', b0.x, b0.y - len, { color: PINK, radius: 14 });
  return world({
    particles: [a0, b0, a, b],
    rods: [rodBetween(a0, a), rodBetween(b0, b)],
    springs: [springBetween(a, b, 1.4, 0, 1.2)],
    settings: { maxTrailLength: 40 },
  });
}

function whipRope(): WorldState {
  const particles = [pin('p0', 0, 1.5)];
  const rods: Rod[] = [];
  for (let i = 1; i <= 16; i++) {
    const p = pt(`p${i}`, i * 0.13, 1.5, {
      mass: 0.2,
      radius: i === 16 ? 8 : 4,
      color: hueInk(190 + i * 9),
    });
    particles.push(p);
    rods.push(rodBetween(particles[i - 1], p));
  }
  return world({ particles, rods, settings: { airDrag: 0.01, maxTrailLength: 30 } });
}

function parametricSwing(): WorldState {
  const length = 1;
  const natural = Math.sqrt(G0 / length) / (2 * Math.PI);
  const start = 3 * DEG;
  // 揺れが育つほうの位相で始める
  const startSpeed = -start * Math.sqrt(G0 * length);
  const swings = [2, 1.5].map((ratio, i) => {
    const x = i === 0 ? -1.15 : 1.15;
    return {
      pivot: body(`b_pivot${i}`, { kind: 'circle', radius: 0.05 }, x, 0.9, {
        motionType: 'kinematic',
        color: SLATE,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0.08, freq: ratio * natural },
      }),
      bob: pt(`bob${i}`, x + length * Math.sin(start), 0.9 - length * Math.cos(start), {
        vx: startSpeed,
        color: i === 0 ? SKY : PINK,
        radius: 12,
      }),
    };
  });
  return world({
    bodies: swings.map((s) => s.pivot),
    particles: swings.map((s) => s.bob),
    rods: swings.map((s, i) => ({
      id: `r_swing${i}`,
      aId: s.pivot.id,
      aLocal: CENTER,
      bId: s.bob.id,
      length,
    })),
    settings: { airDrag: 0.08, maxTrailLength: 90 },
  });
}
