import {
  AMBER,
  body,
  DEG,
  definePresets,
  fieldRegion,
  G0,
  GREEN,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Vec2, WallCurve, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電場・電位・電気力線',
  presets: [
    {
      id: 'pot-same-sign',
      name: '同じ符号の2電荷の電気力線',
      description: '2 つの正電荷から出た電気力線は、互いに押しのけ合うように曲がります。真ん中の印の所では 2 つの電場が打ち消し合って 0 になり、力線が通りません。',
      show: { fieldLines: true, equipotentials: true },
      build: sameSign,
    },
    {
      id: 'pot-four-to-one',
      name: '4 : −1 の電荷と電位0の線',
      description: '左の正電荷の電気量は、右の負電荷の 4 倍です。左から出た電気力線のうち、右の電荷に入るのは一部だけで、残りは遠くへ出ていきます。灰色の 4 つの印を通る破線の円が、電位 0 の線です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 3.8 },
      show: { fieldLines: true, equipotentials: true },
      build: fourToOne,
    },
    {
      id: 'pot-line-count',
      name: '電気力線の本数と電気量',
      description: '左から順に、電気量が 1・2・4 倍の正電荷です。出ている電気力線は 4・8・16 本で、電気量に比例します。設定で電気量を変えると、本数も変わります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 4.6 },
      show: { fieldLines: true },
      build: lineCount,
    },
    {
      id: 'pot-uniform-plus-charge',
      name: '一様な電場の中に置いた電荷',
      description: '右向きの一様な電場に正電荷を置きました。電荷から出た電気力線は、すべて右へなびきます。左に 1 m 離れた印の所では、電荷の作る左向きの電場と一様な電場が打ち消し合い、電場が 0 になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      show: { fieldLines: true, equipotentials: true },
      build: uniformPlusCharge,
    },
    {
      id: 'pot-quadrupole',
      name: '四重極の電気力線',
      description: '正と負の電荷を、正方形の頂点に交互に置きました。中央では 4 つの電場が打ち消し合って 0 になり、そのまわりの電気力線と等電位線は、どちらも双曲線に近い形になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 140 },
      show: { fieldLines: true, equipotentials: true },
      build: quadrupole,
    },
    {
      id: 'pot-charged-line',
      name: '一列に並べた電荷の電場',
      description: '縦に長く並べた電荷の列です。電気力線は、列に垂直な向きにそろいます。糸で吊った 3 つの電荷は、列から 0.5・1・2 m の所にあり、糸の傾き (tan) がほぼ 4 : 2 : 1 になります。直線状の電荷の電場は、距離に反比例します。',
      camera: { x: 0.2, y: 0, pixelsPerMeter: 130, minWidth: 3.6 },
      show: { fieldLines: true },
      build: chargedLine,
    },
    {
      id: 'pot-capacitor',
      name: '点電荷を並べた平行板',
      description: '上に正、下に負の電荷を一列に並べて、平行板コンデンサーに見立てました。電気力線は、間ではまっすぐ下へそろい、端では外側へふくらみます。間で放した 2 つの小さな正電荷は、置いた場所が違っても、ほぼ同時に下の列に着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130, minWidth: 3.4 },
      show: { fieldLines: true },
      build: capacitorOfPoints,
    },
    {
      id: 'pot-image-charge',
      name: '鏡像電荷と金属板',
      description: '中央の線を金属板とみなし、鏡の位置に逆符号の電荷を置きました。板の面はいつも電位 0 の線になり、電気力線は板に垂直に入ります。左の電荷は、鏡の位置の電荷に引かれるのと同じ力で、板に引き寄せられます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      show: { fieldLines: true, equipotentials: true },
      build: imageCharge,
    },
    {
      id: 'pot-dipole-far',
      name: '電気双極子の遠くの電場',
      description: '左端に、正と負の電荷を近づけて置きました。糸で吊った 2 つの電荷は、双極子から 0.8 m と 1.6 m の所にあります。距離が 2 倍になると、糸の傾き (tan) は約 8 分の 1 です。双極子の電場は、距離の 3 乗に反比例して弱まります。',
      camera: { x: 0.1, y: 0.2, pixelsPerMeter: 140 },
      show: { fieldLines: true },
      build: dipoleFar,
    },
    {
      id: 'pot-conducting-sphere',
      name: '一様な電場の中の導体球',
      description: '右向きの一様な電場に、双極子を重ねました。中央の縦の線のほかに、電位 0 の線が円になって現れます (印の所)。この円の外側は、一様な電場の中に置いた導体球のまわりの電場と同じです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 140 },
      show: { fieldLines: true, equipotentials: true },
      build: conductingSphere,
    },
    {
      id: 'pot-path-independent',
      name: '道筋によらない電場の仕事',
      description: '色の付いた範囲に、右向きの電場があります。形の違う 3 本のレールの上で同じ電荷を放すと、着く時刻は違いますが、範囲を出たあとの速さはどれも同じになります。電場のする仕事は、始点と終点だけで決まるからです。',
      camera: { x: 0.1, y: 0, pixelsPerMeter: 105, minWidth: 5 },
      build: pathIndependent,
    },
    {
      id: 'pot-equipotential-rail',
      name: '等電位線に沿って動かす',
      description: '内側のレールは等電位線の形、外側のレールは円です。同じ速さで動き出した 2 つの電荷のうち、内側の青は、電場から仕事をされないので、速さがほとんど変わりません。外側の桃は等電位線を横切るので、右の電荷の近くで遅く、遠くで速くなります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 3.8 },
      show: { equipotentials: true },
      build: equipotentialRail,
    },
    {
      id: 'pot-hill',
      name: '電位の山を登る電荷と球',
      description: '上は、固定した正電荷へ向かう電荷です。下は、その位置エネルギーのグラフと同じ形の坂を登る、電荷のない球です。同じ速さで出発すると、どちらも印の所で止まって引き返します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 4 },
      build: potentialHill,
    },
    {
      id: 'pot-escape',
      name: '電荷からの脱出速度',
      description: '中央の正電荷に引かれる負電荷を、脱出速度 √(2kQq/mr) の 0.8 倍 (青)・0.9 倍 (緑)・1.1 倍 (桃) の速さで打ち出します。青と緑は途中で止まって戻り、桃は戻らずに遠ざかり続けます。',
      camera: { x: 0, y: 0.6, pixelsPerMeter: 85 },
      build: escape,
    },
  ],
});

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;
/** クーロンの法則の定数。標準の設定と同じ */
const K = 5;
/** エンジンが近距離の発散を抑えるために足す長さの 2 乗 (m²) */
const SOFTENING = 1e-3;

const fixedCharge = (id: string, x: number, y: number, charge: number, radius = 11): Particle =>
  pt(id, x, y, { isFixed: true, charge, color: charge > 0 ? POSITIVE : NEGATIVE, radius });

/** 位置を示すだけの小さな印 */
const mark = (id: string, x: number, y: number): Particle => ({ ...pin(id, x, y), radius: 4, color: PALE });

/** 列に並べる、動かない小さな電荷 */
const bead = (id: string, x: number, y: number, charge: number): RigidBody =>
  body(id, { kind: 'circle', radius: 0.04 }, x, y, {
    motionType: 'static',
    charge,
    color: charge > 0 ? POSITIVE : NEGATIVE,
  });

const rail = (id: string, points: Vec2[], color = PALE): WallCurve => ({
  id,
  mode: 'rail',
  points,
  restitution: 0,
  friction: 0,
  color,
});

type Source = Vec2 & { charge?: number };

/** 点 p での電場 */
function fieldAt(sources: Source[], p: Vec2): Vec2 {
  const field = { x: 0, y: 0 };
  for (const s of sources) {
    const [dx, dy] = [p.x - s.x, p.y - s.y];
    const f = (K * (s.charge ?? 0)) / (dx * dx + dy * dy + SOFTENING) ** 1.5;
    field.x += f * dx;
    field.y += f * dy;
  }
  return field;
}

const potentialAt = (sources: Source[], p: Vec2) =>
  sources.reduce(
    (v, s) => v + (K * (s.charge ?? 0)) / Math.sqrt((p.x - s.x) ** 2 + (p.y - s.y) ** 2 + SOFTENING),
    0
  );

const STILL = { gravityEnabled: false, maxTrailLength: 0 };

function sameSign(): WorldState {
  return world({
    particles: [fixedCharge('a', -0.9, 0.25, 1), fixedCharge('b', 0.9, 0.25, 1), mark('null', 0, 0.25)],
    settings: STILL,
  });
}

function fourToOne(): WorldState {
  const [big, small] = [-0.9, 0.6];
  const gap = small - big;
  // 電位 0 の点は、2 つの電荷からの距離の比が 4 : 1。負電荷のまわりの円になる
  const center = small + gap / 15;
  const radius = (gap * 4) / 15;
  return world({
    particles: [
      fixedCharge('big', big, 0, 4, 15),
      fixedCharge('small', small, 0, -1, 10),
      ...[0, 90, 180, 270].map((deg) =>
        mark(`mark${deg}`, center + radius * Math.cos(deg * DEG), radius * Math.sin(deg * DEG))
      ),
    ],
    settings: STILL,
  });
}

function lineCount(): WorldState {
  return world({
    particles: [
      fixedCharge('one', -1.9, 0, 1, 9),
      fixedCharge('two', -0.4, 0, 2, 11),
      fixedCharge('four', 1.6, 0, 4, 14),
    ],
    settings: STILL,
  });
}

function uniformPlusCharge(): WorldState {
  // 1 m 離れた所で、電荷の電場 kq/r² が一様な電場と等しくなる
  return world({
    particles: [fixedCharge('q', 0, 0, 1), mark('null', -1, 0)],
    settings: { ...STILL, electricFieldX: K },
  });
}

function quadrupole(): WorldState {
  const half = 0.8;
  return world({
    particles: [
      fixedCharge('ne', half, half, 1),
      fixedCharge('nw', -half, half, -1),
      fixedCharge('sw', -half, -half, 1),
      fixedCharge('se', half, -half, -1),
      mark('null', 0, 0),
    ],
    settings: STILL,
  });
}

/**
 * つり合ったときに、球が (x, y) に来るように吊った電荷。右向きの電場 field を受けて、
 * 球の重さが 1 のときの傾きの tan が ratio になるような電気量を持つ
 */
function hanger(id: string, x: number, y: number, field: number, chargePerWeight: number, color: string) {
  const length = 1;
  const mass = 1e-3;
  const angle = Math.atan(field * chargePerWeight);
  const hook = pin(`${id}_hook`, x - length * Math.sin(angle), y + length * Math.cos(angle));
  return {
    particles: [
      hook,
      mark(`${id}_mark`, hook.x, hook.y - length - 0.15),
      pt(id, hook.x, hook.y - length, { mass, charge: chargePerWeight * mass * G0, color, radius: 8 }),
    ],
    rope: { id: `${id}_string`, aId: hook.id, bId: id, length },
  };
}

const HANGER_SETTINGS = { airDrag: 1.5e-3, maxTrailLength: 0 };

function chargedLine(): WorldState {
  const x0 = -1.4;
  const beads = Array.from({ length: 40 }, (_, i) => bead(`q${i}`, x0, (i - 19.5) * 0.4, 1));
  const distances = [0.5, 1, 2];
  const at = (r: number) => fieldAt(beads, { x: x0 + r, y: 0 }).x;
  // いちばん近い球の傾きを 24° にする
  const perWeight = Math.tan(24 * DEG) / at(distances[0]);
  const hangers = distances.map((r, i) =>
    hanger(`ball${i}`, x0 + r, 0, at(r), perWeight, [SKY, PINK, GREEN][i])
  );
  return world({
    bodies: beads,
    particles: hangers.flatMap((h) => h.particles),
    ropes: hangers.map((h) => h.rope),
    settings: HANGER_SETTINGS,
  });
}

function capacitorOfPoints(): WorldState {
  const half = 0.6;
  const beads = Array.from({ length: 17 }, (_, i) => (i - 8) * 0.18).flatMap((x, i) => [
    bead(`p${i}`, x, half, 0.2),
    bead(`n${i}`, x, -half, -0.2),
  ]);
  const start = 0.35;
  const test = (id: string, x: number, color: string) =>
    pt(id, x, start, { mass: 1e-3, charge: 5e-6, color, radius: 7 });
  return world({
    bodies: beads,
    particles: [test('left', -0.63, SKY), test('middle', 0.09, PINK)],
    settings: { ...STILL, particleRestitution: 0 },
  });
}

function imageCharge(): WorldState {
  const distance = 1.3;
  const charge = (id: string, side: 1 | -1) =>
    pt(id, side * distance, 0, {
      charge: -side,
      mass: 8,
      color: side < 0 ? POSITIVE : NEGATIVE,
    });
  return world({
    particles: [charge('real', -1), charge('image', 1)],
    walls: [wall('plate', 0, -1.8, 0, 1.8, 0, 0, SLATE)],
    settings: STILL,
  });
}

function dipoleFar(): WorldState {
  const x0 = -1.3;
  const half = 0.06;
  const poles = [fixedCharge('minus', x0 - half, 0, -10, 7), fixedCharge('plus', x0 + half, 0, 10, 7)];
  const distances = [0.8, 1.6];
  const at = (r: number) => fieldAt(poles, { x: x0 + r, y: 0 }).x;
  const perWeight = Math.tan(24 * DEG) / at(distances[0]);
  const hangers = distances.map((r, i) =>
    hanger(`ball${i}`, x0 + r, 0, at(r), perWeight, [SKY, PINK][i])
  );
  return world({
    particles: [...poles, ...hangers.flatMap((h) => h.particles)],
    ropes: hangers.map((h) => h.rope),
    settings: HANGER_SETTINGS,
  });
}

function conductingSphere(): WorldState {
  const radius = 0.9;
  const electricFieldX = 2.6;
  const half = 0.1;
  // 双極子の電位と一様な電場の電位が、半径 radius の球の上で打ち消し合う
  const charge = (electricFieldX * radius ** 3) / (K * 2 * half);
  return world({
    particles: [
      fixedCharge('minus', -half, 0, -charge, 8),
      fixedCharge('plus', half, 0, charge, 8),
      ...[0, 60, 120, 180, 240, 300].map((deg) =>
        mark(`mark${deg}`, radius * Math.cos(deg * DEG), radius * Math.sin(deg * DEG))
      ),
    ],
    settings: { ...STILL, electricFieldX },
  });
}

function pathIndependent(): WorldState {
  const [left, right, end] = [-2.2, 1, 2.6];
  const steps = 160;
  // 範囲の中だけで上下に曲がり、始めと終わりは水平につながるレール
  const lane = (key: string, y: number, shape: (t: number) => number, color: string) => ({
    bead: pt(key, left, y, { charge: 1, color, radius: 7 }),
    rail: rail(
      `rail_${key}`,
      Array.from({ length: steps + 1 }, (_, i) => {
        const x = left - 0.1 + ((end - left + 0.2) * i) / steps;
        const t = Math.min(1, Math.max(0, (x - left) / (right - left)));
        return { x, y: y + shape(t) };
      })
    ),
  });
  const lanes = [
    lane('straight', 1.4, () => 0, SKY),
    lane('hill', 0, (t) => 0.8 * Math.sin(Math.PI * t) ** 2, PINK),
    lane('wave', -1.2, (t) => 0.45 * Math.sin(Math.PI * t) ** 2 * Math.sin(4 * Math.PI * t), GREEN),
  ];
  return world({
    particles: lanes.map((l) => l.bead),
    curves: lanes.map((l) => l.rail),
    walls: [wall('w_end', end, -1.9, end, 1.9, 0, 0)],
    fieldRegions: [fieldRegion('field', (left + right) / 2, 0, right - left, 3.8, { electricX: 0.4 })],
    settings: { gravityEnabled: false, coulombEnabled: false, maxTrailLength: 60, substeps: 40 },
  });
}

/** 中心のまわりを 1 周するレール。つなぎ目で止まらないように、少し重ねる */
const loopRail = (id: string, radiusAt: (angle: number) => number, color: string) =>
  rail(
    id,
    Array.from({ length: 366 }, (_, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / 360;
      return { x: radiusAt(angle) * Math.cos(angle), y: radiusAt(angle) * Math.sin(angle) };
    }),
    color
  );

function equipotentialRail(): WorldState {
  const sources = [fixedCharge('a', -0.55, 0, 20, 10), fixedCharge('b', 0.55, 0, 40, 13)];
  const level = potentialAt(sources, { x: -1.1, y: 0 });
  /** 中心から angle の向きに進んで、電位が level になる距離 */
  const contour = (angle: number) => {
    let [near, far] = [0.75, 3];
    for (let i = 0; i < 50; i++) {
      const r = (near + far) / 2;
      const v = potentialAt(sources, { x: r * Math.cos(angle), y: r * Math.sin(angle) });
      if (v > level) near = r;
      else far = r;
    }
    return near;
  };
  const outer = 1.75;
  const start = 90 * DEG;
  const speed = 1.5;
  const bead = (id: string, radiusAt: (angle: number) => number, color: string) => {
    const at = (angle: number) => ({ x: radiusAt(angle) * Math.cos(angle), y: radiusAt(angle) * Math.sin(angle) });
    // レールに沿って動き出す
    const [here, next] = [at(start), at(start + 1e-3)];
    const step = Math.hypot(next.x - here.x, next.y - here.y);
    return pt(id, here.x, here.y, {
      vx: (speed * (next.x - here.x)) / step,
      vy: (speed * (next.y - here.y)) / step,
      mass: 1e-3,
      charge: 1.2e-5,
      color,
      radius: 7,
    });
  };
  return world({
    particles: [...sources, bead('inner', contour, SKY), bead('outer', () => outer, PINK)],
    curves: [loopRail('rail_inner', contour, SKY), loopRail('rail_outer', () => outer, PINK)],
    settings: { ...STILL, substeps: 60 },
  });
}

function potentialHill(): WorldState {
  const [x0, start, turn] = [-1.9, 3.5, 0.45];
  const [topY, baseY] = [1.4, -1.3];
  const [mass, source] = [0.01, 10];
  // 位置エネルギー kQq/r を、重さで割った高さの坂。r = 1 で 0.4 m
  const scale = 0.4;
  const charge = (scale * mass * G0) / (K * source);
  const height = (r: number) => scale / Math.sqrt(r * r + SOFTENING);
  const speed = Math.sqrt(2 * G0 * (height(turn) - height(start)));
  const slope = -(scale * start) / (start * start + SOFTENING) ** 1.5;
  const norm = Math.hypot(1, slope);
  const radii = Array.from({ length: 161 }, (_, i) => 0.22 + (3.95 - 0.22) * (i / 160) ** 1.6);
  return world({
    particles: [
      fixedCharge('fixed', x0, topY, source, 13),
      mark('mark_top', x0 + turn, topY - 0.2),
      mark('mark_hill', x0 + turn, baseY + height(turn) - 0.25),
      pt('charge', x0 + start, topY, { vx: -speed, mass, charge, color: SKY, radius: 8 }),
      pt('ball', x0 + start, baseY + height(start), {
        vx: -speed / norm,
        vy: (-speed * slope) / norm,
        mass,
        color: AMBER,
        radius: 8,
      }),
    ],
    curves: [
      rail('rail_top', radii.map((r) => ({ x: x0 + r, y: topY }))),
      rail('rail_hill', radii.map((r) => ({ x: x0 + r, y: baseY + height(r) }))),
    ],
    // 戻ってきた球をはね返して、くり返し見せる
    walls: [
      wall('w_top', x0 + 3.8, topY - 0.3, x0 + 3.8, topY + 0.3, 1, 0),
      wall('w_hill', x0 + 3.8, baseY - 0.2, x0 + 3.8, baseY + 0.4, 1, 0),
    ],
    settings: { maxTrailLength: 0, substeps: 40 },
  });
}

function escape(): WorldState {
  const [source, start] = [10, 0.45];
  const [mass, charge] = [1e-3, -2e-5];
  const speed = Math.sqrt((2 * K * source * Math.abs(charge)) / (mass * Math.hypot(start, Math.sqrt(SOFTENING))));
  const probe = (id: string, deg: number, ratio: number, color: string) =>
    pt(id, start * Math.cos(deg * DEG), start * Math.sin(deg * DEG), {
      vx: ratio * speed * Math.cos(deg * DEG),
      vy: ratio * speed * Math.sin(deg * DEG),
      mass,
      charge,
      color,
      radius: 7,
    });
  return world({
    particles: [
      fixedCharge('core', 0, 0, source, 18),
      probe('slow', 150, 0.8, SKY),
      probe('middle', 90, 0.9, GREEN),
      probe('fast', 30, 1.1, PINK),
    ],
    // 戻ってきた電荷は、中央の電荷に当たって止まる
    settings: {
      gravityEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      maxTrailLength: 200,
    },
  });
}
