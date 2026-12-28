import {
  AMBER,
  bareWorld,
  body,
  CENTER,
  circleIntersection,
  definePresets,
  DEG,
  GREEN,
  hinge,
  INKS,
  localToWorld,
  pin,
  PINK,
  pt,
  rampCurve,
  rodBetween,
  ROSE,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Rod, Slider, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '機械・からくり',
  presets: [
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
      id: 'piston-crank',
      name: 'ピストンとクランク',
      description: '回る円盤の動きを、棒とスライダーが往復運動に変えます。自動車のエンジンは、これを逆向きに使っています。',
      build: pistonCrank,
    },
    {
      id: 'four-bar-linkage',
      name: '4節リンク機構 (クランク・ロッカー)',
      description: 'モーター駆動のクランク回転運動を、連結棒を介してロッカーの往復揺動運動へ変換します。',
      build: fourBarLinkage,
    },
    {
      id: 'ellipse-compass',
      name: '楕円コンパス',
      description: '棒の2点が縦と横の溝の上だけを動きます。棒の中心は円を、先端のペンは楕円を描きます。',
      build: ellipseCompass,
    },
    {
      id: 'peaucellier',
      name: 'ポースリエの直線機構',
      description: '棒と関節だけで、円運動 (黄) を完全な直線運動 (ピンク) に変えるからくり。1864年に発明されました。',
      build: peaucellier,
    },
    {
      id: 'jansen-legs',
      name: 'テオ・ヤンセン機構 (歩く脚)',
      description: '風で歩く巨大アート「ストランドビースト」の脚。クランクの回転だけで、足先が歩くような軌跡を描きます。',
      build: jansenLegs,
    },
    {
      id: 'motor-pendulum',
      name: 'モーターとねじりばね',
      description: 'モーター付き回転アームと、ねじりばねで復元する3質点アーム・ピン連結振り子の実験です。',
      build: motorPendulum,
    },
    {
      id: 'suspension-car',
      name: 'サスペンション付きの車',
      description: '車輪をアーム (棒) とばねで車体につないだ車が、でこぼこの谷を行き来します。ばねの k や減衰を変えて乗り心地を比べてみましょう。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 82 },
      build: suspensionCar,
    },
    {
      id: 'thruster-lander',
      name: 'スラスター付きのロケット',
      description: '周期スラスターと手動噴射スラスターを備えた剛体ブロック。姿勢回転と浮遊制御を実験できます。',
      build: thrusterLander,
    },
  ],
});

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

// 4節リンク座標（厳密幾何計算済み）
const linkAx = -0.6;

const linkAy = 0.7;
const linkBx = 0.43081;
const linkBy = 1.08396;
const linkO2x = 0.6;
const linkO2y = 0.2;

function fourBarLinkage(): WorldState {
  return bareWorld({
    bodies: [
      {
        id: 'b_crank',
        label: '1',
        shape: { kind: 'rect', width: 0.58, height: 0.11 },
        motionType: 'dynamic',
        x: -0.6,
        y: 0.45,
        angle: Math.PI / 2,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.2,
        restitution: 0.3,
        friction: 0.1,
        color: INKS.blue,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_coupler',
        label: '2',
        shape: { kind: 'rect', width: 1.18, height: 0.11 },
        motionType: 'dynamic',
        x: (linkAx + linkBx) / 2,
        y: (linkAy + linkBy) / 2,
        angle: Math.atan2(linkBy - linkAy, linkBx - linkAx),
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.5,
        restitution: 0.3,
        friction: 0.1,
        color: INKS.ochre,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_rocker',
        label: '3',
        shape: { kind: 'rect', width: 0.98, height: 0.11 },
        motionType: 'dynamic',
        x: (linkO2x + linkBx) / 2,
        y: (linkO2y + linkBy) / 2,
        angle: Math.atan2(linkBy - linkO2y, linkBx - linkO2x),
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.4,
        restitution: 0.3,
        friction: 0.1,
        color: INKS.magenta,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
    ],
    pulleys: [],
    torsionSprings: [],
    sliders: [],
    gears: [],
    hinges: [
      {
        id: 'h_o1',
        bodyAId: 'b_crank',
        bodyBId: null,
        localAnchorA: { x: -0.25, y: 0 },
        localAnchorB: { x: -0.6, y: 0.2 },
        motorEnabled: true,
        motorSpeed: 2.8,
        maxMotorTorque: 40,
        springEnabled: false,
        springK: 0,
        springDamping: 0,
        restAngle: 0,
      },
      {
        id: 'h_ab',
        bodyAId: 'b_crank',
        bodyBId: 'b_coupler',
        noCollide: true,
        localAnchorA: { x: 0.25, y: 0 },
        localAnchorB: { x: -0.55, y: 0 },
        motorEnabled: false,
        motorSpeed: 0,
        maxMotorTorque: 10,
        springEnabled: false,
        springK: 0,
        springDamping: 0,
        restAngle: 0,
      },
      {
        id: 'h_bc',
        bodyAId: 'b_coupler',
        bodyBId: 'b_rocker',
        noCollide: true,
        localAnchorA: { x: 0.55, y: 0 },
        localAnchorB: { x: 0.45, y: 0 },
        motorEnabled: false,
        motorSpeed: 0,
        maxMotorTorque: 10,
        springEnabled: false,
        springK: 0,
        springDamping: 0,
        restAngle: 0,
      },
      {
        id: 'h_o2',
        bodyAId: 'b_rocker',
        bodyBId: null,
        localAnchorA: { x: -0.45, y: 0 },
        localAnchorB: { x: linkO2x, y: linkO2y },
        motorEnabled: false,
        motorSpeed: 0,
        maxMotorTorque: 10,
        springEnabled: false,
        springK: 0,
        springDamping: 0,
        restAngle: 0,
      },
    ],
    thrusters: [],
    gasBoxes: [],
    circuits: [],
    settings: { substeps: 24, maxTrailLength: 200 },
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

function motorPendulum(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p_a', label: '1', x: -1.45, y: -0.05, vx: 0, vy: 0, mass: 1.0, isFixed: true, color: INKS.steel, radius: 6, trail: [] },
      { id: 'p_c', label: '2', x: -1.0, y: -0.75, vx: 0, vy: 0, mass: 1.0, isFixed: true, color: INKS.silver, radius: 7, trail: [] },
      { id: 'p_b', label: '3', x: -0.35, y: -0.25, vx: 0, vy: 0, mass: 0.8, isFixed: false, color: INKS.green, radius: 10, trail: [] },
    ],
    bodies: [
      {
        id: 'b_arm',
        label: '1',
        shape: { kind: 'rect', width: 1.4, height: 0.14 },
        motionType: 'dynamic',
        x: 0.75,
        y: 0.65,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 2.0,
        restitution: 0.7,
        friction: 0.1,
        color: INKS.blue,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_link',
        label: '2',
        shape: { kind: 'rect', width: 0.9, height: 0.12 },
        motionType: 'dynamic',
        x: 1.7,
        y: 0.65,
        angle: 0.3,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.0,
        restitution: 0.7,
        friction: 0.1,
        color: INKS.magenta,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_ball',
        label: '3',
        shape: { kind: 'circle', radius: 0.2 },
        motionType: 'dynamic',
        x: -0.5,
        y: 1.2,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.0,
        restitution: 0.75,
        friction: 0.2,
        color: INKS.ochre,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
    ],
    rods: [
      { id: 'r_ac', aId: 'p_a', bId: 'p_c', length: Math.hypot(0.45, 0.7) },
      { id: 'r_cb', aId: 'p_c', bId: 'p_b', length: Math.hypot(0.65, 0.5) },
    ],
    pulleys: [],
    torsionSprings: [
      {
        id: 'ts_1',
        aId: 'p_a',
        centerId: 'p_c',
        bId: 'p_b',
        k: 12,
        damping: 0.25,
        restAngle: Math.PI * 0.45,
      },
    ],
    sliders: [],
    gears: [],
    hinges: [
      {
        id: 'h_motor',
        bodyAId: 'b_arm',
        bodyBId: null,
        localAnchorA: { x: -0.55, y: 0 },
        localAnchorB: { x: 0.2, y: 0.65 },
        motorEnabled: true,
        motorSpeed: 3.2,
        maxMotorTorque: 25,
        springEnabled: false,
        springK: 10,
        springDamping: 0.3,
        restAngle: 0,
      },
      {
        id: 'h_link',
        bodyAId: 'b_arm',
        bodyBId: 'b_link',
        noCollide: true,
        localAnchorA: { x: 0.6, y: 0 },
        localAnchorB: { x: -0.35, y: 0 },
        motorEnabled: false,
        motorSpeed: 0,
        maxMotorTorque: 10,
        springEnabled: true,
        springK: 4,
        springDamping: 0.15,
        restAngle: 0,
      },
    ],
    thrusters: [],
    gasBoxes: [],
    circuits: [],
    settings: { substeps: 24, maxTrailLength: 180 },
  });
}

/** ばねとダンパーで車輪を支える車 */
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
    // 棒（アーム）が前後位置を決め、ばねが上下の揺れを受け止める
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

function thrusterLander(): WorldState {
  return bareWorld({
    bodies: [
      {
        id: 'b_floor',
        label: '1',
        shape: { kind: 'rect', width: 6.8, height: 0.3 },
        motionType: 'static',
        x: 0,
        y: -1.25,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 100,
        restitution: 0.35,
        friction: 0.5,
        color: INKS.slate,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_craft',
        label: '2',
        shape: { kind: 'rect', width: 0.65, height: 0.85 },
        motionType: 'dynamic',
        x: -0.8,
        y: 0.5,
        angle: 0,
        vx: 0.3,
        vy: 0,
        omega: 0,
        mass: 1.8,
        restitution: 0.25,
        friction: 0.4,
        color: INKS.blue,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
      {
        id: 'b_probe',
        label: '3',
        shape: { kind: 'equilateral-triangle', size: 0.65 },
        motionType: 'dynamic',
        x: 1.0,
        y: 0.2,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        mass: 1.5,
        restitution: 0.4,
        friction: 0.4,
        color: INKS.magenta,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
        trail: [],
      },
    ],
    pulleys: [],
    torsionSprings: [],
    hinges: [],
    sliders: [],
    gears: [],
    thrusters: [
      {
        id: 'th_main',
        targetKind: 'body',
        targetId: 'b_craft',
        localOffset: { x: 0, y: -0.42 },
        localAngle: Math.PI / 2,
        mode: 'manual',
        force: 26,
        oscAmplitude: 0,
        oscFreq: 1,
        manualActive: true,
      },
      {
        id: 'th_osc',
        targetKind: 'body',
        targetId: 'b_probe',
        localOffset: { x: 0, y: -0.18 },
        localAngle: Math.PI / 2,
        mode: 'oscillating',
        force: 15,
        oscAmplitude: 10,
        oscFreq: 0.8,
        manualActive: false,
      },
    ],
    gasBoxes: [],
    circuits: [],
    settings: { airDrag: 0.25, substeps: 20, maxTrailLength: 180 },
  });
}
