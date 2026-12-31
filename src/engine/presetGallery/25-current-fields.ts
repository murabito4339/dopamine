import {
  AMBER,
  definePresets,
  DEG,
  G0,
  GREEN,
  PALE,
  pin,
  PINK,
  pt,
  rodBetween,
  seededRandom,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, Slider, Spring, WorldSettings, WorldState } from '../types';

const LINES = { fieldLines: true };
const WIDE = { x: 0, y: 0, pixelsPerMeter: 120 };
const STILL: Partial<WorldSettings> = { gravityEnabled: false, maxTrailLength: 0 };

export default definePresets({
  field: '電磁気学',
  category: '電流がつくる磁場と力',
  presets: [
    {
      id: 'wire-single-lines',
      name: '直線電流のまわりの磁力線',
      description:
        '紙面から手前へ流れる電流を、端から見た図です。磁力線は導線を中心とする円になり、近いほど込み合うので、磁場は導線に近いほど強いとわかります。設定で電流の符号を変えると、回る向きが逆になります。',
      camera: { ...WIDE, minWidth: 3 },
      show: LINES,
      build: () => world({ particles: [fixedWire('i1', 0, 0, 2)], settings: STILL }),
    },
    {
      id: 'wire-parallel-same',
      name: '平行な電流の磁場 (同じ向き)',
      description:
        '同じ大きさの電流が、2 本とも手前へ流れています。2 本のまん中では磁場が逆向きで打ち消し合い、磁力線のない所ができます。外側では、2 本をまとめて囲む磁力線になります。',
      camera: { ...WIDE, minWidth: 3.6 },
      show: LINES,
      build: () =>
        world({
          particles: [fixedWire('i1', -0.7, 0, 2), fixedWire('i2', 0.7, 0, 2)],
          settings: STILL,
        }),
    },
    {
      id: 'wire-parallel-opposite',
      name: '平行な電流の磁場 (逆向き)',
      description:
        '左は手前向き、右は奥向きの、同じ大きさの電流です。2 本の間では磁場が同じ向きに重なり、磁力線が込み合います。外側では弱め合うので、線の間隔が広がります。',
      camera: { ...WIDE, minWidth: 3.6 },
      show: LINES,
      build: () =>
        world({
          particles: [fixedWire('i1', -0.7, 0, 2), fixedWire('i2', 0.7, 0, -2, SKY)],
          settings: STILL,
        }),
    },
    {
      id: 'wire-triangle-same',
      name: '3 本の電流が受ける力 (同じ向き)',
      description:
        '正三角形の頂点に、手前向きの同じ電流を 3 本置き、それぞれを弱いばねで元の位置につなぎました。どの導線も、ほかの 2 本に引かれて三角形の中心へ同じ距離だけずれます。ばねの伸びが、力の大きさと向きを表します。',
      camera: { x: 0, y: 0.05, pixelsPerMeter: 150, minWidth: 2.4 },
      build: () => triangle([1, 1, 1]),
    },
    {
      id: 'wire-triangle-one-reversed',
      name: '3 本の電流が受ける力 (1 本が逆)',
      description:
        '上の青い導線だけ、電流が奥向きです。青は下の 2 本から反発されて真上へ押されます。下の 2 本は互いに引き合い、青からは反発されるので、斜め下の内側へ、青より小さくずれます。',
      camera: { x: 0, y: 0.05, pixelsPerMeter: 150, minWidth: 2.4 },
      build: () => triangle([1, 1, -1]),
    },
    {
      id: 'wire-square-center-zero',
      name: '正方形の 4 本の電流 (中央が 0)',
      description:
        '4 本とも手前向きの同じ電流です。向かい合う導線の磁場が打ち消し合うので、中央の磁場は 0 になります。ばねでつないだ中央の緑の導線は、力を受けずに動きません。',
      camera: { ...WIDE, minWidth: 3.4 },
      show: LINES,
      build: () => square([1, 1, 1, 1]),
    },
    {
      id: 'wire-square-center-max',
      name: '正方形の 4 本の電流 (中央が最大)',
      description:
        '左の 2 本は手前向き、右の 2 本は奥向きです。中央では 4 本の磁場がすべて上向きの成分を持ち、強め合います。中央の緑の導線は、磁場に垂直な左向きの力を受けて、ばねを引いてずれます。',
      camera: { ...WIDE, minWidth: 3.4 },
      show: LINES,
      build: () => square([1, -1, -1, 1]),
    },
    {
      id: 'wire-solenoid-section',
      name: 'ソレノイドの断面の磁場',
      description:
        'コイルを軸に沿って切った断面です。上の列は手前向き、下の列は奥向きの電流です。間の磁力線は軸に平行で、間隔がそろっているので、磁場は一様です。上下の外側には、磁力線がほとんどありません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 110, minWidth: 5 },
      show: LINES,
      build: solenoid,
    },
    {
      id: 'wire-toroid-section',
      name: '円環コイル (トロイド) の断面',
      description:
        '輪の形に巻いたコイルを、輪の面で切った断面です。内側の列は手前向き、外側の列は奥向きの電流です。磁力線は 2 つの列の間をめぐる円になり、外側にも中央の穴にもほとんど出ません。',
      camera: { ...WIDE, pixelsPerMeter: 115, minWidth: 3.6 },
      show: LINES,
      build: toroid,
    },
    {
      id: 'wire-coaxial-cable',
      name: '同軸ケーブルの磁場',
      description:
        '中心の導線に手前向きの 3 A、まわりを囲む 12 本に、合わせて 3 A の逆向きの電流が流れます。囲みの内側には中心の電流の磁力線が残りますが、外側では打ち消し合って、磁場がほぼ 0 になります。',
      camera: { ...WIDE, minWidth: 3.4 },
      show: LINES,
      build: coaxial,
    },
    {
      id: 'wire-current-sheet',
      name: '平らな電流の板の両側の磁場',
      description:
        '手前向きの電流を縦一列に並べました。板のすぐ近くを除くと、磁力線は板に平行で、右側では上向き、左側では下向きです。間隔が離れてもほとんど変わらないので、磁場の強さは板からの距離によりません。',
      camera: { ...WIDE, pixelsPerMeter: 115, minWidth: 3 },
      show: LINES,
      build: currentSheet,
    },
    {
      id: 'wire-helmholtz-pair',
      name: '2 組のコイルの間の一様な磁場',
      description:
        '長い長方形のコイル 2 組の断面で、上が手前向き、下が奥向きの電流です。間隔をコイルの半分の高さの 1.15 倍にすると、中央の磁場の変化が最も小さくなります。軸上の緑の導線は磁場に比例した力で上へずれ、中央の 3 本はほぼ同じ距離、両端の 2 本は少し短い距離になります。',
      camera: { ...WIDE, minWidth: 3.4 },
      show: LINES,
      build: helmholtzPair,
    },
    {
      id: 'wire-quadrupole',
      name: '4 本の電流がつくる四重極磁場',
      description:
        '隣り合う電流の向きを、交互に逆にしました。中央の磁場は 0 で、離れるほど比例して強くなります。右へ等間隔に並べた緑の導線は、中央の 1 本が動かず、外のものほどばねを長く引きます。',
      camera: { ...WIDE, minWidth: 3.4 },
      show: LINES,
      build: quadrupole,
    },
    {
      id: 'wire-levitation',
      name: '電流の上に浮く導線',
      description:
        '下の固定した導線と逆向きの電流を流した導線を、上下にだけ動けるようにしました。近づくほど反発が強いので、重さとつり合う高さ 0.8 m を中心に往復します。小さな振れの周期は、長さ 0.8 m の振り子と同じ約 1.8 秒です。',
      camera: { x: 0, y: 0.5, pixelsPerMeter: 130 },
      build: levitation,
    },
    {
      id: 'wire-hanging-unstable',
      name: '電流の下のつり合いは不安定',
      description:
        '上の固定した導線と同じ向きの電流を流し、引力で重さを支えます。つり合いの位置から、左は 1 cm 上、右は 1 cm 下で放しました。近いほど引力が強いので、左は吸いつき、右は落ちます。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 130 },
      build: hangingUnstable,
    },
    {
      id: 'wire-pinch',
      name: '平行な電流が縮む (ピンチ効果)',
      description:
        '輪に並べた 16 本の導線に、同じ向きの電流を流しました。互いに引き合うので、どれも中心へ向かい、輪がつぶれて 1 つの束になります。',
      camera: { ...WIDE, minWidth: 3 },
      build: pinch,
    },
    {
      id: 'wire-coil-spring',
      name: '電流で縮むらせんばね',
      description:
        'つるしたらせんばねを縦に切った断面です。左は電流なし、右は電流を流しています。右では、隣り合う輪の電流が同じ向きなので引き合い、ばねが縮もうとします。そのため、同じ重さのおもりをつるしても、右のおもりは左より高い所で止まります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 120, minWidth: 3.2 },
      build: coilSpring,
    },
    {
      id: 'wire-current-balance',
      name: '電流天びん',
      description:
        'てこの左端の下に付けた導線と、その下に固定した導線に、逆向きの電流を流します。左端の赤紫のおもりは、右端より 0.5 N だけ重くしてあります。反発の力 kI₁I₂/r も 0.5 N なので、始めの傾きから水平に戻って止まります。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 130, minWidth: 3.4 },
      build: currentBalance,
    },
  ],
});

/** 動かない、紙面に垂直な導線。正の電流は手前向き */
const fixedWire = (id: string, x: number, y: number, wireCurrent: number, color = AMBER): Particle =>
  pt(id, x, y, { isFixed: true, wireCurrent, color });

/** 元の位置にばねでつないだ導線。ずれが、受ける力に比例する */
function springWire(
  id: string,
  x: number,
  y: number,
  k: number,
  opt: Partial<Particle>
): { particles: Particle[]; spring: Spring } {
  const anchor = { ...pin(`${id}_o`, x, y), radius: 4 };
  const wire = pt(id, x, y, opt);
  // ほとんど揺れずに落ち着く強さの減衰
  const damping = 1.5 * Math.sqrt(k * wire.mass);
  return { particles: [anchor, wire], spring: springBetween(anchor, wire, k, damping, 0) };
}

/** 磁場を調べる、小さな電流の導線 */
const probe = (id: string, x: number, y: number, k: number) =>
  springWire(id, x, y, k, { mass: 0.02, wireCurrent: 0.01, color: GREEN, radius: 6 });

/** 上下にだけ動けるようにする */
const upright = (id: string, x: number): Slider => ({
  id: `s_${id}`,
  targetId: id,
  x,
  y: 0,
  angle: 90 * DEG,
  limitEnabled: false,
  minOffset: -1,
  maxOffset: 1,
  lockRotation: false,
  restAngle: 0,
});

function triangle(signs: [number, number, number]): WorldState {
  const r = 0.75;
  const wires = signs.map((sign, i) => {
    const a = (210 + 120 * i) * DEG;
    return springWire(`i${i + 1}`, r * Math.cos(a), r * Math.sin(a), 8, {
      mass: 0.5,
      wireCurrent: sign * 1.2,
      color: sign > 0 ? AMBER : SKY,
    });
  });
  return world({
    particles: wires.flatMap((w) => w.particles),
    springs: wires.map((w) => w.spring),
    settings: STILL,
  });
}

/** 左下から反時計回りの 4 つの頂点に、電流 signs を置く */
function squareWires(half: number, current: number, signs: number[]): Particle[] {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y], i) =>
    fixedWire(`i${i + 1}`, x * half, y * half, signs[i] * current, signs[i] > 0 ? AMBER : SKY)
  );
}

function square(signs: number[]): WorldState {
  const test = probe('test', 0, 0, 0.1);
  return world({
    particles: [...squareWires(0.8, 2, signs), ...test.particles],
    springs: [test.spring],
    settings: STILL,
  });
}

function quadrupole(): WorldState {
  const tests = [0, 1, 2].map((i) => probe(`test${i}`, i * 0.25, 0, 0.06));
  return world({
    particles: [...squareWires(0.9, 2, [1, -1, 1, -1]), ...tests.flatMap((t) => t.particles)],
    springs: tests.map((t) => t.spring),
    settings: STILL,
  });
}

function solenoid(): WorldState {
  const n = 10;
  return world({
    particles: Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.44).flatMap((x, i) => [
      fixedWire(`t${i}`, x, 0.4, 1),
      fixedWire(`b${i}`, x, -0.4, -1, SKY),
    ]),
    settings: STILL,
  });
}

function toroid(): WorldState {
  const n = 10;
  return world({
    particles: Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n).flatMap((a, i) => [
      fixedWire(`in${i}`, 0.9 * Math.cos(a), 0.9 * Math.sin(a), 1),
      fixedWire(`out${i}`, 1.45 * Math.cos(a), 1.45 * Math.sin(a), -1, SKY),
    ]),
    settings: STILL,
  });
}

function coaxial(): WorldState {
  const n = 12;
  const current = 3;
  return world({
    particles: [
      fixedWire('core', 0, 0, current),
      ...Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        return { ...fixedWire(`s${i}`, 1.2 * Math.cos(a), 1.2 * Math.sin(a), -current / n, SKY), radius: 7 };
      }),
    ],
    settings: STILL,
  });
}

function currentSheet(): WorldState {
  const n = 13;
  return world({
    particles: Array.from({ length: n }, (_, i) => fixedWire(`i${i}`, 0, (i - (n - 1) / 2) * 0.36, 1)),
    settings: STILL,
  });
}

function helmholtzPair(): WorldState {
  const half = 0.9;
  // 長い直線の電流では、間隔が 2/√3 倍のとき、中央で磁場の 2 階微分が 0 になる
  const x = half / Math.sqrt(3);
  const tests = [-0.8, -0.2, 0, 0.2, 0.8].map((at, i) => probe(`test${i}`, at, 0, 0.12));
  return world({
    particles: [
      ...[-x, x].flatMap((at, i) => [
        fixedWire(`t${i}`, at, half, 2),
        fixedWire(`b${i}`, at, -half, -2, SKY),
      ]),
      ...tests.flatMap((t) => t.particles),
    ],
    springs: tests.map((t) => t.spring),
    settings: STILL,
  });
}

function levitation(): WorldState {
  const height = 0.8;
  const mass = 0.2;
  // k I² / h = mg
  const current = Math.sqrt((mass * G0 * height) / 0.5);
  const base = -0.4;
  return world({
    particles: [
      fixedWire('base', 0, base, -current, SKY),
      pt('float', 0, base + height + 0.1, { mass, wireCurrent: current, color: AMBER }),
    ],
    sliders: [upright('float', 0)],
    settings: { maxTrailLength: 0 },
  });
}

function hangingUnstable(): WorldState {
  const height = 0.8;
  const mass = 0.2;
  const top = 1;
  const apart = 2.2;
  // 隣の組の固定した導線は逆向きの電流なので、その反発の上下の成分も入れてつり合わせる
  const pull = height / (height ** 2 + 1e-3) - height / (height ** 2 + apart ** 2);
  const current = Math.sqrt((mass * G0) / (0.5 * pull));
  const pairs = [
    { x: -apart / 2, sign: 1, shift: 0.01, color: PINK },
    { x: apart / 2, sign: -1, shift: -0.01, color: GREEN },
  ];
  return world({
    particles: pairs.flatMap(({ x, sign, shift, color }, i) => [
      fixedWire(`top${i}`, x, top, sign * current),
      pt(`hung${i}`, x, top - height + shift, { mass, wireCurrent: sign * current, color }),
    ]),
    sliders: pairs.map(({ x }, i) => upright(`hung${i}`, x)),
    walls: [wall('w_floor', -1.6, -1.2, 1.6, -1.2, 0, 0.5)],
    settings: { maxTrailLength: 0, particleCollisionsEnabled: true, particleRestitution: 0 },
  });
}

function pinch(): WorldState {
  const n = 16;
  const random = seededRandom(3);
  return world({
    particles: Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n;
      const r = 1.3 + 0.12 * (random() - 0.5);
      return pt(`i${i}`, r * Math.cos(a), r * Math.sin(a), {
        mass: 1,
        wireCurrent: 0.7,
        color: AMBER,
        radius: 8,
      });
    }),
    settings: {
      gravityEnabled: false,
      airDrag: 1,
      maxTrailLength: 120,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
    },
  });
}

function coilSpring(): WorldState {
  const turns = 6;
  const gap = 0.26;
  const top = 1.5;
  const coil = (key: string, cx: number, current: number, color: string) => {
    const sides = [-1, 1].map((side) =>
      Array.from({ length: turns }, (_, i) =>
        pt(`${key}${side}_${i}`, cx + side * 0.4, top - i * gap, {
          mass: 0.1,
          radius: 7,
          isFixed: i === 0,
          color: i === 0 ? SLATE : color,
          ...(current !== 0 && { wireCurrent: side * current }),
        })
      )
    );
    const weight = pt(`${key}w`, cx, top - turns * gap, { mass: 0.6, radius: 13, color });
    return {
      particles: [...sides.flat(), weight],
      springs: [
        ...sides.flatMap((s) => s.slice(1).map((p, i) => springBetween(s[i], p, 80, 4))),
        ...sides.map((s) => springBetween(s[turns - 1], weight, 160, 4)),
      ],
      sliders: [
        ...sides.flatMap((s) => s.slice(1).map((p) => upright(p.id, p.x))),
        upright(weight.id, cx),
      ],
    };
  };
  const coils = [coil('a', -1, 0, SKY), coil('b', 1, 0.95, AMBER)];
  return world({
    particles: coils.flatMap((c) => c.particles),
    springs: coils.flatMap((c) => c.springs),
    sliders: coils.flatMap((c) => c.sliders),
    settings: { airDrag: 0.05, maxTrailLength: 0 },
  });
}

function currentBalance(): WorldState {
  const [arm, y, drop, gap] = [1.1, 0.7, 0.5, 0.4];
  const force = 0.5;
  const current = Math.sqrt((force * gap) / 0.5);
  const tilt = 5 * DEG;
  // 支点 (0, y) から見た位置を、始めだけ少し傾けて置く
  const on = (id: string, dx: number, dy: number, opt: Partial<Particle>) =>
    pt(
      id,
      dx * Math.cos(tilt) - dy * Math.sin(tilt),
      y + dx * Math.sin(tilt) + dy * Math.cos(tilt),
      opt
    );
  const pivot = pin('pivot', 0, y);
  const left = on('left', -arm, 0, { mass: 0.05 + force / G0, radius: 9, color: PINK });
  const right = on('right', arm, 0, { mass: 0.05, radius: 5, color: PALE });
  const mast = on('mast', 0, 0.3, { mass: 0.05, radius: 5, color: PALE });
  const moving = on('moving', -arm, -drop, { mass: 0.2, wireCurrent: current, color: AMBER });
  const counter = on('counter', arm, -drop, { mass: 0.2, color: PALE });
  const base = fixedWire('base', -arm, y - drop - gap, -current, SKY);
  return world({
    particles: [pivot, left, right, mast, moving, counter, base],
    // 三角形に組んで、形の変わらないてこにする
    rods: [
      [pivot, left],
      [pivot, right],
      [pivot, mast],
      [left, mast],
      [right, mast],
      [moving, left],
      [moving, pivot],
      [counter, right],
      [counter, pivot],
    ].map(([a, b]) => rodBetween(a, b)),
    settings: { airDrag: 0.25, maxTrailLength: 0 },
  });
}
