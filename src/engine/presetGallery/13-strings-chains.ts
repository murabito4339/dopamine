import {
  AMBER,
  body,
  definePresets,
  G0,
  GREEN,
  PALE,
  pin,
  PINK,
  pt,
  rampCurve,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, Rod, Slider, Spring, Thruster, TorsionSpring, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '紐・鎖・やわらかい物',
  presets: [
    {
      id: 'soft-chain-off-table',
      name: '台から滑り落ちる鎖',
      description:
        'なめらかな台の端から、鎖の一部を垂らして放します。引っ張るのは垂れた部分の重さだけですが、動く重さは鎖全体です。垂れた部分が長くなるほど引く力が増えるので、始めはゆっくり、だんだん激しく加速します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 4.6 },
      build: chainOffTable,
    },
    {
      id: 'soft-chain-on-scale',
      name: 'はかりに落ちる鎖',
      description:
        '左では、縦に吊った鎖をはかりの上に落とします。はかりは、積もった分の重さと、着いた鎖を止める力を合わせて、積もった分の 3 倍の力を受けます。ばねは少し遅れて縮むので、同じ重さを置いた右の約 2.5 倍まで沈み、落ち終わると右と同じ高さに落ち着きます。',
      build: chainOnScale,
    },
    {
      id: 'soft-released-chain-end',
      name: '片端を放した鎖',
      description:
        '両端を並べて吊った鎖の右の端 (赤紫) と、同じ高さの玉 (青) を、1 秒後に同時に放します。鎖の端は、折り返しの所で止まっていく鎖に下へ引かれるので、自由落下する玉より速く落ち、先に下へ着きます。',
      build: releasedChainEnd,
    },
    {
      id: 'soft-catenary',
      name: '鎖の形 (懸垂線)',
      description:
        '両端を留めた青い鎖が、自分の重さで垂れています。灰色の線は、両端と最も低い点を通る放物線です。揺れが収まると、鎖は途中でこの線の外側 (下) へふくらみ、放物線とは少し違う懸垂線になります。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 130, minWidth: 3.6 },
      build: catenary,
    },
    {
      id: 'soft-suspension-bridge',
      name: 'つり橋の形',
      description:
        '軽い綱に、横に等しい間隔で同じ重さを吊るしました。綱の節は、灰色の点線で示した放物線の上に並びます。綱の重さが道のりに沿って付く鎖と違い、重さが横の長さに比例するからです。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 120, minWidth: 4.4 },
      build: suspensionBridge,
    },
    {
      id: 'soft-cantilever',
      name: '片持ちの梁のたわみ',
      description:
        '左の端を固定した同じ硬さの梁の先を、同じ 3 N の力で下へ引きます (梁の重さは考えません)。長さが 2 倍の赤紫の梁は、先が青い梁の約 8 倍も下がります。たわみが、長さの 3 乗に比例するからです。',
      build: cantilever,
    },
    {
      id: 'soft-buckling',
      name: '柱の座屈',
      description:
        '下の端を固定した同じ柱の上に、1.5 kg と 2.5 kg のおもりを載せました。限界は約 2 kg です。青い柱は、わずかな曲がりから戻ってまっすぐ立ちます。赤紫の柱は、曲がりがどんどん大きくなって横へ倒れ込みます。',
      build: buckling,
    },
    {
      id: 'soft-tearing-net',
      name: '裂けていく網',
      description:
        '左の端に切れ目のある網を、下の棒でゆっくり引きます。力は切れ目の先の糸に集まり、そこがいちばん赤くなります。先の糸が切れると、次の糸が切れ目の先になるので、裂け目が右へ走ります。',
      build: tearingNet,
    },
    {
      id: 'soft-hammock',
      name: 'ハンモックに落ちる玉',
      description:
        '同じ重さの玉を、同じ高さから落とします。左のばねの網は、大きく沈みながら時間をかけて受け止めるので、玉にかかる力が小さくなります。右の硬い床は、一瞬で止めます。「表示」の「力の矢印」で比べられます。',
      build: hammock,
    },
    {
      id: 'soft-rolling-ring',
      name: '転がるやわらかい輪',
      description:
        '同じ速さで転がり出す、ばねの輪と硬い円盤です。上の輪は接地する所がつぶれ、転がるあいだ、ばねが伸び縮みしてエネルギーを失うので、だんだん遅くなります。下の硬い円盤は、ほとんど遅くなりません。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 100, minWidth: 5.4 },
      build: rollingRing,
    },
  ],
});

/** 点の列に沿った鎖の節。長さ length の鎖を、道のりが等しい count 個の節に分ける */
const linkAll = (nodes: Particle[]): Rod[] => nodes.slice(1).map((p, i) => rodBetween(nodes[i], p));
const bead = (id: string, x: number, y: number, opt: Partial<Particle> = {}) =>
  pt(id, x, y, { mass: 0.05, radius: 4, color: SKY, ...opt });

/** 線を描くための、動かない点の列 */
function guideLine(id: string, points: Vec2[]): { points: Particle[]; lines: Rod[] } {
  const marks = points.map((p, i) => ({ ...pin(`${id}${i}`, p.x, p.y), color: PALE, radius: 2 }));
  return { points: marks, lines: linkAll(marks) };
}

function chainOffTable(): WorldState {
  const [spacing, count, hanging, bend] = [0.15, 16, 0.55, 0.25];
  const [edge, top, r] = [0.1, 1.2, 4 / 130];
  const arc = (Math.PI / 2) * bend;
  // 台の縁に沿って測った長さ s の点。s = 0 で曲がり始める。lift だけ面から浮かせる
  const along = (at: number, lift: number): Vec2 => {
    if (at <= 0) return { x: edge + at, y: top + lift };
    const a = Math.min(at / bend, Math.PI / 2);
    return { x: edge + (bend + lift) * Math.sin(a), y: top - bend + (bend + lift) * Math.cos(a) - Math.max(0, at - arc) };
  };
  const nodes = Array.from({ length: count }, (_, k) => {
    const at = arc + hanging - k * spacing;
    const p = along(at, r + 0.0005);
    return bead(`c${k}`, p.x, p.y, { mass: 0.1, color: at > 0 ? PINK : SKY });
  });
  return world({
    particles: nodes,
    ropes: linkAll(nodes),
    curves: [
      rampCurve(
        'table',
        [along(-2.4, 0), ...Array.from({ length: 41 }, (_, k) => along((arc * k) / 40, 0)), along(arc + 0.15, 0)],
        0,
        SLATE
      ),
    ],
    walls: [wall('floor', -2.6, -2, 2.6, -2, 0, 1)],
    settings: { substeps: 60, maxTrailLength: 0 },
  });
}

function chainOnScale(): WorldState {
  const [count, spacing, k] = [25, 0.05, 500];
  const nodeMass = 0.05;
  const total = count * nodeMass;
  const plateMass = 0.3;
  // 皿の重さだけで、つり合っている高さから始める
  const [plateY, base] = [-0.6, -1.7];
  const scale = (id: string, x: number, extra: number) => {
    const y = plateY - (extra * G0) / k;
    return {
      plate: body(id, { kind: 'rect', width: 1, height: 0.08 }, x, y, { mass: plateMass, restitution: 0, color: AMBER }),
      foot: pin(`${id}_foot`, x, base),
      spring: {
        id: `${id}_spring`,
        aId: `${id}_foot`,
        bId: id,
        bLocal: { x: 0, y: -0.04 },
        k,
        damping: 14,
        restLength: plateY - 0.04 - base + (plateMass * G0) / k,
      } satisfies Spring,
      guide: {
        id: `${id}_guide`,
        targetId: id,
        targetLocal: { x: 0, y: 0 },
        x,
        y,
        angle: Math.PI / 2,
        limitEnabled: false,
        minOffset: -0.5,
        maxOffset: 0.5,
        lockRotation: true,
        restAngle: 0,
      } satisfies Slider,
    };
  };
  const [left, right] = [scale('left', -1.2, 0), scale('right', 1.2, total)];
  const r = 4 / 130;
  const chain = Array.from({ length: count }, (_, i) => bead(`c${i}`, -1.2, plateY + 0.04 + r + 0.02 + i * spacing, { mass: nodeMass }));
  const size = 0.4;
  return world({
    particles: [left.foot, right.foot, ...chain],
    bodies: [
      left.plate,
      right.plate,
      body('same', { kind: 'rect', width: size, height: size }, 1.2, right.plate.y + 0.04 + size / 2, { mass: total, restitution: 0, color: SKY }),
    ],
    ropes: chain.slice(1).map((p, i) => ({ id: `r${i}`, aId: chain[i].id, bId: p.id, length: spacing })),
    springs: [left.spring, right.spring],
    sliders: [left.guide, right.guide],
    settings: { particleRestitution: 0, particleFriction: 1, substeps: 40, maxTrailLength: 0 },
  });
}

function releasedChainEnd(): WorldState {
  const [count, spacing, top, gap] = [32, 0.1, 1.6, 0.14];
  // 左の列を下り、底で折り返して右の列を上る
  const half = count / 2;
  const nodes = Array.from({ length: count }, (_, i) => {
    const down = i < half ? i : count - 1 - i;
    const isEnd = i === count - 1;
    return bead(`c${i}`, i < half ? -0.5 : -0.5 + gap, top - down * spacing, isEnd ? { color: PINK, radius: 9 } : {});
  });
  nodes[0] = pin('hook', nodes[0].x, nodes[0].y);
  const last = nodes[count - 1];
  const ball = pt('ball', 0.6, top, { mass: 0.05, radius: 9, color: SKY });
  const holds = [last, ball].map((p) => pin(`${p.id}_hold`, p.x, top + 0.3));
  const ropes = [last, ball].map((p, i) => ({ id: `hold${i}`, aId: holds[i].id, bId: p.id, length: 0.3 }));
  return world({
    particles: [...nodes, ball, ...holds],
    rods: linkAll(nodes),
    ropes,
    events: ropes.map((r) => ({
      id: `cut_${r.id}`,
      trigger: { kind: 'time' as const, time: 1 },
      action: { kind: 'remove' as const, targetKind: 'rope' as const, targetId: r.id },
    })),
    walls: [wall('floor', 0.3, -2, 0.9, -2, 0, 1)],
    settings: { substeps: 40, maxTrailLength: 0, airDrag: 0.004 },
  });
}

function catenary(): WorldState {
  const [half, sag, top, links] = [1.25, 2.2, 1.8, 24];
  // sag = a (cosh(half/a) − 1) となる a を探す
  let [low, high] = [0.05, 20];
  for (let i = 0; i < 80; i++) {
    const a = (low + high) / 2;
    if (a * (Math.cosh(half / a) - 1) > sag) low = a;
    else high = a;
  }
  const a = low;
  const reach = a * Math.sinh(half / a);
  const nodes = Array.from({ length: links + 1 }, (_, i) => {
    const s = -reach + (2 * reach * i) / links;
    const x = a * Math.asinh(s / a);
    // 少しだけ揺らして始める
    return bead(`c${i}`, x, top - sag + a * (Math.cosh(x / a) - 1), { vx: 0.3 });
  });
  nodes[0] = pin('left', nodes[0].x, nodes[0].y);
  nodes[links] = pin('right', nodes[links].x, nodes[links].y);
  const parabola = guideLine(
    'g',
    Array.from({ length: 33 }, (_, i) => {
      const x = -half + (2 * half * i) / 32;
      return { x, y: top - sag + sag * (x / half) ** 2 };
    })
  );
  return world({
    particles: [...parabola.points, ...nodes],
    rods: [...parabola.lines, ...linkAll(nodes)],
    settings: { airDrag: 0.05, maxTrailLength: 0 },
  });
}

function suspensionBridge(): WorldState {
  const [half, sag, top, count] = [2, 1.5, 1.9, 10];
  const at = (x: number) => ({ x, y: top - sag + sag * (x / half) ** 2 });
  const nodes = Array.from({ length: count + 1 }, (_, i) => {
    const p = at(-half + (2 * half * i) / count);
    return i % count === 0 ? pin(`c${i}`, p.x, p.y) : bead(`c${i}`, p.x, p.y, { mass: 0.02 });
  });
  const inner = nodes.slice(1, -1);
  const deckY = -0.7;
  const weights = inner.map((p, i) => pt(`w${i}`, p.x, deckY, { mass: 0.6, radius: 13, color: AMBER }));
  const parabola = guideLine('g', Array.from({ length: 41 }, (_, i) => at(-half + (2 * half * i) / 40)));
  return world({
    particles: [...parabola.points, ...nodes, ...weights],
    rods: linkAll(nodes),
    ropes: inner.map((p, i) => ({ id: `hang${i}`, aId: p.id, bId: weights[i].id, length: p.y - deckY })),
    settings: { airDrag: 0.05, maxTrailLength: 0 },
  });
}

/** 曲げに抵抗する、まっすぐな梁。start から dir の向きに、間隔 ds で n 本の節をつなぐ。根元は動かない */
function beam(id: string, start: Vec2, dir: Vec2, n: number, ds: number, stiffness: number, damping: number, opt: Partial<Particle>) {
  const at = (i: number) => ({ x: start.x + dir.x * ds * i, y: start.y + dir.y * ds * i });
  const nodes = Array.from({ length: n + 2 }, (_, k) => {
    const p = at(k - 1);
    return k < 2 ? pin(`${id}${k}`, p.x, p.y) : bead(`${id}${k}`, p.x, p.y, { mass: 0.03, ...opt });
  });
  const joints = nodes.slice(2).map(
    (p, i): TorsionSpring => ({
      id: `${id}_joint${i}`,
      aId: nodes[i].id,
      centerId: nodes[i + 1].id,
      bId: p.id,
      // 根元の継ぎ目が受け持つ長さは、ほかの半分
      k: (i === 0 ? 2 : 1) * (stiffness / ds),
      damping,
      restAngle: Math.PI,
    })
  );
  return { nodes, joints, rods: linkAll(nodes) };
}

function cantilever(): WorldState {
  const [ds, force] = [0.15, 3];
  const stiffness = 19;
  const rows = [
    { id: 'short', y: 1, n: 6, color: SKY },
    { id: 'long', y: -0.4, n: 12, color: PINK },
  ].map(({ id, y, n, color }) => {
    const b = beam(id, { x: -1.1, y }, { x: 1, y: 0 }, n, ds, stiffness, 0.03, { color });
    const tip = b.nodes[b.nodes.length - 1];
    // 力を加える前の高さ
    const level = guideLine(`${id}_level`, [
      { x: tip.x + 0.1, y },
      { x: tip.x + 0.7, y },
    ]);
    return { ...b, tip, level };
  });
  return world({
    particles: rows.flatMap((r) => [...r.level.points, ...r.nodes]),
    rods: rows.flatMap((r) => [...r.level.lines, ...r.rods]),
    torsionSprings: rows.flatMap((r) => r.joints),
    walls: [wall('support', -1.3, 1.6, -1.3, -1.2)],
    thrusters: rows.map(
      (r): Thruster => ({
        id: `${r.tip.id}_pull`,
        targetKind: 'particle',
        targetId: r.tip.id,
        localOffset: { x: 0, y: 0 },
        localAngle: -Math.PI / 2,
        mode: 'constant',
        force,
        oscAmplitude: 0,
        oscFreq: 1,
        manualActive: false,
      })
    ),
    settings: { gravityEnabled: false, airDrag: 0.15, substeps: 60, maxTrailLength: 0 },
  });
}

function buckling(): WorldState {
  const [n, ds, floorY] = [8, 0.16, -1.2];
  const length = n * ds;
  // 限界の重さ π² EI / (4 L²) が、2 kg の重さになる硬さ
  const stiffness = (2 * G0 * 4 * length ** 2) / Math.PI ** 2;
  const columns = [
    { id: 'light', x: -1.3, load: 1.5, color: SKY },
    { id: 'heavy', x: 1, load: 2.5, color: PINK },
  ].map(({ id, x, load, color }) => {
    const b = beam(id, { x, y: floorY }, { x: 0, y: 1 }, n, ds, stiffness, 0.02, { color, mass: 0.02 });
    const tip = b.nodes[b.nodes.length - 1];
    Object.assign(tip, { mass: load, radius: 11 * Math.sqrt(load), color: AMBER });
    // 横へ、わずかに押しておく
    tip.vx = 0.03;
    return b;
  });
  return world({
    particles: columns.flatMap((c) => c.nodes),
    rods: columns.flatMap((c) => c.rods),
    torsionSprings: columns.flatMap((c) => c.joints),
    walls: [wall('ground', -2.4, floorY - 0.24, 2.4, floorY - 0.24, 0, 1)],
    settings: { airDrag: 1.5, substeps: 60, maxTrailLength: 0 },
  });
}

function tearingNet(): WorldState {
  const [cols, rows, d] = [11, 8, 0.3];
  const [x0, top] = [-1.5, 1.8];
  const [k, limit] = [60, 9];
  const at = (c: number, r: number) => `n${c}_${r}`;
  const nodes: Particle[] = [];
  const springs: Spring[] = [];
  const cutRow = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, y] = [x0 + c * d, top - r * d];
      nodes.push(r === 0 ? pin(at(c, r), x, y) : pt(at(c, r), x, y, { mass: 0.03, radius: 4, color: SLATE }));
    }
  }
  const node = (c: number, r: number) => nodes[r * cols + c];
  const thread = (a: Particle, b: Particle) => springs.push({ ...springBetween(a, b, k, 0.4), breakForce: limit });
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c > 0) thread(node(c - 1, r), node(c, r));
      if (r === cutRow + 1 && c < 3) continue;
      thread(node(c, r - 1), node(c, r));
    }
  }
  const barY = top - rows * d;
  for (let c = 0; c < cols; c++) {
    springs.push({
      id: `pull${c}`,
      aId: at(c, rows - 1),
      bId: 'bar',
      bLocal: { x: (c - (cols - 1) / 2) * d, y: 0.06 },
      k,
      damping: 0.4,
      restLength: d - 0.06,
    });
  }
  return world({
    particles: nodes,
    springs,
    bodies: [
      // 40 秒かけて 2 m 下がり、また戻る
      body('bar', { kind: 'rect', width: cols * d, height: 0.12 }, 0, barY, {
        motionType: 'kinematic',
        color: AMBER,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: -2, freq: 1 / 160 },
      }),
    ],
    settings: { gravityEnabled: false, airDrag: 1, maxTrailLength: 0 },
  });
}

function hammock(): WorldState {
  const [count, y] = [13, 0.3];
  const spacing = 2.4 / (count - 1);
  const net: Particle[] = Array.from({ length: count }, (_, i) => {
    const x = -2.6 + i * spacing;
    return i % (count - 1) === 0 ? pin(`net${i}`, x, y) : bead(`net${i}`, x, y, { mass: 0.04, color: GREEN });
  });
  const ball = (id: string, x: number, color: string) =>
    body(id, { kind: 'circle', radius: 0.25 }, x, 2, { mass: 2, restitution: 0, friction: 0.3, color });
  return world({
    particles: net,
    springs: net.slice(1).map((p, i) => springBetween(net[i], p, 500, 3, spacing * 0.95)),
    bodies: [
      ball('soft', -1.4, SKY),
      ball('hard', 1.4, PINK),
      body('floor', { kind: 'rect', width: 2.2, height: 0.2 }, 1.4, y - 0.1, { motionType: 'static', restitution: 0, color: SLATE }),
    ],
    settings: { particleRestitution: 0, maxTrailLength: 0, substeps: 32 },
  });
}

function rollingRing(): WorldState {
  const [n, r, v, half] = [22, 0.5, 1.4, 2.9];
  const [ringY, discY] = [0.6, -1.4];
  const cx = -half + r + 0.15;
  const cy = ringY + r + 4 / 130;
  const hub = bead('hub', cx, cy, { vx: v, mass: 0.3, radius: 8, color: AMBER });
  const rim = Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return bead(`rim${i}`, cx + r * Math.cos(a), cy + r * Math.sin(a), {
      vx: v + v * Math.sin(a),
      vy: -v * Math.cos(a),
      mass: 0.05,
      radius: 4,
    });
  });
  const springs = rim.flatMap((p, i) => [
    springBetween(p, rim[(i + 1) % n], 500, 0.6),
    springBetween(p, rim[(i + 2) % n], 250, 0.6),
    springBetween(hub, p, 45, 0.35),
  ]);
  const lane = (id: string, y: number) => [
    wall(`${id}_floor`, -half, y, half, y, 0, 1),
    wall(`${id}_left`, -half, y, -half, y + 1.1, 0, 0),
    wall(`${id}_right`, half, y, half, y + 1.1, 0, 0),
  ];
  return world({
    particles: [hub, ...rim],
    springs,
    bodies: [body('disc', { kind: 'circle', radius: r }, cx, discY + r, { vx: v, omega: -v / r, friction: 1, restitution: 0, color: PINK })],
    walls: [...lane('ring', ringY), ...lane('disc', discY)],
    settings: { substeps: 32, maxTrailLength: 0 },
  });
}
