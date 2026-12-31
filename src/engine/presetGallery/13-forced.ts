import {
  AMBER,
  body,
  CENTER,
  circuit,
  COLORS,
  definePresets,
  DEG,
  G0,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Rod, Slider, Spring, Thruster, WallLine, WorldState } from '../types';

const WIDE = { x: 0, y: 0.25, pixelsPerMeter: 130, minWidth: 5.4 };

export default definePresets({
  field: '力学',
  category: '強制振動と非線形の振動',
  presets: [
    {
      id: 'forced-two-modes',
      name: 'そろって揺れる・逆に揺れる',
      description:
        'ばねでつないだ 2 つの振り子です。左のようにそろって振ると、ばねは伸び縮みせず、周期は 1 つのときと同じ 2.3 秒です。右のように逆向きに振ると、ばねも引き戻すので 1.6 秒に縮みます。どちらも、始めの形のまま揺れ続けます。',
      camera: WIDE,
      build: twoModes,
    },
    {
      id: 'forced-three-modes',
      name: '3 つのおもりの固有の揺れ方',
      description:
        '同じばねでつないだ 3 つのおもりです。この 3 通りの始め方では、どのおもりも同じ周期で動き、形を保ったまま揺れ続けます。隣どうしが逆に動くほど、ばねが大きく伸び縮みして速く揺れます。',
      camera: WIDE,
      build: threeModes,
    },
    {
      id: 'forced-phase',
      name: '揺らす速さと、遅れて動くおもり',
      description:
        'ばねの上の端の板を、上下に揺らします。固有振動数は 1 Hz です。左の 0.4 Hz では、おもりは板と同じ向きに動きます。右の 1.6 Hz ではおもりの動きが半周期遅れ、板が上がるときに下がります。',
      build: phaseLag,
    },
    {
      id: 'forced-beats',
      name: '揺らし始めのうなり',
      description:
        '固有振動数 1 Hz の同じおもりを、同じ大きさの力で揺らします。左の 0.9 Hz では 10 秒ごと、右の 0.75 Hz では 4 秒ごとに、揺れが大きくなってまた小さくなります。固有の揺れと力による揺れが強め合ったり弱め合ったりするためで、振動数が近いほど大きくゆっくりうなります。',
      build: startupBeats,
    },
    {
      id: 'forced-sharpness',
      name: '減衰と共振の鋭さ',
      description:
        '固有振動数 1 Hz のおもりを、同じ大きさの力で揺らします。左の 2 つは減衰が小さく、右の 2 つは 5 倍です。それぞれ左は 1 Hz、右は 1.15 Hz で揺らします。20 秒ほど待つと、減衰の小さい組は 1 Hz だけが大きく揺れ、減衰の大きい組は 2 つの差が小さくなります。',
      camera: WIDE,
      build: sharpness,
    },
    {
      id: 'forced-tuned-damper',
      name: 'ビルの揺れを吸う振り子',
      description:
        '2 つの同じビルの屋上を、固有振動数と同じ速さの力で揺らします。右には、同じ周期の振り子を吊るしました。左は大きく揺れ続けますが、右は振り子が代わりに揺れて力を打ち消し、10 秒ほどでビルの揺れが小さくなります。',
      camera: WIDE,
      build: tunedDamper,
    },
    {
      id: 'forced-building-heights',
      name: '高さの違うビルと地震',
      description:
        '左右の地面に、高いビル (固有振動数 0.6 Hz) と低いビル (1.4 Hz) を同じように建てました。左の地面は 0.6 Hz でゆっくり、右は 1.4 Hz で速く、同じ幅だけ揺れます。左では高いビルが、右では低いビルが、共振して大きく揺れます。',
      camera: WIDE,
      build: buildingHeights,
    },
    {
      id: 'forced-base-isolation',
      name: '免震の建物',
      description:
        '同じ建物を、左は地面に直接、右はやわらかいばねで支えた台に載せました。地面を同じように揺らすと、左の建物は共振して大きく揺れます。右の台は揺れの速さについていけず、建物はほとんど動きません。',
      camera: WIDE,
      build: baseIsolation,
    },
    {
      id: 'forced-double-well',
      name: '2 つの谷を持つばね',
      description:
        '縮めたばねで上から押さえた玉は、中央には止まれず、左右どちらかのつり合いの位置に落ち着きます。いちばん上は中央の近くから放しただけです。中央は弱い力で揺らしたので片側に留まり、下は 2 倍の力で揺らしたので、左右へ何度も飛び移ります。',
      camera: WIDE,
      build: doubleWell,
    },
    {
      id: 'forced-double-well-chaos',
      name: '揺らした 2 つの谷のカオス',
      description:
        '上下の玉は、同じばねで押さえられ、同じ周期の力で揺らされています。始めの位置は 1 cm しか違いません。左右のどちらへ行くかは不規則で、しばらくは同じ動きをしますが、10 秒ほどでまったく別の動きになります。',
      camera: WIDE,
      build: doubleWellChaos,
    },
    {
      id: 'forced-self-oscillation',
      name: 'ひとりでに決まった大きさで揺れる',
      description:
        'おもりのコイルに、位置のずれを打ち消す向きの電圧をかけます。電流は遅れて変わるので、力が動きを後押しして揺れが育ちます。ずれが大きすぎると後押しが弱まるため、小さく始めた左も大きく始めた右も、同じ振幅に落ち着きます (自励振動)。',
      camera: WIDE,
      build: selfOscillation,
    },
    {
      id: 'forced-bouncing-floor',
      name: '揺れる床で弾む玉の倍周期',
      description:
        '床の振幅だけを、左から順に大きくしました。左の玉は毎回同じ高さに弾み、2 番目は高低 2 通りを交互に、3 番目は 4 通りの高さを順にくり返します。右端では、弾む高さが不規則になります。',
      camera: { ...WIDE, y: 0.3 },
      build: bouncingFloor,
    },
    {
      id: 'forced-one-sided-spring',
      name: '片側だけ別のばねに当たる振動',
      description:
        '左にだけ、離れた所に硬いばねがあります。小さく揺れる上の玉は硬いばねに届かず、左右に同じだけ動きます。大きく揺れる下の玉は左で早く押し戻されるので、動く範囲が右へ片寄り、周期も短くなります。',
      camera: WIDE,
      build: oneSidedSpring,
    },
    {
      id: 'forced-diatomic-chain',
      name: '重さが交互に違う玉の鎖',
      description:
        '軽い玉と、その 3 倍の重さの玉を交互につなぎました。上は、隣どうしがそろって動くいちばん遅い揺れです。下は、軽い玉と重い玉が逆向きに動くいちばん速い揺れで、軽い玉のほうが大きく動きます。',
      camera: WIDE,
      build: diatomicChain,
    },
    {
      id: 'forced-dispersion',
      name: '玉の鎖で遅れる短い波 (分散)',
      description:
        '同じ玉の鎖に、波長の違う波を左から同時に送ります。上は波長が玉の間隔の 16 倍、下は 3.2 倍です。短い波は玉の 1 つ 1 つの重さの影響を受けて遅れ、波のかたまりの進む速さは上の 6 割ほどになります。',
      camera: WIDE,
      build: dispersion,
    },
  ],
});

/** F sin(2πft) で押す力 */
const shaker = (
  id: string,
  targetId: string,
  force: number,
  freq: number,
  angle: number,
  targetKind: Thruster['targetKind'] = 'particle'
): Thruster => ({
  id,
  targetKind,
  targetId,
  localOffset: CENTER,
  localAngle: angle,
  mode: 'oscillating',
  force: 0,
  oscAmplitude: force,
  oscFreq: freq,
  manualActive: false,
});

const groove = (id: string, targetId: string, x: number, y: number, angle = 0): Slider => ({
  id,
  targetId,
  x,
  y,
  angle,
  limitEnabled: false,
  minOffset: -1,
  maxOffset: 1,
  lockRotation: false,
  restAngle: 0,
});

function twoModes(): WorldState {
  const length = 1.3;
  const y = 1.5;
  const angle = 14 * DEG;
  const particles: Particle[] = [];
  const rods: Rod[] = [];
  const springs: Spring[] = [];
  [1, -1].forEach((sign, i) => {
    const bobs = [-1, 1].map((side) => {
      const top = pin(`pin${i}_${side}`, (i === 0 ? -1.3 : 1.3) + side * 0.5, y);
      const a = angle * (side === -1 ? 1 : sign);
      const bob = pt(`bob${i}_${side}`, top.x + length * Math.sin(a), y - length * Math.cos(a), {
        color: COLORS[i],
        radius: 12,
      });
      particles.push(top, bob);
      rods.push(rodBetween(top, bob));
      return bob;
    });
    springs.push(springBetween(bobs[0], bobs[1], 4, 0, 1));
  });
  return world({ particles, rods, springs, settings: { maxTrailLength: 30 } });
}

function threeModes(): WorldState {
  const size = 0.24;
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  [
    [1, Math.SQRT2, 1],
    [1.2, 0, -1.2],
    [1, -Math.SQRT2, 1],
  ].forEach((shape, i) => {
    const y = [1.4, 0.3, -0.8][i];
    const chain = [
      pin(`left${i}`, -2.4, y),
      ...shape.map((s, k) => pt(`p${i}_${k}`, -1.2 + 1.2 * k + size * s, y, { color: COLORS[i], radius: 12 })),
      pin(`right${i}`, 2.4, y),
    ];
    particles.push(...chain);
    chain.slice(1).forEach((p, k) => springs.push(springBetween(chain[k], p, 10, 0, 1.2)));
  });
  return world({ particles, springs, settings: { gravityEnabled: false, maxTrailLength: 0 } });
}

function phaseLag(): WorldState {
  const natural = 1;
  const amp = 0.16;
  const topY = 1.7;
  const length = 1.3;
  const cases = [0.4, 1.6].map((freq, i) => {
    const x = i === 0 ? -0.75 : 0.75;
    // 落ち着いた後の揺れ方で始める
    const response = amp / (1 - (freq / natural) ** 2);
    return {
      hand: body(`hand${i}`, { kind: 'rect', width: 0.6, height: 0.12 }, x, topY, {
        motionType: 'kinematic',
        color: SLATE,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: amp, freq },
      }),
      bob: pt(`bob${i}`, x, topY - length, {
        vy: response * 2 * Math.PI * freq,
        color: COLORS[i],
        radius: 14,
      }),
    };
  });
  return world({
    bodies: cases.map((c) => c.hand),
    particles: cases.map((c) => c.bob),
    springs: cases.map((c, i) => ({
      id: `spring${i}`,
      aId: c.hand.id,
      aLocal: CENTER,
      bId: c.bob.id,
      k: (2 * Math.PI * natural) ** 2,
      damping: 0,
      restLength: length,
    })),
    settings: { gravityEnabled: false, airDrag: 0.02, maxTrailLength: 0 },
  });
}

/** 1 Hz で揺れる、ばねで吊ったおもり (重力なし) */
function hanging(id: string, x: number, damping: number, color: string) {
  const top = pin(`top_${id}`, x, 2);
  const bob = pt(`bob_${id}`, x, 0.2, { color, radius: 13 });
  return { particles: [top, bob], spring: springBetween(top, bob, (2 * Math.PI) ** 2, damping), id: bob.id };
}

function startupBeats(): WorldState {
  const items = [-0.7, 0.7].map((x, i) => hanging(`${i}`, x, 0, COLORS[i]));
  return world({
    particles: items.flatMap((h) => h.particles),
    springs: items.map((h) => h.spring),
    thrusters: items.map((h, i) => shaker(`force${i}`, h.id, 2.8, [0.9, 0.75][i], 90 * DEG)),
    settings: { gravityEnabled: false, maxTrailLength: 40 },
  });
}

function sharpness(): WorldState {
  const cases = [
    { x: -1.9, c: 0.6, freq: 1 },
    { x: -1.1, c: 0.6, freq: 1.15 },
    { x: 1.1, c: 3, freq: 1 },
    { x: 1.9, c: 3, freq: 1.15 },
  ];
  const items = cases.map(({ x, c }, i) => hanging(`${i}`, x, c, i % 2 === 0 ? SKY : PINK));
  return world({
    particles: items.flatMap((h) => h.particles),
    springs: items.map((h) => h.spring),
    thrusters: items.map((h, i) => shaker(`force${i}`, h.id, 2.4, cases[i].freq, 90 * DEG)),
    settings: { gravityEnabled: false, maxTrailLength: 40 },
  });
}

interface Building {
  roof: RigidBody;
  rods: Rod[];
  springs: Spring[];
}

/**
 * 2 本の柱と屋上の板。柱は両端で自由に曲がり、筋交いのばねで立っている。
 * base は、柱の足を付ける剛体と、その重心から見た足の中央の位置
 */
function building(
  id: string,
  base: { id: string; x: number; y: number; localX: number; localY: number },
  { width, height, mass, load = 0, freq, damping, color }: {
    width: number;
    height: number;
    mass: number;
    /** 屋上から吊るした物の質量 */
    load?: number;
    freq: number;
    damping: number;
    color: string;
  }
): Building {
  const thick = 0.12;
  const brace = Math.hypot(width, height);
  const cos2 = (width / brace) ** 2;
  // 屋上が下がるぶんだけ弱まるので、足しておく
  const stiffness = mass * (2 * Math.PI * freq) ** 2 + ((mass + load) * G0) / height;
  const foot = (side: number) => ({ x: base.localX + (side * width) / 2, y: base.localY });
  const corner = (side: number) => ({ x: (side * width) / 2, y: -thick / 2 });
  return {
    roof: body(id, { kind: 'rect', width: width + 0.1, height: thick }, base.x, base.y + height + thick / 2, {
      mass,
      color,
    }),
    rods: [-1, 1].map((side) => ({
      id: `${id}_col${side}`,
      aId: base.id,
      aLocal: foot(side),
      bId: id,
      bLocal: corner(side),
      length: height,
    })),
    springs: [-1, 1].map((side) => ({
      id: `${id}_brace${side}`,
      aId: base.id,
      aLocal: foot(side),
      bId: id,
      bLocal: corner(-side),
      k: stiffness / cos2 / 2,
      damping: damping / cos2 / 2,
      restLength: brace,
    })),
  };
}

const buildingWorld = (
  buildings: Building[],
  bodies: RigidBody[],
  parts: Partial<Omit<WorldState, 'settings'>> = {}
): WorldState =>
  world({
    ...parts,
    bodies: [...bodies, ...buildings.map((b) => b.roof)],
    rods: [...buildings.flatMap((b) => b.rods), ...(parts.rods ?? [])],
    springs: [...buildings.flatMap((b) => b.springs), ...(parts.springs ?? [])],
    settings: { maxTrailLength: 0 },
  });

function tunedDamper(): WorldState {
  const groundY = -1.3;
  const height = 1.6;
  const length = 0.45;
  const freq = Math.sqrt(G0 / length) / (2 * Math.PI);
  const ground = body('ground', { kind: 'rect', width: 5, height: 0.2 }, 0, groundY - 0.1, {
    motionType: 'static',
    color: SLATE,
  });
  const make = (id: string, x: number, load: number, color: string) =>
    building(id, { id: 'ground', x, y: groundY, localX: x, localY: 0.1 }, {
      width: 0.9,
      height,
      mass: 5,
      load,
      freq,
      damping: 2.4,
      color,
    });
  const buildings = [make('plain', -1.2, 0, SKY), make('damped', 1.2, 1, PINK)];
  const bob = pt('bob', 1.2, groundY + height - length, { color: AMBER, radius: 14 });
  return buildingWorld(buildings, [ground], {
    particles: [bob],
    rods: [{ id: 'string', aId: 'damped', aLocal: { x: 0, y: -0.06 }, bId: 'bob', length }],
    thrusters: buildings.map((b, i) => shaker(`force${i}`, b.roof.id, 4.5, freq, 0, 'body')),
  });
}

/** 横に揺れる地面 */
const shakenGround = (id: string, x: number, y: number, width: number, amp: number, freq: number) =>
  body(id, { kind: 'rect', width, height: 0.2 }, x, y - 0.1, {
    motionType: 'kinematic',
    color: SLATE,
    kinematic: { vx: 0, vy: 0, omega: 0, ampX: amp, ampY: 0, freq },
  });

function buildingHeights(): WorldState {
  const groundY = -1.5;
  const [slow, fast] = [0.6, 1.4];
  const grounds = [slow, fast].map((freq, i) =>
    shakenGround(`ground${i}`, i === 0 ? -1.35 : 1.35, groundY, 2.2, 0.04, freq)
  );
  const buildings = grounds.flatMap((g, i) =>
    [
      { dx: -0.55, height: 2.1, freq: slow, color: SKY },
      { dx: 0.6, height: 0.9, freq: fast, color: PINK },
    ].map(({ dx, height, freq, color }, k) =>
      building(`roof${i}_${k}`, { id: g.id, x: g.x + dx, y: groundY, localX: dx, localY: 0.1 }, {
        width: 0.5,
        height,
        mass: 1,
        freq,
        // 共振での揺れは、どちらも地面の約 6 倍になる
        damping: (2 * Math.PI * freq) / 6,
        color,
      })
    )
  );
  return buildingWorld(buildings, grounds);
}

function baseIsolation(): WorldState {
  const groundY = -1.4;
  const freq = 1.2;
  const slabY = groundY + 0.26;
  const height = 1.5;
  const ground = shakenGround('ground', 0, groundY, 5, 0.06, freq);
  const slab = body('slab', { kind: 'rect', width: 1.1, height: 0.16 }, 1.2, slabY, {
    mass: 3,
    color: AMBER,
  });
  const look = { width: 0.8, height, mass: 1, freq, damping: 1.2 };
  const slabSprings = [-1, 1].map((side) => ({
    id: `soft${side}`,
    aId: 'ground',
    aLocal: { x: 1.2 + side * 1.1, y: slabY - ground.y },
    bId: 'slab',
    bLocal: { x: side * 0.55, y: 0 },
    k: 4,
    damping: 1,
    restLength: 0.55,
  }));
  return buildingWorld(
    [
      building('fixed', { id: 'ground', x: -1.2, y: groundY, localX: -1.2, localY: 0.1 }, { ...look, color: SKY }),
      building('isolated', { id: 'slab', x: 1.2, y: slabY + 0.08, localX: 0, localY: 0.08 }, { ...look, color: PINK }),
    ],
    [ground, slab],
    {
      springs: slabSprings,
      // 台を高さと向きを変えずに、横にだけ動かす
      sliders: [
        { ...groove('bearing', 'slab', 1.2, slabY), targetLocal: CENTER, lockRotation: true },
      ],
    }
  );
}

/** 上の点から縮めたばねで押さえた、横にだけ動く玉 */
function wellRow(id: string, y: number, start: number, force: number, freq: number, color: string) {
  const top = pin(`pin_${id}`, 0, y + 0.45);
  const ball = pt(`ball_${id}`, start, y, { color });
  return {
    particles: [top, ball],
    spring: springBetween(top, ball, 20, 0, 0.8),
    slider: groove(`groove_${id}`, ball.id, 0, y),
    thrusters: force > 0 ? [shaker(`force_${id}`, ball.id, force, freq, 0)] : [],
  };
}

function wellWorld(rows: ReturnType<typeof wellRow>[], trail: number): WorldState {
  return world({
    particles: rows.flatMap((r) => r.particles),
    springs: rows.map((r) => r.spring),
    sliders: rows.map((r) => r.slider),
    thrusters: rows.flatMap((r) => r.thrusters),
    settings: { gravityEnabled: false, airDrag: 0.4, maxTrailLength: trail },
  });
}

function doubleWell(): WorldState {
  return wellWorld(
    [
      wellRow('free', 1.45, 0.03, 0, 1, SKY),
      wellRow('weak', 0.15, 0.66, 1.5, 0.7, PINK),
      wellRow('strong', -1.15, 0.66, 3, 0.7, AMBER),
    ],
    0
  );
}

function doubleWellChaos(): WorldState {
  return wellWorld([wellRow('a', 0.8, 0.66, 2.5, 0.5, SKY), wellRow('b', -0.6, 0.67, 2.5, 0.5, PINK)], 0);
}

function selfOscillation(): WorldState {
  const omega = 6;
  const centerY = 0.5;
  const cases = [0.04, 0.95].map((start, i) => {
    const x = i === 0 ? -0.9 : 0.9;
    return {
      x,
      top: pin(`pin${i}`, x, 2.3),
      bob: pt(`bob${i}`, x, centerY + start, { color: COLORS[i], radius: 13 }),
    };
  });
  return world({
    particles: cases.flatMap((c) => [c.top, c.bob]),
    springs: cases.map((c) => springBetween(c.top, c.bob, omega * omega, 0.1, c.top.y - centerY)),
    circuits: cases.map((c, i) =>
      circuit(
        `coil${i}`,
        c.x,
        -1.55,
        [
          {
            targetId: c.bob.id,
            angle: 90 * DEG,
            shape: { kind: 'coil', turns: 10, radius: 0.1 },
            field: 1 / (2 * Math.PI),
          },
        ],
        {
          resistance: 1,
          inductance: 0.3,
          source: { kind: 'position', maxVoltage: 2.4, k: 5, origin: centerY },
        }
      )
    ),
    settings: { gravityEnabled: false, maxTrailLength: 40 },
  });
}

function bouncingFloor(): WorldState {
  const freq = 2;
  const omega = 2 * Math.PI * freq;
  const floorY = -1.6;
  const thick = 0.12;
  const cases = [1.6, 2.4, 3, 4].map((ratio, i) => ({
    x: -1.8 + 1.2 * i,
    amp: (ratio * G0) / omega ** 2,
    // すぐに決まったくり返しに入る高さから落とす
    drop: [0.35, 0.15, 0.35, 0.35][i],
  }));
  return world({
    bodies: cases.map(({ x, amp }, i) =>
      body(`floor${i}`, { kind: 'rect', width: 0.8, height: thick }, x, floorY, {
        motionType: 'kinematic',
        restitution: 0,
        friction: 0,
        color: SLATE,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: amp, freq },
      })
    ),
    particles: cases.map(({ x, drop }, i) =>
      pt(`ball${i}`, x, floorY + thick / 2 + 10 * PX + drop, { color: COLORS[i] })
    ),
    settings: { particleRestitution: 0.5, particleFriction: 0, substeps: 100, maxTrailLength: 30 },
  });
}

function oneSidedSpring(): WorldState {
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  const walls: WallLine[] = [];
  const center = 0.4;
  [0.3, 1.2].forEach((offset, i) => {
    const y = i === 0 ? 1.1 : -0.4;
    // やわらかいばねは右から、硬いばねは左から
    const right = pin(`right${i}`, 2.5, y);
    const ball = pt(`ball${i}`, center + offset, y, { color: COLORS[i], radius: 12 });
    const left = pin(`left${i}`, -2.3, y);
    const cap = pt(`cap${i}`, center - 0.4 - 19 * PX, y, { mass: 0.01, radius: 7, color: PALE });
    particles.push(right, ball, left, cap);
    springs.push(springBetween(right, ball, 6, 0, 2.5 - center), springBetween(left, cap, 60, 0.02));
    walls.push(wall(`w_center${i}`, center, y - 0.32, center, y - 0.18, 0, 0, INKS.charcoal));
  });
  return world({
    particles,
    springs,
    walls,
    settings: {
      gravityEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      particleFriction: 0,
      substeps: 40,
      maxTrailLength: 0,
    },
  });
}

/** 横へまっすぐ並べた玉の鎖。自然長 0 のばねなので、縦の揺れは大きくても重ね合わせが成り立つ */
function straightChain(
  id: string,
  y: number,
  count: number,
  k: number,
  spec: (i: number) => Partial<Particle> & { shift: number }
): { particles: Particle[]; springs: Spring[] } {
  const spacing = 5 / (count + 1);
  const particles = Array.from({ length: count + 2 }, (_, i) => {
    const x = -2.5 + i * spacing;
    if (i === 0 || i === count + 1) return pin(`${id}${i}`, x, y);
    const { shift, ...opt } = spec(i);
    return pt(`${id}${i}`, x, y + shift, opt);
  });
  return {
    particles,
    springs: particles.slice(1).map((p, i) => springBetween(particles[i], p, k, 0, 0)),
  };
}

function diatomicChain(): WorldState {
  const count = 13;
  const k = 20;
  const mass = (i: number) => (i % 2 === 1 ? 0.5 : 1.5);
  // 角振動数の 2 乗が決まると、左端から順に形が決まる
  const shape = (omega2: number) => {
    const u = [0, 1];
    for (let i = 1; i <= count; i++) u.push(2 * u[i] - u[i - 1] - (mass(i) * omega2 * u[i]) / k);
    return u;
  };
  // 右端がちょうど動かない角振動数を、二分法で求める
  const solve = (low: number, high: number) => {
    const sign = Math.sign(shape(low)[count + 1]);
    for (let n = 0; n < 60; n++) {
      const middle = (low + high) / 2;
      if (Math.sign(shape(middle)[count + 1]) === sign) low = middle;
      else high = middle;
    }
    return shape(low);
  };
  const top = (2 * k * (0.5 + 1.5)) / (0.5 * 1.5);
  const rows = [solve(0.1, 3), solve(104.5, top)].map((u, r) => {
    const scale = 0.4 / Math.max(...u.map(Math.abs));
    return straightChain(`c${r}_`, r === 0 ? 0.9 : -0.6, count, k, (i) => ({
      shift: scale * u[i],
      mass: mass(i),
      radius: i % 2 === 1 ? 7 : 12,
      color: i % 2 === 1 ? SKY : AMBER,
    }));
  });
  return world({
    particles: rows.flatMap((r) => r.particles),
    springs: rows.flatMap((r) => r.springs),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function dispersion(): WorldState {
  const count = 69;
  const mass = 0.05;
  const omega0 = 8;
  const k = mass * omega0 * omega0;
  const start = 16;
  const rows = [16, 3.2].map((wavelength, r) => {
    const q = (2 * Math.PI) / wavelength;
    const omega = 2 * omega0 * Math.sin(q / 2);
    const groupSpeed = omega0 * Math.cos(q / 2);
    const width = 7;
    return straightChain(`c${r}_`, r === 0 ? 0.8 : -0.4, count, k, (i) => {
      const s = i - start;
      const envelope = 0.3 * Math.exp(-((s / width) ** 2));
      return {
        shift: envelope * Math.cos(q * s),
        // 右へ進む波になる初速
        vy: envelope * (omega * Math.sin(q * s) + ((2 * s * groupSpeed) / width ** 2) * Math.cos(q * s)),
        mass,
        radius: 4,
        color: COLORS[r],
      };
    });
  });
  return world({
    particles: rows.flatMap((r) => r.particles),
    springs: rows.flatMap((r) => r.springs),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}
