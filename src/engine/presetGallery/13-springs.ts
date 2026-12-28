import {
  AMBER,
  bareWorld,
  body,
  COLORS,
  definePresets,
  GREEN,
  hueInk,
  INKS,
  pin,
  PINK,
  pt,
  SKY,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, Spring, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: 'ばね・波',
  presets: [
    {
      id: 'spring-pendulum',
      name: 'バネ振り子',
      description: '伸縮するバネで吊るされた振り子。縦振動と回転運動が結合した軌道になります。',
      build: springPendulum,
    },
    {
      id: 'coupled-oscillators',
      name: '連成バネ振動',
      description: '両端を固定された3連バネ。エネルギーが質点間を行き来する様子を観察できます。',
      build: coupledOscillators,
    },
    {
      id: 'string-wave',
      name: '弦を伝わる波と反射',
      description: 'ばねでつないだ弦の上を山形の波が進みます。固定端で反射すると、山が谷にひっくり返ります。',
      build: stringWave,
    },
    {
      id: 'resonance',
      name: '共振 (揺れるのは1つだけ)',
      description: '5つのおもりを同じ力・同じ1Hzで揺らします。固有振動数が1Hzの中央だけが大きく揺れ始めます。',
      build: resonance,
    },
    {
      id: 'spring-flower',
      name: 'ばねが描く花模様',
      description: '無重力でばねにつながれて回る3つの玉。近づいたり離れたりしながら、花びらのような軌跡を重ねます。',
      build: springFlower,
    },
    {
      id: 'slinky-drop',
      name: 'スリンキー落下 (宙に浮く下端)',
      description: '吊るしたばねの上端を放すと、縮みが届くまで下端は空中に止まって見えます。右の玉は同時に放した比較用です (弱い重力)。',
      build: slinkyDrop,
    },
    {
      id: 'jelly',
      name: 'ぷるぷるゼリー (ソフトボディ)',
      description: '質点をばねの網でつないだやわらかい物体。坂を転げ落ちて変形し、弾みます。',
      build: jelly,
    },
    {
      id: 'trampoline',
      name: 'トランポリン',
      description: 'ばねの膜の上で、ボールと箱が弾みながら互いに影響し合います。',
      build: trampoline,
    },
    {
      id: 'wave-junction',
      name: '弦のつなぎ目で分かれる波',
      description: '左の軽い弦から、重さが4倍の右の弦へ山を送ります。つなぎ目で、高さの約3分の1が谷になって戻り、約3分の2が山のまま半分の速さで進みます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 118 },
      build: waveJunction,
    },
  ],
});

function springPendulum(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p0', label: '0', x: 0, y: 1.4, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 6, trail: [] },
      { id: 'p1', label: '1', x: 1.1, y: 1.1, vx: 0, vy: -0.5, mass: 1, isFixed: false, color: INKS.green, radius: 11, trail: [] },
    ],
    springs: [{ id: 's1', aId: 'p0', bId: 'p1', k: 35, damping: 0, restLength: 0.9 }],
    settings: { substeps: 16, maxTrailLength: 260 },
  });
}

function coupledOscillators(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p0', label: '0', x: -2.1, y: 0, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 6, trail: [] },
      { id: 'p1', label: '1', x: -0.3, y: 0.4, vx: 0, vy: 0, mass: 1, isFixed: false, color: INKS.blue, radius: 11, trail: [] },
      { id: 'p2', label: '2', x: 0.7, y: 0, vx: 0, vy: 0, mass: 1, isFixed: false, color: INKS.purple, radius: 11, trail: [] },
      { id: 'p3', label: '3', x: 2.1, y: 0, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 6, trail: [] },
    ],
    springs: [
      { id: 's1', aId: 'p0', bId: 'p1', k: 25, damping: 0, restLength: 1.2 },
      { id: 's2', aId: 'p1', bId: 'p2', k: 25, damping: 0, restLength: 1.2 },
      { id: 's3', aId: 'p2', bId: 'p3', k: 25, damping: 0, restLength: 1.2 },
    ],
    settings: { gravityEnabled: false, substeps: 16, maxTrailLength: 200 },
  });
}

function stringWave(): WorldState {
  const count = 27;
  const spacing = 4 / (count - 1);
  const mass = 0.05;
  const k = 60;
  const rest = 0.1;
  const speed = Math.sqrt((k * (spacing - rest) * spacing) / mass);
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  for (let i = 0; i < count; i++) {
    const x = -2 + i * spacing;
    if (i === 0 || i === count - 1) {
      particles.push(pin(`p${i}`, x, 0.2));
    } else {
      const u = (x + 1.2) / 0.26;
      const y = 0.45 * Math.exp(-u * u);
      particles.push(
        pt(`p${i}`, x, 0.2 + y, {
          mass,
          radius: 5,
          vy: (speed * 2 * u * y) / 0.26, // 右向きに進む波になる初速
          color: hueInk(190 + i * 5),
        })
      );
    }
    if (i > 0) springs.push(springBetween(particles[i - 1], particles[i], k, 0, rest));
  }
  return world({ particles, springs, settings: { gravityEnabled: false, maxTrailLength: 0 } });
}

function resonance(): WorldState {
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  const freqs = [0.7, 0.85, 1.0, 1.15, 1.3];
  const thrusters = freqs.map((f, i) => {
    const x = -1.6 + i * 0.8;
    const top = pin(`a${i}`, x, 1.7);
    const bob = pt(`p${i}`, x, 0.3, { color: COLORS[i], radius: 13 });
    particles.push(top, bob);
    springs.push(springBetween(top, bob, (2 * Math.PI * f) ** 2, 0.3));
    return {
      id: `th${i}`,
      targetKind: 'particle' as const,
      targetId: bob.id,
      localOffset: { x: 0, y: 0 },
      localAngle: Math.PI / 2,
      mode: 'oscillating' as const,
      force: 0,
      oscAmplitude: 1.5,
      oscFreq: 1.0,
      manualActive: false,
    };
  });
  return world({ particles, springs, thrusters, settings: { gravityEnabled: false, maxTrailLength: 50 } });
}

function springFlower(): WorldState {
  const center = pin('p0', 0, 0.25);
  const bobs = [
    pt('p1', 1.7, 0.25, { vy: 1.5, color: SKY, radius: 8 }),
    pt('p2', -0.85, 0.25 + 1.47, { vx: -1.5 * 0.866, vy: -0.75, color: PINK, radius: 8 }),
    pt('p3', -0.85, 0.25 - 1.47, { vx: 1.5 * 0.866, vy: -0.75, color: AMBER, radius: 8 }),
  ];
  return world({
    particles: [center, ...bobs],
    springs: bobs.map((b) => springBetween(center, b, 14, 0, 0.9)),
    settings: { gravityEnabled: false, maxTrailLength: 420 },
  });
}

function slinkyDrop(): WorldState {
  const count = 14;
  const g = 1.2;
  const mass = 0.1;
  const k = 6.8;
  const rest = 0.08;
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  let y = 2.1;
  for (let i = 0; i < count; i++) {
    // 吊り下げてつり合った長さ（自分より下の重さで伸びる）
    if (i > 0) y -= rest + ((count - i) * mass * g) / k;
    particles.push(pt(`p${i}`, -0.4, y, { mass, radius: 5, color: hueInk(190 + i * 11) }));
    if (i > 0) springs.push(springBetween(particles[i - 1], particles[i], k, 0.05, rest));
  }
  particles.push(pt('ball', 0.5, 2.1, { color: AMBER, radius: 10 }));
  return world({
    particles,
    springs,
    walls: [wall('w_floor', -2, -1.6, 2, -1.6, 0.2, 0.3)],
    settings: { gravityY: g, particleCollisionsEnabled: true, particleRestitution: 0.1, maxTrailLength: 0 },
  });
}

function jelly(): WorldState {
  const cols = 5;
  const rows = 4;
  const d = 0.22;
  const grid: Particle[][] = [];
  const springs: Spring[] = [];
  for (let r = 0; r < rows; r++) {
    grid.push([]);
    for (let c = 0; c < cols; c++) {
      grid[r].push(
        pt(`p${r}_${c}`, -1.75 + c * d, 1.1 + r * d, {
          mass: 0.1,
          radius: 6,
          color: hueInk(150 + r * 14 + c * 8),
        })
      );
    }
  }
  const link = (a: Particle, b: Particle) => springs.push(springBetween(a, b, 250, 0.8));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) link(grid[r][c], grid[r][c + 1]);
      if (r + 1 < rows) link(grid[r][c], grid[r + 1][c]);
      if (c + 1 < cols && r + 1 < rows) {
        link(grid[r][c], grid[r + 1][c + 1]);
        link(grid[r][c + 1], grid[r + 1][c]);
      }
    }
  }
  return world({
    particles: grid.flat(),
    springs,
    walls: [
      wall('w_ramp', -2.1, 0.4, -0.2, -0.5, 0.3, 0.02, GREEN),
      wall('w_floor', -2.1, -1.2, 2.1, -1.2, 0.5, 0.1),
      wall('w_l', -2.1, -1.2, -2.1, 2.2, 0.5),
      wall('w_r', 2.1, -1.2, 2.1, 0.8, 0.5),
    ],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0.2, maxTrailLength: 0 },
  });
}

function trampoline(): WorldState {
  const count = 15;
  const spacing = 3.6 / (count - 1);
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  for (let i = 0; i < count; i++) {
    const x = -1.8 + i * spacing;
    particles.push(
      i === 0 || i === count - 1
        ? pin(`p${i}`, x, -0.3)
        : pt(`p${i}`, x, -0.3, { mass: 0.15, radius: 7, color: SKY })
    );
    if (i > 0) springs.push(springBetween(particles[i - 1], particles[i], 900, 0.3, spacing * 0.85));
  }
  return world({
    particles,
    springs,
    bodies: [
      body('b_ball', { kind: 'circle', radius: 0.24 }, -0.45, 1.3, { mass: 1.5, color: AMBER, friction: 0.2 }),
      body('b_box', { kind: 'rect', width: 0.42, height: 0.42 }, 0.5, 1.9, {
        mass: 1.2,
        angle: 0.3,
        color: PINK,
        friction: 0.2,
      }),
    ],
    settings: { particleRestitution: 0.2, maxTrailLength: 60 },
  });
}

/** 線密度だけが違う 2 本の弦をつなぐ。張力は同じなので、速さは 1/√(線密度) に比例する。自然長 0 のばねなら、振れが大きくても重ね合わせが成り立つ */
function waveJunction(): WorldState {
  const count = 81;
  const spacing = 5 / (count - 1);
  const junction = 44;
  const k = 30;
  const lightMass = 0.02;
  const speed = spacing * Math.sqrt(k / lightMass);
  const width = 0.3;
  const particles = Array.from({ length: count }, (_, i) => {
    const x = -2.5 + i * spacing;
    if (i === 0 || i === count - 1) return pin(`p${i}`, x, 0);
    const u = (x + 1.5) / width;
    const y = 0.4 * Math.exp(-u * u);
    const isLight = i < junction;
    return pt(`p${i}`, x, y, {
      mass: isLight ? lightMass : 4 * lightMass,
      radius: isLight ? 3 : 6,
      color: isLight ? SKY : AMBER,
      vy: (speed * 2 * u * y) / width, // 右向きに進む波になる初速
    });
  });
  return world({
    particles,
    springs: particles.slice(1).map((p, i) => springBetween(particles[i], p, k, 0, 0)),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}
