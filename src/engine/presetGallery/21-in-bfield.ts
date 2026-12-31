import {
  AMBER,
  COLORS,
  DEG,
  definePresets,
  fieldRegion,
  G0,
  INKS,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  rampCurve,
  rodBetween,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { FieldRegion, Particle, WallLine, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '磁場の中の荷電粒子',
  presets: [
    {
      id: 'bfd-chord',
      name: '磁場に斜めに入る電荷の弦',
      description: '同じ速さの電荷が、境目に対して 30° (青)・90° (桃)・150° (緑) の向きで磁場に入ります。出てくる点までの距離は 2r sin θ なので、桃がいちばん遠く、青と緑は同じ点から出ます。出る角度は、入る角度と同じです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: chord,
    },
    {
      id: 'bfd-band',
      name: '磁場の帯を通り抜ける条件',
      description: '幅 1 m の磁場の帯へ、速さの違う電荷が垂直に入ります。軌道の半径は、青 0.6 m・桃 0.9 m・緑 1.3 m です。半径が帯の幅より小さい青と桃は半円を描いて戻り、緑だけが向こう側へ抜けます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: band,
    },
    {
      id: 'bfd-radial',
      name: '円形の磁場に中心へ向けて入る',
      description: '円形の磁場へ、中心に向けて 3 つの速さの電荷を入れます。遅いものほど大きく曲がりますが、どれも円の中心からまっすぐ離れる向きに出ていきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: radial,
    },
    {
      id: 'bfd-focus',
      name: '平行なビームを1点に集める磁場',
      description: '円形の磁場の半径と、電荷の軌道の半径が等しくしてあります。左から平行に入った 7 つの電荷は、どの高さから入っても、円のいちばん下の点を通ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: focus,
    },
    {
      id: 'bfd-semicircle',
      name: '1点から出た粒子が半周で集まる',
      description: '1 点から、同じ速さで、真上から左右 15° までの少しずつ違う向きに打ち出します。途中では広がりますが、半周して板に着くときには、直径 2 m だけ離れた所の幅 0.1 m ほどの範囲に集まります。質量分析器がくっきりした線を作れる理由です。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 120 },
      build: semicircle,
    },
    {
      id: 'bfd-square',
      name: '四角い磁場から出る位置',
      description: '正方形の磁場の左の辺の真ん中から、速さの違う電荷を入れます。遅い青は入った左の辺へ戻り、中くらいの桃は下の辺から、速い緑は右の辺から出ます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115 },
      build: square,
    },
    {
      id: 'bfd-edge',
      name: '磁場の中で壁沿いに進む電荷',
      description: '箱の全体に、一様な磁場があります。真ん中の青は、同じ所を回り続けます。壁のそばの桃は、壁ではね返るたびに半円をつなげて、壁沿いに一方向へ進みます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.4 },
      build: edge,
    },
    {
      id: 'bfd-round-wall',
      name: '円筒の壁と磁場の中の多角形',
      description: '円い壁の中に、一様な磁場があります。壁から中心へ向けて打ち出した電荷は、はね返るたびに中心へ向かって進みます。左は 3 回、右は 5 回の反射で、もとの点に戻る速さを選びました。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 4.8 },
      build: roundWall,
    },
    {
      id: 'bfd-signs',
      name: '正の電荷と負の電荷の回る向き',
      description: '同じ点から、同じ速度で上へ打ち出します。紙面から手前へ向かう磁場の中で、正 (赤) は時計回り、負 (青) は反時計回りに、同じ半径の円を描きます。電荷のない灰色の球は、曲がらずに進みます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 130 },
      build: signs,
    },
    {
      id: 'bfd-slope-lift',
      name: '斜面を滑る帯電物体が離れる',
      description: '摩擦のない 30° の斜面を、2 つの球が滑ります。帯電した桃は、速くなるほど斜面から離す向きの磁気力が強くなり、qvB = mg cos θ になる印の所で斜面から浮きます。電荷のない青は、そのまま滑り続けます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: slopeLift,
    },
    {
      id: 'bfd-pendulum',
      name: '磁場の中の帯電振り子',
      description: '左の球だけが帯電しています。磁気力はいつも棒の向きにはたらいて仕事をしないので、2 つの振り子はそろって振れます。違うのは棒の張力です。力の矢印を表示すると、左の球では、最下点を右へ通るときと左へ通るときで、棒の引く力が違います。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 130 },
      build: pendulum,
    },
    {
      id: 'bfd-gravity-drift',
      name: '重力と磁場の中で放した電荷',
      description: '磁場の中で静かに放した電荷は、落ち続けずに、サイクロイドを描いて横へ流れます。平均の速さは mg/qB です。正 (上の赤) と負 (下の青) では、流れる向きが逆になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: gravityDrift,
    },
    {
      id: 'bfd-gravity-balance',
      name: '磁気力で重さを支えて直進する',
      description: '磁場の中へ、同じ点から水平に 3 つの速さで打ち出します。qvB = mg となる速さの緑だけが、まっすぐ進みます。遅い青は下へ、速い桃は上へ曲がり、どちらも波打ちながら進みます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: gravityBalance,
    },
    {
      id: 'bfd-wall-friction',
      name: '壁に沿って落ちる帯電体と摩擦',
      description: '左の球は帯電していて、落ちると磁気力で壁へ押し付けられます。速くなるほど摩擦が増え、μqvB = mg となる速さ 0.8 m/s で一定になります。電荷のない右の球は壁を押さないので、摩擦を受けずに加速し続けます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: wallFriction,
    },
    {
      id: 'bfd-field-pair',
      name: '電場と磁場を順に通る粒子',
      description: '境目の左に右向きの電場、右に磁場があります。静かに放した電荷は、電場で加速し、磁場で半円を描いて戻り、電場で減速して、もとと同じ深さで止まります。これをくり返し、軌道の直径の 0.6 m ずつ下へ進みます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: fieldPair,
    },
    {
      id: 'bfd-selector-wave',
      name: '選別の速さから外れた粒子の波形',
      description: '上向きの電場と手前向きの磁場の中へ、水平に打ち込みます。速さが E/B の緑は直進します。遅い青と速い桃は、小さい円を重ねた波を描きますが、進む平均の速さはどれも E/B で同じです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: selectorWave,
    },
    {
      id: 'bfd-spiral',
      name: '抵抗のある磁場でうずを巻く電荷',
      description: '抵抗のある磁場の中で、速さが 2 : 1 の電荷を打ち出します。遅くなるにつれて円は小さくなりますが、1 周の時間 2πm/qB は変わりません。大きいうずと小さいうずは、いつも同じ向きにそろって回ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: spiral,
    },
    {
      id: 'bfd-zeeman',
      name: '中心の電荷と磁場で回る電子',
      description: '中心の正電荷のまわりを、2 つの電子が同じ半径で逆向きに回ります。磁気力が、反時計回りの桃では外向き、時計回りの青では内向きに加わるので、青のほうが速く回ります。そのため、すれ違う場所が少しずつ時計回りにずれていきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150 },
      build: zeeman,
    },
    {
      id: 'bfd-penning',
      name: '磁場で電位の山の上に閉じ込める',
      description: 'まわりの負電荷に引かれるので、中央の正電荷は外へ落ちようとします。磁場があると、軽い青は曲げられて、中央のまわりを回り続けます。質量が 8 倍の桃は曲がり方が足りず、外へ流れ出て、囲いに着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: penning,
    },
    {
      id: 'bfd-repelling-pair',
      name: '磁場の中で反発する2つの電荷',
      description: '同じ符号の 2 つの電荷を、強い磁場の中で静かに放します。反発しても離れていかず、約 0.8 m の間隔を保ったまま、互いのまわりをゆっくり回ります。力の向きではなく、力と垂直な向きへ流れるからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 200 },
      build: repellingPair,
    },
  ],
});

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;
/** 重力も、電荷どうしの力もない設定 */
const BEAM = { gravityEnabled: false, coulombEnabled: false };

const mark = (id: string, x: number, y: number): Particle => ({ ...pin(id, x, y), radius: 4, color: PALE });

/** 出ていった粒子を受け止める囲い */
const catcher = (halfWidth: number, halfHeight: number): WallLine[] => [
  wall('w_bottom', -halfWidth, -halfHeight, halfWidth, -halfHeight, 0, 3),
  wall('w_top', -halfWidth, halfHeight, halfWidth, halfHeight, 0, 3),
  wall('w_left', -halfWidth, -halfHeight, -halfWidth, halfHeight, 0, 3),
  wall('w_right', halfWidth, -halfHeight, halfWidth, halfHeight, 0, 3),
];

const roundField = (id: string, x: number, y: number, radius: number, magnetic: number): FieldRegion => ({
  ...fieldRegion(id, x, y, 1, 1, { magnetic }),
  shape: { kind: 'circle', radius },
});

function chord(): WorldState {
  const start = { x: -0.9, y: -0.7 };
  const speed = 2;
  // 半径 1 m
  return world({
    particles: [30, 90, 150].map((deg, i) =>
      pt(`q${i}`, start.x, start.y, {
        vx: speed * Math.cos(deg * DEG),
        vy: speed * Math.sin(deg * DEG),
        charge: 1,
        color: COLORS[i],
        radius: 7,
      })
    ),
    fieldRegions: [fieldRegion('magnet', 0, start.y + 1.25, 4.2, 2.5, { magnetic: speed })],
    walls: [wall('w_floor', -2.2, -1.7, 2.2, -1.7, 0, 3)],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function band(): WorldState {
  const [left, width, B] = [-0.6, 1, 2];
  const start = { x: -1.6, y: 1.2 };
  return world({
    particles: [0.6, 0.9, 1.3].map((r, i) =>
      pt(`q${i}`, start.x, start.y, { vx: r * B, charge: 1, color: COLORS[i], radius: 7 })
    ),
    fieldRegions: [fieldRegion('magnet', left + width / 2, 0, width, 3.6, { magnetic: B })],
    walls: catcher(2.2, 1.9),
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function radial(): WorldState {
  const [radius, B] = [0.9, 2];
  return world({
    particles: [0.4, 0.9, 1.8].map((r, i) =>
      pt(`q${i}`, -1.8, 0, { vx: r * B, charge: 1, color: COLORS[i], radius: 7 })
    ),
    fieldRegions: [roundField('magnet', 0, 0, radius, B)],
    walls: catcher(2, 1.9),
    settings: { ...BEAM, maxTrailLength: 500 },
  });
}

function focus(): WorldState {
  const [radius, B] = [0.95, 2];
  return world({
    particles: Array.from({ length: 7 }, (_, i) =>
      pt(`q${i}`, -1.9, 0.25 * (i - 3), {
        vx: radius * B,
        charge: 1,
        color: COLORS[i % 6],
        radius: 5,
      })
    ),
    fieldRegions: [roundField('magnet', 0, 0, radius, B)],
    walls: catcher(2.2, 1.9),
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function semicircle(): WorldState {
  const [radius, B] = [1, 2];
  const start = { x: -1, y: -0.8 };
  const lift = 5 * PX;
  return world({
    particles: Array.from({ length: 7 }, (_, i) => {
      const angle = (90 + 5 * (i - 3)) * DEG;
      return pt(`q${i}`, start.x, start.y, {
        vx: radius * B * Math.cos(angle),
        vy: radius * B * Math.sin(angle),
        charge: 1,
        color: COLORS[i % 6],
        radius: 5,
      });
    }),
    walls: [
      wall('w_plate', start.x + 0.4, start.y - lift, 1.9, start.y - lift, 0, 5),
      wall('w_source', start.x - 0.4, start.y - lift - 0.12, start.x + 0.4, start.y - lift - 0.12, 0, 5),
    ],
    settings: { ...BEAM, magneticField: B, maxTrailLength: 300 },
  });
}

function square(): WorldState {
  const [half, B] = [0.8, 2];
  return world({
    particles: [0.3, 1, 2.4].map((r, i) =>
      pt(`q${i}`, -1.6, 0, { vx: r * B, charge: 1, color: COLORS[i], radius: 7 })
    ),
    fieldRegions: [fieldRegion('magnet', 0, 0, 2 * half, 2 * half, { magnetic: B })],
    walls: catcher(2.2, 1.9),
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function edge(): WorldState {
  const [halfWidth, halfHeight, radius, B] = [2.1, 1.4, 0.35, 4];
  const speed = radius * B;
  const r = 7 * PX;
  return world({
    particles: [
      pt('free', -radius, 0, { vy: speed, charge: 1, color: SKY, radius: 7 }),
      pt('skipper', -1.5, -halfHeight + r + 0.001, { vy: speed, charge: 1, color: PINK, radius: 7 }),
    ],
    walls: [
      wall('w_bottom', -halfWidth, -halfHeight, halfWidth, -halfHeight, 1, 0),
      wall('w_top', -halfWidth, halfHeight, halfWidth, halfHeight, 1, 0),
      wall('w_left', -halfWidth, -halfHeight, -halfWidth, halfHeight, 1, 0),
      wall('w_right', halfWidth, -halfHeight, halfWidth, halfHeight, 1, 0),
    ],
    settings: { ...BEAM, magneticField: B, maxTrailLength: 400 },
  });
}

function roundWall(): WorldState {
  const [wallRadius, B] = [1.05, 2];
  const r = 6 * PX;
  const inner = wallRadius - r;
  const chamber = (key: string, x: number, bounces: number, color: string) => {
    // 中心へ向かって出た粒子は、壁に沿って 2π/bounces だけ離れた所に、垂直に着く
    const orbit = inner * Math.tan(Math.PI / 2 - Math.PI / bounces) ** -1;
    return {
      ring: rampCurve(
        `ring_${key}`,
        // 当たる所が、折れ線の角ではなく辺の真ん中になるように、半目盛りずらす
        Array.from({ length: 361 }, (_, i) => ({
          x: x + wallRadius * Math.sin((i + 0.5) * DEG),
          y: wallRadius * Math.cos((i + 0.5) * DEG),
        })),
        1,
        SLATE
      ),
      particle: pt(key, x, inner - 0.001, { vy: -orbit * B, charge: 1, color, radius: 6 }),
    };
  };
  const chambers = [chamber('three', -1.2, 3, SKY), chamber('five', 1.2, 5, PINK)];
  return world({
    particles: chambers.map((c) => c.particle),
    curves: chambers.map((c) => c.ring),
    settings: { ...BEAM, magneticField: B, maxTrailLength: 500, substeps: 30 },
  });
}

function signs(): WorldState {
  const [speed, B] = [1.8, 2];
  const launch = (id: string, charge: number, color: string) =>
    pt(id, 0, -0.9, { vy: speed, charge, color, radius: 8 });
  return world({
    particles: [launch('neutral', 0, INKS.slate), launch('minus', -1, NEGATIVE), launch('plus', 1, POSITIVE)],
    walls: [wall('w_top', -0.6, 1.8, 0.6, 1.8, 0, 3)],
    settings: { ...BEAM, magneticField: B, maxTrailLength: 190 },
  });
}

function slopeLift(): WorldState {
  const tilt = 30 * DEG;
  const top = { x: -2.2, y: 1.4 };
  const length = 5.08;
  const lift = 9 * PX;
  const at = (s: number, height = lift) => ({
    x: top.x + s * Math.cos(tilt) + height * Math.sin(tilt),
    y: top.y - s * Math.sin(tilt) + height * Math.cos(tilt),
  });
  const start = 0.3;
  const run = 0.8;
  // run だけ滑ったときの速さで、斜面から離れる
  const speed = Math.sqrt(2 * G0 * Math.sin(tilt) * run);
  const end = at(length, 0);
  const ball = (id: string, charge: number, color: string) =>
    pt(id, at(start).x, at(start).y, { charge, color, radius: 9 });
  const sign = at(start + run, -0.15);
  return world({
    particles: [mark('mark', sign.x, sign.y), ball('neutral', 0, SKY), ball('charged', 1, PINK)],
    walls: [wall('slope', top.x, top.y, end.x, end.y, 0, 0), wall('w_end', 2.2, end.y - 0.1, 2.2, 1.6, 0, 3)],
    settings: {
      coulombEnabled: false,
      magneticField: -(G0 * Math.cos(tilt)) / speed,
      maxTrailLength: 200,
    },
  });
}

function pendulum(): WorldState {
  const length = 1.4;
  const top = 1.3;
  const angle = 40 * DEG;
  const lanes = [
    { key: 'charged', x: -0.9, charge: 1, color: PINK },
    { key: 'neutral', x: 1.1, charge: 0, color: SKY },
  ].map(({ key, x, charge, color }) => {
    const pivot = pin(`${key}_pivot`, x, top);
    const ball = pt(key, x - length * Math.sin(angle), top - length * Math.cos(angle), { charge, color });
    return { pivot, ball };
  });
  return world({
    particles: lanes.flatMap((l) => [l.pivot, l.ball]),
    rods: lanes.map((l) => rodBetween(l.pivot, l.ball)),
    settings: { coulombEnabled: false, magneticField: 2.5, substeps: 40, maxTrailLength: 0 },
  });
}

function gravityDrift(): WorldState {
  const B = 9;
  return world({
    particles: [
      pt('plus', 2, 0.9, { charge: 1, color: POSITIVE, radius: 7 }),
      pt('minus', -2, -0.5, { charge: -1, color: NEGATIVE, radius: 7 }),
    ],
    walls: catcher(2.3, 1.6),
    settings: { coulombEnabled: false, magneticField: B, maxTrailLength: 500 },
  });
}

function gravityBalance(): WorldState {
  const B = 5.5;
  return world({
    particles: [0.4, 1.6, 1].map((ratio, i) =>
      pt(`q${i}`, -2, 0, { vx: (ratio * G0) / B, charge: 1, color: COLORS[i], radius: 7 })
    ),
    walls: catcher(2.3, 1.4),
    settings: { coulombEnabled: false, magneticField: -B, maxTrailLength: 400 },
  });
}

function wallFriction(): WorldState {
  const [mu, terminal] = [0.5, 0.8];
  const r = 9 * PX;
  const [top, bottom] = [1.7, -1.8];
  const lane = (key: string, x: number, charge: number, color: string) => ({
    ball: pt(key, x + r + 0.0005, top - 0.3, { charge, color, radius: 9 }),
    wall: wall(`w_${key}`, x, bottom, x, top, 0, mu),
  });
  const lanes = [lane('charged', -0.8, 1, PINK), lane('neutral', 0.7, 0, SKY)];
  return world({
    particles: lanes.map((l) => l.ball),
    walls: [...lanes.map((l) => l.wall), wall('w_floor', -1.4, bottom, 1.6, bottom, 0, 0.5)],
    settings: { coulombEnabled: false, magneticField: G0 / (mu * terminal), maxTrailLength: 0 },
  });
}

function fieldPair(): WorldState {
  const [depth, E, B] = [0.6, 1.2, 4];
  const [top, bottom] = [1.8, -1.9];
  const y = (top + bottom) / 2;
  return world({
    particles: [pt('q', -depth, 1.5, { charge: 1, color: PINK, radius: 7 })],
    fieldRegions: [
      fieldRegion('electric', -0.6, y, 1.2, top - bottom, { electricX: E }),
      fieldRegion('magnet', 0.6, y, 1.2, top - bottom, { magnetic: B }),
    ],
    walls: [wall('w_floor', -1.2, bottom, 1.2, bottom, 0, 3)],
    settings: { ...BEAM, maxTrailLength: 1200 },
  });
}

function selectorWave(): WorldState {
  const [speed, B] = [1, 5];
  return world({
    particles: [0.4, 1.6, 1].map((ratio, i) =>
      pt(`q${i}`, -2.1, [-0.7, 0.7, 0][i], { vx: ratio * speed, charge: 1, color: COLORS[i], radius: 7 })
    ),
    fieldRegions: [fieldRegion('selector', 0, 0, 4.2, 2.4, { electricY: speed * B, magnetic: B })],
    walls: [wall('w_right', 2.3, -1.2, 2.3, 1.2, 0, 3)],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function spiral(): WorldState {
  const B = 4;
  return world({
    particles: [2.8, 1.4].map((vy, i) =>
      pt(`q${i}`, [-1.7, 0.7][i], 0, { vy, charge: 1, color: [PINK, SKY][i], radius: 7 })
    ),
    settings: { ...BEAM, magneticField: B, airDrag: 0.25, maxTrailLength: 1200 },
  });
}

function zeeman(): WorldState {
  const radius = 1;
  const [source, charge, mass, B] = [10, -1e-5, 1e-5, 0.35];
  // 磁場がないときの角速度の 2 乗。クーロンの法則の定数は 5
  const base = (5 * source * Math.abs(charge)) / (mass * (radius ** 2 + 1e-3) ** 1.5);
  const larmor = (Math.abs(charge) * B) / (2 * mass);
  const omega = Math.sqrt(base * 0.08 + larmor ** 2);
  const electron = (id: string, direction: 1 | -1, color: string) => {
    const spin = direction * (direction > 0 ? omega - larmor : omega + larmor);
    return pt(id, 0, radius, { vx: -spin * radius, mass, charge, color, radius: 8 });
  };
  return world({
    particles: [
      pt('core', 0, 0, { isFixed: true, charge: source * 0.08, color: POSITIVE, radius: 15 }),
      electron('ccw', 1, PINK),
      electron('cw', -1, SKY),
    ],
    settings: { gravityEnabled: false, magneticField: -B, maxTrailLength: 60 },
  });
}

function penning(): WorldState {
  const ring = Array.from({ length: 12 }, (_, i) =>
    pt(`n${i}`, 1.7 * Math.cos(i * 30 * DEG), 1.7 * Math.sin(i * 30 * DEG), {
      isFixed: true,
      charge: -10,
      color: NEGATIVE,
      radius: 9,
    })
  );
  const ion = (id: string, x: number, mass: number, color: string) =>
    pt(id, x, 0, { charge: 1e-5, mass, color, radius: 7 });
  return world({
    particles: [...ring, ion('light', 0.4, 1e-5, SKY), ion('heavy', -0.4, 8e-5, PINK)],
    // 流れ出た電荷を受け止める囲い
    curves: [
      rampCurve(
        'ring',
        Array.from({ length: 73 }, (_, i) => ({
          x: 1.35 * Math.sin(5 * i * DEG),
          y: 1.35 * Math.cos(5 * i * DEG),
        })),
        0,
        SLATE
      ),
    ],
    settings: {
      gravityEnabled: false,
      magneticField: 25,
      maxTrailLength: 600,
    },
  });
}

function repellingPair(): WorldState {
  const half = 0.4;
  return world({
    particles: [-1, 1].map((side, i) =>
      pt(`q${i}`, side * half, 0, { charge: 0.3, mass: 0.1, color: [POSITIVE, AMBER][i], radius: 9 })
    ),
    settings: { gravityEnabled: false, magneticField: 8, maxTrailLength: 600 },
  });
}
