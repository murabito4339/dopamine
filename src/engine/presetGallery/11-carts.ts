import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  PINK,
  pt,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { RigidBody, Thruster, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '動く台と小物体',
  presets: [
    {
      id: 'cart-free-pendulum',
      name: '台車から吊るした振り子',
      description: '左は固定した台から、右はおもりと同じ重さの自由に動く台車から、同じ長さの振り子を吊るします。右では台車がおもりと逆へ同じ幅だけ動き、全体の重心は黄色い印の真上から横に動きません。おもりは半分の長さの振り子のように振れるので、周期は左の約 0.7 倍です。',
      build: freePendulum,
    },
    {
      id: 'cart-pushed-wedge',
      name: '押された三角台の上で止まる箱',
      description: '傾き 15° のなめらかな三角台を、上から 3 N・7.9 N・14 N で押します。台の加速度が g tan15° になる 7.9 N では、箱が受ける垂直抗力だけで、重さを支えて一緒に加速できるので、箱は台の同じ所に止まって見えます。弱いと滑り落ち、強いと坂を上ります。',
      build: pushedWedge,
    },
    {
      id: 'cart-pulley-table',
      name: '滑車の付いた動く台',
      description: 'なめらかな台の上の 2 kg の箱と、横に吊るした 0.5 kg のおもりを糸でつなぎ、台を上から 4 N・15.9 N・26 N で押します。15.9 N のときだけ、箱を加速させる力がおもりの重さと等しくなり、台に対してどちらも止まります。弱いとおもりが下がり、強いと上がります。',
      build: pulleyTable,
    },
    {
      id: 'cart-rough-wedge',
      name: '粗い三角台の上を滑る箱',
      description: 'なめらかな床に、傾き 25° の三角台を置きます。摩擦係数 0.6 の上の組では、箱が滑らず、台も全体も止まったままです。0.1 の下の組では、箱が右へ滑り落ちるにつれて、台は左へ押されます。横向きの運動量の合計は、どちらも 0 のままです。',
      build: roughWedge,
    },
    {
      id: 'cart-plank-wall',
      name: '壁に何度も当たる板と箱',
      description: '箱を載せた板が、右の壁で弾性衝突します。当たるたびに板だけが逆向きになり、箱が板の上を滑ります。上のように板 (1 kg) が箱 (3 kg) より軽いと、何度も壁へ戻って当たり、最後は壁ぎわで止まります。下のように板が重いと、箱を連れて壁から離れていきます。',
      build: plankAndWall,
    },
    {
      id: 'cart-spring-block',
      name: '台車に載せた、ばねとおもり',
      description: '上は固定した台、下は自由に動く台車です。どちらも 1 kg のおもりを、同じばねで台の左端につなぎます。1 kg の台車は、おもりといつも逆向きに同じ幅だけ揺れます。両方が動く分だけ周期は短くなり、上の約 0.71 倍です (換算質量が 0.5 kg になるため)。',
      build: springBlock,
    },
  ],
});

/** 剛体は、床にこれだけ沈んだ所で落ち着く (m)。始めから沈めておく */
const SINK = 0.0014;

const push = (id: string, targetId: string, force: number): Thruster => ({
  id,
  targetKind: 'body',
  targetId,
  localOffset: CENTER,
  localAngle: 0,
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

const rect = (id: string, width: number, height: number, x: number, y: number, opt: Partial<RigidBody> = {}) =>
  body(id, { kind: 'rect', width, height }, x, y, { friction: 0, restitution: 0, ...opt });

/** 何段かのなめらかな床と、両端の壁 */
const lanes = (rows: number[], half = 2.6, height = 0.5) =>
  rows.flatMap((y, i) => [
    wall(`floor${i}`, -half, y, half, y, 0, 0),
    wall(`left${i}`, -half, y, -half, y + height, 0, 0),
    wall(`right${i}`, half, y, half, y + height, 0, 0),
  ]);

function freePendulum(): WorldState {
  const [length, angle, y] = [1.4, 20 * DEG, 1.3];
  const shape = { width: 0.6, height: 0.2 };
  const swing = length * Math.sin(angle);
  const columns = [-1.3, 1.2];
  // 右は、重心が真ん中に来るように、台車とおもりを左右へ半分ずつずらす
  const carts = columns.map((x, i) =>
    rect(`cart${i}`, shape.width, shape.height, i ? x + swing / 2 : x, y, {
      motionType: i ? 'dynamic' : 'static',
      color: SLATE,
    })
  );
  const bobs = carts.map((cart, i) =>
    pt(`bob${i}`, cart.x - swing, y - 0.1 - length * Math.cos(angle), { color: COLORS[i], radius: 13 })
  );
  return world({
    particles: bobs,
    bodies: carts,
    rods: carts.map((cart, i) => ({ id: `rod${i}`, aId: cart.id, aLocal: { x: 0, y: -0.1 }, bId: bobs[i].id, length })),
    sliders: [
      {
        id: 'rail',
        targetId: 'cart1',
        targetLocal: CENTER,
        x: columns[1],
        y,
        angle: 0,
        limitEnabled: true,
        minOffset: -0.9,
        maxOffset: 0.9,
        lockRotation: true,
        restAngle: 0,
      },
    ],
    walls: columns.map((x, i) => wall(`mark${i}`, x, -0.6, x, -0.95, 0, 0, AMBER)),
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

/** 右下がりの三角台と、その上の箱 */
function wedgeWithBox(
  i: number,
  x: number,
  floor: number,
  angle: number,
  { width, wedgeMass, boxMass, mu, along, color }: {
    width: number;
    wedgeMass: number;
    boxMass: number;
    mu: number;
    /** 箱の中心の位置。台の上の端から、坂に沿って測る */
    along: number;
    color: string;
  }
): RigidBody[] {
  const height = width * Math.tan(angle);
  const [bw, bh] = [0.3, 0.2];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const top = { x: x - width / 3, y: floor + height - SINK };
  const lift = bh / 2 - SINK;
  return [
    body(`wedge${i}`, { kind: 'right-triangle', width, height }, x, floor + height / 3 - SINK, {
      mass: wedgeMass,
      friction: 1,
      restitution: 0,
      color: AMBER,
    }),
    rect(`box${i}`, bw, bh, top.x + along * c + lift * s, top.y - along * s + lift * c, {
      mass: boxMass,
      angle: -angle,
      friction: mu * mu,
      color,
    }),
  ];
}

function pushedWedge(): WorldState {
  const angle = 15 * DEG;
  const [wedgeMass, boxMass] = [2, 1];
  const rows = [1.4, 0, -1.4];
  const exact = (wedgeMass + boxMass) * 9.8 * Math.tan(angle);
  return world({
    bodies: rows.flatMap((y, i) =>
      wedgeWithBox(i, -1.9, y, angle, { width: 1.6, wedgeMass, boxMass, mu: 0, along: 0.75, color: COLORS[i] })
    ),
    thrusters: [3, exact, 14].map((force, i) => push(`push${i}`, `wedge${i}`, force)),
    walls: lanes(rows),
    settings: { substeps: 100, maxTrailLength: 0 },
  });
}

function pulleyTable(): WorldState {
  const [tableMass, boxMass, weightMass] = [4, 2, 0.5];
  const rows = [1.3, -0.2, -1.7];
  const exact = ((tableMass + boxMass + weightMass) * 9.8 * weightMass) / boxMass;
  const [w, h] = [1.3, 0.6];
  const [bw, bh] = [0.34, 0.24];
  const size = 0.18;
  const x = -1.8;
  const parts = rows.map((y, i) => {
    const table = rect(`table${i}`, w, h, x, y + h / 2 - SINK, { mass: tableMass, color: AMBER });
    const box = rect(`box${i}`, bw, bh, x, y + h + bh / 2 - 2 * SINK, { mass: boxMass, color: COLORS[i] });
    const weight = rect(`weight${i}`, size, size, x + w / 2 + size / 2 - SINK, y + 0.34, {
      mass: weightMass,
      color: SLATE,
    });
    // 糸が、箱からは水平に、おもりへは鉛直になる位置に滑車を置く。輪の半径を付けると、強く押した組の計算が発散する
    const axle = { x: weight.x, y: box.y };
    const a = { x: box.x + bw / 2, y: box.y };
    const b = { x: weight.x, y: weight.y + size / 2 };
    return {
      bodies: [table, box, weight],
      rope: {
        id: `rope${i}`,
        aId: box.id,
        aLocal: { x: bw / 2, y: 0 },
        pulleyId: table.id,
        pulleyLocal: { x: axle.x - table.x, y: axle.y - table.y },
        bId: weight.id,
        bLocal: { x: 0, y: size / 2 },
        length: axle.x - a.x + axle.y - b.y,
      },
      // 箱が台から落ちたり、おもりが滑車に当たったりしないように、前後の動きを綱で止める
      stops: [-1, 1].map((side) => ({
        id: `stop${i}_${side}`,
        aId: table.id,
        aLocal: { x: (side * w) / 2, y: h / 2 + 0.03 },
        bId: box.id,
        bLocal: { x: (side * bw) / 2, y: 0.03 - bh / 2 },
        length: w / 2 - bw / 2 + 0.24,
      })),
    };
  });
  return world({
    bodies: parts.flatMap((p) => p.bodies),
    pulleys: parts.map((p) => p.rope),
    ropes: parts.flatMap((p) => p.stops),
    thrusters: [4, exact, 26].map((force, i) => push(`push${i}`, `table${i}`, force)),
    walls: lanes(rows),
    settings: { substeps: 50, maxTrailLength: 0 },
  });
}

function roughWedge(): WorldState {
  const angle = 25 * DEG;
  const rows = [0.5, -1.2];
  return world({
    bodies: rows.flatMap((y, i) =>
      wedgeWithBox(i, 0, y, angle, {
        width: 1.8,
        wedgeMass: 2,
        boxMass: 1,
        mu: [0.6, 0.1][i],
        along: 0.35,
        color: [SKY, PINK][i],
      })
    ),
    walls: [
      ...lanes(rows),
      ...rows.map((y, i) => wall(`start${i}`, -0.6, y - 0.03, -0.6, y - 0.25, 0, 0)),
    ],
    settings: { substeps: 60, maxTrailLength: 0 },
  });
}

function plankAndWall(): WorldState {
  const rows = [
    { y: 0.6, plank: 1, box: 3, mu: 0.2, color: SKY },
    { y: -1, plank: 2, box: 1, mu: 0.4, color: PINK },
  ];
  const [length, thick] = [2.2, 0.16];
  const x = -0.4;
  const size = { width: 0.4, height: 0.3 };
  return world({
    bodies: rows.flatMap(({ y, plank, box, mu, color }, i) => [
      rect(`plank${i}`, length, thick, x, y + thick / 2 - SINK, { mass: plank, vx: 2, friction: 1, color: AMBER }),
      rect(`box${i}`, size.width, size.height, x - 0.8, y + thick + size.height / 2 - 2 * SINK, {
        mass: box,
        vx: 2,
        friction: mu * mu,
        color,
      }),
    ]),
    walls: rows.flatMap(({ y }, i) => [
      wall(`floor${i}`, -2.7, y, 1.6, y, 0, 0),
      wall(`left${i}`, -2.7, y, -2.7, y + 0.5, 0, 0),
      wall(`right${i}`, 1.6, y, 1.6, y + 0.8, 1, 0),
    ]),
    settings: { substeps: 120, maxTrailLength: 0 },
  });
}

function springBlock(): WorldState {
  const rows = [0.5, -1.1];
  const [w, h] = [2, 0.24];
  const size = 0.32;
  const [k, rest, stretch] = [10, 0.9, 0.45];
  return world({
    bodies: rows.flatMap((y, i) => [
      rect(`cart${i}`, w, h, 0, y + h / 2 - (i ? SINK : 0), {
        motionType: i ? 'dynamic' : 'static',
        color: i ? AMBER : SLATE,
      }),
      rect(`block${i}`, size, size, -w / 2 + rest + stretch + size / 2, y + h + size / 2 - (i ? 2 : 1) * SINK, {
        color: COLORS[i],
      }),
    ]),
    springs: rows.map((_, i) => ({
      id: `spring${i}`,
      aId: `cart${i}`,
      aLocal: { x: -w / 2, y: h / 2 + 0.04 },
      bId: `block${i}`,
      bLocal: { x: -size / 2, y: 0.04 - size / 2 },
      k,
      damping: 0,
      restLength: rest,
    })),
    walls: lanes(rows, 2.2, 0.3),
    settings: { maxTrailLength: 0 },
  });
}
