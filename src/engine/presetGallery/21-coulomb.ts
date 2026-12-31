import {
  AMBER,
  CENTER,
  DEG,
  definePresets,
  G0,
  GREEN,
  INKS,
  pin,
  PINK,
  PALE,
  pt,
  PX,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, Vec2, WallCurve, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電荷とクーロン力',
  presets: [
    {
      id: 'cou-hanging-pair',
      name: '糸で吊った2つの帯電球',
      description: '同じ点から長さ 1.3 m の糸で吊った、同じ符号の帯電球です。反発して開いていき、重力・糸の張力・電気の反発力がつり合う所で止まります。糸はどちらも鉛直から 25° 傾きます。',
      build: () => hangingPair(1, 1),
    },
    {
      id: 'cou-unequal-pair',
      name: '電気量の違う帯電球の開き方',
      description: '質量は同じで、右の球の電気量を左の 4 倍にしました。それでも左右の糸は同じ角度まで開きます。2 つの球が受ける力は作用・反作用なので、電気量が違っても大きさが等しいからです。',
      build: () => hangingPair(0.5, 2),
    },
    {
      id: 'cou-inverse-square',
      name: '距離を半分にすると力は4倍',
      description: '糸で吊った帯電球に、固定した帯電球を近づけました。電荷の間の距離は、上が 0.8 m、下が半分の 0.4 m です。灰色の印 (糸の真下) からの横のずれは、下が上のほぼ 4 倍になり、電気力が距離の 2 乗に反比例することが分かります。',
      camera: { x: 0, y: 0.35, pixelsPerMeter: 125 },
      build: inverseSquare,
    },
    {
      id: 'cou-torsion-balance',
      name: 'クーロンのねじればかり',
      description: '真上から見た図です。腕の先の電荷 (青) が、固定した電荷 (赤) に反発して回り、ねじりばねが戻そうとするトルクとつり合う角度で止まります。ばねのトルクはねじれ角に比例するので、止まった角度から反発力の大きさが分かります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 140 },
      build: torsionBalance,
    },
    {
      id: 'cou-null-between',
      name: '2つの正電荷の間でつり合う点',
      description: '左の電荷は右の 4 倍の電気量です。レールの上の 2 つの小さな正電荷は、どちらから出発しても、左から 2 m、右から 1 m の印の所に落ち着きます。力がつり合う点までの距離の比は、電気量の平方根の比 2 : 1 です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130, minWidth: 3.8 },
      show: { fieldLines: true },
      build: nullBetween,
    },
    {
      id: 'cou-null-outside',
      name: '正負の電荷の外側のつり合い',
      description: '左は正、右は負の電荷で、左の電気量は右の 4 倍です。レールの上の小さな負電荷は、2 つの間ではなく、小さいほうの電荷の外側 1.5 m の印の所に落ち着きます。間では 2 つの力が同じ向きになるので、つり合えません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.6 },
      show: { fieldLines: true },
      build: nullOutside,
    },
    {
      id: 'cou-oscillate-along',
      name: '2つの正電荷の間の単振動',
      description: '固定した 2 つの正電荷の間で、直線のレールに乗せた正電荷を放します。青は中点から 0.1 m、桃は反対側へ 0.2 m ずらしました。振れ幅が 2 倍でも、ほぼ同時に中点を通ります。小さな振れでは、戻す力がずれに比例するからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 160 },
      build: oscillateAlong,
    },
    {
      id: 'cou-oscillate-across',
      name: '垂直二等分線の上の負電荷',
      description: '左右の正電荷に引かれて、負電荷が垂直二等分線の上を往復します。小さく振れる青より、大きく振れる桃のほうが、1 往復に長くかかります。遠くでは戻す力が弱まり、ずれに比例しなくなるためです。',
      build: oscillateAcross,
    },
    {
      id: 'cou-saddle',
      name: '安定な向きと不安定な向き',
      description: '2 つの正電荷の中点の近くに、小さな正電荷を置きました。2 つを結ぶ線の向きにずらした青は、中点へ戻されて往復します。横にずらした桃は、中点から遠ざかる向きに押し出され、上の板まで行きます。',
      show: { fieldLines: true },
      build: saddle,
    },
    {
      id: 'cou-three-explode',
      name: '正三角形の頂点の3電荷',
      description: '正三角形の頂点で静かに放した 3 つの正電荷が、三角形の形を保ったまま広がります。「解析」タブで、電気の位置エネルギーが減った分だけ運動エネルギーが増え、離れるほど速さが一定に近づくのが分かります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 60 },
      build: threeExplode,
    },
    {
      id: 'cou-square-center',
      name: '正方形の4電荷を支える負電荷',
      description: '4 つの正電荷は互いに反発しますが、中央の負電荷に引かれて動きません。中央の電気量が、頂点の (1 + 2√2)/4 ≒ 0.957 倍のときだけつり合います。設定で中央の電気量を変えると、4 つが集まったり、飛び散ったりします。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: squareCenter,
    },
    {
      id: 'cou-mutual-orbit',
      name: '互いのまわりを回る正負の電荷',
      description: '質量の等しい正電荷と負電荷が、引き合いながら、2 つの真ん中 (重心) のまわりを同じ円の上で回ります。電気の引力が、円運動の向心力になっています。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150 },
      build: mutualOrbit,
    },
    {
      id: 'cou-levitation',
      name: '帯電球の上に浮く帯電球',
      description: '鉛直の筒の中で、下に固定した電荷の反発力が、上の球の重さを支えます。球は、反発力と重力がつり合う高さ 1 m (灰色の印) のまわりを、約 1.4 秒の周期で上下に振動します。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 150 },
      build: levitation,
    },
    {
      id: 'cou-slope',
      name: '斜面の下の電荷に近づく帯電物体',
      description: '摩擦のない斜面を、正の電荷が滑り下ります。下に固定した正電荷に近づくと、反発力が重力の斜面方向の成分より強くなり、触れる前に止まって、もとの高さまで引き返します。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 130, minWidth: 3.8 },
      build: slopeCharge,
    },
    {
      id: 'cou-spring',
      name: 'クーロン力とばねのつり合い',
      description: '自然の長さ 0.8 m のばねで、同じ符号の 2 つの電荷をつなぎました。放すと反発してばねが伸び、しばらく振動してから、反発力とばねの力がつり合う長さ 1.2 m (灰色の印) で止まります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 170 },
      build: springPair,
    },
    {
      id: 'cou-shells',
      name: '閉じ込めた電荷の並び方',
      description: '12 個の同じ電荷を、中心へ引くばねで閉じ込めました。互いに反発しながら抵抗で落ち着くと、内側に 4 個、外側に 8 個の、2 重の輪に分かれて並びます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: shells,
    },
    {
      id: 'cou-versus-gravity',
      name: '電気力と万有引力の競争',
      description: '中央の重い正電荷から同じ距離に、質量が同じで電気量だけが違う 3 つの正電荷を静かに置きました。青は万有引力が勝って落ち、緑は 2 つの力がつり合って動かず、桃は電気の反発力が勝って、板まで遠ざかります。どちらの力も距離の 2 乗に反比例するので、勝ち負けは距離によりません。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 110 },
      build: versusGravity,
    },
  ],
});

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;
/** クーロンの法則の定数。標準の設定と同じ */
const K = 5;
/** エンジンが近距離の発散を抑えるために足す長さの 2 乗 (m²) */
const SOFTENING = 1e-3;
/** 電気量 1 C どうしの力 (N) */
const coulombForce = (r: number) => (K * r) / (r * r + SOFTENING) ** 1.5;

const fixedCharge = (id: string, x: number, y: number, charge: number, radius = 12): Particle =>
  pt(id, x, y, { isFixed: true, charge, color: charge > 0 ? POSITIVE : NEGATIVE, radius });

/** 位置を示すだけの小さな印。電荷がないので、ほかの物には影響しない */
const mark = (id: string, x: number, y: number): Particle => ({ ...pin(id, x, y), radius: 4, color: PALE });

/** 質点が外れずに滑る、まっすぐなレール */
const straightRail = (id: string, from: Vec2, to: Vec2): WallCurve => ({
  id,
  mode: 'rail',
  points: Array.from({ length: 41 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / 40,
    y: from.y + ((to.y - from.y) * i) / 40,
  })),
  restitution: 0,
  friction: 0,
  color: PALE,
});

/** 左右の電気量の積はいつも同じにして、25° で止まるようにする */
function hangingPair(left: number, right: number): WorldState {
  const length = 1.3;
  const top = 1.4;
  const mass = 0.2;
  const rest = 25 * DEG;
  const q = Math.sqrt((mass * G0 * Math.tan(rest)) / coulombForce(2 * length * Math.sin(rest)));
  const start = 8 * DEG;
  const ball = (id: string, side: 1 | -1, ratio: number, color: string) =>
    pt(id, side * length * Math.sin(start), top - length * Math.cos(start), {
      mass,
      charge: q * ratio,
      color,
      radius: ratio > 1 ? 13 : 10,
    });
  return world({
    particles: [pin('hook', 0, top), ball('left', -1, left, SKY), ball('right', 1, right, PINK)],
    ropes: ['left', 'right'].map((id) => ({ id: `string_${id}`, aId: 'hook', bId: id, length })),
    settings: { airDrag: 0.3, maxTrailLength: 0 },
  });
}

function inverseSquare(): WorldState {
  const length = 1.35;
  const mass = 1;
  const upper = { top: 2.3, r: 0.8, x: 0 };
  // 0.8 m で糸が 3.5° 傾く強さ
  const force = mass * G0 * Math.tan(3.5 * DEG);
  const source = 2;
  const q = force / (source * coulombForce(upper.r));
  /** つり合ったときに、球が x、固定した電荷が x − r に来るように吊る */
  const setup = (key: string, x: number, top: number, r: number, color: string) => {
    const angle = Math.atan((source * q * coulombForce(r)) / (mass * G0));
    const hookX = x - length * Math.sin(angle);
    const y = top - length * Math.cos(angle);
    return {
      particles: [
        pin(`${key}_hook`, hookX, top),
        mark(`${key}_mark`, hookX, top - length - 0.16),
        fixedCharge(`${key}_fixed`, x - r, y, source),
        pt(`${key}_ball`, hookX, top - length, { mass, charge: q, color }),
      ],
      rope: { id: `${key}_string`, aId: `${key}_hook`, bId: `${key}_ball`, length },
    };
  };
  // 下の固定した電荷を、上の球の真下に置くと、上下の組の間の力は横のずれにほとんど効かない
  const setups = [
    setup('far', upper.x, upper.top, upper.r, SKY),
    setup('near', upper.x + upper.r / 2, 0.2, upper.r / 2, PINK),
  ];
  return world({
    particles: setups.flatMap((s) => s.particles),
    ropes: setups.map((s) => s.rope),
    settings: { airDrag: 1.5, maxTrailLength: 0 },
  });
}

function torsionBalance(): WorldState {
  const arm = 0.95;
  const start = 10 * DEG;
  const at = (angle: number) => ({ x: arm * Math.cos(angle), y: arm * Math.sin(angle) });
  const center = pin('center', 0, 0);
  const tip = pt('tip', at(start).x, at(start).y, { charge: 0.5, mass: 0.5, color: SKY });
  const weight = pt('weight', -at(start).x, -at(start).y, { mass: 0.5, color: PALE });
  // ばねの一端を留める点。腕がここから 0° の向きのとき、ばねはねじれていない
  const base = pin('base', 0.4, 0);
  return world({
    particles: [center, base, fixedCharge('fixed', arm, 0, 0.5), tip, weight],
    rods: [rodBetween(center, tip), rodBetween(center, weight), rodBetween(tip, weight)],
    torsionSprings: [
      { id: 'wire', aId: 'base', centerId: 'center', bId: 'tip', k: 1.2, damping: 0.8, restAngle: 0 },
    ],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

/** 動きを見る電荷の電気量。固定した電荷よりずっと小さくして、互いの力を無視できるようにする */
const TEST = 1e-5;

const testCharge = (id: string, x: number, y: number, charge: number, color: string) =>
  pt(id, x, y, { charge, color, radius: 7, mass: 1e-3 });

function nullBetween(): WorldState {
  return world({
    particles: [
      fixedCharge('big', -1.5, 0, 40, 15),
      fixedCharge('small', 1.5, 0, 10, 10),
      mark('mark', 0.5, -0.2),
      testCharge('left', -0.7, 0, TEST, SKY),
      testCharge('right', 1.1, 0, TEST, PINK),
    ],
    curves: [straightRail('rail', { x: -1.3, y: 0 }, { x: 1.3, y: 0 })],
    settings: { gravityEnabled: false, airDrag: 0.0015, maxTrailLength: 0 },
  });
}

function nullOutside(): WorldState {
  const [big, small] = [-1.9, -0.4];
  return world({
    particles: [
      fixedCharge('big', big, 0, 160, 15),
      fixedCharge('small', small, 0, -40, 10),
      mark('mark', small + 1.5, -0.2),
      testCharge('near', small + 0.9, 0, -TEST, SKY),
      testCharge('far', small + 2.3, 0, -TEST, PINK),
    ],
    curves: [straightRail('rail', { x: small + 0.2, y: 0 }, { x: small + 2.6, y: 0 })],
    settings: { gravityEnabled: false, airDrag: 0.0012, maxTrailLength: 0 },
  });
}

function oscillateAlong(): WorldState {
  const half = 1;
  return world({
    particles: [
      fixedCharge('left', -half, 0, 10),
      fixedCharge('right', half, 0, 10),
      mark('mark', 0, -0.2),
      testCharge('small', 0.1, 0, TEST, SKY),
      testCharge('large', -0.2, 0, TEST, PINK),
    ],
    curves: [straightRail('rail', { x: -0.8, y: 0 }, { x: 0.8, y: 0 })],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function oscillateAcross(): WorldState {
  const half = 0.7;
  return world({
    particles: [
      fixedCharge('left', -half, 0, 10),
      fixedCharge('right', half, 0, 10),
      testCharge('small', 0, 0.2, -TEST, SKY),
      testCharge('large', 0, -1.6, -TEST, PINK),
    ],
    curves: [straightRail('rail', { x: 0, y: -1.8 }, { x: 0, y: 1.8 })],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function saddle(): WorldState {
  const half = 1.1;
  return world({
    particles: [
      fixedCharge('left', -half, 0, 10),
      fixedCharge('right', half, 0, 10),
      testCharge('along', 0.35, 0, TEST, SKY),
      // レールに捕まらない所まで離して置く
      testCharge('across', 0, 0.15, TEST, PINK),
    ],
    curves: [straightRail('rail', { x: -0.8, y: 0 }, { x: 0.8, y: 0 })],
    walls: [wall('w_top', -0.3, 1.7, 0.3, 1.7, 0, 0)],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function threeExplode(): WorldState {
  const radius = 0.5;
  return world({
    particles: [90, 210, 330].map((deg, i) =>
      pt(`q${i}`, radius * Math.cos(deg * DEG), radius * Math.sin(deg * DEG), {
        charge: 0.3,
        mass: 10,
        color: [SKY, PINK, GREEN][i],
      })
    ),
    settings: { gravityEnabled: false, maxTrailLength: 400 },
  });
}

function squareCenter(): WorldState {
  const half = 0.8;
  const q = 0.3;
  // 1 つの頂点が、隣の 2 つと向かいの 1 つから受ける、外向きの力
  const outward = q * (2 * Math.SQRT1_2 * coulombForce(2 * half) + coulombForce(2 * Math.SQRT2 * half));
  const center = -outward / coulombForce(Math.SQRT2 * half);
  return world({
    particles: [
      ...[45, 135, 225, 315].map((deg, i) =>
        pt(`q${i}`, half * Math.sign(Math.cos(deg * DEG)), half * Math.sign(Math.sin(deg * DEG)), {
          charge: q,
          color: POSITIVE,
        })
      ),
      pt('center', CENTER.x, CENTER.y, { charge: center, color: NEGATIVE }),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 120 },
  });
}

function mutualOrbit(): WorldState {
  const radius = 0.7;
  const q = 0.5;
  // 重心のまわりの円運動 mv²/r = kq²/(2r)²
  const speed = Math.sqrt(q * q * coulombForce(2 * radius) * radius);
  return world({
    particles: [
      mark('center', 0, 0),
      pt('plus', radius, 0, { vy: speed, charge: q, color: POSITIVE }),
      pt('minus', -radius, 0, { vy: -speed, charge: -q, color: NEGATIVE }),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 200 },
  });
}

function levitation(): WorldState {
  const bottom = -1.2;
  const height = 1;
  const mass = 0.2;
  const source = 2;
  const halfWidth = 0.13;
  return world({
    particles: [
      fixedCharge('fixed', 0, bottom, source, 14),
      mark('mark_l', -halfWidth - 0.12, bottom + height),
      mark('mark_r', halfWidth + 0.12, bottom + height),
      pt('ball', 0, bottom + height + 0.2, {
        mass,
        charge: (mass * G0) / (source * coulombForce(height)),
        color: SKY,
      }),
    ],
    walls: [
      wall('w_left', -halfWidth, bottom - 0.2, -halfWidth, 1.6, 0, 0),
      wall('w_right', halfWidth, bottom - 0.2, halfWidth, 1.6, 0, 0),
      wall('w_floor', -halfWidth, bottom - 0.2, halfWidth, bottom - 0.2, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function slopeCharge(): WorldState {
  const tilt = 30 * DEG;
  const foot = { x: 1.6, y: -1.1 };
  const lift = 10 * PX;
  /** 斜面の下から s 上がった所の、球の中心 */
  const onSlope = (s: number) => ({
    x: foot.x - s * Math.cos(tilt) + lift * Math.sin(tilt),
    y: foot.y + s * Math.sin(tilt) + lift * Math.cos(tilt),
  });
  const mass = 0.2;
  const source = 1;
  // 下から 0.9 m の所で、重力の斜面方向の成分とつり合う
  const q = (mass * G0 * Math.sin(tilt)) / (source * coulombForce(0.9));
  const [low, high] = [onSlope(0.2), onSlope(3)];
  return world({
    particles: [
      fixedCharge('fixed', low.x, low.y, source, 10),
      pt('ball', high.x, high.y, { mass, charge: q, color: SKY }),
    ],
    walls: [
      wall('slope', foot.x - 3.5 * Math.cos(tilt), foot.y + 3.5 * Math.sin(tilt), foot.x, foot.y, 0, 0),
      wall('ground', -1.9, foot.y, foot.x + 0.3, foot.y, 0, 0, SLATE),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function springPair(): WorldState {
  const [natural, rest, k] = [0.8, 1.2, 10];
  const q = Math.sqrt((k * (rest - natural)) / coulombForce(rest));
  const balls = [-1, 1].map((side, i) =>
    pt(`q${i}`, (side * natural) / 2, 0, { charge: q, color: i === 0 ? SKY : PINK })
  );
  return world({
    particles: [...balls, mark('mark_l', -rest / 2, -0.22), mark('mark_r', rest / 2, -0.22)],
    springs: [springBetween(balls[0], balls[1], k, 0.6, natural)],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function shells(): WorldState {
  const center = pin('center', 0, 0);
  // 規則的に置くと対称のまま止まってしまうので、うず巻き状に少しずつ離して置く
  const charges = Array.from({ length: 12 }, (_, i) => {
    const r = 0.45 * Math.sqrt(i + 0.7);
    const angle = i * 2.4;
    return pt(`q${i}`, r * Math.cos(angle), r * Math.sin(angle), {
      charge: 0.4,
      color: AMBER,
      radius: 9,
    });
  });
  return world({
    particles: [center, ...charges],
    springs: charges.map((c) => springBetween(center, c, 3, 0, 0)),
    settings: { gravityEnabled: false, airDrag: 0.8, maxTrailLength: 40 },
  });
}

/** 原点から angle の向きへ distance 離れた所で、その向きに垂直に立てた板 */
const stopWall = (distance: number, angle: number) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const at = (side: number) => ({ x: distance * c - side * s, y: distance * s + side * c });
  const [a, b] = [at(-0.25), at(0.25)];
  return wall('w_stop', a.x, a.y, b.x, b.y, 0, 0.9);
};

function versusGravity(): WorldState {
  const [mass, charge, distance] = [50, 10, 1.1];
  // 小さくして、置いた電荷どうしの力を無視できるようにする
  const testMass = 1e-8;
  // 万有引力と電気の反発力が等しくなる電気量。G は 1
  const balanced =
    ((mass * testMass * distance) / (distance ** 2 + 1e-4) ** 1.5) / (charge * coulombForce(distance));
  const ball = (id: string, deg: number, ratio: number, color: string) =>
    pt(id, distance * Math.cos(deg * DEG), distance * Math.sin(deg * DEG), {
      mass: testMass,
      charge: balanced * ratio,
      color,
      radius: 8,
    });
  return world({
    particles: [
      pt('core', 0, 0, { isFixed: true, mass, charge, color: POSITIVE, radius: 18 }),
      ball('weak', 210, 0.98, SKY),
      ball('even', 90, 1, GREEN),
      ball('strong', 330, 1.02, PINK),
    ],
    // 遠ざかる電荷を受け止める板
    walls: [stopWall(2.1, 330 * DEG)],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      G: 1,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      maxTrailLength: 300,
    },
  });
}
