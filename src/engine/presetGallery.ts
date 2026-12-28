import { createCircuit } from './circuits';
import { pulleyPath } from './constraints';
import { createFieldSettings } from './fieldSettings';
import { addGasParticles, createGasBox } from './gas';
import { localToWorld } from './links';
import { hueInk, INKS } from './palette';
import type {
  BodyShape,
  Circuit,
  Conductor,
  FieldSettings,
  GasBox,
  HingeJoint,
  Particle,
  RigidBody,
  Rod,
  Slider,
  Spring,
  Vec2,
  WallCurve,
  WallLine,
  WorldSettings,
  WorldState,
} from './types';

/**
 * 追加プリセット集。足し方と、ヘルパーの使い方・間違えやすい点は PRESETS.md にまとめてある。
 */

export type PresetCategory =
  | '振り子・カオス'
  | 'ばね・波'
  | '宇宙・天体'
  | '曲線・放物運動'
  | '衝突・たくさんの玉'
  | '剛体・積み木'
  | '機械・からくり'
  | '電磁気学'
  | '回路'
  | '気体'
  | '座標系';

export interface PresetCamera {
  x: number;
  y: number;
  pixelsPerMeter: number;
}

export interface PresetMeta {
  id: string;
  name: string;
  description: string;
  category: PresetCategory;
  /** 省略時は標準の視点 */
  camera?: PresetCamera;
}

interface GalleryPreset extends PresetMeta {
  build: () => WorldState;
}

// --- 組み立て用ヘルパー ---

const SKY = INKS.blue;
const PINK = INKS.magenta;
const GREEN = INKS.green;
const AMBER = INKS.ochre;
const VIOLET = INKS.purple;
const ROSE = INKS.brown;
const SLATE = INKS.slate;
const PALE = INKS.silver;
const COLORS = [SKY, PINK, GREEN, AMBER, VIOLET, ROSE];

const G0 = 9.8;
/** 質点の見た目の半径 (px) → 物理半径 (m) */
const PX = 1 / 130;

const DEFAULT_SETTINGS: Omit<WorldSettings, keyof FieldSettings> = {
  gravityY: G0,
  gravityEnabled: true,
  universalGravitationEnabled: false,
  G: 1.0,
  airDrag: 0,
  substeps: 20,
  maxTrailLength: 220,
  particleCollisionsEnabled: false,
  particleRestitution: 0.9,
  particleFriction: 0.05,
};

type WorldParts = Partial<Omit<WorldState, 'settings' | 'time'>> & {
  settings?: Partial<WorldSettings>;
};

/** 省略した要素を補い、表示ラベルを連番で振る */
function world({ settings, ...parts }: WorldParts): WorldState {
  const w: WorldState = {
    time: 0,
    particles: [],
    bodies: [],
    springs: [],
    rods: [],
    ropes: [],
    pulleys: [],
    torsionSprings: [],
    hinges: [],
    sliders: [],
    gears: [],
    thrusters: [],
    walls: [],
    curves: [],
    gasBoxes: [],
    circuits: [],
    ...parts,
    settings: { ...DEFAULT_SETTINGS, ...createFieldSettings(), ...settings },
  };
  w.particles.forEach((p, i) => (p.label = `${i + 1}`));
  w.bodies.forEach((b, i) => (b.label = `${i + 1}`));
  return w;
}

function pt(id: string, x: number, y: number, opt: Partial<Particle> = {}): Particle {
  return {
    id,
    label: id,
    x,
    y,
    vx: 0,
    vy: 0,
    mass: 1,
    isFixed: false,
    color: SKY,
    radius: 10,
    trail: [],
    ...opt,
  };
}

function pin(id: string, x: number, y: number): Particle {
  return pt(id, x, y, { isFixed: true, color: INKS.steel, radius: 6 });
}

function body(
  id: string,
  shape: BodyShape,
  x: number,
  y: number,
  opt: Partial<RigidBody> = {}
): RigidBody {
  return {
    id,
    label: id,
    shape,
    motionType: 'dynamic',
    x,
    y,
    angle: 0,
    vx: 0,
    vy: 0,
    omega: 0,
    mass: 1,
    restitution: 0.1,
    friction: 0.5,
    color: SKY,
    kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
    trail: [],
    ...opt,
  };
}

function floorBody(y: number, width = 7, friction = 0.6): RigidBody {
  return body('b_floor', { kind: 'rect', width, height: 0.28 }, 0, y, {
    motionType: 'static',
    mass: 100,
    restitution: 0,
    friction,
    color: SLATE,
  });
}

function wall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  restitution = 0.5,
  friction = 0.05,
  color = SLATE
): WallLine {
  return { id, x1, y1, x2, y2, restitution, friction, color };
}

function boxWalls(hw: number, bottom: number, top: number, restitution: number): WallLine[] {
  return [
    wall('w_b', -hw, bottom, hw, bottom, restitution, 0),
    wall('w_t', -hw, top, hw, top, restitution, 0),
    wall('w_l', -hw, bottom, -hw, top, restitution, 0),
    wall('w_r', hw, bottom, hw, top, restitution, 0),
  ];
}

function rampCurve(id: string, points: Vec2[], restitution = 0, color = SKY): WallCurve {
  return { id, mode: 'ramp', points, restitution, friction: 0, color };
}

function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function rodBetween(a: Particle, b: Particle): Rod {
  return { id: `r_${a.id}_${b.id}`, aId: a.id, bId: b.id, length: distance(a, b) };
}

function springBetween(a: Particle, b: Particle, k: number, damping: number, restLength?: number): Spring {
  return {
    id: `s_${a.id}_${b.id}`,
    aId: a.id,
    bId: b.id,
    k,
    damping,
    restLength: restLength ?? distance(a, b),
  };
}

/** 毎回同じ初期配置になる疑似乱数 [0, 1) */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 2 円の交点のうち、a→b の進行方向に対して左 (side=1) / 右 (side=-1) の点 */
function circleIntersection(a: Vec2, ra: number, b: Vec2, rb: number, side: 1 | -1): Vec2 {
  const d = distance(a, b);
  const along = (ra * ra - rb * rb + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, ra * ra - along * along));
  const ux = (b.x - a.x) / d;
  const uy = (b.y - a.y) / d;
  return { x: a.x + ux * along - side * uy * h, y: a.y + uy * along + side * ux * h };
}

// --- 振り子・カオス ---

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

// --- ばね・波 ---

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

// --- 宇宙・天体 ---

function solarSystem(): WorldState {
  const sunMass = 4;
  const sun = pt('sun', 0, 0, { isFixed: true, mass: sunMass, radius: 20, color: INKS.ochre });
  const orbits: [number, number, string, number][] = [
    [0.45, 0.4, PALE, 5],
    [0.7, 2.6, AMBER, 7],
    [1.0, 4.4, SKY, 8],
    [1.32, 5.5, VIOLET, 9],
  ];
  const planets = orbits.map(([r, a, color, radius], i) => {
    const v = Math.sqrt(sunMass / r);
    return pt(`pl${i}`, r * Math.cos(a), r * Math.sin(a), {
      vx: -v * Math.sin(a),
      vy: v * Math.cos(a),
      mass: 0.001,
      color,
      radius,
    });
  });
  // 月を連れた惑星（重いと他の惑星の軌道を乱すので、軽くして一番外側に置く）
  const r = 2.1;
  const hostMass = 0.02;
  const moonDistance = 0.1;
  const v = Math.sqrt(sunMass / r);
  const planet = pt('host', r, 0, { vy: v, mass: hostMass, color: GREEN, radius: 8 });
  const moon = pt('moon', r + moonDistance, 0, {
    vy: v + Math.sqrt(hostMass / moonDistance),
    mass: 0.00001,
    color: PALE,
    radius: 3,
  });
  return world({
    particles: [sun, ...planets, planet, moon],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 150,
    },
  });
}

function keplerComets(): WorldState {
  const M = 4;
  const a = 1.2;
  const sun = pt('sun', 0, 0, { isFixed: true, mass: M, radius: 16, color: INKS.ochre });
  const comets = [0, 0.3, 0.55, 0.75].map((e, i) => {
    const dir = (i * Math.PI) / 2 + 0.3;
    const r = a * (1 + e);
    const v = Math.sqrt(((M / a) * (1 - e)) / (1 + e));
    return pt(`c${i}`, r * Math.cos(dir), r * Math.sin(dir), {
      vx: -v * Math.sin(dir),
      vy: v * Math.cos(dir),
      mass: 0.0001,
      color: COLORS[i],
      radius: 8,
    });
  });
  return world({
    particles: [sun, ...comets],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 250,
    },
  });
}

function binaryStars(): WorldState {
  const m = 2;
  const half = 0.3;
  const v = Math.sqrt((2 * m) / (2 * half)) / 2;
  const planet = (id: string, r: number, dir: number, color: string) => {
    const vp = Math.sqrt((2 * m) / r) * dir;
    return pt(id, 0, r * dir, { vx: -vp * dir, mass: 0.0005, color, radius: 7 });
  };
  return world({
    particles: [
      pt('s1', half, 0, { vy: v, mass: m, radius: 14, color: AMBER }),
      pt('s2', -half, 0, { vy: -v, mass: m, radius: 14, color: ROSE }),
      planet('p1', 1.4, 1, SKY),
      planet('p2', 2.1, -1, GREEN),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 300,
    },
  });
}

/** Šuvakov & Dmitrašinović (2013) の周期解「蛾 I」の初期条件 */
function threeBodyMoth(): WorldState {
  // 近接時の力の緩和 (softening) の影響を減らすため、同じ周期のまま 10 倍に拡大して解く
  const scale = 10;
  const vx = 0.46444 * scale;
  const vy = 0.39606 * scale;
  return world({
    particles: [
      pt('p1', -scale, 0, { vx, vy, color: SKY, radius: 9 }),
      pt('p2', scale, 0, { vx, vy, color: PINK, radius: 9 }),
      pt('p3', 0, 0, { vx: -2 * vx, vy: -2 * vy, color: AMBER, radius: 9 }),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      G: scale ** 3,
      substeps: 60,
      maxTrailLength: 900,
    },
  });
}

// --- 曲線・放物運動 ---

function projectileFan(): WorldState {
  const v = 5.8;
  return world({
    particles: [15, 30, 45, 60, 75].map((deg, i) => {
      const a = (deg * Math.PI) / 180;
      return pt(`p${i}`, -1.8, -1.12, {
        vx: v * Math.cos(a),
        vy: v * Math.sin(a),
        color: COLORS[i],
        radius: 8,
      });
    }),
    walls: [wall('w_floor', -2.3, -1.2, 2.3, -1.2, 0, 1)],
    settings: { maxTrailLength: 400 },
  });
}

function monkeyHunting(): WorldState {
  const from = { x: -1.9, y: -1.0 };
  const target = { x: 1.5, y: 1.5 };
  const d = distance(from, target);
  const v = 9;
  return world({
    particles: [
      pt('bullet', from.x, from.y, {
        vx: (v * (target.x - from.x)) / d,
        vy: (v * (target.y - from.y)) / d,
        mass: 0.4,
        color: SKY,
        radius: 7,
      }),
      pt('monkey', target.x, target.y, { color: AMBER, radius: 14 }),
    ],
    walls: [wall('w_floor', -2.3, -1.3, 2.8, -1.3, 0.5, 0.3)],
    settings: { particleCollisionsEnabled: true, particleRestitution: 0.4, maxTrailLength: 300 },
  });
}

function loopTheLoop(): WorldState {
  const R = 0.7;
  const bottom = -1.3;
  const height = 2.5;
  const run = 2.3;
  const surface = (u: number) => ({ x: -run + run * u, y: bottom + height * (1 - u) ** 2 });
  const points: Vec2[] = [];
  for (let i = 0; i <= 60; i++) points.push(surface(i / 60));
  for (let i = 1; i <= 80; i++) {
    const phi = ((200 * Math.PI) / 180) * (i / 80);
    points.push({ x: R * Math.sin(phi), y: bottom + R - R * Math.cos(phi) });
  }
  // 斜面の法線方向に玉の半径だけ浮かせて置く
  const place = (id: string, u: number, color: string) => {
    const p = surface(u);
    const slope = (-2 * height * (1 - u)) / run;
    const n = Math.hypot(slope, 1);
    const r = 9 * PX + 0.002;
    return pt(id, p.x + (-slope / n) * r, p.y + r / n, { color, radius: 9 });
  };
  return world({
    particles: [place('high', 0.03, SKY), place('low', 0.33, PINK)],
    curves: [rampCurve('c_loop', points, 0.1, VIOLET)],
    settings: { substeps: 24, maxTrailLength: 130 },
  });
}

// --- 衝突・たくさんの玉 ---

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

// --- 剛体・積み木 ---

function dominoes(): WorldState {
  const top = -0.96;
  const bodies = [floorBody(top - 0.14, 16)];
  for (let i = 0; i < 12; i++) {
    bodies.push(
      body(`d${i}`, { kind: 'rect', width: 0.09, height: 0.62 }, -1.35 + i * 0.27, top + 0.31, {
        mass: 0.6,
        restitution: 0,
        friction: 0.35,
        color: hueInk(190 + i * 13),
      })
    );
  }
  bodies.push(
    body('b_ball', { kind: 'circle', radius: 0.16 }, -2.2, top + 0.45, { vx: 2.2, mass: 1, color: AMBER })
  );
  return world({ bodies, settings: { substeps: 24, maxTrailLength: 40 } });
}

function wreckingBall(): WorldState {
  const top = -1.16;
  const s = 0.34;
  const bodies = [floorBody(top - 0.14, 24)];
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const n = rows - r;
    for (let i = 0; i < n; i++) {
      bodies.push(
        body(
          `box${r}_${i}`,
          { kind: 'rect', width: s, height: s },
          1.0 + (i - (n - 1) / 2) * (s + 0.03),
          top + s / 2 + r * s,
          { mass: 0.5, restitution: 0, color: COLORS[(r + i) % COLORS.length] }
        )
      );
    }
  }
  const pivot = pin('p0', 0, 2.1);
  const len = 2.6;
  const theta = 1.25;
  const ball = pt('ball', -len * Math.sin(theta), 2.1 - len * Math.cos(theta), {
    mass: 6,
    radius: 26,
    color: PALE,
  });
  return world({
    particles: [pivot, ball],
    ropes: [{ id: 'rope', aId: 'p0', bId: 'ball', length: len }],
    bodies,
    settings: { substeps: 24, particleRestitution: 0.1, maxTrailLength: 60 },
  });
}

function catapult(): WorldState {
  const top = -1.16;
  const half = 1.3;
  const pivotY = top + 0.4;
  const tilt = 0.24;
  const onPlank = (along: number, up: number) => ({
    x: along * Math.cos(tilt) - up * Math.sin(tilt),
    y: pivotY + along * Math.sin(tilt) + up * Math.cos(tilt),
  });
  const load = onPlank(-1.1, 0.05 + 0.1);
  return world({
    bodies: [
      floorBody(top - 0.14, 16),
      body('b_plank', { kind: 'rect', width: half * 2, height: 0.1 }, 0, pivotY, {
        angle: tilt,
        mass: 1,
        color: VIOLET,
      }),
      body('b_load', { kind: 'rect', width: 0.2, height: 0.2 }, load.x, load.y, {
        angle: tilt,
        mass: 0.3,
        color: AMBER,
      }),
      body('b_weight', { kind: 'rect', width: 0.5, height: 0.5 }, 1.0, 1.7, {
        mass: 6,
        restitution: 0,
        color: ROSE,
      }),
    ],
    hinges: [
      {
        id: 'h_pivot',
        bodyAId: 'b_plank',
        bodyBId: null,
        localAnchorA: { x: 0, y: 0 },
        localAnchorB: { x: 0, y: pivotY },
        motorEnabled: false,
        motorSpeed: 0,
        maxMotorTorque: 0,
        springEnabled: false,
        springK: 0,
        springDamping: 0,
        restAngle: 0,
      },
    ],
    settings: { substeps: 24, maxTrailLength: 200 },
  });
}

function rollingRace(): WorldState {
  const tilt = -0.28;
  const len = 4;
  const ramp = (id: string, y: number) =>
    body(id, { kind: 'rect', width: len, height: 0.12 }, 0, y, {
      motionType: 'static',
      angle: tilt,
      mass: 100,
      restitution: 0,
      friction: 0.9,
      color: SLATE,
    });
  const onRamp = (y: number, up: number) => ({
    x: -1.7 * Math.cos(tilt) - (0.06 + up) * Math.sin(tilt),
    y: y - 1.7 * Math.sin(tilt) + (0.06 + up) * Math.cos(tilt),
  });
  const slide = onRamp(1.1, 0.14);
  const roll = onRamp(-0.4, 0.14);
  return world({
    bodies: [
      ramp('b_ramp1', 1.1),
      ramp('b_ramp2', -0.4),
      body('b_box', { kind: 'rect', width: 0.28, height: 0.28 }, slide.x, slide.y, {
        angle: tilt,
        restitution: 0,
        friction: 0,
        color: PINK,
      }),
      body('b_disc', { kind: 'circle', radius: 0.14 }, roll.x, roll.y, {
        restitution: 0,
        friction: 0.9,
        color: SKY,
      }),
    ],
    settings: { maxTrailLength: 200 },
  });
}

/** 剛体が曲線台の上を滑る・転がる */
function bowlShapes(): WorldState {
  const R = 1.7;
  const cy = 1.0;
  const bowl: Vec2[] = Array.from({ length: 73 }, (_, i) => {
    const a = -Math.PI / 2 + ((i - 36) / 36) * 1.45;
    return { x: R * Math.cos(a), y: cy + R * Math.sin(a) };
  });
  /** 底から角度 a の位置で、曲面に接するように置く */
  const onBowl = (a: number, height: number) => ({
    x: (R - height) * Math.sin(a),
    y: cy - (R - height) * Math.cos(a),
    angle: a,
  });
  const disc = onBowl(-1.2, 0.18);
  const box = onBowl(0.75, 0.11);
  const tri = onBowl(1.25, 0.12);
  return world({
    curves: [{ ...rampCurve('c_bowl', bowl, 0, SLATE), friction: 1 }],
    bodies: [
      body('b_disc', { kind: 'circle', radius: 0.17 }, disc.x, disc.y, {
        mass: 2,
        friction: 0.6,
        restitution: 0.5,
        color: SKY,
      }),
      body('b_box', { kind: 'rect', width: 0.36, height: 0.2 }, box.x, box.y, {
        angle: box.angle,
        friction: 0.01,
        restitution: 0.5,
        color: PINK,
      }),
      body('b_tri', { kind: 'equilateral-triangle', size: 0.34 }, tri.x, tri.y, {
        angle: tri.angle,
        friction: 0.01,
        restitution: 0.5,
        color: GREEN,
      }),
    ],
    settings: { maxTrailLength: 90 },
  });
}

// --- 機械・からくり ---

/** 紐とバネで吊った看板 */
function hangingSigns(): WorldState {
  const signShape: BodyShape = { kind: 'rect', width: 1.5, height: 0.5 };
  const plateShape: BodyShape = { kind: 'rect', width: 0.9, height: 0.28 };
  const pinL = pin('pinL', -0.95, 1.7);
  const pinR = pin('pinR', 0.95, 1.7);
  const sign = body('b_sign', signShape, 0, 0.65, { mass: 3, vx: 1.6, color: AMBER });
  const plate = body('b_plate', plateShape, 0, -0.25, { mass: 1, color: SKY });
  const ropeLength = Math.hypot(0.95 - 0.7, 1.7 - 0.9);
  return world({
    particles: [pinL, pinR],
    bodies: [sign, plate],
    ropes: [
      { id: 'rp_l', aId: 'pinL', bId: 'b_sign', bLocal: { x: -0.7, y: 0.25 }, length: ropeLength },
      { id: 'rp_r', aId: 'pinR', bId: 'b_sign', bLocal: { x: 0.7, y: 0.25 }, length: ropeLength },
    ],
    springs: ([-1, 1] as const).map((side) => ({
      id: `s_${side}`,
      aId: 'b_sign',
      aLocal: { x: side * 0.4, y: -0.25 },
      bId: 'b_plate',
      bLocal: { x: side * 0.4, y: 0.14 },
      k: 60,
      damping: 0.05,
      restLength: 0.4,
    })),
    settings: { maxTrailLength: 120 },
  });
}

/** バネとダンパーで車輪を支える車 */
function suspensionCar(): WorldState {
  const groundY = (x: number) => -1.05 + 0.13 * x * x + 0.035 * Math.sin(7 * x);
  const ground: Vec2[] = Array.from({ length: 141 }, (_, i) => {
    const x = -3.5 + i * 0.05;
    return { x, y: groundY(x) };
  });

  const wheelR = 0.17;
  const startX = -2.3;
  const tilt = Math.atan(0.26 * startX);
  const chassis = body('b_chassis', { kind: 'rect', width: 1.15, height: 0.2 }, startX, 0, {
    mass: 3,
    angle: tilt,
    color: AMBER,
  });
  chassis.y = groundY(startX) + 0.7;

  const wheels = ([-1, 1] as const).map((side) => {
    const hub = localToWorld(chassis, { x: side * 0.44, y: -0.4 });
    return body(side < 0 ? 'b_rear' : 'b_front', { kind: 'circle', radius: wheelR }, hub.x, hub.y, {
      mass: 0.5,
      friction: 0.9,
      color: SKY,
    });
  });

  return world({
    curves: [{ ...rampCurve('c_ground', ground, 0, SLATE), friction: 0.9 }],
    bodies: [chassis, ...wheels],
    // 棒（アーム）が前後位置を決め、バネが上下の揺れを受け止める
    rods: wheels.map((w, i) => ({
      id: `r_arm${i}`,
      aId: chassis.id,
      aLocal: { x: i === 0 ? -0.06 : 0.06, y: -0.1 },
      bId: w.id,
      bLocal: { x: 0, y: 0 },
      length: Math.hypot(0.38, 0.3),
    })),
    springs: wheels.map((w, i) => ({
      id: `s_sus${i}`,
      aId: chassis.id,
      aLocal: { x: i === 0 ? -0.44 : 0.44, y: -0.1 },
      bId: w.id,
      bLocal: { x: 0, y: 0 },
      k: 220,
      damping: 5,
      restLength: 0.36,
    })),
    settings: { maxTrailLength: 150 },
  });
}

/** テオ・ヤンセン機構（1 本のクランクで左右 2 脚を動かす） */
function jansenLegs(): WorldState {
  const S = 0.0165;
  const oy = 0.75;
  const toWorld = (p: Vec2, mirror: 1 | -1): Vec2 => ({ x: p.x * S * mirror, y: oy + p.y * S });
  const crankAngle = Math.PI / 2; // 左右対称な姿勢から始める
  const crankLocal = { x: 15 * Math.cos(crankAngle), y: 15 * Math.sin(crankAngle) };
  const hub = pin('hub', 0, oy);
  const crankPos = toWorld(crankLocal, 1);
  const crank = pt('crank', crankPos.x, crankPos.y, { mass: 12, vx: 1.0, color: AMBER, radius: 9 });
  const particles = [hub, crank];
  const rods = [rodBetween(hub, crank)];

  ([1, -1] as const).forEach((mirror) => {
    const key = mirror === 1 ? 'L' : 'R';
    const color = mirror === 1 ? SKY : PINK;
    const B = { x: -38, y: -7.8 };
    const upper = circleIntersection(B, 41.5, crankLocal, 50, 1);
    const lower = circleIntersection(B, 39.3, crankLocal, 61.9, -1);
    const back = circleIntersection(B, 40.1, upper, 55.8, 1);
    const knee = circleIntersection(back, 39.4, lower, 36.7, -1);
    const foot = circleIntersection(knee, 65.7, lower, 49, -1);
    const joint = (name: string, p: Vec2, radius = 5) => {
      const q = toWorld(p, mirror);
      return pt(`${name}${key}`, q.x, q.y, { mass: 0.1, radius, color });
    };
    const base = toWorld(B, mirror);
    const pB = pin(`base${key}`, base.x, base.y);
    const pU = joint('upper', upper);
    const pLow = joint('lower', lower);
    const pBack = joint('back', back);
    const pKnee = joint('knee', knee);
    const pFoot = joint('foot', foot, 9);
    particles.push(pB, pU, pLow, pBack, pKnee, pFoot);
    rods.push(
      rodBetween(crank, pU),
      rodBetween(crank, pLow),
      rodBetween(pB, pU),
      rodBetween(pB, pLow),
      rodBetween(pB, pBack),
      rodBetween(pU, pBack),
      rodBetween(pBack, pKnee),
      rodBetween(pLow, pKnee),
      rodBetween(pKnee, pFoot),
      rodBetween(pLow, pFoot)
    );
  });
  return world({ particles, rods, settings: { gravityEnabled: false, substeps: 24, maxTrailLength: 110 } });
}

/** ポースリエ・リプキン機構（円運動を厳密な直線運動に変える） */
function peaucellier(): WorldState {
  const ox = -1.3;
  const oy = 0.25;
  const L = 1.5;
  const s = 0.6;
  const OB = 1.1;
  const OD = (L * L - s * s) / OB;
  const mid = (OB + OD) / 2;
  const h = Math.sqrt(L * L - mid * mid);
  const O = pin('O', ox, oy);
  const Q = pin('Q', ox + OB / 2, oy);
  const anchor = pin('anchor', ox + OB + 0.45, oy);
  const B = pt('B', ox + OB, oy, { vy: 1.1, mass: 4, color: AMBER, radius: 10 });
  const A = pt('A', ox + mid, oy + h, { mass: 0.1, color: SKY, radius: 6 });
  const C = pt('C', ox + mid, oy - h, { mass: 0.1, color: SKY, radius: 6 });
  const D = pt('D', ox + OD, oy, { mass: 0.1, color: PINK, radius: 10 });
  return world({
    particles: [O, Q, anchor, B, A, C, D],
    rods: [
      rodBetween(O, A),
      rodBetween(O, C),
      rodBetween(A, B),
      rodBetween(B, C),
      rodBetween(C, D),
      rodBetween(D, A),
      rodBetween(Q, B),
    ],
    springs: [springBetween(anchor, B, 40, 0, 0)],
    settings: { gravityEnabled: false, substeps: 24, maxTrailLength: 160 },
  });
}

// --- 拘束を使ったからくり ---

const DEG = Math.PI / 180;

/** 剛体の回転軸。b を省略すると、ワールドの点 localB に留める */
function hinge(
  id: string,
  a: string,
  localA: Vec2,
  localB: Vec2,
  opt: Partial<HingeJoint> = {}
): HingeJoint {
  return {
    id,
    bodyAId: a,
    bodyBId: null,
    localAnchorA: localA,
    localAnchorB: localB,
    motorEnabled: false,
    motorSpeed: 0,
    maxMotorTorque: 50,
    springEnabled: false,
    springK: 0,
    springDamping: 0,
    restAngle: 0,
    ...opt,
  };
}

const CENTER: Vec2 = { x: 0, y: 0 };

function pistonCrank(): WorldState {
  const crank = { x: -1.1, y: 0.2 };
  const throwRadius = 0.42;
  const rodLength = 1.35;
  const pistonX = crank.x + throwRadius + rodLength;
  return world({
    bodies: [
      body('b_crank', { kind: 'circle', radius: 0.55 }, crank.x, crank.y, { mass: 3 }),
      body('b_piston', { kind: 'rect', width: 0.4, height: 0.56 }, pistonX, crank.y, {
        color: PINK,
      }),
    ],
    hinges: [
      hinge('h_crank', 'b_crank', CENTER, crank, { motorEnabled: true, motorSpeed: 3.5 }),
    ],
    rods: [
      {
        id: 'r_con',
        aId: 'b_crank',
        aLocal: { x: throwRadius, y: 0 },
        bId: 'b_piston',
        bLocal: CENTER,
        length: rodLength,
      },
    ],
    sliders: [
      {
        id: 'sl_piston',
        targetId: 'b_piston',
        targetLocal: CENTER,
        x: pistonX - throwRadius,
        y: crank.y,
        angle: 0,
        limitEnabled: false,
        minOffset: -0.5,
        maxOffset: 0.5,
        lockRotation: true,
        restAngle: 0,
      },
    ],
    walls: [
      wall('w_top', -0.2, crank.y + 0.3, 1.1, crank.y + 0.3, 0, 0),
      wall('w_bottom', -0.2, crank.y - 0.3, 1.1, crank.y - 0.3, 0, 0),
      wall('w_head', 1.1, crank.y - 0.3, 1.1, crank.y + 0.3, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function gearTrain(): WorldState {
  const discs = [
    { id: 'g1', x: -1.45, y: 0.75, r: 0.3, color: ROSE },
    { id: 'g2', x: -0.55, y: 0.75, r: 0.6, color: SKY },
    { id: 'g3', x: 0.35, y: 0.75, r: 0.3, color: GREEN },
    { id: 'g4', x: 1.25, y: -0.75, r: 0.6, color: AMBER },
  ];
  return world({
    bodies: discs.map((d) =>
      body(d.id, { kind: 'circle', radius: d.r }, d.x, d.y, { color: d.color, mass: 1 })
    ),
    hinges: discs.map((d, i) =>
      hinge(`h${i}`, d.id, CENTER, d, { motorEnabled: i === 0, motorSpeed: 4 })
    ),
    gears: [
      { id: 'gl1', kind: 'mesh', bodyAId: 'g1', bodyBId: 'g2' },
      { id: 'gl2', kind: 'mesh', bodyAId: 'g2', bodyBId: 'g3' },
      { id: 'gl3', kind: 'belt', bodyAId: 'g3', bodyBId: 'g4' },
    ],
    settings: { maxTrailLength: 0 },
  });
}

function coinParadox(): WorldState {
  const r = 0.55;
  const armLength = 2 * r;
  const armEnd = armLength / 2;
  return world({
    bodies: [
      body('b_fixed', { kind: 'circle', radius: r }, 0, 0, { motionType: 'static', color: SLATE }),
      body('b_coin', { kind: 'circle', radius: r }, armLength, 0, { color: AMBER }),
      body('b_arm', { kind: 'rect', width: armLength, height: 0.07 }, armEnd, 0, { color: SKY }),
    ],
    hinges: [
      hinge('h_axis', 'b_arm', { x: -armEnd, y: 0 }, CENTER, {
        bodyBId: 'b_fixed',
        noCollide: true,
        motorEnabled: true,
        motorSpeed: -0.8, // 固定コインから見た腕の向きなので、腕は反時計回りに進む
      }),
      hinge('h_coin', 'b_arm', { x: armEnd, y: 0 }, CENTER, { bodyBId: 'b_coin', noCollide: true }),
    ],
    gears: [{ id: 'gl', kind: 'mesh', bodyAId: 'b_fixed', bodyBId: 'b_coin' }],
    settings: { gravityEnabled: false, maxTrailLength: 480 },
  });
}

function ellipseCompass(): WorldState {
  // 棒の 2 点が縦・横の溝を動く。中点は円、先端は楕円を描く
  const half = 0.5;
  const tip = 1.35;
  const barHalf = tip - 0.14;
  const tilt = 25 * DEG;
  const cx = half * Math.cos(tilt);
  const cy = half * Math.sin(tilt);
  const groove = (id: string, localX: number, angle: number): Slider => ({
    id,
    targetId: 'b_bar',
    targetLocal: { x: localX, y: 0 },
    x: 0,
    y: 0,
    angle,
    limitEnabled: true,
    minOffset: -1.15,
    maxOffset: 1.15,
    lockRotation: false,
    restAngle: 0,
  });
  const bar = body('b_bar', { kind: 'rect', width: 2 * barHalf, height: 0.12 }, cx, cy, {
    angle: -tilt,
    omega: -1.8,
    color: SKY,
  });
  const pen = localToWorld(bar, { x: tip, y: 0 });
  const penLink = (id: string, y: number): Rod => ({
    id,
    aId: 'b_bar',
    aLocal: { x: barHalf - 0.04, y },
    bId: 'pen',
    length: Math.hypot(tip - barHalf + 0.04, y),
  });
  return world({
    bodies: [bar],
    particles: [pt('pen', pen.x, pen.y, { mass: 0.05, color: ROSE, radius: 7 })],
    rods: [penLink('r_pen1', 0.05), penLink('r_pen2', -0.05)],
    sliders: [groove('sl_x', half, 0), groove('sl_y', -half, Math.PI / 2)],
    settings: { gravityEnabled: false, maxTrailLength: 400 },
  });
}

function ragdollStairs(): WorldState {
  const x0 = -1.55;
  const y0 = 1.55;
  const part = (
    id: string,
    shape: BodyShape,
    dx: number,
    dy: number,
    mass: number,
    color = SKY
  ): RigidBody => body(id, shape, x0 + dx, y0 + dy, { mass, color, friction: 0.5, restitution: 0.1 });
  const bone = (width: number, height: number): BodyShape => ({ kind: 'rect', width, height });
  const joint = (
    id: string,
    a: string,
    localA: Vec2,
    b: string,
    localB: Vec2,
    lower: number,
    upper: number
  ): HingeJoint =>
    hinge(id, a, localA, localB, {
      bodyBId: b,
      noCollide: true,
      limitEnabled: true,
      limitLower: lower * DEG,
      limitUpper: upper * DEG,
      springEnabled: true, // 関節の摩擦の代わりに、ごく弱い減衰を入れる
      springK: 0,
      springDamping: 0.02,
    });
  const stairs = Array.from({ length: 6 }, (_, i) =>
    body(`st${i}`, bone(0.62, 3), -1.75 + i * 0.6, -1.1 - i * 0.38, {
      motionType: 'static',
      color: SLATE,
      friction: 0.6,
    })
  );
  return world({
    bodies: [
      ...stairs,
      body('b_floor', bone(3, 0.3), 3.05, -1.9, {
        motionType: 'static',
        color: SLATE,
        friction: 0.6,
      }),
      part('torso', bone(0.24, 0.5), 0, 0, 3),
      part('head', { kind: 'circle', radius: 0.14 }, 0, 0.42, 1, AMBER),
      part('armL1', bone(0.3, 0.09), -0.28, 0.18, 0.4),
      part('armL2', bone(0.28, 0.08), -0.58, 0.18, 0.3, PINK),
      part('armR1', bone(0.3, 0.09), 0.28, 0.18, 0.4),
      part('armR2', bone(0.28, 0.08), 0.58, 0.18, 0.3, PINK),
      part('legL1', bone(0.1, 0.34), -0.07, -0.43, 0.8),
      part('legL2', bone(0.09, 0.34), -0.07, -0.78, 0.6, PINK),
      part('legR1', bone(0.1, 0.34), 0.07, -0.43, 0.8),
      part('legR2', bone(0.09, 0.34), 0.07, -0.78, 0.6, PINK),
    ].map((b) => (b.motionType === 'dynamic' ? { ...b, vx: 1.6 } : b)),
    hinges: [
      joint('j_neck', 'torso', { x: 0, y: 0.27 }, 'head', { x: 0, y: -0.15 }, -35, 35),
      joint('j_shL', 'torso', { x: -0.12, y: 0.18 }, 'armL1', { x: 0.16, y: 0 }, -80, 80),
      joint('j_elL', 'armL1', { x: -0.15, y: 0 }, 'armL2', { x: 0.15, y: 0 }, -5, 130),
      joint('j_shR', 'torso', { x: 0.12, y: 0.18 }, 'armR1', { x: -0.16, y: 0 }, -80, 80),
      joint('j_elR', 'armR1', { x: 0.15, y: 0 }, 'armR2', { x: -0.15, y: 0 }, -130, 5),
      joint('j_hiL', 'torso', { x: -0.07, y: -0.25 }, 'legL1', { x: 0, y: 0.18 }, -80, 40),
      joint('j_knL', 'legL1', { x: 0, y: -0.175 }, 'legL2', { x: 0, y: 0.175 }, -5, 120),
      joint('j_hiR', 'torso', { x: 0.07, y: -0.25 }, 'legR1', { x: 0, y: 0.18 }, -40, 80),
      joint('j_knR', 'legR1', { x: 0, y: -0.175 }, 'legR2', { x: 0, y: 0.175 }, -120, 5),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function breakingBridge(): WorldState {
  const count = 9;
  const halfSpan = 1.7;
  const sag = 0.38;
  const gap = 0.02;
  // たるんだ吊り橋。節は放物線の上に並べる（まっすぐ張ると張力がとても大きくなる）
  const nodes = Array.from({ length: count + 1 }, (_, i) => {
    const x = -halfSpan + (2 * halfSpan * i) / count;
    return { x, y: sag * ((x / halfSpan) ** 2 - 1) };
  });
  const planks = nodes.slice(1).map((to, i) => {
    const from = nodes[i];
    const pitch = Math.hypot(to.x - from.x, to.y - from.y);
    return {
      pitch,
      body: body(
        `pl${i}`,
        { kind: 'rect', width: pitch - gap, height: 0.07 },
        (from.x + to.x) / 2,
        (from.y + to.y) / 2,
        {
          angle: Math.atan2(to.y - from.y, to.x - from.x),
          mass: 0.5,
          color: AMBER,
          friction: 0.5,
        }
      ),
    };
  });
  const hinges = nodes.map((node, i) => {
    const opt = { breakForce: 320, noCollide: true };
    if (i === 0) return hinge('j0', 'pl0', { x: -planks[0].pitch / 2, y: 0 }, node, opt);
    const leftEnd = { x: planks[i - 1].pitch / 2, y: 0 };
    if (i === count) return hinge(`j${i}`, `pl${i - 1}`, leftEnd, node, opt);
    return hinge(`j${i}`, `pl${i - 1}`, leftEnd, { x: -planks[i].pitch / 2, y: 0 }, {
      ...opt,
      bodyBId: `pl${i}`,
    });
  });
  const bank = (id: string, side: number) =>
    body(id, { kind: 'rect', width: 1.2, height: 2.4 }, side * (halfSpan + 0.62), -1.17, {
      motionType: 'static',
      color: SLATE,
      friction: 0.5,
    });
  return world({
    bodies: [
      bank('b_left', -1),
      bank('b_right', 1),
      ...planks.map((p) => p.body),
      body('b_light', { kind: 'circle', radius: 0.16 }, -2.2, 0.2, {
        mass: 1,
        vx: 2.3,
        omega: -14,
        color: SKY,
        friction: 0.5,
      }),
      body('b_heavy', { kind: 'circle', radius: 0.3 }, 0.15, 24, {
        mass: 9,
        color: ROSE,
        friction: 0.5,
      }),
      body('b_ground', { kind: 'rect', width: 7, height: 0.3 }, 0, -2.52, {
        motionType: 'static',
        color: SLATE,
        friction: 0.5,
      }),
    ],
    hinges,
    settings: { maxTrailLength: 0 },
  });
}

function snappingString(): WorldState {
  const armTip = 0.45;
  const length = 1;
  const spin = 2;
  return world({
    bodies: [
      body('b_arm', { kind: 'rect', width: 2 * armTip, height: 0.1 }, 0, 0, { omega: spin }),
    ],
    particles: [
      pt('ball', armTip + length, 0, { vy: spin * (armTip + length), color: ROSE, radius: 11 }),
    ],
    ropes: [
      {
        id: 'rp',
        aId: 'b_arm',
        aLocal: { x: armTip, y: 0 },
        bId: 'ball',
        length,
        breakForce: 40,
      },
    ],
    hinges: [
      hinge('h_arm', 'b_arm', CENTER, CENTER, {
        motorEnabled: true,
        motorSpeed: 12,
        maxMotorTorque: 1.2,
      }),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 260 },
  });
}

// --- 電磁気学 ---

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;

function cyclotron(): WorldState {
  // 速さが違っても、どの粒子も周期 2πm/(qB) で出発点に戻る
  return world({
    particles: [1, 2, 3, 4].map((v, i) =>
      pt(`q${i}`, 0, -1.1, { vx: -v, charge: 1, color: COLORS[i], radius: 8 })
    ),
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      magneticField: 3.2,
      maxTrailLength: 110,
    },
  });
}

function crossedFieldDrift(): WorldState {
  return world({
    particles: [
      pt('plus', -2, 0.9, { charge: 1, color: POSITIVE }),
      pt('heavy', -2, 0.1, { charge: 1, mass: 2.5, color: AMBER }),
      pt('minus', -2, -0.8, { charge: -1, color: NEGATIVE }),
    ],
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      electricFieldY: 2,
      magneticField: 5,
      maxTrailLength: 420,
    },
  });
}

function rutherford(): WorldState {
  const beam = Array.from({ length: 13 }, (_, i) => {
    const b = (i - 6) * 0.13;
    return pt(`a${i}`, -2.6, b, { vx: 3, charge: 0.04, color: COLORS[i % 6], radius: 5 });
  });
  const nucleus = pt('nucleus', 0, 0, {
    isFixed: true,
    charge: 20,
    color: POSITIVE,
    radius: 13,
  });
  return world({
    particles: [nucleus, ...beam],
    settings: { gravityEnabled: false, coulombK: 1.6, maxTrailLength: 320 },
  });
}

function velocitySelector(): WorldState {
  const E = 6;
  const B = 3;
  // v = E/B = 2 m/s の粒子だけが、電気力と磁気力がつり合って直進する
  const speeds = [1.2, 1.6, 2, 2.4, 2.8];
  const slit = 0.13;
  return world({
    particles: speeds.map((v, i) =>
      pt(`v${i}`, -2, 0, { vx: v, charge: 1, mass: 3, color: COLORS[i], radius: 6 })
    ),
    walls: [
      wall('w_up', 1.2, slit, 1.2, 1.5, 0, 0.9),
      wall('w_down', 1.2, -slit, 1.2, -1.5, 0, 0.9),
      // すき間の入口。外れた粒子が壁を伝って入り込むのを防ぐ
      wall('w_lip_up', 0.75, slit, 1.2, slit, 0, 0.9),
      wall('w_lip_down', 0.75, -slit, 1.2, -slit, 0, 0.9),
      wall('w_top', -2.1, 1.5, 1.2, 1.5, 0, 0.9),
      wall('w_bottom', -2.1, -1.5, 1.2, -1.5, 0, 0.9),
    ],
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      electricFieldY: E,
      magneticField: B,
      maxTrailLength: 260,
    },
  });
}

function chargedOrbit(): WorldState {
  const k = 5;
  const nucleusCharge = 20;
  const q = 0.02; // 負電荷どうしの反発が無視できるくらい小さくする
  const orbit = (id: string, r: number, direction: 1 | -1, speedRatio: number, color: string) =>
    pt(id, r, 0, {
      vy: direction * speedRatio * Math.sqrt((k * nucleusCharge * q) / r),
      charge: -q,
      color,
      radius: 6,
    });
  return world({
    particles: [
      pt('core', 0, 0, { isFixed: true, charge: nucleusCharge, color: POSITIVE, radius: 14 }),
      orbit('e1', 0.6, 1, 1, NEGATIVE),
      orbit('e2', 1.15, -1, 1, SKY),
      orbit('e3', 1.6, 1, 0.75, VIOLET),
    ],
    settings: { gravityEnabled: false, coulombK: k, maxTrailLength: 300 },
  });
}

// --- 回路と動く導線 ---

/** 質点や剛体の重心に付けた導体棒。磁場は全体の一様な磁場を使う。angle は正の電流が受ける力の向き */
const barOn = (id: string, length: number, angle: number): Conductor => ({
  targetId: id,
  angle,
  shape: { kind: 'bar', length },
});

function circuit(
  id: string,
  x: number,
  y: number,
  conductors: Conductor[],
  opt: Partial<Circuit> = {}
): Circuit {
  return { ...createCircuit(id, x, y, conductors), ...opt };
}

/** 滑車の一方にコイルを巻いた皿、もう一方につり合うおもりを下げた、重さをはかる装置 */
function kibbleBalance(mode: 'moving' | 'weighing'): WorldState {
  const wheel = 0.6;
  const isMoving = mode === 'moving';
  const y = isMoving ? 0.7 : 0;
  const pan = body('pan', { kind: 'rect', width: 0.8, height: 0.12 }, -wheel, y, {
    color: AMBER,
    restitution: 0,
    ...(isMoving && {
      motionType: 'kinematic',
      kinematic: { vx: 0, vy: -0.03, omega: 0, ampX: 0, ampY: 0, freq: 1 },
    }),
  });
  const counter = body('counter', { kind: 'rect', width: 0.3, height: 0.3 }, wheel, -y, {
    color: PALE,
  });
  // 糸の左右に同じ重さを載せて、皿を傾けない
  const loads = [-0.22, 0.22].map((dx, i) =>
    body(`load${i}`, { kind: 'rect', width: 0.18, height: 0.18 }, -wheel + dx, y + 0.15, {
      mass: 0.2,
      color: PINK,
      restitution: 0,
    })
  );
  const axle = pin('axle', 0, 1.7);
  const upright = (id: string, x: number): Slider => ({
    id: `s_${id}`,
    targetId: id,
    targetLocal: CENTER,
    x,
    y: 0,
    angle: 90 * DEG,
    limitEnabled: false,
    minOffset: -1,
    maxOffset: 1,
    lockRotation: true,
    restAngle: 0,
  });
  return world({
    particles: [axle],
    bodies: isMoving ? [pan, counter] : [pan, counter, ...loads],
    sliders: isMoving
      ? [upright('counter', wheel)]
      : [upright('pan', -wheel), upright('counter', wheel)],
    pulleys: [
      {
        id: 'string',
        aId: 'pan',
        aLocal: CENTER,
        pulleyId: 'axle',
        bId: 'counter',
        bLocal: CENTER,
        radius: wheel,
        length: pulleyPath(pan, counter, axle, wheel)!.length,
      },
    ],
    circuits: [
      circuit(
        'coil',
        -wheel,
        -1.75,
        [
          {
            targetId: 'pan',
            targetLocal: CENTER,
            angle: 90 * DEG,
            shape: { kind: 'coil', turns: 50, radius: 0.1 },
            field: 0.2,
          },
        ],
        isMoving
          ? { closed: false, resistance: 2 }
          : { resistance: 2, source: { kind: 'position', maxVoltage: 3, k: 2, origin: 0 } }
      ),
    ],
    settings: { maxTrailLength: 0 },
  });
}

/** 縦のレールに沿って落ちる導体棒を 2 本並べ、つなぐ回路だけを変える */
function fallingBars(circuits: [Partial<Circuit>, Partial<Circuit>]): WorldState {
  const length = 0.8;
  const top = 1.8;
  const bottom = -0.6;
  const xs = [-1, 1];
  return world({
    particles: xs.map((x, i) =>
      pt(`bar${i}`, x, top, { mass: 0.1, radius: 6, color: i === 0 ? SKY : PINK })
    ),
    walls: xs.map((x, i) => wall(`w_stop${i}`, x - length / 2, bottom, x + length / 2, bottom, 0)),
    circuits: xs.map((x, i) =>
      circuit(`c${i}`, x, bottom - 0.65, [barOn(`bar${i}`, length, 90 * DEG)], circuits[i])
    ),
    settings: { magneticField: 2.5, maxTrailLength: 0 },
  });
}

function twoBarsOnRails(): WorldState {
  const end = 2.2;
  return world({
    particles: [
      pt('chaser', -end, 0.4, { vx: 1, mass: 0.5, radius: 7, color: SKY }),
      pt('target', -0.8, 0.4, { mass: 0.5, radius: 7, color: PINK }),
    ],
    walls: [wall('w_end', end, -0.2, end, 1, 0)],
    circuits: [
      // 棒→向かいの棒と一周するので、2 本目では正の電流の向きが逆になる
      circuit('rails', 0, -1, [barOn('chaser', 1, 0), barOn('target', 1, 180 * DEG)], {
        resistance: 4,
      }),
    ],
    settings: {
      gravityEnabled: false,
      magneticField: 1,
      maxTrailLength: 0,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
    },
  });
}

// --- 座標系 ---

const rotatingFrame = (omega: number, viewFromInertial = false): FieldSettings['frame'] => ({
  ...createFieldSettings().frame,
  kind: 'rotating',
  omega,
  viewFromInertial,
});

function coriolisThrow(): WorldState {
  // 回転台の中心から 6 方向へ投げる。慣性系では等速直線運動
  return world({
    particles: Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      return pt(`b${i}`, 0, 0, {
        vx: 0.3 * Math.cos(a),
        vy: 0.3 * Math.sin(a),
        color: COLORS[i],
        radius: 7,
      });
    }),
    settings: { gravityEnabled: false, maxTrailLength: 420, frame: rotatingFrame(0.9) },
  });
}

function foucault(): WorldState {
  const omega = 0.35;
  const x0 = 1.6;
  // 真上から見た振り子。中心へ引くばねで、小さな振れの復元力を表す
  return world({
    particles: [pin('center', 0, 0), pt('bob', x0, 0, { color: AMBER, radius: 11 })],
    springs: [{ id: 's_bob', aId: 'center', bId: 'bob', k: 9.8, damping: 0, restLength: 0 }],
    settings: { gravityEnabled: false, maxTrailLength: 500, frame: rotatingFrame(omega) },
  });
}

function acceleratingTrain(): WorldState {
  const hook = pin('hook', -0.7, 1.35);
  const bob = pt('bob', -0.7, 0.25, { color: AMBER, radius: 11 });
  return world({
    particles: [hook, bob],
    ropes: [{ id: 'rp_bob', aId: 'hook', bId: 'bob', length: 1.1 }],
    bodies: [
      body('b_ball', { kind: 'circle', radius: 0.13 }, 0.6, -0.57, { friction: 0.6 }),
      body('b_box', { kind: 'rect', width: 0.34, height: 0.3 }, 1.2, -0.55, {
        color: PINK,
        friction: 0.6,
      }),
    ],
    walls: [
      wall('w_floor', -1.9, -0.7, 1.9, -0.7, 0, 0.6),
      wall('w_roof', -1.9, 1.35, 1.9, 1.35, 0.3, 0),
      wall('w_back', -1.9, -0.7, -1.9, 1.35, 0.3, 0),
      wall('w_front', 1.9, -0.7, 1.9, 1.35, 0.3, 0),
    ],
    settings: {
      airDrag: 0.12,
      maxTrailLength: 120,
      frame: { ...createFieldSettings().frame, kind: 'accelerating', accelX: 3, accelY: 0 },
    },
  });
}

function terminalVelocity(): WorldState {
  return world({
    particles: [0.25, 1, 4].map((mass, i) =>
      pt(`m${i}`, (i - 1) * 0.9, 2.6, { mass, color: COLORS[i], radius: 6 + i * 4 })
    ),
    walls: [wall('w_ground', -2, -2.4, 2, -2.4, 0, 0.5)],
    settings: { quadraticDrag: 1, maxTrailLength: 200 },
  });
}

// --- 気体 ---

/** 箱だけの世界。重力はなく、粒子は箱の中で飛び回る */
function gasWorld(gasBoxes: GasBox[], settings: Partial<WorldSettings> = {}): WorldState {
  return world({ gasBoxes, settings: { gravityEnabled: false, ...settings } });
}

function maxwellGas(): WorldState {
  const box = createGasBox('gas', -1.8, -0.9, 3.6, 2.4);
  const w = gasWorld([box]);
  addGasParticles(w, box, 140, 0.5);
  return w;
}

function pistonGas(): WorldState {
  const box = createGasBox('gas', -1.7, -0.7, 3.2, 2);
  const w = gasWorld([box]);
  addGasParticles(w, box, 100, 0.4);
  box.targetWidth = 1.6;
  box.pistonSpeed = 0.1;
  return w;
}

function boyleGas(): WorldState {
  const narrow = createGasBox('narrow', -2, -0.7, 1.1, 2);
  const wide = createGasBox('wide', -0.4, -0.7, 2.2, 2);
  const w = gasWorld([narrow, wide]);
  for (const box of [narrow, wide]) addGasParticles(w, box, 50, 0.5);
  return w;
}

function heatedGas(): WorldState {
  const box = createGasBox('gas', -1.5, -0.7, 3, 2);
  const w = gasWorld([box]);
  addGasParticles(w, box, 100, 0.1);
  box.wallTemperature = 1;
  return w;
}

function mixingGas(): WorldState {
  const [left, bottom, width, height] = [-1.7, -0.8, 3.4, 2.2];
  // 半分の箱を左右に置いて詰めてから、1 つの箱に広げる
  const box = createGasBox('gas', left, bottom, width / 2, height);
  const w = gasWorld([box]);
  addGasParticles(w, box, 60, 1);
  box.x = left + width / 2;
  addGasParticles(w, box, 40, 0.1, { mass: 0.5, radius: 8, color: INKS.magenta });
  box.x = left;
  box.width = box.targetWidth = width;
  return w;
}

function atmosphereGas(): WorldState {
  const box = createGasBox('gas', -1.1, -1.3, 2.2, 3.2);
  const w = gasWorld([box], { gravityEnabled: true });
  box.wallTemperature = 0.6;
  addGasParticles(w, box, 120, 0.6);
  return w;
}

export const GALLERY_PRESETS: GalleryPreset[] = [
  {
    id: 'piston-crank',
    name: 'ピストンとクランク',
    category: '機械・からくり',
    description: '回る円盤の動きを、棒とスライダーが往復運動に変えます。自動車のエンジンは、これを逆向きに使っています。',
    build: pistonCrank,
  },
  {
    id: 'gear-train',
    name: '歯車とベルト',
    category: '機械・からくり',
    description: '左端の歯車だけをモーターで回します。かみ合う歯車は逆向きに、ベルトでつないだ円盤は同じ向きに回り、半径が2倍なら速さは半分になります。',
    build: gearTrain,
  },
  {
    id: 'coin-paradox',
    name: '回るコインの逆説',
    category: '機械・からくり',
    description: '同じ大きさのコインのまわりを、すべらずに1周します。円周が同じなので1回転しそうですが、実際には2回転します。円盤の中の線の向きに注目してください。',
    build: coinParadox,
  },
  {
    id: 'ellipse-compass',
    name: '楕円コンパス',
    category: '機械・からくり',
    description: '棒の2点が縦と横の溝の上だけを動きます。棒の中心は円を、先端のペンは楕円を描きます。',
    build: ellipseCompass,
  },
  {
    id: 'ragdoll-stairs',
    name: '階段を落ちる人形',
    category: '機械・からくり',
    description: 'ひじ・ひざ・首などの関節に、曲がる範囲の制限を付けた人形です。制限があるので、ひざは逆向きには折れません。',
    camera: { x: 0.3, y: 0.1, pixelsPerMeter: 118 },
    build: ragdollStairs,
  },
  {
    id: 'breaking-bridge',
    name: '重さに耐えられない橋',
    category: '機械・からくり',
    description: '板のつなぎ目は 320 N までしか耐えられません。軽い球は渡れますが、重い球が落ちてくると切れます。つなぎ目は限界に近いほど赤くなります。',
    camera: { x: 0, y: -0.1, pixelsPerMeter: 118 },
    build: breakingBridge,
  },
  {
    id: 'snapping-string',
    name: '切れる糸とハンマー投げ',
    category: '機械・からくり',
    description: 'だんだん速く回すと、糸の張力 mv²/r が増えていきます。40 N を超えると糸が切れ、球は円の接線の向きへまっすぐ飛んでいきます。',
    build: snappingString,
  },
  {
    id: 'cyclotron',
    name: 'サイクロトロン運動 (速くても周期は同じ)',
    category: '電磁気学',
    description: '一様な磁場の中を、速さの違う4つの電荷が回ります。速いほど円は大きくなりますが、周期 2πm/qB は同じなので同時に出発点へ戻ります。',
    build: cyclotron,
  },
  {
    id: 'exb-drift',
    name: 'E×B ドリフト (直交する電場と磁場)',
    category: '電磁気学',
    description: '上向きの電場と手前向きの磁場。電荷の符号や質量が違っても、平均ではどれも同じ速さ E/B で右へ流れます。',
    camera: { x: -0.6, y: 0, pixelsPerMeter: 130 },
    build: crossedFieldDrift,
  },
  {
    id: 'velocity-selector',
    name: '速度選別器',
    category: '電磁気学',
    description: '電気力と磁気力がつり合うのは速さ v = E/B = 2 m/s のときだけ。緑の粒子だけがまっすぐ進んですき間を通り抜けます。',
    build: velocitySelector,
  },
  {
    id: 'rutherford',
    name: 'ラザフォード散乱',
    category: '電磁気学',
    description: '正の電荷のビームを重い原子核に当てます。中心近くを狙った粒子ほど大きく曲がり、正面の粒子ははね返されます。',
    build: rutherford,
  },
  {
    id: 'charged-orbit',
    name: 'クーロン力でまわる負電荷',
    category: '電磁気学',
    description: '中心の正電荷に引かれて負電荷が回ります。距離の2乗に反比例する力なので、惑星と同じ円や楕円の軌道になります。',
    build: chargedOrbit,
  },
  {
    id: 'coriolis-throw',
    name: '回転台から投げたボール (コリオリ力)',
    category: '座標系',
    description: '回転台の上で見ると、力を受けないボールが渦を描いて曲がります。右の「慣性系から見た姿で描く」を入れると、同じ動きが直線に見えます。',
    build: coriolisThrow,
  },
  {
    id: 'foucault',
    name: 'フーコーの振り子 (真上から)',
    category: '座標系',
    description: '回転する地面から見ると、振り子の振れる面が少しずつ回り、花のような軌跡を描きます。地球の自転を示した有名な実験です。',
    build: foucault,
  },
  {
    id: 'accelerating-train',
    name: '発進する電車の中',
    category: '座標系',
    description: '右へ加速する電車の中の系です。後ろ向きの慣性力でつり革は tanθ = A/g だけ傾き、ボールは後ろへ転がります。摩擦のある箱は動きません。',
    build: acceleratingTrain,
  },
  {
    id: 'terminal-velocity',
    name: '終端速度 (重いほど速く落ちる)',
    category: '曲線・放物運動',
    description: '速度の2乗に比例する抵抗の中では、重力とつり合う速さ √(mg/c) で頭打ちになります。質量は左から 0.25・1・4 kg です。',
    build: terminalVelocity,
  },
  {
    id: 'pendulum-wave',
    name: 'ペンデュラムウェーブ (13連振り子)',
    category: '振り子・カオス',
    description: '長さが少しずつ違う13個の振り子。そろった動きがほどけて波やらせん模様になり、約40秒でまた全員がそろいます。',
    build: pendulumWave,
  },
  {
    id: 'chaos-fan',
    name: 'バタフライ効果 (6つの二重振り子)',
    category: '振り子・カオス',
    description: '初期角度が0.002radずつ違うだけの6つの二重振り子。最初はぴったり重なっていますが、やがて全く別の動きになります。',
    build: chaosFan,
  },
  {
    id: 'triple-pendulum',
    name: '三重振り子',
    category: '振り子・カオス',
    description: '二重振り子よりさらに激しいカオス。先端の軌跡は二度と同じ形になりません。',
    build: triplePendulum,
  },
  {
    id: 'swinging-atwood',
    name: '揺れるアトウッドの滑車',
    category: '振り子・カオス',
    description: '滑車の片側だけを揺らすと、重い側のおもりが遠心力で引き上げられ、軽い側が複雑な模様を描き続けます。',
    build: swingingAtwood,
  },
  {
    id: 'kapitza',
    name: 'カピッツァの逆立ち振り子',
    category: '振り子・カオス',
    description: '支点を高速で上下に振動させると、棒は逆立ちしたまま安定します (左)。振動しない棒は倒れてしまいます (右)。',
    build: kapitza,
  },
  {
    id: 'beat-pendulums',
    name: '共鳴する2つの振り子 (うなり)',
    category: '振り子・カオス',
    description: '弱いばねでつないだ2つの振り子。片方の揺れがもう片方へ完全に移り、また戻ってきます。',
    build: beatPendulums,
  },
  {
    id: 'whip-rope',
    name: 'しなるロープ (16連結)',
    category: '振り子・カオス',
    description: '水平に伸ばしたロープを放すと、エネルギーが先端に集まり、ムチのように加速します。',
    build: whipRope,
  },
  {
    id: 'string-wave',
    name: '弦を伝わる波と反射',
    category: 'ばね・波',
    description: 'ばねでつないだ弦の上を山形の波が進みます。固定端で反射すると、山が谷にひっくり返ります。',
    build: stringWave,
  },
  {
    id: 'resonance',
    name: '共振 (揺れるのは1つだけ)',
    category: 'ばね・波',
    description: '5つのおもりを同じ力・同じ1Hzで揺らします。固有振動数が1Hzの中央だけが大きく揺れ始めます。',
    build: resonance,
  },
  {
    id: 'spring-flower',
    name: 'ばねが描く花模様',
    category: 'ばね・波',
    description: '無重力でばねにつながれて回る3つの玉。近づいたり離れたりしながら、花びらのような軌跡を重ねます。',
    build: springFlower,
  },
  {
    id: 'slinky-drop',
    name: 'スリンキー落下 (宙に浮く下端)',
    category: 'ばね・波',
    description: '吊るしたばねの上端を放すと、縮みが届くまで下端は空中に止まって見えます。右の玉は同時に放した比較用です (弱い重力)。',
    build: slinkyDrop,
  },
  {
    id: 'jelly',
    name: 'ぷるぷるゼリー (ソフトボディ)',
    category: 'ばね・波',
    description: '質点をばねの網でつないだやわらかい物体。坂を転げ落ちて変形し、弾みます。',
    build: jelly,
  },
  {
    id: 'trampoline',
    name: 'トランポリン',
    category: 'ばね・波',
    description: 'ばねの膜の上で、ボールと箱が弾みながら互いに影響し合います。',
    build: trampoline,
  },
  {
    id: 'solar-system',
    name: 'ミニ太陽系 (月つき惑星)',
    category: '宇宙・天体',
    description: '内側の惑星ほど速く回ります。緑の惑星は、小さな月を連れて公転しています。',
    camera: { x: 0, y: 0, pixelsPerMeter: 115 },
    build: solarSystem,
  },
  {
    id: 'kepler-comets',
    name: 'ケプラーの第3法則 (同時に帰る彗星)',
    category: '宇宙・天体',
    description: '円から細長い楕円まで形は違っても、長半径が同じなら周期は同じ。4つの彗星は約4.1秒ごとに同時に出発点へ戻ります。',
    camera: { x: 0, y: 0, pixelsPerMeter: 115 },
    build: keplerComets,
  },
  {
    id: 'binary-stars',
    name: '連星をまわる惑星',
    category: '宇宙・天体',
    description: '互いに回り合う2つの恒星と、その外側を回る2つの惑星。太陽が2つある世界です。',
    camera: { x: 0, y: 0, pixelsPerMeter: 115 },
    build: binaryStars,
  },
  {
    id: 'three-body-moth',
    name: '3体問題 (蛾の軌道)',
    category: '宇宙・天体',
    description: '2013年に発表された3体問題の周期解の1つ。約15秒かけて、3つの星が蛾の羽のような模様を描きます。',
    camera: { x: 0, y: 0, pixelsPerMeter: 18 },
    build: threeBodyMoth,
  },
  {
    id: 'projectile-fan',
    name: '投げる角度くらべ (15°〜75°)',
    category: '曲線・放物運動',
    description: '同じ速さで角度だけ変えて投げます。45°が最も遠くへ飛び、30°と60°、15°と75°は同じ場所に落ちます。',
    build: projectileFan,
  },
  {
    id: 'monkey-hunting',
    name: 'モンキーハンティング',
    category: '曲線・放物運動',
    description: '玉を撃つと同時に的が落下を始めます。どちらも同じだけ落ちるので、まっすぐ狙った玉は必ず当たります。',
    build: monkeyHunting,
  },
  {
    id: 'loop-the-loop',
    name: '宙返りループ (高さの限界)',
    category: '曲線・放物運動',
    description: 'ループ半径の2.5倍より高い所から滑る青い玉は一周の頂上を越えますが、低い所からのピンクの玉は途中で落ちます。',
    build: loopTheLoop,
  },
  {
    id: 'galilean-cannon',
    name: 'すっとびボール (ガリレオの大砲)',
    category: '衝突・たくさんの玉',
    description: '玉を重ねて落とすと、一番上の玉が落とした高さの何倍も跳ね上がります。1段・2段・3段で比べられます。',
    build: galileanCannon,
  },
  {
    id: 'billiards',
    name: 'ビリヤードのブレイクショット',
    category: '衝突・たくさんの玉',
    description: '三角形に並んだ15個の玉へ手玉を撃ち込みます。1つの運動量が全体へ散らばっていきます (真上から見た図)。',
    build: billiards,
  },
  {
    id: 'brownian',
    name: 'ブラウン運動',
    category: '衝突・たくさんの玉',
    description: '飛び回る小さな粒子にぶつかられて、大きな粒子がふらふらと動きます。原子の存在を示した有名な現象です。',
    build: brownian,
  },
  {
    id: 'galton-board',
    name: 'ゴルトンボード (確率の山)',
    category: '衝突・たくさんの玉',
    description: '釘に当たるたびに左右へ分かれて落ちる30個の玉。中央付近が高い、釣り鐘形の分布に近づきます。',
    camera: { x: 0, y: 0.1, pixelsPerMeter: 125 },
    build: galtonBoard,
  },
  {
    id: 'bingo-machine',
    name: 'ビンゴマシン',
    category: '衝突・たくさんの玉',
    description: '丸いドラムの中で、回転する羽根が18個の玉を押し上げます。勢いのついた玉は遠心力で壁に張りつき、頂上でも落ちません。',
    build: bingoMachine,
  },
  {
    id: 'dominoes',
    name: 'ドミノ倒し',
    category: '剛体・積み木',
    description: 'ボールの一押しが、12枚のドミノを端から端まで順番に倒していきます。',
    build: dominoes,
  },
  {
    id: 'wrecking-ball',
    name: '鉄球クレーンと積み木',
    category: '剛体・積み木',
    description: 'ロープにつながれた重い鉄球が、ピラミッド状に積んだ箱を突き崩します。',
    build: wreckingBall,
  },
  {
    id: 'catapult',
    name: 'シーソー投石機',
    category: '剛体・積み木',
    description: 'シーソーの片側に重い箱を落とすと、反対側の小さな箱が勢いよく打ち上がります。',
    camera: { x: 0, y: 0.6, pixelsPerMeter: 110 },
    build: catapult,
  },
  {
    id: 'rolling-race',
    name: '滑る箱と転がる円盤の競走',
    category: '剛体・積み木',
    description: '同じ傾きの坂でも、転がる円盤は回転にもエネルギーを使うため、摩擦なしで滑る箱より遅くなります。',
    build: rollingRace,
  },
  {
    id: 'bowl-shapes',
    name: 'おわんの中の円盤・箱・三角',
    category: '剛体・積み木',
    description: '曲線台の上を、円盤は転がり、箱と三角は滑り降ります。ぶつかりながら行き来し、やがて底に落ち着きます。',
    build: bowlShapes,
  },
  {
    id: 'hanging-signs',
    name: '揺れる吊り看板 (紐とバネ)',
    category: '機械・からくり',
    description: '看板の角を2本の紐で吊り、その下に小さな板をバネで吊っています。剛体の好きな位置に紐やバネを付けられます。',
    build: hangingSigns,
  },
  {
    id: 'suspension-car',
    name: 'サスペンション付きの車',
    category: '機械・からくり',
    description: '車輪をアーム (棒) とバネで車体につないだ車が、でこぼこの谷を行き来します。バネの k や減衰を変えて乗り心地を比べてみましょう。',
    camera: { x: 0, y: -0.2, pixelsPerMeter: 82 },
    build: suspensionCar,
  },
  {
    id: 'jansen-legs',
    name: 'テオ・ヤンセン機構 (歩く脚)',
    category: '機械・からくり',
    description: '風で歩く巨大アート「ストランドビースト」の脚。クランクの回転だけで、足先が歩くような軌跡を描きます。',
    build: jansenLegs,
  },
  {
    id: 'peaucellier',
    name: 'ポースリエの直線機構',
    category: '機械・からくり',
    description: '棒と関節だけで、円運動 (黄) を完全な直線運動 (ピンク) に変えるからくり。1864年に発明されました。',
    build: peaucellier,
  },
  {
    id: 'kibble-moving',
    name: 'キッブルバランス 1 (コイルを一定の速さで動かす)',
    category: '回路',
    description: '磁場の中のコイルを、秒速3cmで下ろします。スイッチは開いているので電流は流れず、速さ v に比例した起電力 V₁ = Bℓv だけが読めます。',
    camera: { x: 0, y: 0.1, pixelsPerMeter: 120 },
    build: () => kibbleBalance('moving'),
  },
  {
    id: 'kibble-weighing',
    name: 'キッブルバランス 2 (電流で重さを支える)',
    category: '回路',
    description: '同じ装置の皿に、0.2kgのおもりを2つ載せました。皿が下がると電流が増え、電磁力 BℓI が重さとつり合って止まります。1の起電力と組み合わせると、Bℓを知らなくても質量が求まります。',
    camera: { x: 0, y: 0.1, pixelsPerMeter: 120 },
    build: () => kibbleBalance('weighing'),
  },
  {
    id: 'falling-bars',
    name: '磁場の中を落ちる導体棒',
    category: '回路',
    description: '落ちる棒に誘導電流が流れ、ブレーキがかかります。やがて重力とつり合って一定の速さになり、抵抗が2倍の右の棒は、2倍の速さで落ちます。',
    build: () => fallingBars([{ resistance: 1 }, { resistance: 2 }]),
  },
  {
    id: 'two-bars',
    name: '2本の導体棒 (離れていても押し合う)',
    category: '回路',
    description: 'レールを上から見た図です。青い棒だけを走らせると、誘導電流が青を遅く、赤紫を速くし、同じ速さにそろいます。運動量は変わらず、運動エネルギーの半分が熱になります。',
    build: twoBarsOnRails,
  },
  {
    id: 'bar-capacitor',
    name: '導体棒とコンデンサー',
    category: '回路',
    description: '左は抵抗、右はコンデンサーにつないだ棒です。左はすぐ一定の速さになりますが、右は電気をため続けるので、重力の10分の1の加速度でどんどん速くなります。',
    build: () =>
      fallingBars([{ resistance: 1 }, { resistance: 0.2, capacitance: 0.225 }]),
  },
  {
    id: 'bar-inductor',
    name: '導体棒とコイル (落ちた棒が戻ってくる)',
    category: '回路',
    description: '抵抗のない回路のコイルにつなぐと、落ちた棒は止まって引き返し、ばねにつるしたように往復します。インダクタンスが2倍の右は、振れ幅も2倍です。',
    build: () =>
      fallingBars([
        { resistance: 0, inductance: 1 },
        { resistance: 0, inductance: 2 },
      ]),
  },
  {
    id: 'gas-maxwell',
    name: '速さの分布 (マクスウェル分布)',
    category: '気体',
    description: '140個の粒子が、全員同じ速さで飛び始めます。ぶつかり合ううちに速い粒子と遅い粒子に分かれ、決まった形の分布に落ち着きます。',
    build: maxwellGas,
  },
  {
    id: 'gas-piston',
    name: 'ピストンで気体を押し縮める',
    category: '気体',
    description: '熱を通さない箱を、右のピストンがゆっくり半分に縮めます。粒子は近づいてくる壁にはね返されて速くなり、温度も圧力も上がります。',
    build: pistonGas,
  },
  {
    id: 'gas-boyle',
    name: '広さと圧力 (ボイルの法則)',
    category: '気体',
    description: '同じ数・同じ温度の気体を、広さが2倍違う箱に入れました。狭い箱の圧力は、広い箱のおよそ2倍になります。',
    build: boyleGas,
  },
  {
    id: 'gas-heating',
    name: '壁で温める気体',
    category: '気体',
    description: '冷たい気体を、熱い壁の箱に入れました。壁に触れた粒子から速くなり、やがて全体が壁と同じ温度になります。',
    build: heatedGas,
  },
  {
    id: 'gas-mixing',
    name: '熱い気体と冷たい気体',
    category: '気体',
    description: '軽くて熱い粒子（青）と、重くて冷たい粒子（赤紫）を混ぜます。同じ温度になっても、重い粒子のほうがゆっくり動きます。',
    build: mixingGas,
  },
  {
    id: 'gas-atmosphere',
    name: '重力と気体 (大気の濃さ)',
    category: '気体',
    description: '重力のある箱の気体は、下ほど濃く、上ほど薄くなります。温度を上げると、粒子が高い所まで広がります。',
    build: atmosphereGas,
  },
];
