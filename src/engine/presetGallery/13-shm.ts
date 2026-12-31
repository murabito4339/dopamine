import {
  AMBER,
  body,
  CENTER,
  COLORS,
  definePresets,
  DEG,
  G0,
  GREEN,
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
import type { Particle, RigidBody, Slider, Spring, WallLine, WorldState } from '../types';

const WIDE = { x: 0, y: 0.25, pixelsPerMeter: 130, minWidth: 5.4 };

export default definePresets({
  field: '力学',
  category: '単振動',
  presets: [
    {
      id: 'shm-circle-shadow',
      name: '等速円運動の影は単振動',
      description:
        '左の玉は円を一定の速さで回り、右のおもりはばねで上下します (重力なし)。2 つの高さはいつも同じです。単振動は、等速円運動を真横から見た動きだからです。',
      build: circleShadow,
    },
    {
      id: 'shm-amplitude',
      name: '振幅を変えても周期は同じ',
      description:
        '同じばねと同じおもりを、0.3 m・0.6 m・0.9 m だけ引いて同時に放します。遠くから放すほど力が大きく速く動くので、3 つはいつも同時に中心の印を通ります。',
      camera: WIDE,
      build: amplitudes,
    },
    {
      id: 'shm-mass-and-stiffness',
      name: '質量とばねで決まる周期',
      description:
        'いちばん上は周期 2 秒です。中央は質量を 4 倍にしたので周期が 2 倍の 4 秒、下はばね定数を 4 倍にしたので半分の 1 秒になります。周期は √(質量 ÷ ばね定数) に比例します。',
      camera: WIDE,
      build: massAndStiffness,
    },
    {
      id: 'shm-vertical-horizontal',
      name: '縦のばねと横のばね',
      description:
        '同じばねと同じおもりを、横に置いたものと吊るしたものです。縦のばねは重力で振動の中心が自然の長さ (灰色の印) から 0.39 m 下がりますが、周期はどちらも 1.26 秒です。',
      camera: WIDE,
      build: verticalAndHorizontal,
    },
    {
      id: 'shm-on-slopes',
      name: '坂の上のばね',
      description:
        '傾きが 0°・30°・60° のなめらかな坂で、同じばねにつないだ玉が振動します。傾くほど中心は坂の下へずれますが、周期はどれも同じなので、3 つはそろって往復します。',
      camera: WIDE,
      build: onSlopes,
    },
    {
      id: 'shm-half-spring',
      name: '短く切ったばね',
      description:
        '右は、左のばねを半分に切ったものです。同じ力で伸びる長さが半分になるので、ばね定数は 2 倍になり、周期は 1/√2 倍になります。左が 5 往復するあいだに、右は約 7 往復します。',
      build: halfSpring,
    },
    {
      id: 'shm-two-bodies',
      name: 'ばねで結ばれた 2 物体',
      description:
        '上は、なめらかな床の上でばねにつながれた 2 kg と 1 kg の玉です。伸び縮みしながら、重心は下の灰色の玉と並んで等速で進みます。いちばん下の、同じばねで片方を固定した 1 kg の玉より、周期は短くなります (1.32 秒と 1.62 秒)。',
      camera: WIDE,
      build: twoBodies,
    },
    {
      id: 'shm-leaving-platform',
      name: 'ばねの台から離れる物体',
      description:
        '横の印は、ばねが自然の長さになるときの台の上の面です。少しだけ縮めた左の箱は、台と一緒に振動を続けます。大きく縮めた右の箱は、台が印を通るときに離れて飛び上がります。その先では、ばねが台だけを下へ引くからです。',
      camera: WIDE,
      build: leavingPlatform,
    },
    {
      id: 'shm-shaken-platform',
      name: '上下に揺れる台と浮く物体',
      description:
        'どちらの台も振幅は 20 cm です。左は毎秒 0.85 回で、加速度の最大値が重力加速度より小さいので、箱は台に載ったままです。右は毎秒 1.4 回で重力加速度を超え、台が下がり始める前に箱が浮きます。',
      camera: WIDE,
      build: shakenPlatform,
    },
    {
      id: 'shm-stacked-box',
      name: '重ねた箱を滑らせない振幅',
      description:
        'ばねで揺れる板に箱を載せました。摩擦係数は 0.4 で、上は振幅 0.35 m なので箱は板と一緒に動きます。下は μg/ω² = 0.49 m を超える 0.75 m で始めたため、摩擦だけでは箱を加速しきれず、板の上を滑ります。',
      camera: WIDE,
      build: stackedBox,
    },
    {
      id: 'shm-cut-weight',
      name: '片方のおもりを切り離す',
      description:
        'ばねに 1 kg のおもりを 2 つ吊るし、1 秒後に下を切り離します。上のおもりは、1 個だけのときのつり合いの位置 (赤紫の印) を中心に、mg/k = 0.33 m の振幅で振動を始めます。',
      build: cutWeight,
    },
    {
      id: 'shm-falling-clay',
      name: 'ばねの皿に落ちた粘土',
      description:
        '粘土が皿に落ち、はね返らずに皿と一緒に動きます。つり合いの位置は、皿だけのときの灰色の印から、粘土の重さのぶん下の赤紫の印へ移り、そこを中心に振動します。',
      build: fallingClay,
    },
    {
      id: 'shm-dry-friction',
      name: '摩擦のある床での単振動',
      description:
        '摩擦のある床で、ばねにつないだ箱を放します。振動の中心は、進む向きによって左右に入れ替わります。端に着くたびに振幅が 2μmg/k = 0.147 m ずつ減るので、右端は下の印 (間隔 0.29 m) に順に届き、やがて止まります。',
      camera: WIDE,
      build: dryFriction,
    },
    {
      id: 'shm-conveyor',
      name: '動くベルトとばね',
      description:
        '右へ動くベルトの上に、ばねでつないだ箱を静かに置きます。滑る摩擦の大きさは速さによらないので、箱は、摩擦とばねの力がつり合う赤紫の印を中心に、振幅の変わらない単振動をします。',
      camera: WIDE,
      build: conveyor,
    },
    {
      id: 'shm-two-rollers',
      name: '逆に回る 2 つのローラーと板',
      description:
        '内向きに回る 2 つのローラーに、板を右へずらして載せます。板は重心に近いローラーから強い摩擦を受けて押し戻され、単振動します。下のローラーは 2 倍の速さで回りますが、上下の板は同じ周期で動きます。',
      camera: WIDE,
      build: twoRollers,
    },
    {
      id: 'shm-between-springs',
      name: '2 つのばねに挟まれた物体',
      description:
        '上の玉は、ばね定数 10 N/m と 20 N/m のばねに挟まれています。どちらへ動いても 2 つの力は同じ向きに足し合わさるので、下の 30 N/m のばね 1 本とぴったりそろって動きます。',
      camera: WIDE,
      build: betweenSprings,
    },
    {
      id: 'shm-heavy-spring',
      name: 'ばね自身の重さと周期',
      description:
        '中央のばねは、小さな粒をつないで 0.9 kg の重さを持たせました。上は重さのないばねに 1 kg、下は重さのないばねに 1.3 kg のおもりです。中央は、ばねの重さの約 1/3 をおもりに加えた下の玉と、ほぼそろって動きます。',
      camera: WIDE,
      build: heavySpring,
    },
    {
      id: 'shm-lissajous',
      name: 'リサジュー図形',
      description:
        '縦と横のばねは、遠くの壁に留めてあります (重力なし)。上の玉は横 1 往復のあいだに縦へ 2 往復し、下の玉は横 2 往復のあいだに縦へ 3 往復します。比が整数なので、軌跡は同じ図形をくり返しなぞります。',
      camera: WIDE,
      build: lissajous,
    },
    {
      id: 'shm-ellipses',
      name: '中心が真ん中にある楕円',
      description:
        '中心からの距離に比例する力で引かれる玉は、中心を真ん中とする楕円を描きます (重力なし)。大きさや形が違っても周期はどれも 3.14 秒で、3 つは同時に出発点へ戻ります。',
      camera: WIDE,
      build: ellipses,
    },
    {
      id: 'shm-damping',
      name: '3 種類の減衰',
      description:
        '同じばねとおもりで、抵抗の強さだけを変えました。上の弱い抵抗では揺れながら止まり、中央のちょうどよい抵抗では行き過ぎずに最も早く中心へ戻り、下の強い抵抗では揺れずにゆっくり戻ります。',
      camera: WIDE,
      build: damping,
    },
  ],
});

const ROWS = [1.5, 0.3, -0.9];

const markX = (id: string, x: number, y: number, color = SLATE): WallLine =>
  wall(id, x, y - 0.32, x, y - 0.18, 0, 0, color);

const markY = (id: string, x: number, y: number, color = SLATE): WallLine =>
  wall(id, x, y, x + 0.2, y, 0, 0, color);

/** 左の壁に留めた、横向きのばねとおもり。中心は x = center */
function row(
  id: string,
  y: number,
  { center = 0.1, offset, k, damping: c = 0, ...opt }: Partial<Particle> & {
    center?: number;
    offset: number;
    k: number;
    damping?: number;
  }
): { particles: Particle[]; spring: Spring } {
  const wallPin = pin(`pin_${id}`, -2.4, y);
  const bob = pt(`bob_${id}`, center + offset, y, opt);
  return { particles: [wallPin, bob], spring: springBetween(wallPin, bob, k, c, center + 2.4) };
}

function rowsWorld(rows: ReturnType<typeof row>[], walls: WallLine[]): WorldState {
  return world({
    particles: rows.flatMap((r) => r.particles),
    springs: rows.map((r) => r.spring),
    walls,
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

/** 上下にだけ動く台 */
const vertical = (id: string, targetId: string, x: number, y: number): Slider => ({
  id,
  targetId,
  targetLocal: CENTER,
  x,
  y,
  angle: 90 * DEG,
  limitEnabled: false,
  minOffset: -1,
  maxOffset: 1,
  lockRotation: true,
  restAngle: 0,
});

function circleShadow(): WorldState {
  const amplitude = 0.75;
  const omega = 3;
  const y = 0;
  const center = pin('center', -0.7, y);
  const ball = pt('ball', center.x + amplitude, y, { vy: amplitude * omega, color: PINK });
  const top = pin('top', 0.8, 1.95);
  const bob = pt('bob', top.x, y, { vy: amplitude * omega, color: SKY });
  return world({
    particles: [center, ball, top, bob],
    rods: [rodBetween(center, ball)],
    springs: [springBetween(top, bob, omega * omega, 0)],
    settings: { gravityEnabled: false, maxTrailLength: 130 },
  });
}

function amplitudes(): WorldState {
  return rowsWorld(
    [0.3, 0.6, 0.9].map((offset, i) => row(`${i}`, ROWS[i], { offset, k: 5, color: COLORS[i] })),
    ROWS.map((y, i) => markX(`w_mark${i}`, 0.1, y))
  );
}

function massAndStiffness(): WorldState {
  const k = Math.PI ** 2;
  const cases = [
    { mass: 1, k },
    { mass: 4, k },
    { mass: 1, k: 4 * k },
  ];
  return rowsWorld(
    cases.map((c, i) =>
      row(`${i}`, ROWS[i], { offset: 0.8, ...c, radius: 10 * Math.sqrt(c.mass), color: COLORS[i] })
    ),
    ROWS.map((y, i) => markX(`w_mark${i}`, 0.1, y))
  );
}

function verticalAndHorizontal(): WorldState {
  const k = 25;
  const rest = 0.9;
  const offset = 0.35;
  const y = 0.6;
  const side = pin('side', -2.3, y);
  const slider = pt('horizontal', side.x + rest + offset, y, { color: SKY });
  const top = pin('top', 1, 2.2);
  const hung = pt('vertical', top.x, top.y - rest - G0 / k - offset, { color: PINK });
  return world({
    particles: [side, slider, top, hung],
    springs: [springBetween(side, slider, k, 0, rest), springBetween(top, hung, k, 0, rest)],
    walls: [
      wall('w_floor', -2.4, y - 10 * PX, -0.6, y - 10 * PX, 0, 0),
      wall('w_rest0', side.x + rest, y - 0.35, side.x + rest, y - 0.15, 0, 0, PALE),
      wall('w_rest1', 1.2, top.y - rest, 1.5, top.y - rest, 0, 0, PALE),
      wall('w_center', 1.2, top.y - rest - G0 / k, 1.5, top.y - rest - G0 / k, 0, 0, PINK),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function onSlopes(): WorldState {
  const k = 25;
  const rest = 0.7;
  const offset = 0.3;
  const r = 10 * PX;
  const particles: Particle[] = [];
  const springs: Spring[] = [];
  const walls: WallLine[] = [];
  [
    { tilt: 0, x: -2.5, y: 0.6 },
    { tilt: 30, x: -0.6, y: 1.2 },
    { tilt: 60, x: 1.4, y: 1.5 },
  ].forEach(({ tilt, x, y }, i) => {
    const [cos, sin] = [Math.cos(tilt * DEG), Math.sin(tilt * DEG)];
    // 坂に沿って s、面から h だけ離れた点
    const at = (s: number, h: number) => ({ x: x + s * cos + h * sin, y: y - s * sin + h * cos });
    const length = rest + (G0 * sin) / k;
    const top = pin(`top${i}`, at(0, r).x, at(0, r).y);
    const p = at(length + offset, r + 1e-4);
    const bob = pt(`bob${i}`, p.x, p.y, { color: COLORS[i] });
    particles.push(top, bob);
    springs.push(springBetween(top, bob, k, 0, rest));
    const [a, b, c, d] = [at(-0.1, 0), at(1.55, 0), at(length, -0.06), at(length, -0.22)];
    walls.push(
      wall(`w_slope${i}`, a.x, a.y, b.x, b.y, 0, 0),
      wall(`w_mark${i}`, c.x, c.y, d.x, d.y, 0, 0, COLORS[i])
    );
  });
  return world({ particles, springs, walls, settings: { maxTrailLength: 0 } });
}

function halfSpring(): WorldState {
  const k = 20;
  const cases = [
    { x: -0.7, k, rest: 1.2 },
    { x: 0.7, k: 2 * k, rest: 0.6 },
  ].map((c, i) => {
    const top = pin(`top${i}`, c.x, 2.1);
    const centerY = top.y - c.rest - G0 / c.k;
    return {
      centerY,
      particles: [top, pt(`bob${i}`, c.x, centerY - 0.35, { color: COLORS[i], radius: 13 })],
      ...c,
    };
  });
  return world({
    particles: cases.flatMap((c) => c.particles),
    springs: cases.map((c) => springBetween(c.particles[0], c.particles[1], c.k, 0, c.rest)),
    walls: cases.map((c, i) => markY(`w_mark${i}`, c.x + 0.2, c.centerY)),
    settings: { maxTrailLength: 0 },
  });
}

function twoBodies(): WorldState {
  const k = 15;
  const rest = 1;
  const stretch = 0.45;
  const v = 0.12;
  const y = 1.3;
  const length = rest + stretch;
  const heavy = pt('heavy', -2.2, y, { mass: 2, vx: v, radius: 14, color: AMBER });
  const light = pt('light', -2.2 + length, y, { vx: v, color: SKY });
  const single = row('single', -0.8, { center: -1.2, offset: stretch, k, color: SKY });
  return world({
    particles: [
      heavy,
      light,
      pt('center', -2.2 + length / 3, y - 0.45, { vx: v, radius: 6, color: PALE }),
      ...single.particles,
    ],
    springs: [springBetween(heavy, light, k, 0, rest), single.spring],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function leavingPlatform(): WorldState {
  const k = 60;
  const rest = 1.1;
  const baseY = -1.5;
  const plate = { width: 0.8, height: 0.1 };
  const box = 0.3;
  const particles: Particle[] = [];
  const bodies: RigidBody[] = [];
  const springs: Spring[] = [];
  const sliders: Slider[] = [];
  const walls: WallLine[] = [];
  [0.14, 0.42].forEach((push, i) => {
    const x = i === 0 ? -1.1 : 1.1;
    const y = baseY + rest - (1.5 * G0) / k - push;
    particles.push(pin(`base${i}`, x, baseY));
    bodies.push(
      body(`plate${i}`, { kind: 'rect', ...plate }, x, y, { restitution: 0, color: SLATE }),
      body(`box${i}`, { kind: 'rect', width: box, height: box }, x, y + (plate.height + box) / 2, {
        mass: 0.5,
        restitution: 0,
        color: COLORS[i],
      })
    );
    springs.push({
      ...springBetween(particles[i], particles[i], k, 0, rest),
      id: `spring${i}`,
      bId: `plate${i}`,
      bLocal: CENTER,
    });
    sliders.push(vertical(`guide${i}`, `plate${i}`, x, y));
    walls.push(markY(`w_mark${i}`, x + 0.5, baseY + rest + plate.height / 2, INKS.charcoal));
  });
  return world({ particles, bodies, springs, sliders, walls, settings: { maxTrailLength: 0, substeps: 40 } });
}

function shakenPlatform(): WorldState {
  const amp = 0.2;
  const bodies = [0.85, 1.4].flatMap((freq, i) => {
    const x = i === 0 ? -1 : 1;
    const vy = amp * 2 * Math.PI * freq;
    return [
      body(`plate${i}`, { kind: 'rect', width: 1, height: 0.12 }, x, -0.6, {
        motionType: 'kinematic',
        restitution: 0,
        color: SLATE,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: amp, freq },
      }),
      body(`box${i}`, { kind: 'rect', width: 0.36, height: 0.36 }, x, -0.6 + 0.24, {
        vy,
        restitution: 0,
        color: COLORS[i],
      }),
    ];
  });
  return world({ bodies, settings: { maxTrailLength: 0, substeps: 180 } });
}

function stackedBox(): WorldState {
  const k = 20;
  const mu = 0.4;
  const board = { width: 1.6, height: 0.16 };
  const box = 0.3;
  const rest = 0.75;
  const pinX = -2.65;
  const center = pinX + rest + board.width / 2;
  const particles: Particle[] = [];
  const bodies: RigidBody[] = [];
  const springs: Spring[] = [];
  const walls: WallLine[] = [];
  [0.35, 0.75].forEach((offset, i) => {
    const floorY = i === 0 ? 0.9 : -0.8;
    const y = floorY + board.height / 2;
    const x = center + offset;
    particles.push(pin(`pin${i}`, pinX, y));
    bodies.push(
      body(`board${i}`, { kind: 'rect', ...board }, x, y, {
        mass: 2,
        restitution: 0,
        friction: mu,
        color: SLATE,
      }),
      body(`box${i}`, { kind: 'rect', width: box, height: box }, x, y + (board.height + box) / 2, {
        mass: 0.5,
        restitution: 0,
        friction: mu,
        color: COLORS[i],
      })
    );
    springs.push({
      id: `spring${i}`,
      aId: `pin${i}`,
      bId: `board${i}`,
      bLocal: { x: -board.width / 2, y: 0 },
      k,
      damping: 0,
      restLength: rest,
    });
    walls.push(wall(`w_floor${i}`, -2.75, floorY, 2.7, floorY, 0, 0));
  });
  return world({ particles, bodies, springs, walls, settings: { maxTrailLength: 0, substeps: 40 } });
}

function cutWeight(): WorldState {
  const k = 30;
  const rest = 0.9;
  const top = pin('top', 0, 2.3);
  const y = top.y - rest - (2 * G0) / k;
  const upper = pt('upper', 0, y, { radius: 13, color: SKY });
  const lower = pt('lower', 0, y - 0.4, { radius: 13, color: AMBER });
  return world({
    particles: [top, upper, lower],
    springs: [springBetween(top, upper, k, 0, rest)],
    ropes: [{ id: 'string', aId: 'upper', bId: 'lower', length: 0.4 }],
    walls: [
      wall('w_center', 0.25, y + G0 / k, 0.55, y + G0 / k, 0, 0, PINK),
      wall('w_floor', -1, -1.6, 1, -1.6, 0, 0.5),
    ],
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

function fallingClay(): WorldState {
  const k = 40;
  const rest = 1.2;
  const base = pin('base', 0, -1.6);
  const plateY = base.y + rest - G0 / k;
  const thick = 0.08;
  const radius = 14;
  const top = plateY + thick / 2;
  return world({
    particles: [
      base,
      pt('clay', 0, top + 1 + radius * PX, { mass: 0.5, radius, color: INKS.brown }),
    ],
    bodies: [
      body('plate', { kind: 'rect', width: 0.9, height: thick }, 0, plateY, {
        restitution: 0,
        color: SKY,
      }),
    ],
    springs: [
      { id: 'spring', aId: 'base', bId: 'plate', bLocal: CENTER, k, damping: 0, restLength: rest },
    ],
    sliders: [vertical('guide', 'plate', 0, plateY)],
    walls: [
      wall('w_before', 0.6, plateY, 0.9, plateY, 0, 0, PALE),
      wall('w_after', 0.6, plateY - (0.5 * G0) / k, 0.9, plateY - (0.5 * G0) / k, 0, 0, PINK),
    ],
    settings: { particleRestitution: 0, maxTrailLength: 0, substeps: 40 },
  });
}

function dryFriction(): WorldState {
  const k = 20;
  const mu = 0.15;
  const start = 1.1;
  const step = (4 * mu * G0) / k;
  const y = 0.2;
  const r = 14 * PX;
  const { particles, spring } = row('box', y, { center: 0.3, offset: start, k, radius: 14, color: SKY });
  return world({
    particles,
    springs: [spring],
    walls: [
      wall('w_floor', -2.4, y - r, 2.4, y - r, 0, mu),
      markX('w_center', 0.3, y - 0.1),
      ...[0, 1, 2, 3].map((n) => markX(`w_mark${n}`, 0.3 + start - n * step, y - 0.1, PINK)),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function conveyor(): WorldState {
  const k = 8;
  const mu = 0.3;
  const y = 0.2;
  const box = { width: 0.44, height: 0.3 };
  const beltHeight = 0.24;
  const beltWidth = 400;
  const rest = 1.4;
  const wallPin = pin('pin', -2.3, y);
  const x = wallPin.x + rest + box.width / 2;
  const centerX = x + (mu * G0) / k;
  const beltY = y - (box.height + beltHeight) / 2;
  return world({
    particles: [wallPin],
    bodies: [
      // 長い板を動かして、ベルトの代わりにする
      body('belt', { kind: 'rect', width: beltWidth, height: beltHeight }, 0, beltY, {
        motionType: 'kinematic',
        restitution: 0,
        friction: mu,
        color: SLATE,
        kinematic: { vx: 1.5, vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
      }),
      body('box', { kind: 'rect', ...box }, x, y, { restitution: 0, friction: mu, color: SKY }),
    ],
    springs: [
      {
        id: 'spring',
        aId: 'pin',
        bId: 'box',
        bLocal: { x: -box.width / 2, y: 0 },
        k,
        damping: 0,
        restLength: rest,
      },
    ],
    walls: [
      wall('w_center', centerX, beltY - 0.45, centerX, beltY - 0.2, 0, 0, PINK),
      wall('w_rest', x, beltY - 0.45, x, beltY - 0.2, 0, 0, PALE),
    ],
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function twoRollers(): WorldState {
  const half = 0.8;
  const radius = 0.28;
  const mu = 0.3;
  const thick = 0.08;
  return world({
    bodies: [1.1, -0.8].flatMap((y, i) => [
      ...[-1, 1].map((side) =>
        body(`roller${i}_${side}`, { kind: 'circle', radius }, side * half, y - radius - thick / 2, {
          motionType: 'kinematic',
          restitution: 0,
          friction: mu,
          color: SLATE,
          // 上の面が、左のローラーでは右へ、右のローラーでは左へ動く
          kinematic: { vx: 0, vy: 0, omega: side * (i === 0 ? 6 : 12), ampX: 0, ampY: 0, freq: 1 },
        })
      ),
      body(`board${i}`, { kind: 'rect', width: 3, height: thick }, 0.5, y, {
        restitution: 0,
        friction: mu,
        color: COLORS[i],
      }),
    ]),
    walls: [1.1, -0.8].map((y, i) => wall(`w_mark${i}`, 0, y - 0.6, 0, y - 0.35, 0, 0)),
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function betweenSprings(): WorldState {
  const [y1, y2] = [1, -0.4];
  const pair = row('pair', y1, { center: 0, offset: 0.8, k: 10, color: SKY });
  const single = row('single', y2, { center: 0, offset: 0.8, k: 30, color: PINK });
  const right = pin('right', 2.4, y1);
  return world({
    particles: [...pair.particles, right, ...single.particles],
    springs: [pair.spring, springBetween(pair.particles[1], right, 20, 0, 2.4), single.spring],
    walls: [markX('w_mark0', 0, y1), markX('w_mark1', 0, y2)],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function heavySpring(): WorldState {
  const k = 12;
  const springMass = 0.9;
  const pieces = 15;
  const offset = 0.6;
  const natural = 2.5;
  const light = [
    row('light', ROWS[0], { offset, k, color: SKY }),
    row('added', ROWS[2], { offset, k, mass: 1 + springMass / 3, radius: 11.4, color: PINK }),
  ];
  // 重さのあるばね。一様に伸ばした形から放す
  const chain = Array.from({ length: pieces + 1 }, (_, i) => {
    const x = -2.4 + ((natural + offset) * i) / pieces;
    if (i === 0) return pin('pin_heavy', x, ROWS[1]);
    if (i === pieces) {
      return pt('bob_heavy', x, ROWS[1], { mass: 1 + springMass / pieces / 2, color: GREEN });
    }
    return pt(`piece${i}`, x, ROWS[1], { mass: springMass / pieces, radius: 5, color: AMBER });
  });
  return world({
    particles: [...light.flatMap((r) => r.particles), ...chain],
    springs: [
      ...light.map((r) => r.spring),
      ...chain.slice(1).map((p, i) => springBetween(chain[i], p, k * pieces, 0, natural / pieces)),
    ],
    walls: ROWS.map((y, i) => markX(`w_mark${i}`, 0.1, y)),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

/** 遠くに留めたばねは、向きがほとんど変わらないので、縦と横に別々に働く */
function lissajous(): WorldState {
  const far = 60;
  const amplitude = 0.85;
  const cases = [
    { y: 1.3, wx: 1.5, wy: 3, side: 1, color: SKY },
    { y: -0.8, wx: 2, wy: 3, side: -1, color: PINK },
  ];
  const anchor = (id: string, x: number, y: number) =>
    body(id, { kind: 'circle', radius: 0.1 }, x, y, { motionType: 'static', color: SLATE });
  return world({
    particles: cases.map(({ y, wy, color }, i) =>
      pt(`ball${i}`, amplitude, y, { vy: amplitude * wy, color, radius: 8 })
    ),
    bodies: cases.flatMap(({ y, side }, i) => [
      anchor(`side${i}`, -far, y),
      anchor(`end${i}`, 0, y + side * far),
    ]),
    springs: cases.flatMap(({ wx, wy }, i) => [
      { id: `sx${i}`, aId: `side${i}`, aLocal: CENTER, bId: `ball${i}`, k: wx * wx, damping: 0, restLength: far },
      { id: `sy${i}`, aId: `end${i}`, aLocal: CENTER, bId: `ball${i}`, k: wy * wy, damping: 0, restLength: far },
    ]),
    settings: { gravityEnabled: false, maxTrailLength: 400 },
  });
}

function ellipses(): WorldState {
  const omega = 2;
  const center = pin('center', 0, 0.25);
  const balls = [
    { a: 0.7, b: 0.7, color: SKY },
    { a: 1.4, b: 1.1, color: PINK },
    { a: 2.1, b: 0.4, color: AMBER },
  ].map(({ a, b, color }, i) => pt(`ball${i}`, a, center.y, { vy: b * omega, radius: 8, color }));
  return world({
    particles: [center, ...balls],
    springs: balls.map((ball) => springBetween(center, ball, omega * omega, 0, 0)),
    settings: { gravityEnabled: false, maxTrailLength: 200 },
  });
}

function damping(): WorldState {
  return rowsWorld(
    [0.8, 8, 30].map((c, i) =>
      row(`${i}`, ROWS[i], { offset: 0.9, k: 16, damping: c, color: COLORS[i] })
    ),
    ROWS.map((y, i) => markX(`w_mark${i}`, 0.1, y))
  );
}
