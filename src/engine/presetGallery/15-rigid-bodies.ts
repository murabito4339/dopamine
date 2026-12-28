import {
  AMBER,
  bareWorld,
  body,
  COLORS,
  definePresets,
  DEG,
  floorBody,
  hinge,
  hueInk,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  ROSE,
  SKY,
  SLATE,
  VIOLET,
  world,
} from '../presetKit';
import type { BodyShape, HingeJoint, RigidBody, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '剛体・積み木',
  presets: [
    {
      id: 'rigid-shapes',
      name: '剛体の転がり (円・四角・三角)',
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
      id: 'catapult',
      name: 'シーソー投石機',
      description: 'シーソーの片側に重い箱を落とすと、反対側の小さな箱が勢いよく打ち上がります。',
      camera: { x: 0, y: 0.6, pixelsPerMeter: 110 },
      build: catapult,
    },
    {
      id: 'wrecking-ball',
      name: '鉄球クレーンと積み木',
      description: 'ロープにつながれた重い鉄球が、ピラミッド状に積んだ箱を突き崩します。',
      build: wreckingBall,
    },
    {
      id: 'breaking-bridge',
      name: '重さに耐えられない橋',
      description: '板のつなぎ目は 320 N までしか耐えられません。軽い球は渡れますが、重い球が落ちてくると切れます。つなぎ目は限界に近いほど赤くなります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 118 },
      build: breakingBridge,
    },
    {
      id: 'ragdoll-stairs',
      name: '階段を落ちる人形',
      description: 'ひじ・ひざ・首などの関節に、曲がる範囲の制限を付けた人形です。制限があるので、ひざは逆向きには折れません。',
      camera: { x: 0.3, y: 0.1, pixelsPerMeter: 118 },
      build: ragdollStairs,
    },
  ],
});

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
