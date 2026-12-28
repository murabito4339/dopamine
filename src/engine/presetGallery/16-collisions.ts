import {
  AMBER,
  bareWorld,
  body,
  boxWalls,
  COLORS,
  definePresets,
  INKS,
  PALE,
  PINK,
  pt,
  PX,
  rampCurve,
  seededRandom,
  SKY,
  SLATE,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { Particle, Rod, Vec2, WallLine, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '衝突・たくさんの玉',
  presets: [
    {
      id: 'rotating-wall',
      name: '回転する壁 & 振動する床',
      description: '指定角速度で回るプロペラ壁と上下振動する床に弾かれる玉・剛体のカオス運動です。',
      build: rotatingWall,
    },
    {
      id: 'newtons-cradle',
      name: 'ニュートンのゆりかご',
      description: '質点同士の完全弾性衝突により、運動量とエネルギーが反対端の玉へ伝わります。',
      build: newtonsCradle,
    },
    {
      id: 'rope-and-ramp',
      name: '紐とスロープの衝突',
      description: 'たるむ紐で吊るされた振り子と、反発する台への衝突実験です。',
      build: ropeAndRamp,
    },
    {
      id: 'galilean-cannon',
      name: 'すっとびボール (ガリレオの大砲)',
      description: '玉を重ねて落とすと、一番上の玉が落とした高さの何倍も跳ね上がります。1段・2段・3段で比べられます。',
      build: galileanCannon,
    },
    {
      id: 'billiards',
      name: 'ビリヤードのブレイクショット',
      description: '三角形に並んだ15個の玉へ手玉を撃ち込みます。1つの運動量が全体へ散らばっていきます (真上から見た図)。',
      build: billiards,
    },
    {
      id: 'brownian',
      name: 'ブラウン運動',
      description: '飛び回る小さな粒子にぶつかられて、大きな粒子がふらふらと動きます。原子の存在を示した有名な現象です。',
      build: brownian,
    },
    {
      id: 'galton-board',
      name: 'ゴルトンボード (確率の山)',
      description: '釘に当たるたびに左右へ分かれて落ちる30個の玉。中央付近が高い、釣り鐘形の分布に近づきます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 125 },
      build: galtonBoard,
    },
    {
      id: 'bingo-machine',
      name: 'ビンゴマシン',
      description: '丸いドラムの中で、回転する羽根が18個の玉を押し上げます。勢いのついた玉は遠心力で壁に張りつき、頂上でも落ちません。',
      build: bingoMachine,
    },
  ],
});

function rotatingWall(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p1', label: '1', x: -0.9, y: 1.3, vx: 0.4, vy: 0, mass: 1, isFixed: false, color: INKS.blue, radius: 10, trail: [] },
      { id: 'p2', label: '2', x: 0.8, y: 1.5, vx: -0.5, vy: 0, mass: 1, isFixed: false, color: INKS.magenta, radius: 10, trail: [] },
      { id: 'p3', label: '3', x: 0.0, y: 1.7, vx: 0.1, vy: 0, mass: 1, isFixed: false, color: INKS.green, radius: 10, trail: [] },
      { id: 'p4', label: '4', x: -0.4, y: 1.1, vx: 0.2, vy: 0, mass: 1, isFixed: false, color: INKS.ochre, radius: 10, trail: [] },
    ],
    bodies: [
      {
        id: 'b_spinner',
        label: '1',
        shape: { kind: 'rect', width: 2.4, height: 0.14 },
        motionType: 'kinematic',
        x: 0,
        y: 0.35,
        angle: 0.2,
        vx: 0,
        vy: 0,
        omega: 2.1,
        mass: 10,
        restitution: 0.85,
        friction: 0.05,
        color: INKS.purple,
        kinematic: { vx: 0, vy: 0, omega: 2.1, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_vib_floor',
        label: '2',
        shape: { kind: 'rect', width: 4.4, height: 0.2 },
        motionType: 'kinematic',
        x: 0,
        y: -1.1,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 10,
        restitution: 0.85,
        friction: 0.05,
        color: INKS.blue,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0.18, freq: 1.3 },
        trail: [],
      },
      {
        id: 'b_left',
        label: '3',
        shape: { kind: 'rect', width: 0.2, height: 3.4 },
        motionType: 'static',
        x: -2.1,
        y: 0.4,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0.8,
        friction: 0.05,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_right',
        label: '4',
        shape: { kind: 'rect', width: 0.2, height: 3.4 },
        motionType: 'static',
        x: 2.1,
        y: 0.4,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0.8,
        friction: 0.05,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_top',
        label: '5',
        shape: { kind: 'rect', width: 4.4, height: 0.2 },
        motionType: 'static',
        x: 0,
        y: 2.2,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0.8,
        friction: 0.05,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
    ],
    settings: {
      particleCollisionsEnabled: true,
      particleRestitution: 0.9,
      maxTrailLength: 140,
    },
  });
}

function createNewtonsCradle(): { particles: Particle[]; rods: Rod[] } {
  const particles: Particle[] = [];
  const rods: Rod[] = [];
  const count = 5;
  const radiusPx = 13;
  const spacing = 0.201;
  const len = 1.35;
  const topY = 1.35;

  for (let i = 0; i < count; i++) {
    const anchorX = (i - (count - 1) / 2) * spacing;
    const anchorId = `a${i}`;
    const bobId = `p${i}`;

    particles.push({
      id: anchorId,
      label: `A${i + 1}`,
      x: anchorX,
      y: topY,
      vx: 0,
      vy: 0,
      mass: 1,
      isFixed: true,
      color: INKS.slate,
      radius: 5,
      trail: [],
    });

    let bobX = anchorX;
    let bobY = topY - len;
    if (i === 0) {
      const theta = (42 * Math.PI) / 180;
      bobX = anchorX - len * Math.sin(theta);
      bobY = topY - len * Math.cos(theta);
    }

    particles.push({
      id: bobId,
      label: `${i + 1}`,
      x: bobX,
      y: bobY,
      vx: 0,
      vy: 0,
      mass: 1,
      isFixed: false,
      color: i === 0 ? INKS.blue : i === count - 1 ? INKS.magenta : INKS.silver,
      radius: radiusPx,
      trail: [],
    });

    rods.push({ id: `r${i}`, aId: anchorId, bId: bobId, length: len });
  }

  return { particles, rods };
}

function newtonsCradle(): WorldState {
  const { particles, rods } = createNewtonsCradle();
  return bareWorld({
    particles,
    rods,
    settings: {
      particleCollisionsEnabled: true,
      particleRestitution: 1.0,
      particleFriction: 0,
      substeps: 24,
      maxTrailLength: 120,
    },
  });
}

function ropeAndRamp(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p0', label: '0', x: -0.7, y: 1.5, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 6, trail: [] },
      { id: 'p1', label: '1', x: -0.1, y: 1.5, vx: 0, vy: 1.2, mass: 1, isFixed: false, color: INKS.ochre, radius: 10, trail: [] },
      { id: 'p2', label: '2', x: 0.8, y: 1.4, vx: -0.3, vy: 0, mass: 1, isFixed: false, color: INKS.green, radius: 10, trail: [] },
    ],
    ropes: [{ id: 'rp1', aId: 'p0', bId: 'p1', length: 1.25 }],
    walls: [
      { id: 'w1', x1: -2.0, y1: -0.7, x2: 2.0, y2: -0.7, restitution: 0.75, friction: 0.05, color: INKS.slate },
      { id: 'w2', x1: 0.1, y1: 0.7, x2: 1.6, y2: 0.1, restitution: 0.6, friction: 0.02, color: INKS.green },
    ],
  });
}

function galileanCannon(): WorldState {
  const floorY = -1.3;
  const drop = 0.25;
  const specs = [
    { radius: 24, mass: 3, color: SKY },
    { radius: 16, mass: 1, color: PINK },
    { radius: 9, mass: 0.5, color: AMBER },
  ];
  const particles: Particle[] = [];
  [1, 2, 3].forEach((n, col) => {
    let y = floorY + drop;
    for (let i = 0; i < n; i++) {
      const r = specs[i].radius * PX;
      y += r;
      particles.push(pt(`p${col}_${i}`, -1.2 + col * 1.2, y, specs[i]));
      y += r + 0.012;
    }
  });
  return world({
    particles,
    walls: [wall('w_floor', -2.2, floorY, 2.2, floorY, 1, 0)],
    settings: {
      particleCollisionsEnabled: true,
      particleRestitution: 1,
      particleFriction: 0,
      substeps: 24,
      maxTrailLength: 60,
    },
  });
}

function billiards(): WorldState {
  const gap = 0.158;
  const particles = [pt('cue', -1.4, 0.262, { vx: 7.5, color: INKS.charcoal })];
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row <= col; row++) {
      particles.push(
        pt(`b${col}_${row}`, 0.5 + col * gap * 0.8661, 0.25 + (row - col / 2) * gap, {
          color: COLORS[(col * 2 + row) % COLORS.length],
        })
      );
    }
  }
  return world({
    particles,
    walls: boxWalls(2.1, -0.95, 1.45, 0.85),
    settings: {
      gravityEnabled: false,
      airDrag: 0.3,
      particleCollisionsEnabled: true,
      particleRestitution: 0.97,
      particleFriction: 0,
      maxTrailLength: 45,
    },
  });
}

function brownian(): WorldState {
  const rand = seededRandom(7);
  const particles = [pt('big', 0, 0.25, { mass: 4, radius: 38, color: AMBER })];
  for (let i = 0; i < 28; i++) {
    const ring = 0.75 + 0.35 * (i % 3);
    const a = (i / 28) * 2 * Math.PI;
    const dir = rand() * 2 * Math.PI;
    particles.push(
      pt(`p${i}`, ring * Math.cos(a), 0.25 + ring * Math.sin(a), {
        vx: 3.5 * Math.cos(dir),
        vy: 3.5 * Math.sin(dir),
        mass: 0.25,
        radius: 5,
        color: SKY,
      })
    );
  }
  return world({
    particles,
    walls: boxWalls(1.9, -1.2, 1.7, 1),
    settings: {
      gravityEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 1,
      particleFriction: 0,
      maxTrailLength: 60,
    },
  });
}

function galtonBoard(): WorldState {
  const rand = seededRandom(20);
  const pitch = 0.24;
  const floorY = -1.9;
  const hw = pitch * 6.5;
  const walls: WallLine[] = [
    wall('w_floor', -hw, floorY, hw, floorY, 0, 0.5),
    wall('w_l', -hw, floorY, -hw, 2, 0.2, 0),
    wall('w_r', hw, floorY, hw, 2, 0.2, 0),
  ];
  // 釘: 1 段ごとに半ピッチずらす
  for (let row = 0; row < 8; row++) {
    const y = 1.6 - row * 0.21;
    for (let k = -6; k <= 6; k++) {
      const x = k * pitch + (row % 2) * (pitch / 2);
      if (Math.abs(x) < 1.5) walls.push(wall(`pin_${row}_${k}`, x - 0.008, y, x + 0.008, y, 0.5, 0, PALE));
    }
  }
  // 受け皿の仕切り
  for (let k = -6; k < 6; k++) {
    const x = (k + 0.5) * pitch;
    walls.push(wall(`bin_${k}`, x, floorY, x, -0.25, 0, 0));
  }
  const particles = Array.from({ length: 30 }, (_, i) =>
    pt(`p${i}`, (rand() - 0.5) * 0.06, 2 + i * 0.55, {
      radius: 11,
      mass: 0.2,
      color: COLORS[i % COLORS.length],
    })
  );
  return world({
    particles,
    walls,
    settings: {
      airDrag: 0.4,
      particleCollisionsEnabled: true,
      particleRestitution: 0.1,
      maxTrailLength: 12,
    },
  });
}

function bingoMachine(): WorldState {
  const R = 1.35;
  const cy = 0.3;
  const points: Vec2[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * 2 * Math.PI;
    points.push({ x: R * Math.cos(a), y: cy + R * Math.sin(a) });
  }
  const blade = (id: string, angle: number) =>
    body(id, { kind: 'rect', width: 2.36, height: 0.08 }, 0, cy, {
      motionType: 'kinematic',
      angle,
      color: VIOLET,
      restitution: 0.4,
      kinematic: { vx: 0, vy: 0, omega: 5, ampX: 0, ampY: 0, freq: 1 },
    });
  const particles = Array.from({ length: 18 }, (_, i) => {
    const a = ((i + 0.5) / 18) * 2 * Math.PI;
    return pt(`p${i}`, 1.12 * Math.cos(a), cy + 1.12 * Math.sin(a), {
      radius: 14,
      mass: 0.3,
      color: COLORS[i % COLORS.length],
    });
  });
  return world({
    particles,
    bodies: [blade('b_1', 0), blade('b_2', Math.PI / 2)],
    curves: [rampCurve('c_drum', points, 0.6, SLATE)],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0.6, maxTrailLength: 16 },
  });
}
