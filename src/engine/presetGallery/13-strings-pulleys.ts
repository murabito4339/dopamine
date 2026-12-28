import {
  AMBER,
  bareWorld,
  body,
  CENTER,
  definePresets,
  hinge,
  INKS,
  pin,
  PINK,
  pt,
  ROSE,
  SKY,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { BodyShape, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '糸・滑車',
  presets: [
    {
      id: 'atwood-pulley',
      name: '固定滑車と動滑車',
      description: '固定滑車と動滑車を組み合わせた複合滑車。質量差による加速度と張力の分配を観察できます。',
      build: atwoodPulley,
    },
    {
      id: 'swinging-atwood',
      name: '揺れるアトウッドの滑車',
      description: '滑車の片側だけを揺らすと、重い側のおもりが遠心力で引き上げられ、軽い側が複雑な模様を描き続けます。',
      build: swingingAtwood,
    },
    {
      id: 'cut-circular-motion',
      name: '円運動の糸を切る',
      description: '右下のボタンを押すと糸が切れます。玉は外側へではなく、切れた瞬間に進んでいた向き、つまり円の接線の方向へまっすぐ飛んでいきます。',
      build: cutCircularMotion,
    },
    {
      id: 'snapping-string',
      name: '切れる糸とハンマー投げ',
      description: 'だんだん速く回すと、糸の張力 mv²/r が増えていきます。40 N を超えると糸が切れ、球は円の接線の向きへまっすぐ飛んでいきます。',
      build: snappingString,
    },
    {
      id: 'cut-hanging-spring',
      name: 'ばねでつないだ2つの玉の糸を切る',
      description: '1秒後に上の糸が切れます。ばねの伸びはすぐには変わらないので、切れた直後の加速度は、上の玉が 2g、下の玉は 0 です。遅い再生で見ると、下の玉が少しのあいだ宙に止まって見えます。',
      build: cutHangingSpring,
    },
    {
      id: 'hanging-signs',
      name: '揺れる吊り看板 (紐とばね)',
      description: '看板の角を2本の紐で吊り、その下に小さな板をばねで吊っています。剛体の好きな位置に紐やばねを付けられます。',
      build: hangingSigns,
    },
  ],
});

function atwoodPulley(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p_top1', label: '1', x: -0.55, y: 1.45, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 7, trail: [] },
      { id: 'p_top2', label: '2', x: 0.55, y: 1.45, vx: 0, vy: 0, mass: 1, isFixed: true, color: INKS.steel, radius: 7, trail: [] },
      { id: 'p_left', label: '3', x: -0.95, y: 0.35, vx: 0, vy: 0, mass: 1.4, isFixed: false, color: INKS.blue, radius: 11, trail: [] },
      { id: 'p_mid', label: '4', x: 0.0, y: 0.65, vx: 0, vy: 0, mass: 0.4, isFixed: false, color: INKS.ochre, radius: 8, trail: [] },
      { id: 'p_load', label: '5', x: 0.0, y: 0.05, vx: 0, vy: 0, mass: 2.2, isFixed: false, color: INKS.magenta, radius: 13, trail: [] },
      { id: 'p_right', label: '6', x: 0.95, y: 0.55, vx: 0, vy: 0, mass: 1.2, isFixed: false, color: INKS.green, radius: 10, trail: [] },
    ],
    rods: [{ id: 'rod_load', aId: 'p_mid', bId: 'p_load', length: 0.6 }],
    pulleys: [
      { id: 'pl_1', pulleyId: 'p_top1', aId: 'p_left', bId: 'p_mid', length: 2.15 },
      { id: 'pl_2', pulleyId: 'p_top2', aId: 'p_mid', bId: 'p_right', length: 1.97 },
    ],
    torsionSprings: [],
    hinges: [],
    sliders: [],
    gears: [],
    thrusters: [],
    gasBoxes: [],
    circuits: [],
    settings: { substeps: 24, maxTrailLength: 160 },
  });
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

function cutCircularMotion(): WorldState {
  const length = 0.9;
  return world({
    particles: [pin('center', 0, 0.2), pt('ball', length, 0.2, { vy: 2.5, color: PINK })],
    ropes: [{ id: 'string', aId: 'center', bId: 'ball', length }],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'button' },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'string' },
      },
    ],
    settings: { gravityEnabled: false, maxTrailLength: 200 },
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

function cutHangingSpring(): WorldState {
  const k = 20;
  const natural = 0.5;
  const top = pin('hook', 0, 2.2);
  const upper = pt('upper', 0, 1.8, { color: PINK });
  // 始めから、下の玉の重さとつり合う長さに伸ばしておく
  const lower = pt('lower', 0, 1.8 - natural - 9.8 / k, { color: SKY });
  return world({
    particles: [top, upper, lower],
    ropes: [{ id: 'string', aId: 'hook', bId: 'upper', length: 0.4 }],
    springs: [springBetween(upper, lower, k, 0, natural)],
    walls: [wall('w_ground', -1.5, -1.9, 1.5, -1.9, 0, 1)],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'string' },
      },
    ],
    settings: { maxTrailLength: 0 },
  });
}

/** 紐とばねで吊った看板 */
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
