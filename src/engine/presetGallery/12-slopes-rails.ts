import {
  bareWorld,
  body,
  definePresets,
  generateCurvePoints,
  GREEN,
  INKS,
  PINK,
  pt,
  PX,
  rampCurve,
  SKY,
  SLATE,
  VIOLET,
  world,
} from '../presetKit';
import type { CurveSpec, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '坂・レール',
  presets: [
    {
      id: 'moving-wedge',
      name: '動く三角台と滑る玉',
      description: '摩擦のない床に置いた直角三角台の上を玉が滑ると、反作用で三角台が後ろへ動きます。',
      build: movingWedge,
    },
    {
      id: 'rolling-race',
      name: '滑る箱と転がる円盤の競走',
      description: '同じ傾きの坂でも、転がる円盤は回転にもエネルギーを使うため、摩擦なしで滑る箱より遅くなります。',
      build: rollingRace,
    },
    {
      id: 'bowl-shapes',
      name: 'おわんの中の円盤・箱・三角',
      description: '曲線台の上を、円盤は転がり、箱と三角は滑り降ります。ぶつかりながら行き来し、やがて底に落ち着きます。',
      build: bowlShapes,
    },
    {
      id: 'loop-the-loop',
      name: '宙返りループ (高さの限界)',
      description: 'ループ半径の2.5倍より高い所から滑る青い玉は一周の頂上を越えますが、低い所からのピンクの玉は途中で落ちます。',
      build: loopTheLoop,
    },
    {
      id: 'cycloid-isochrone',
      name: 'サイクロイドの等時性 (同時到着)',
      description: 'サイクロイドレール上の異なる高さから同時に3つの玉を離すと、すべて同じ時刻に最下点へ到達します。',
      build: cycloidIsochrone,
    },
    {
      id: 'brachistochrone',
      name: '最速降下曲線 (サイクロイドと直線)',
      description: '曲線(サイクロイド)と直線の坂道で、どちらが早くゴールに到達するか比較できます。',
      build: brachistochrone,
    },
    {
      id: 'famous-curves-rail',
      name: '曲線レールを滑るビーズ',
      description: 'サイン波・円弧レールに拘束されたビーズが、両側から外れることなく曲線に沿って滑走します。',
      build: famousCurvesRail,
    },
  ],
});

function movingWedge(): WorldState {
  return bareWorld({
    particles: [
      {
        id: 'p1',
        label: '1',
        x: -0.78,
        y: 0.25,
        vx: 0,
        vy: 0,
        mass: 1.0,
        isFixed: false,
        color: INKS.blue,
        radius: 11,
        trail: [],
      },
    ],
    bodies: [
      {
        id: 'b_floor',
        label: '1',
        shape: { kind: 'rect', width: 6.5, height: 0.28 },
        motionType: 'static',
        x: 0,
        y: -1.0,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0,
        friction: 0,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_wedge',
        label: '2',
        shape: { kind: 'right-triangle', width: 1.8, height: 1.1 },
        motionType: 'dynamic',
        x: -0.4,
        y: -0.86 + 1.1 / 3,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 2.5,
        restitution: 0,
        friction: 0,
        color: INKS.magenta,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
    ],
    settings: { substeps: 24 },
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
