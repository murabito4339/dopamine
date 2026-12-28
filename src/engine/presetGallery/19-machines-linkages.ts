import {
  AMBER,
  body,
  circleIntersection,
  definePresets,
  localToWorld,
  pin,
  PINK,
  pt,
  rampCurve,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  world,
} from '../presetKit';
import type { BodyShape, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '機械・からくり',
  presets: [
    {
      id: 'hanging-signs',
      name: '揺れる吊り看板 (紐とバネ)',
      description: '看板の角を2本の紐で吊り、その下に小さな板をバネで吊っています。剛体の好きな位置に紐やバネを付けられます。',
      build: hangingSigns,
    },
    {
      id: 'suspension-car',
      name: 'サスペンション付きの車',
      description: '車輪をアーム (棒) とバネで車体につないだ車が、でこぼこの谷を行き来します。バネの k や減衰を変えて乗り心地を比べてみましょう。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 82 },
      build: suspensionCar,
    },
    {
      id: 'jansen-legs',
      name: 'テオ・ヤンセン機構 (歩く脚)',
      description: '風で歩く巨大アート「ストランドビースト」の脚。クランクの回転だけで、足先が歩くような軌跡を描きます。',
      build: jansenLegs,
    },
    {
      id: 'peaucellier',
      name: 'ポースリエの直線機構',
      description: '棒と関節だけで、円運動 (黄) を完全な直線運動 (ピンク) に変えるからくり。1864年に発明されました。',
      build: peaucellier,
    },
  ],
});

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
