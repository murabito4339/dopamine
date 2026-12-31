import {
  AMBER,
  body,
  CENTER,
  COLORS,
  definePresets,
  DEG,
  G0,
  GREEN,
  hinge,
  hueInk,
  pin,
  PINK,
  pt,
  rodBetween,
  SKY,
  SLATE,
  world,
} from '../presetKit';
import type { HingeJoint, Particle, RigidBody, Rod, WorldState } from '../types';

const WIDE = { x: 0, y: 0.25, pixelsPerMeter: 130, minWidth: 5.4 };

export default definePresets({
  field: '力学',
  category: '振り子・カオス',
  presets: [
    {
      id: 'pend-lengths',
      name: '振り子の長さと周期',
      description:
        '長さが 0.4 m・0.9 m・1.6 m の振り子です。周期は長さの平方根に比例するので、比は 2:3:4 になります。長さが 4 倍の振り子が 1 往復するあいだに、いちばん短い振り子は 2 往復します。',
      build: lengths,
    },
    {
      id: 'pend-masses',
      name: 'おもりの重さと振り子の周期',
      description:
        '長さが同じで、おもりが左から 0.5 kg・2 kg・8 kg の振り子です。重いほど重力も大きいですが、そのぶん動きにくいので、3 つはずっとそろって振れます。',
      camera: WIDE,
      build: masses,
    },
    {
      id: 'pend-large-swing',
      name: '大きく振ると周期が延びる',
      description:
        '同じ長さの棒の振り子を、左から 15°・60°・120° の振れ幅で同時に放します。小さく振ったものに比べて、60° では周期が約 7%、120° では約 37% 長く、だんだんずれていきます。',
      camera: WIDE,
      build: largeSwing,
    },
    {
      id: 'pend-bar-and-string',
      name: '棒の振り子と糸の振り子',
      description:
        '左は、長さ 1.5 m の一様な棒の端を留めた振り子です。その 2/3 の長さ 1.0 m の糸の振り子 (中央) とは、ずっとそろって振れます。棒と同じ長さ 1.5 m の糸の振り子 (右) は、もっとゆっくり振れます。',
      camera: WIDE,
      build: barAndString,
    },
    {
      id: 'pend-shortest-period',
      name: '周期が最も短くなる支点',
      description:
        '長さ 1.6 m の同じ棒を、左は端で、中央は中心から 0.46 m の所で、右は中心から 0.15 m の所で留めました。周期は約 2.1 秒・1.9 秒・2.5 秒で、中心からの距離が長さの 1/√12 倍の中央が最も短くなります。',
      camera: WIDE,
      build: shortestPeriod,
    },
    {
      id: 'pend-kater',
      name: 'ケーターの可逆振り子',
      description:
        '同じ 1.5 m の棒を、左は端で、中央は反対の端から 0.5 m の所で留めました。2 つの周期は同じです。このとき支点どうしの距離 1.0 m が、同じ周期の糸の振り子 (右) の長さになり、重力加速度を正確に測れます。',
      camera: WIDE,
      build: kater,
    },
    {
      id: 'pend-torsion',
      name: 'ねじり振り子',
      description:
        '同じねじりばねに付けた、同じ重さの円盤です (真上から)。半径の比は 1:2:3 で、慣性モーメントは半径の 2 乗に比例するので、周期の比も 1:2:3 になります。円盤の中の線の向きで比べられます。',
      camera: WIDE,
      build: torsion,
    },
    {
      id: 'pend-hanging-chain',
      name: '重い鎖の振り子',
      description:
        '上の端だけを留めた、重さが一様な鎖です。左から、途中で動かない点 (節) が 0 個・1 個・2 個の揺れ方をしています。節が多いほど速く揺れ、振動数の比は約 1:2.2:3.2 です。弦のような整数比にはなりません。',
      camera: WIDE,
      build: hangingChain,
    },
    {
      id: 'pend-circling-pivot',
      name: '支点が円を描く振り子',
      description:
        '回る腕の先に、棒の振り子を付けました。左はゆっくり回すので、棒は下を向いたまま揺れ続けます。右は速く回すので、遠心力が重力よりずっと大きくなり、棒は腕の外へ伸びたまま一緒に回ります。',
      camera: WIDE,
      build: circlingPivot,
    },
    {
      id: 'pend-sideways-shake',
      name: '横に揺らすと斜めで安定する振り子',
      description:
        '支点を毎秒 15 回、左右に 6 cm ずつ揺らします。放した所は真下から 15° ですが、振り子は真下へは戻らず、左右それぞれ約 57° 傾いた向きで落ち着きます。速く揺らすと、棒を揺れの向きに垂直から遠ざける力が平均として残るからです。',
      camera: WIDE,
      build: sidewaysShake,
    },
    {
      id: 'pend-small-double',
      name: '小さく振った二重振り子',
      description:
        '左は 2 つのおもりが同じ向きに、中央は逆向きに、それぞれ一定の周期で揺れ続ける始め方です。右は 2 つを足し合わせた始め方で、左と中央の動きの和とほぼ同じ動きを続けます。小さな振れでは、カオスになりません。',
      camera: WIDE,
      build: smallDouble,
    },
    {
      id: 'pend-shared-beam',
      name: '同じ板に吊るした 2 つの振り子',
      description:
        '片方だけを振って放します。左の板は横に動けて、動きには抵抗が働きます。2 つが同じ向きに揺れる成分は板を動かして失われるので、数秒で、逆向きにそろった揺れだけが残ります。右の固定した板では、片方だけが揺れ続けます。',
      camera: WIDE,
      build: sharedBeam,
    },
  ],
});

/** 支点と、angle だけ傾けた棒の先のおもり */
function pendulum(
  id: string,
  x: number,
  y: number,
  length: number,
  angle: number,
  opt: Partial<Particle> = {}
): { particles: Particle[]; rod: Rod } {
  const pivot = pin(`pin_${id}`, x, y);
  const bob = pt(`bob_${id}`, x + length * Math.sin(angle), y - length * Math.cos(angle), opt);
  return { particles: [pivot, bob], rod: rodBetween(pivot, bob) };
}

/** 中心から d の所を (x, y) に留めた、一様な棒 */
function barPendulum(
  id: string,
  x: number,
  y: number,
  length: number,
  d: number,
  angle: number,
  color: string
): { bar: RigidBody; axis: HingeJoint } {
  return {
    bar: body(
      `bar_${id}`,
      { kind: 'rect', width: 0.07, height: length },
      x + d * Math.sin(angle),
      y - d * Math.cos(angle),
      { angle, color }
    ),
    axis: hinge(`axis_${id}`, `bar_${id}`, { x: 0, y: d }, { x, y }),
  };
}

function lengths(): WorldState {
  const pivot = pin('pivot', 0, 1.7);
  const angle = 12 * DEG;
  const bobs = [0.4, 0.9, 1.6].map((length, i) =>
    pt(`bob${i}`, length * Math.sin(angle), pivot.y - length * Math.cos(angle), { color: COLORS[i] })
  );
  return world({
    particles: [pivot, ...bobs],
    rods: bobs.map((bob) => rodBetween(pivot, bob)),
    settings: { maxTrailLength: 30 },
  });
}

function masses(): WorldState {
  const items = [0.5, 2, 8].map((mass, i) =>
    pendulum(`${i}`, -1.7 + 1.7 * i, 1.6, 1.4, 25 * DEG, {
      mass,
      radius: 10 * Math.cbrt(mass),
      color: COLORS[i],
    })
  );
  return world({
    particles: items.flatMap((p) => p.particles),
    rods: items.map((p) => p.rod),
    settings: { maxTrailLength: 30 },
  });
}

function largeSwing(): WorldState {
  const items = [15, 60, 120].map((angle, i) =>
    pendulum(`${i}`, [-1.9, -0.25, 1.65][i], 0.6, 0.85, angle * DEG, { color: COLORS[i] })
  );
  return world({
    particles: items.flatMap((p) => p.particles),
    rods: items.map((p) => p.rod),
    settings: { maxTrailLength: 40, substeps: 40 },
  });
}

function barAndString(): WorldState {
  const angle = 25 * DEG;
  const { bar, axis } = barPendulum('a', -1.7, 1.5, 1.5, 0.75, angle, SKY);
  const strings = [
    pendulum('b', 0, 1.5, 1, angle, { color: PINK }),
    pendulum('c', 1.6, 1.5, 1.5, angle, { color: AMBER }),
  ];
  return world({
    bodies: [bar],
    hinges: [axis],
    particles: strings.flatMap((p) => p.particles),
    rods: strings.map((p) => p.rod),
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function shortestPeriod(): WorldState {
  const length = 1.6;
  const bars = [length / 2, length / Math.sqrt(12), 0.15].map((d, i) =>
    barPendulum(`${i}`, -1.6 + 1.6 * i, 0.9, length, d, 12 * DEG, COLORS[i])
  );
  return world({
    bodies: bars.map((b) => b.bar),
    hinges: bars.map((b) => b.axis),
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function kater(): WorldState {
  const length = 1.5;
  const angle = 15 * DEG;
  const bars = [0.75, 0.25].map((d, i) =>
    barPendulum(`${i}`, -1.6 + 1.6 * i, 1.1, length, d, angle, COLORS[i])
  );
  const string = pendulum('string', 1.6, 1.1, 1, angle, { color: AMBER });
  return world({
    bodies: bars.map((b) => b.bar),
    hinges: bars.map((b) => b.axis),
    particles: string.particles,
    rods: [string.rod],
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function torsion(): WorldState {
  const discs = [0.25, 0.5, 0.75].map((radius, i) => ({
    x: [-2.2, -1.05, 0.65][i] + 0.35,
    radius,
    id: `disc${i}`,
    color: COLORS[i],
  }));
  return world({
    bodies: discs.map(({ id, x, radius, color }) =>
      body(id, { kind: 'circle', radius }, x, 0.3, { angle: 100 * DEG, color })
    ),
    hinges: discs.map(({ id, x }) =>
      hinge(`axis_${id}`, id, CENTER, { x, y: 0.3 }, { springEnabled: true, springK: 0.6 })
    ),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

/** 粒を棒でつないだ鎖。始めの形は、小さな揺れの固有の形 (下の端から順に求める) */
function hangingChain(): WorldState {
  const count = 14;
  const step = 1.8 / count;
  const particles: Particle[] = [];
  const rods: Rod[] = [];
  [
    { omega: 2.80140, size: 0.3 },
    { omega: 6.31475, size: 0.14 },
    { omega: 9.41563, size: 0.07 },
  ].forEach(({ omega, size }, i) => {
    // 下の端の粒は、半分の長さのぶんの重さだけを持つ
    const mass = (k: number) => (k === count ? 0.05 : 0.1);
    const shifts = new Array<number>(count + 1).fill(0);
    shifts[count] = size;
    let load = 0;
    let force = 0;
    for (let k = count; k > 0; k--) {
      load += mass(k) * G0;
      force += mass(k) * omega * omega * shifts[k];
      shifts[k - 1] = shifts[k] - (step * force) / load;
    }
    const x0 = -1.6 + 1.6 * i;
    let y = 1.6;
    const chain = shifts.map((shift, k) => {
      if (k === 0) return pin(`pin${i}`, x0, y);
      y -= Math.sqrt(step * step - (shift - (k === 1 ? 0 : shifts[k - 1])) ** 2);
      return pt(`c${i}_${k}`, x0 + shift, y, { mass: mass(k), radius: 5, color: hueInk([205, 325, 40][i]) });
    });
    particles.push(...chain);
    chain.slice(1).forEach((p, k) => rods.push(rodBetween(chain[k], p)));
  });
  return world({ particles, rods, settings: { maxTrailLength: 0 } });
}

function circlingPivot(): WorldState {
  const arm = 0.55;
  const length = 0.35;
  const bodies: RigidBody[] = [];
  const hinges: HingeJoint[] = [];
  [1.6, 12].forEach((omega, i) => {
    const [x, y] = [i === 0 ? -1.3 : 1.3, 0.4];
    // 左はぶら下げた形、右は腕の外へ伸ばした形で始める
    const angle = i === 0 ? 0 : 90 * DEG;
    const px = x + arm + (length / 2) * Math.sin(angle);
    const py = y - (length / 2) * Math.cos(angle);
    bodies.push(
      body(`arm${i}`, { kind: 'rect', width: 2 * arm, height: 0.07 }, x, y, {
        motionType: 'kinematic',
        color: SLATE,
        kinematic: { vx: 0, vy: 0, omega, ampX: 0, ampY: 0, freq: 1 },
      }),
      body(`rod${i}`, { kind: 'rect', width: 0.07, height: length }, px, py, {
        angle,
        vx: i === 0 ? 0 : -omega * (py - y),
        vy: i === 0 ? omega * arm : omega * (px - x),
        omega: i === 0 ? 0 : omega,
        color: COLORS[i],
      })
    );
    hinges.push(
      hinge(`joint${i}`, `arm${i}`, { x: arm, y: 0 }, { x: 0, y: length / 2 }, {
        bodyBId: `rod${i}`,
        noCollide: true,
      })
    );
  });
  return world({ bodies, hinges, settings: { airDrag: 0.2, maxTrailLength: 60, substeps: 60 } });
}

function sidewaysShake(): WorldState {
  const length = 0.9;
  const y = 0.9;
  const cases = [-1, 1].map((side, i) => {
    const x = side * 0.5;
    const start = side * 15 * DEG;
    return {
      pivot: body(`pivot${i}`, { kind: 'circle', radius: 0.05 }, x, y, {
        motionType: 'kinematic',
        color: SLATE,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0.06, ampY: 0, freq: 15 },
      }),
      bob: pt(`bob${i}`, x + length * Math.sin(start), y - length * Math.cos(start), { color: COLORS[i] }),
    };
  });
  return world({
    bodies: cases.map((c) => c.pivot),
    particles: cases.map((c) => c.bob),
    rods: cases.map((c, i) => ({ id: `rod${i}`, aId: c.pivot.id, aLocal: CENTER, bId: c.bob.id, length })),
    settings: { airDrag: 1, substeps: 60, maxTrailLength: 60 },
  });
}

function smallDouble(): WorldState {
  const length = 0.8;
  const angle = 5 * DEG;
  const particles: Particle[] = [];
  const rods: Rod[] = [];
  // 上の腕の角度と、下の腕の角度
  [
    [angle, Math.SQRT2 * angle],
    [angle, -Math.SQRT2 * angle],
    [2 * angle, 0],
  ].forEach(([upper, lower], i) => {
    const top = pin(`pin${i}`, -1.6 + 1.6 * i, 1.6);
    const a = pt(`a${i}`, top.x + length * Math.sin(upper), top.y - length * Math.cos(upper), { color: COLORS[i] });
    const b = pt(`b${i}`, a.x + length * Math.sin(lower), a.y - length * Math.cos(lower), { color: COLORS[i] });
    particles.push(top, a, b);
    rods.push(rodBetween(top, a), rodBetween(a, b));
  });
  return world({ particles, rods, settings: { maxTrailLength: 30 } });
}

function sharedBeam(): WorldState {
  const length = 1;
  const y = 1.3;
  const angle = 24 * DEG;
  const particles: Particle[] = [];
  const bodies: RigidBody[] = [];
  const rods: Rod[] = [];
  [-1.35, 1.35].forEach((x, i) => {
    bodies.push(
      body(`beam${i}`, { kind: 'rect', width: 1.6, height: 0.14 }, x, y, {
        motionType: i === 0 ? 'dynamic' : 'static',
        mass: 1,
        color: SLATE,
      })
    );
    [-0.5, 0.5].forEach((dx, k) => {
      const swing = k === 0 ? -angle : 0;
      const topY = y - 0.07;
      const bob = pt(`bob${i}_${k}`, x + dx + length * Math.sin(swing), topY - length * Math.cos(swing), {
        color: k === 0 ? SKY : GREEN,
      });
      particles.push(bob);
      rods.push({
        id: `rod${i}_${k}`,
        aId: `beam${i}`,
        aLocal: { x: dx, y: -0.07 },
        bId: bob.id,
        length,
      });
    });
  });
  const post = pin('post', -2.6, y);
  particles.push(post);
  return world({
    particles,
    bodies,
    rods,
    springs: [
      {
        id: 'damper',
        aId: 'post',
        bId: 'beam0',
        bLocal: { x: -0.8, y: 0 },
        k: 10,
        damping: 8,
        restLength: 0.45,
      },
    ],
    sliders: [
      {
        id: 'rail',
        targetId: 'beam0',
        targetLocal: CENTER,
        x: -1.35,
        y,
        angle: 0,
        limitEnabled: false,
        minOffset: -1,
        maxOffset: 1,
        lockRotation: true,
        restAngle: 0,
      },
    ],
    settings: { maxTrailLength: 30 },
  });
}
