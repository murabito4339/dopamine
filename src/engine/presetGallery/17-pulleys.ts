import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  GREEN,
  PALE,
  pin,
  PINK,
  pt,
  pulleyPath,
  SKY,
  SLATE,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { Particle, Pulley, RigidBody, Thruster, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '滑車',
  presets: [
    {
      id: 'pul-mass-difference',
      name: '質量差で変わる滑車の加速度',
      description: '3 組とも、おもりの合計は 4 kg です。左右の差は左から 0.4・0.8・1.2 kg で、差の分の重さが全体を動かすので、加速度は差に比例します。同じ時刻までに動いた距離は、左から 1:2:3 になっています。',
      build: massDifference,
    },
    {
      id: 'pul-table-and-weight',
      name: '水平な台の箱と吊るしたおもり',
      description: '上はなめらかな台の 3 kg の箱を 1 kg のおもりで、下は同じ箱を 9.8 N の力で直接引きます。おもりの重さも 9.8 N ですが、自分も加速するので、糸の張力は 7.4 N しかありません。そのため、上の箱のほうが遅れます。',
      build: tableAndWeight,
    },
    {
      id: 'pul-slope-and-weight',
      name: '坂の上の箱と吊るしたおもり',
      description: '傾き 30° のなめらかな坂で、2 kg の箱を引き下ろす力は、sin30° を掛けた 1 kg の重さと同じです。おもりが 0.6 kg の青は坂を下り、1 kg のピンクは止まったまま、1.6 kg の緑は坂を上ります。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 95, minWidth: 6.4 },
      build: slopeAndWeight,
    },
    {
      id: 'pul-movable',
      name: '動滑車 (力は半分、距離は 2 倍)',
      description: '左右とも、1.2 kg のおもりで 2 kg の荷物を引きます。左の定滑車では持ち上がりませんが、右の動滑車では 2 本の糸が荷物を支えるので、持ち上がります。その代わり、おもりは荷物の 2 倍の距離を下がります。',
      build: movablePulley,
    },
    {
      id: 'pul-pulley-on-pulley',
      name: '滑車に滑車をつるす',
      description: '左の組では、1 kg と 3 kg のおもりが動いているあいだ、それを掛けた滑車は、右側の 3 kg とつり合って止まっています。4 kg あるのに軽く見えるのは、下りる 3 kg のほうが、上がる 1 kg より重いためです。右の組のように、同じ 4 kg をひとかたまりにして掛けると、下がり始めます。',
      camera: { x: 0, y: 0.6, pixelsPerMeter: 105 },
      build: pulleyOnPulley,
    },
    {
      id: 'pul-self-lift',
      name: '自分で自分を引き上げるゴンドラ',
      description: '重さ 49 N のゴンドラに掛けた綱の端 (黄色) を、どちらも 27 N で引き下げます。左は地面の人が引くので持ち上がりません。右はゴンドラの中の人が引くので、綱に加えて、綱から受ける反作用も人とゴンドラを持ち上げ、27 N の 2 倍で昇ります。',
      build: selfLift,
    },
    {
      id: 'pul-four-strings',
      name: '組み滑車で 4 分の 1 の力',
      description: '4 kg の荷物を、4 本に折り返した 1 本の糸で支えます。1 本ずつが重さの 4 分の 1 を受け持つので、1.3 kg の黄色いおもりで持ち上がります。おもりは、荷物の 4 倍の距離を下がります。',
      camera: { x: 0, y: 0.3, pixelsPerMeter: 95 },
      build: fourStrings,
    },
  ],
});

/** 剛体は、床にこれだけ沈んだ所で落ち着く (m)。始めから沈めておく */
const SINK = 0.0014;

type End = Particle | { body: RigidBody; local: Vec2 };
const positionOf = (end: End): Vec2 =>
  'body' in end
    ? {
        x: end.body.x + end.local.x * Math.cos(end.body.angle) - end.local.y * Math.sin(end.body.angle),
        y: end.body.y + end.local.x * Math.sin(end.body.angle) + end.local.y * Math.cos(end.body.angle),
      }
    : end;

/** 輪に掛けた糸。長さは、今の位置でちょうど張る長さ */
function overWheel(id: string, a: End, axle: End, b: End, radius: number): Pulley {
  const path = pulleyPath(positionOf(a), positionOf(b), positionOf(axle), radius);
  const idOf = (end: End) => ('body' in end ? end.body.id : end.id);
  return {
    id,
    aId: idOf(a),
    ...('body' in a && { aLocal: a.local }),
    pulleyId: idOf(axle),
    ...('body' in axle && { pulleyLocal: axle.local }),
    bId: idOf(b),
    ...('body' in b && { bLocal: b.local }),
    radius,
    length: path!.length,
  };
}

/** 糸の途中を表す、ごく軽い点 */
const knot = (id: string, x: number, y: number) => pt(id, x, y, { mass: 0.01, radius: 3, color: SLATE });

const push = (id: string, targetKind: 'body' | 'particle', targetId: string, force: number, angle: number): Thruster => ({
  id,
  targetKind,
  targetId,
  localOffset: CENTER,
  localAngle: angle,
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

function massDifference(): WorldState {
  const radius = 0.25;
  const top = 2;
  const start = -0.2;
  const particles: Particle[] = [];
  const pulleys = [0.4, 0.8, 1.2].map((difference, i) => {
    const x = (i - 1) * 1.7;
    const axle = pin(`axle${i}`, x, top);
    const [light, heavy] = [-1, 1].map((side) => {
      const mass = 2 + (side * difference) / 2;
      return pt(`${side < 0 ? 'light' : 'heavy'}${i}`, x + side * radius, start, {
        mass,
        radius: 9 * Math.sqrt(mass),
        color: side < 0 ? PALE : COLORS[i],
      });
    });
    particles.push(axle, light, heavy);
    return overWheel(`rope${i}`, light, axle, heavy, radius);
  });
  return world({
    particles,
    pulleys,
    walls: [wall('floor', -2.4, -1.7, 2.4, -1.7, 0, 1)],
    settings: { maxTrailLength: 0 },
  });
}

function tableAndWeight(): WorldState {
  const radius = 0.12;
  const rows = [0.9, -1.1];
  const edge = 1;
  const box = (id: string, y: number, color: string) =>
    body(id, { kind: 'rect', width: 0.5, height: 0.36 }, -1.9, y + 0.18 - SINK, {
      mass: 3,
      friction: 0,
      restitution: 0,
      color,
    });
  const [upper, lower] = [box('upper', rows[0], SKY), box('lower', rows[1], PINK)];
  const axle = pin('axle', edge + 0.2, upper.y - radius);
  const weight = pt('weight', axle.x + radius, axle.y - 0.35, { color: AMBER, radius: 12 });
  return world({
    particles: [axle, weight],
    bodies: [upper, lower],
    pulleys: [overWheel('rope', { body: upper, local: { x: 0.25, y: 0 } }, axle, weight, radius)],
    thrusters: [push('pull', 'body', 'lower', 9.8, 0)],
    walls: [
      ...rows.map((y, i) => wall(`table${i}`, -2.4, y, edge, y, 0, 0)),
      ...rows.map((y, i) => wall(`stop${i}`, edge, y, edge, y + 0.3, 0, 0)),
      wall('floor', edge + 0.05, -1.5, 2.4, -1.5, 0, 1),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function slopeAndWeight(): WorldState {
  const tilt = 30 * DEG;
  const radius = 0.1;
  const length = 1.7;
  const [width, height] = [0.34, 0.22];
  const bottom = -0.5;
  const particles: Particle[] = [];
  const bodies: RigidBody[] = [];
  const parts = [0.6, 1, 1.6].map((mass, i) => {
    const x = (i - 1) * 2.1 - 0.85;
    const up = { x: Math.cos(tilt), y: Math.sin(tilt) };
    const normal = { x: -up.y, y: up.x };
    const top = { x: x + length * up.x, y: bottom + length * up.y };
    const s = 0.8;
    const lift = height / 2 - SINK;
    const box = body(
      `box${i}`,
      { kind: 'rect', width, height },
      x + s * up.x + lift * normal.x,
      bottom + s * up.y + lift * normal.y,
      { mass: 2, angle: tilt, friction: 0, restitution: 0, color: COLORS[i] }
    );
    // 糸が坂と平行になる位置に、輪を置く
    const axle = pin(
      `axle${i}`,
      top.x + 0.12 * up.x + (lift - radius) * normal.x,
      top.y + 0.12 * up.y + (lift - radius) * normal.y
    );
    const weight = pt(`weight${i}`, axle.x + radius, axle.y - 0.75, {
      mass,
      radius: 12 * Math.sqrt(mass),
      color: AMBER,
    });
    particles.push(axle, weight);
    bodies.push(box);
    return {
      rope: overWheel(`rope${i}`, { body: box, local: { x: width / 2, y: 0 } }, axle, weight, radius),
      walls: [
        wall(`slope${i}`, x, bottom, top.x, top.y, 0, 0),
        wall(`foot${i}`, x, bottom, x + 0.3 * normal.x, bottom + 0.3 * normal.y, 0, 0),
        wall(`side${i}`, top.x, top.y, top.x, bottom - 0.6, 0, 0),
        wall(`floor${i}`, top.x, bottom - 0.6, top.x + 0.4, bottom - 0.6, 0, 1),
      ],
    };
  });
  return world({
    particles,
    bodies,
    pulleys: parts.map((p) => p.rope),
    walls: parts.flatMap((p) => p.walls),
    settings: { maxTrailLength: 0 },
  });
}

const load = (id: string, x: number, y: number, mass: number, color: string, width = 0.5) =>
  body(id, { kind: 'rect', width, height: 0.36 }, x, y, { mass, restitution: 0, color });

function movablePulley(): WorldState {
  const r = 0.2;
  const [top, floor] = [2, -1.8];
  const weightOf = (id: string, x: number, y: number) => pt(id, x, y, { mass: 1.2, color: AMBER, radius: 12 });
  // 左: 定滑車だけ
  const leftAxle = pin('axle1', -1.4, top);
  const leftLoad = load('load1', -1.4 - r, 0.4, 2, SKY, 0.36);
  const leftWeight = weightOf('weight1', -1.4 + r, -1.3);
  // 右: 荷物に付けた動滑車。糸は、天井 → 動滑車 → 定滑車 → おもり
  const x = 0.9;
  const rightLoad = load('load2', x, floor + 0.18 - SINK, 2, PINK);
  const wheel = { body: rightLoad, local: { x: 0, y: 0.45 } };
  const hook = pin('hook', x - r, top);
  const middle = knot('knot', x + r, -0.7);
  const rightAxle = pin('axle2', x + 2 * r, top);
  const rightWeight = weightOf('weight2', x + 3 * r, 1.2);
  return world({
    particles: [leftAxle, leftWeight, hook, middle, rightAxle, rightWeight],
    bodies: [leftLoad, rightLoad],
    pulleys: [
      overWheel('rope1', { body: leftLoad, local: { x: 0, y: 0.18 } }, leftAxle, leftWeight, r),
      overWheel('rope2', hook, wheel, middle, r),
      overWheel('rope3', middle, rightAxle, rightWeight, r),
    ],
    walls: [
      wall('ceiling', -2, top + 0.3, 2, top + 0.3, 0, 0),
      wall('floor', -2.4, floor, 1.25, floor, 0, 1),
      wall('step', 1.25, -1, 2.2, -1, 0, 1),
    ],
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function pulleyOnPulley(): WorldState {
  const [top, floor] = [2.8, -1.6];
  const [R, r] = [0.45, 0.25];
  const weight = (id: string, x: number, y: number, mass: number, color: string) =>
    pt(id, x, y, { mass, color, radius: 10 * Math.sqrt(mass) });
  // 左: 吊るした滑車が動く。軸の重さの分だけ、相手も重くする
  const [x1, x2] = [-1.2, 1.4];
  const axle1 = pin('axle1', x1, top);
  const small = pt('small', x1 - R, 1.8, { mass: 0.02, radius: 5, color: SLATE });
  const light = weight('light', small.x - r, -1.2, 1, SKY);
  const heavy = weight('heavy', small.x + r, 0.5, 3, PINK);
  const balance1 = weight('balance1', x1 + R, 0.6, 3.02, AMBER);
  // 右: 4 kg のひとかたまり
  const axle2 = pin('axle2', x2, top);
  const lump = weight('lump', x2 - R, 0.6, 4, VIOLET);
  const balance2 = weight('balance2', x2 + R, 0.6, 3, AMBER);
  return world({
    particles: [axle1, small, light, heavy, balance1, axle2, lump, balance2],
    pulleys: [
      overWheel('rope1', small, axle1, balance1, R),
      overWheel('rope2', light, small, heavy, r),
      overWheel('rope3', lump, axle2, balance2, R),
    ],
    walls: [
      wall('floor', -2.4, floor, 2.4, floor, 0, 1),
      wall('shelf1', x1 + 0.2, 0.35, x1 + 0.8, 0.35, 0, 1),
      wall('shelf2', x2 - 0.8, -0.7, x2 - 0.15, -0.7, 0, 1),
    ],
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function selfLift(): WorldState {
  const [top, floor] = [2.2, -1.8];
  const r = 0.3;
  const [mass, force] = [5, 27];
  const down = -90 * DEG;
  const cabin = (id: string, x: number, color: string) =>
    body(id, { kind: 'rect', width: 1, height: 0.24 }, x, floor + 0.12 - SINK, { mass, restitution: 0, color });
  const hand = (id: string, x: number, y: number) => pt(id, x, y, { mass: 0.05, color: AMBER, radius: 7 });
  const upright = (id: string, x: number) => ({
    id: `guide_${id}`,
    targetId: id,
    targetLocal: CENTER,
    x,
    y: floor + 0.12 - SINK,
    angle: 90 * DEG,
    limitEnabled: true,
    minOffset: -0.05,
    maxOffset: 1.1,
    lockRotation: true,
    restAngle: 0,
  });
  const [x1, x2] = [-1.2, 1.2];
  const [ground, aboard] = [cabin('ground', x1 - r, SKY), cabin('aboard', x2, PINK)];
  const axles = [pin('axle1', x1, top), pin('axle2', x2, top)];
  const hands = [hand('hand1', x1 + r, 0.9), hand('hand2', x2 + r, 0.9)];
  return world({
    particles: [...axles, ...hands],
    bodies: [ground, aboard],
    pulleys: [
      overWheel('rope1', { body: ground, local: { x: 0, y: 0.12 } }, axles[0], hands[0], r),
      overWheel('rope2', { body: aboard, local: { x: -r, y: 0.12 } }, axles[1], hands[1], r),
    ],
    sliders: [upright('ground', ground.x), upright('aboard', aboard.x)],
    thrusters: [
      push('pull1', 'particle', 'hand1', force, down),
      push('pull2', 'particle', 'hand2', force, down),
      // 綱を引き下げた人が、綱から受ける反作用
      push('reaction', 'body', 'aboard', force, 90 * DEG),
    ],
    walls: [wall('floor', -2.4, floor, 2.4, floor, 0, 1)],
    settings: { substeps: 30, particleRestitution: 0, maxTrailLength: 0 },
  });
}

function fourStrings(): WorldState {
  const top = 2.6;
  const [wheelY, r] = [-1.2, 0.2];
  // 荷物の 2 つの輪が、x = ±gap にある。糸は x = −0.6 から 0.2 m おきに並ぶ
  const gap = 0.4;
  const box = load('load', 0, wheelY - 0.5, 4, PINK, 1.2);
  const wheel = (side: number) => ({ body: box, local: { x: side * gap, y: 0.5 } });
  const hook = pin('hook', -gap - r, top);
  const fixed = [pin('axle1', 0, top), pin('axle2', gap + 2 * r + 0.1, top)];
  const knots = [
    knot('knot1', -r, wheelY + 0.25),
    knot('knot2', r, top - 0.4),
    knot('knot3', gap + r, wheelY + 0.25),
  ];
  const weight = pt('weight', fixed[1].x + r + 0.1, 1.9, { mass: 1.3, color: AMBER, radius: 13 });
  const floor = box.y - 0.18 + SINK;
  return world({
    particles: [hook, ...fixed, ...knots, weight],
    bodies: [box],
    pulleys: [
      overWheel('rope1', hook, wheel(-1), knots[0], r),
      overWheel('rope2', knots[0], fixed[0], knots[1], r),
      overWheel('rope3', knots[1], wheel(1), knots[2], r),
      overWheel('rope4', knots[2], fixed[1], weight, r + 0.1),
    ],
    walls: [
      wall('ceiling', -1.4, top + 0.35, 1.8, top + 0.35, 0, 0),
      wall('floor', -1.4, floor, 0.7, floor, 0, 1),
      wall('step', 0.75, -0.8, 1.8, -0.8, 0, 1, GREEN),
    ],
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}
