import {
  AMBER,
  body,
  COLORS,
  definePresets,
  GREEN,
  hueInk,
  PALE,
  PINK,
  pt,
  rampCurve,
  seededRandom,
  SKY,
  SLATE,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { Particle, Vec2, WallLine, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '粒とたくさんの玉',
  presets: [
    {
      id: 'grain-hourglass',
      name: '砂時計',
      description:
        '右の砂時計には、左の 2 倍の数の粒が入っています。粒の落ちる速さは残りの量が減ってもほぼ変わらないので、右は左の約 2 倍の時間で落ちきります。水のように、深いほど速く出ることはありません。',
      build: hourglass,
    },
    {
      id: 'grain-pachinko',
      name: 'パチンコ台',
      description:
        '10 個の玉を、同じ所から、速さをわずか 0.01 m/s ずつ変えて打ち出します。始めはほとんど重なって進みますが、釘に当たるたびに違いが広がり、別々の受け皿へ落ちます。玉どうしはぶつかりません。',
      build: pachinko,
    },
    {
      id: 'grain-round-pillar',
      name: '丸い柱ではね返る玉のカオス',
      description:
        '両方の箱で、7 個の玉が 0.001 m ずつずれた所から同じ速度で出ます。左の空の箱ではいつまでも一緒に動きますが、右の箱では丸い柱に当たるたびにずれが何倍にも広がり、ばらばらになります。',
      build: pillar,
    },
    {
      id: 'grain-cooling',
      name: 'ぶつかるたびに冷える粒',
      description:
        '無重力の箱の中を飛び回る粒です。反発係数が 0.6 なので、ぶつかるたびに動きのエネルギーを失い、だんだん遅くなります。そろって動く粒が集まり、すき間とかたまりができていきます。',
      build: cooling,
    },
    {
      id: 'grain-chute-flow',
      name: '斜面を下る粒の流れ',
      description:
        '始めは、層ごとに色を分けて積んであります。仕切りが外れると、いちばん下のピンクの粒は斜面との摩擦で遅れ、上の層の粒ほど速く流れて前へ出ます。',
      build: chute,
    },
    {
      id: 'grain-jam',
      name: '玉の合流と詰まり',
      description:
        '左の出口は玉の直径の 5 倍、右の出口は 1.8 倍の広さです。左の玉は流れ出ますが、右は玉がアーチを組んで支え合い、玉が残っているのに流れが止まります。',
      build: jam,
    },
  ],
});

/** 六角形の並びで、下から順に粒を積む。inside が偽の所は飛ばす */
function pack(
  count: number,
  left: number,
  right: number,
  bottom: number,
  gap: number,
  inside: (x: number, y: number) => boolean = () => true
): Vec2[] {
  const spots: Vec2[] = [];
  for (let row = 0; spots.length < count && row < 200; row++) {
    const y = bottom + row * gap * 0.87;
    for (let x = left + (row % 2) * (gap / 2); x <= right + 1e-9 && spots.length < count; x += gap) {
      if (inside(x, y)) spots.push({ x, y });
    }
  }
  return spots;
}

/** 45° のじょうご。x は真ん中、gap は出口の広さ */
function funnel(id: string, x: number, y: number, gap: number, half: number, top: number, friction: number): WallLine[] {
  const rise = half - gap / 2;
  return [
    wall(`${id}_l`, x - half, y + rise, x - gap / 2, y, 0, friction),
    wall(`${id}_r`, x + gap / 2, y, x + half, y + rise, 0, friction),
    wall(`${id}_sl`, x - half, y + rise, x - half, top, 0, 0),
    wall(`${id}_sr`, x + half, y + rise, x + half, top, 0, 0),
  ];
}

function hourglass(): WorldState {
  const radius = 6;
  const r = radius / 130;
  const half = 0.6;
  const neck = 0.32;
  const glass = (id: string, x: number, count: number, colors: [string, string]) => {
    const spots = pack(count, x - half + r * 1.1, x + half - r * 1.1, r * 1.5, r * 2.06, (px, py) => Math.abs(px - x) < neck / 2 + py - r * 1.5);
    return {
      walls: [
        ...funnel(id, x, 0, neck, half, 1.7, 0.2),
        wall(`${id}_bl`, x - half, -1.8, x - half, -0.45, 0, 0),
        wall(`${id}_br`, x + half, -1.8, x + half, -0.45, 0, 0),
        wall(`${id}_cl`, x - half, -0.45, x - neck / 2, 0, 0, 0.2),
        wall(`${id}_cr`, x + half, -0.45, x + neck / 2, 0, 0, 0.2),
        wall(`${id}_b`, x - half, -1.8, x + half, -1.8, 0, 0.6),
      ],
      grains: spots.map((s, i) => pt(`${id}${i}`, s.x, s.y, { radius, mass: 0.05, color: colors[Math.floor(i / 10) % 2] })),
    };
  };
  const few = glass('a', -1, 30, [SKY, GREEN]);
  const many = glass('b', 1, 60, [PINK, AMBER]);
  return world({
    particles: [...few.grains, ...many.grains],
    walls: [...few.walls, ...many.walls],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0.1, particleFriction: 0.2, substeps: 20, maxTrailLength: 0 },
  });
}

function pachinko(): WorldState {
  const R = 1.5;
  const center = { x: 0, y: 0.7 };
  const floor = -1.85;
  const lane = -1.24;
  const dome: Vec2[] = Array.from({ length: 81 }, (_, i) => {
    const a = Math.PI * (1 - i / 80);
    return { x: center.x + R * Math.cos(a), y: center.y + R * Math.sin(a) };
  });
  const walls = [
    wall('left', -R, floor, -R, center.y, 0, 0),
    wall('right', R, floor, R, center.y, 0.4, 0),
    wall('lane', lane, floor, lane, 0.75, 0.4, 0),
    wall('floor', -R, floor, R, floor, 0, 0.8),
  ];
  for (let row = 0; row < 7; row++) {
    const y = 1.0 - row * 0.28;
    for (let k = -5; k <= 5; k++) {
      const x = 0.13 + k * 0.27 + (row % 2) * 0.135;
      if (x > lane + 0.16 && x < R - 0.12) walls.push(wall(`nail_${row}_${k}`, x - 0.008, y, x + 0.008, y, 0.6, 0, PALE));
    }
  }
  const pockets = 6;
  for (let k = 1; k < pockets; k++) {
    const x = lane + ((R - lane) * k) / pockets;
    walls.push(wall(`pocket_${k}`, x, floor, x, floor + 0.6, 0, 0));
  }
  return world({
    particles: Array.from({ length: 10 }, (_, i) =>
      pt(`ball${i}`, -R + 0.085, floor + 0.09, { vy: 8.9 + 0.01 * i, radius: 9, mass: 0.1, color: hueInk(200 + i * 16) })
    ),
    walls,
    curves: [rampCurve('dome', dome, 0.2, SLATE)],
    settings: { particleRestitution: 0.5, particleFriction: 0, maxTrailLength: 60 },
  });
}

function pillar(): WorldState {
  const half = 1.1;
  const box = (id: string, x: number): WallLine[] => [
    wall(`${id}_b`, x - half, -half, x + half, -half, 1, 0),
    wall(`${id}_t`, x - half, half, x + half, half, 1, 0),
    wall(`${id}_l`, x - half, -half, x - half, half, 1, 0),
    wall(`${id}_r`, x + half, -half, x + half, half, 1, 0),
  ];
  const group = (id: string, x: number): Particle[] =>
    Array.from({ length: 7 }, (_, i) =>
      pt(`${id}${i}`, x - 0.85, -0.7 + 0.001 * i, { vx: 1.3, vy: 0.62, radius: 6, mass: 0.1, color: COLORS[i % COLORS.length] })
    );
  return world({
    particles: [...group('a', -1.3), ...group('b', 1.3)],
    bodies: [
      body('pillar', { kind: 'circle', radius: 0.4 }, 1.3, 0, { motionType: 'static', restitution: 1, friction: 0, color: VIOLET }),
    ],
    walls: [...box('wa', -1.3), ...box('wb', 1.3)],
    settings: { gravityEnabled: false, particleRestitution: 1, particleFriction: 0, maxTrailLength: 90 },
  });
}

function cooling(): WorldState {
  const rand = seededRandom(11);
  const [hw, bottom, top] = [2.2, -1.5, 2];
  const [cols, rows] = [14, 10];
  const particles: Particle[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const dir = rand() * 2 * Math.PI;
    const speed = 1.5 + rand() * 1.5;
    particles.push(
      pt(`g${i}`, -hw + ((i % cols) + 0.5) * ((2 * hw) / cols), bottom + (Math.floor(i / cols) + 0.5) * ((top - bottom) / rows), {
        vx: speed * Math.cos(dir),
        vy: speed * Math.sin(dir),
        radius: 8,
        mass: 0.1,
        color: SKY,
      })
    );
  }
  return world({
    particles,
    walls: [
      wall('b', -hw, bottom, hw, bottom, 1, 0),
      wall('t', -hw, top, hw, top, 1, 0),
      wall('l', -hw, bottom, -hw, top, 1, 0),
      wall('r', hw, bottom, hw, top, 1, 0),
    ],
    settings: { gravityEnabled: false, particleCollisionsEnabled: true, particleRestitution: 0.6, particleFriction: 0, maxTrailLength: 12 },
  });
}

function chute(): WorldState {
  const radius = 6;
  const r = radius / 130;
  const angle = (-36 * Math.PI) / 180;
  const along = { x: Math.cos(angle), y: Math.sin(angle) };
  const up = { x: -along.y, y: along.x };
  const origin = { x: -2.6, y: 1.7 };
  const at = (s: number, h: number): Vec2 => ({ x: origin.x + along.x * s + up.x * h, y: origin.y + along.y * s + up.y * h });
  const line = (id: string, a: Vec2, b: Vec2, friction: number, color?: string) => wall(id, a.x, a.y, b.x, b.y, 0, friction, color);
  const colors = [PINK, AMBER, GREEN, SKY, VIOLET];
  const particles: Particle[] = [];
  for (let row = 0; row < colors.length; row++) {
    for (let k = 0; k < 15; k++) {
      const p = at(0.06 + r + (k + (row % 2) / 2) * r * 2.04, r * 1.02 + row * r * 1.78);
      particles.push(pt(`g${row}_${k}`, p.x, p.y, { radius, mass: 0.05, color: colors[row] }));
    }
  }
  const end = at(5.2, 0);
  return world({
    particles,
    walls: [
      line('slope', at(0, 0), end, 0.55),
      line('back', at(0, 0), at(0, 0.9), 0),
      line('gate', at(1.56, 0), at(1.56, 0.9), 0, PALE),
      wall('tray', end.x, end.y, 2.65, end.y, 0, 0.7),
      wall('stop', 2.65, end.y, 2.65, end.y + 0.8, 0, 0),
    ],
    events: [
      { id: 'open', trigger: { kind: 'time', time: 0.6 }, action: { kind: 'remove', targetKind: 'wall', targetId: 'gate' } },
    ],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0, particleFriction: 0.1, substeps: 24, maxTrailLength: 0 },
  });
}

function jam(): WorldState {
  const radius = 9;
  const r = radius / 130;
  const half = 0.95;
  const hopper = (id: string, x: number, gap: number, color: string) => ({
    walls: [
      ...funnel(id, x, 0, gap, half, 2.1, 0.5),
      wall(`${id}_b`, x - half, -1.9, x + half, -1.9, 0, 0.6),
      wall(`${id}_bl`, x - half, -1.9, x - half, -1, 0, 0),
      wall(`${id}_br`, x + half, -1.9, x + half, -1, 0, 0),
    ],
    balls: pack(45, x - half + r * 1.1, x + half - r * 1.1, r * 1.5, r * 2.06, (px, py) => Math.abs(px - x) < gap / 2 + py - r * 1.5).map(
      (s, i) => pt(`${id}${i}`, s.x, s.y, { radius, mass: 0.1, color })
    ),
  });
  const wide = hopper('a', -1.15, 10 * r, SKY);
  const narrow = hopper('b', 1.15, 3.6 * r, PINK);
  return world({
    particles: [...wide.balls, ...narrow.balls],
    walls: [...wide.walls, ...narrow.walls],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0.1, particleFriction: 0.8, substeps: 36, maxTrailLength: 0 },
  });
}
