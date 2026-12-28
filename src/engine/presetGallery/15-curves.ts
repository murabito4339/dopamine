import {
  AMBER,
  bareWorld,
  COLORS,
  definePresets,
  distance,
  generateCurvePoints,
  INKS,
  PINK,
  pt,
  PX,
  rampCurve,
  SKY,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { CurveSpec, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '曲線・放物運動',
  presets: [
    {
      id: 'cycloid-isochrone',
      name: 'サイクロイドの等時性 (同時到着)',
      description: 'サイクロイドレール上の異なる高さから同時に3つの玉を離すと、すべて同じ時刻に最下点へ到達します。',
      build: cycloidIsochrone,
    },
    {
      id: 'famous-curves-rail',
      name: '有名曲線レール拘束 (ビーズ運動)',
      description: 'サイン波・円弧レールに拘束されたビーズが、両側から外れることなく曲線に沿って滑走します。',
      build: famousCurvesRail,
    },
    {
      id: 'brachistochrone',
      name: '最速降下曲線 (サイクロイド vs 直線)',
      description: '曲線(サイクロイド)と直線の坂道で、どちらが早くゴールに到達するか比較できます。',
      build: brachistochrone,
    },
    {
      id: 'terminal-velocity',
      name: '終端速度 (重いほど速く落ちる)',
      description: '速度の2乗に比例する抵抗の中では、重力とつり合う速さ √(mg/c) で頭打ちになります。質量は左から 0.25・1・4 kg です。',
      build: terminalVelocity,
    },
    {
      id: 'projectile-fan',
      name: '投げる角度くらべ (15°〜75°)',
      description: '同じ速さで角度だけ変えて投げます。45°が最も遠くへ飛び、30°と60°、15°と75°は同じ場所に落ちます。',
      build: projectileFan,
    },
    {
      id: 'monkey-hunting',
      name: 'モンキーハンティング',
      description: '玉を撃つと同時に的が落下を始めます。どちらも同じだけ落ちるので、まっすぐ狙った玉は必ず当たります。',
      build: monkeyHunting,
    },
    {
      id: 'loop-the-loop',
      name: '宙返りループ (高さの限界)',
      description: 'ループ半径の2.5倍より高い所から滑る青い玉は一周の頂上を越えますが、低い所からのピンクの玉は途中で落ちます。',
      build: loopTheLoop,
    },
  ],
});

const cycloidRadius = 0.75;
const cycloidSpec: CurveSpec = {
  kind: 'cycloid',
  originX: -1.3,
  originY: 1.6,
  span: cycloidRadius * Math.PI,
  amplitude: cycloidRadius * 2,
  cycles: 1.0,
  segments: 48,
};
const cycloidEndX = -1.3 + cycloidRadius * Math.PI;
const cycloidDrop = cycloidRadius * 2;

const isoR = 0.85;
const isoSpec: CurveSpec = {
  kind: 'cycloid',
  originX: -Math.PI * isoR,
  originY: 1.15,
  span: 2 * Math.PI * isoR,
  amplitude: 2 * isoR,
  cycles: 2.0,
  segments: 96,
};
const isoPts = generateCurvePoints(isoSpec);

const railSineSpec: CurveSpec = {
  kind: 'sine',
  originX: 0,
  originY: 0.9,
  span: 4.0,
  amplitude: 0.42,
  cycles: 1.5,
  segments: 84,
};
const railSinePts = generateCurvePoints(railSineSpec);

const railArcSpec: CurveSpec = {
  kind: 'arc',
  originX: 0,
  originY: -1.05,
  span: 2.6,
  amplitude: 1.05,
  cycles: 1.55,
  segments: 72,
};
const railArcPts = generateCurvePoints(railArcSpec);

function cycloidIsochrone(): WorldState {
  return bareWorld({
    particles: [
      {
        id: 'p_high',
        label: '1',
        x: isoPts[6].x,
        y: isoPts[6].y,
        vx: 0,
        vy: 0,
        mass: 1.0,
        isFixed: false,
        color: INKS.blue,
        radius: 10,
        trail: [],
      },
      {
        id: 'p_mid',
        label: '2',
        x: isoPts[24].x,
        y: isoPts[24].y,
        vx: 0,
        vy: 0,
        mass: 1.0,
        isFixed: false,
        color: INKS.ochre,
        radius: 10,
        trail: [],
      },
      {
        id: 'p_right',
        label: '3',
        x: isoPts[82].x,
        y: isoPts[82].y,
        vx: 0,
        vy: 0,
        mass: 1.0,
        isFixed: false,
        color: INKS.magenta,
        radius: 10,
        trail: [],
      },
    ],
    curves: [
      {
        id: 'c_iso',
        mode: 'rail',
        spec: isoSpec,
        points: isoPts,
        restitution: 0,
        friction: 0,
        color: INKS.blue,
      },
    ],
    settings: { substeps: 24, maxTrailLength: 180 },
  });
}

function famousCurvesRail(): WorldState {
  return bareWorld({
    particles: [
      {
        id: 'p_sine',
        label: '1',
        x: railSinePts[1].x,
        y: railSinePts[1].y,
        vx: 1.5,
        vy: 0,
        mass: 1.0,
        isFixed: false,
        color: INKS.blue,
        radius: 10,
        trail: [],
      },
      {
        id: 'p_arc',
        label: '2',
        x: railArcPts[2].x,
        y: railArcPts[2].y,
        vx: 0,
        vy: 0,
        mass: 1.0,
        isFixed: false,
        color: INKS.magenta,
        radius: 10,
        trail: [],
      },
    ],
    curves: [
      {
        id: 'c_rail_sine',
        mode: 'rail',
        spec: railSineSpec,
        points: railSinePts,
        restitution: 0,
        friction: 0,
        color: INKS.blue,
      },
      {
        id: 'c_rail_arc',
        mode: 'rail',
        spec: railArcSpec,
        points: railArcPts,
        restitution: 0,
        friction: 0,
        color: INKS.magenta,
      },
    ],
    settings: { substeps: 24, maxTrailLength: 200 },
  });
}

function brachistochrone(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p1', label: '1', x: -1.24, y: 1.65, vx: 0, vy: 0, mass: 1, isFixed: false, color: INKS.blue, radius: 10, trail: [] },
      { id: 'p2', label: '2', x: -1.24, y: 0.02, vx: 0, vy: 0, mass: 1, isFixed: false, color: INKS.magenta, radius: 10, trail: [] },
    ],
    walls: [
      { id: 'w_line', x1: -1.3, y1: -0.05, x2: cycloidEndX, y2: -0.05 - cycloidDrop, restitution: 0, friction: 0, color: INKS.magenta },
      { id: 'w_stop1', x1: cycloidEndX + 0.08, y1: 1.6 - cycloidDrop - 0.1, x2: cycloidEndX + 0.08, y2: 1.6 - cycloidDrop + 0.4, restitution: 0.2, friction: 0.1, color: INKS.slate },
      { id: 'w_stop2', x1: cycloidEndX + 0.08, y1: -0.05 - cycloidDrop - 0.1, x2: cycloidEndX + 0.08, y2: -0.05 - cycloidDrop + 0.4, restitution: 0.2, friction: 0.1, color: INKS.slate },
    ],
    curves: [
      {
        id: 'c_cycloid',
        mode: 'ramp',
        spec: cycloidSpec,
        points: generateCurvePoints(cycloidSpec),
        restitution: 0,
        friction: 0,
        color: INKS.blue,
      },
    ],
    settings: { substeps: 24, maxTrailLength: 180 },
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
