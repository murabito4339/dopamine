import {
  AMBER,
  body,
  CENTER,
  definePresets,
  DEG,
  GREEN,
  hinge,
  localToWorld,
  PINK,
  pt,
  ROSE,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type {
  BodyShape,
  HingeJoint,
  RigidBody,
  Rod,
  Slider,
  Vec2,
  WorldState,
} from '../types';

export default definePresets({
  field: '力学',
  category: '機械・からくり',
  presets: [
    {
      id: 'piston-crank',
      name: 'ピストンとクランク',
      description: '回る円盤の動きを、棒とスライダーが往復運動に変えます。自動車のエンジンは、これを逆向きに使っています。',
      build: pistonCrank,
    },
    {
      id: 'gear-train',
      name: '歯車とベルト',
      description: '左端の歯車だけをモーターで回します。かみ合う歯車は逆向きに、ベルトでつないだ円盤は同じ向きに回り、半径が2倍なら速さは半分になります。',
      build: gearTrain,
    },
    {
      id: 'coin-paradox',
      name: '回るコインの逆説',
      description: '同じ大きさのコインのまわりを、すべらずに1周します。円周が同じなので1回転しそうですが、実際には2回転します。円盤の中の線の向きに注目してください。',
      build: coinParadox,
    },
    {
      id: 'ellipse-compass',
      name: '楕円コンパス',
      description: '棒の2点が縦と横の溝の上だけを動きます。棒の中心は円を、先端のペンは楕円を描きます。',
      build: ellipseCompass,
    },
    {
      id: 'ragdoll-stairs',
      name: '階段を落ちる人形',
      description: 'ひじ・ひざ・首などの関節に、曲がる範囲の制限を付けた人形です。制限があるので、ひざは逆向きには折れません。',
      camera: { x: 0.3, y: 0.1, pixelsPerMeter: 118 },
      build: ragdollStairs,
    },
    {
      id: 'breaking-bridge',
      name: '重さに耐えられない橋',
      description: '板のつなぎ目は 320 N までしか耐えられません。軽い球は渡れますが、重い球が落ちてくると切れます。つなぎ目は限界に近いほど赤くなります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 118 },
      build: breakingBridge,
    },
    {
      id: 'snapping-string',
      name: '切れる糸とハンマー投げ',
      description: 'だんだん速く回すと、糸の張力 mv²/r が増えていきます。40 N を超えると糸が切れ、球は円の接線の向きへまっすぐ飛んでいきます。',
      build: snappingString,
    },
  ],
});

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
