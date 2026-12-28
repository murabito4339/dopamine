import {
  AMBER,
  bareWorld,
  body,
  COLORS,
  definePresets,
  floorBody,
  GREEN,
  hueInk,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  rampCurve,
  ROSE,
  SKY,
  SLATE,
  VIOLET,
  world,
} from '../presetKit';
import type { Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '剛体・積み木',
  presets: [
    {
      id: 'moving-wedge',
      name: '動く三角台と滑る玉',
      description: '摩擦のない床に置いた直角三角台の上を玉が滑ると、反作用で三角台が後ろへ動きます。',
      build: movingWedge,
    },
    {
      id: 'rigid-shapes',
      name: '剛体（円・四角・三角）の転がり',
      description: '傾斜台の上を円盤・長方形・正三角形・直角三角形が衝突・回転しながら転がります。',
      build: rigidShapes,
    },
    {
      id: 'dominoes',
      name: 'ドミノ倒し',
      description: 'ボールの一押しが、12枚のドミノを端から端まで順番に倒していきます。',
      build: dominoes,
    },
    {
      id: 'wrecking-ball',
      name: '鉄球クレーンと積み木',
      description: 'ロープにつながれた重い鉄球が、ピラミッド状に積んだ箱を突き崩します。',
      build: wreckingBall,
    },
    {
      id: 'catapult',
      name: 'シーソー投石機',
      description: 'シーソーの片側に重い箱を落とすと、反対側の小さな箱が勢いよく打ち上がります。',
      camera: { x: 0, y: 0.6, pixelsPerMeter: 110 },
      build: catapult,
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

function rigidShapes(): WorldState {
  return bareWorld({
    bodies: [
      {
        id: 'b_ramp',
        label: '1',
        shape: { kind: 'rect', width: 3.2, height: 0.2 },
        motionType: 'static',
        x: -0.9,
        y: 0.5,
        angle: -0.35,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0.3,
        friction: 0.35,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_floor',
        label: '2',
        shape: { kind: 'rect', width: 6.5, height: 0.28 },
        motionType: 'static',
        x: 0,
        y: -1.1,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0.3,
        friction: 0.45,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_circle',
        label: '3',
        shape: { kind: 'circle', radius: 0.24 },
        motionType: 'dynamic',
        x: -1.9,
        y: 1.3,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.5,
        restitution: 0.4,
        friction: 0.4,
        color: INKS.blue,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_tri',
        label: '4',
        shape: { kind: 'equilateral-triangle', size: 0.45 },
        motionType: 'dynamic',
        x: 0.7,
        y: -0.2,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.2,
        restitution: 0.25,
        friction: 0.45,
        color: INKS.ochre,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_box',
        label: '5',
        shape: { kind: 'rect', width: 0.5, height: 0.5 },
        motionType: 'dynamic',
        x: 1.35,
        y: -0.7,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 2.0,
        restitution: 0.2,
        friction: 0.45,
        color: INKS.green,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
    ],
    settings: { maxTrailLength: 100 },
  });
}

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
