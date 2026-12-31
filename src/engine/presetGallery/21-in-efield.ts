import {
  AMBER,
  body,
  COLORS,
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
  PX,
  rodBetween,
  seededRandom,
  SKY,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電場の中の荷電粒子',
  presets: [
    {
      id: 'efd-stopping',
      name: '電場に逆らって入る電荷',
      description: '左向きの電場がある範囲へ、正電荷が左から入ります。減速して止まり、引き返します。桃は青の 2 倍の速さなので、4 倍の深さまで進みます。止まる距離 d は、qEd = mv²/2 で決まるからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: stopping,
    },
    {
      id: 'efd-oblique',
      name: '斜めに入射する電荷の放物運動',
      description: '下向きの電場の中へ、同じ速さの電荷を 30°・45°・60° の向きに打ち込みます。重力がなくても、斜方投射と同じ放物線を描きます。45° (桃) がいちばん遠くに届き、30° (青) と 60° (緑) は同じ所に着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 4.4 },
      build: oblique,
    },
    {
      id: 'efd-voltage-speed',
      name: '加速電圧と速さ',
      description: '同じ電荷を、左の範囲の電場で加速します。桃の電圧は青の 4 倍ですが、出てくる速さは 2 倍です。電場のした仕事 qV が、運動エネルギー mv²/2 になるからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: voltageSpeed,
    },
    {
      id: 'efd-ion-race',
      name: '質量と電気量の違うイオンの到着',
      description: '4 種類のイオンを同じ電圧で加速します。上から、質量と電気量が (1, 1)・(2, 1)・(4, 1)・(4, 4) です。速さは √(q/m) に比例するので、青・桃・緑の順に着き、q/m が青と等しい黄土色は青と同時に着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: ionRace,
    },
    {
      id: 'efd-same-path',
      name: '加速してから偏向すると同じ軌道',
      description: '質量も電気量も違う 3 つの粒子を、同じ電圧で加速してから、上向きの電場で曲げます。進む速さは違うのに、軌道はぴったり重なり、同じ所に着きます。電気量の大きい粒子ほど強く曲げられますが、その分だけ速いからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: samePath,
    },
    {
      id: 'efd-levitated-beam',
      name: '落ちずに進む帯電粒子',
      description: '極板の間に上向きの電場があり、重力もはたらいています。電気力が重さと等しい緑だけが、極板の間をまっすぐ進みます。電気量の小さい青は落ち、大きい桃は上へ曲がります。極板を出ると、緑も落ち始めます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.6 },
      build: levitatedBeam,
    },
    {
      id: 'efd-millikan',
      name: 'ミリカンの油滴',
      description: '同じ油滴を、電場の強さだけが違う 4 つの場所で放します。空気抵抗のために、すぐ一定の速さになります。左から、電場なし・電気力が重さの半分・重さと等しい・2 倍で、落ちる・半分の速さで落ちる・止まる・同じ速さで上がる、となります。この速さから、油滴の電気量が求まります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 4.4 },
      build: millikan,
    },
    {
      id: 'efd-tilted-pendulum',
      name: '水平な電場の中の帯電振り子',
      description: '右向きの電気力と重力の合力が、見かけの重力になります。真下で放した球は、tan θ = qE/mg となる 30° の向き (手前の印) を中心に、真下から 60° までの間を振れます。',
      build: tiltedPendulum,
    },
    {
      id: 'efd-pendulum-periods',
      name: '上下の電場で変わる振り子の周期',
      description: '長さの同じ 4 つの帯電振り子です。左端は電場がありません。2 番目は下向きの電気力で見かけの重力が 4 倍になり、周期が半分です。3 番目は上向きの電気力で 4 分の 1 になり、周期が 2 倍です。右端は電気力が重さと等しく、振れずに止まっています。',
      camera: { x: 0, y: 0.3, pixelsPerMeter: 120, minWidth: 4.8 },
      build: pendulumPeriods,
    },
    {
      id: 'efd-cut-string',
      name: '糸が切れた帯電振り子',
      description: '水平な電場の中で、傾いたまま静止している帯電球です。1.5 秒後に糸を切ると、放物線ではなく、糸が伸びていた向きへ一直線に進みます。重力と電気力の合力が、いつも同じ向きだからです。',
      camera: { x: 0.4, y: 0.1, pixelsPerMeter: 120 },
      build: cutString,
    },
    {
      id: 'efd-loop',
      name: '電場の中の宙返り',
      description: '右向きの電場の中で、電気力が重さと等しい球が、糸の先で円を描きます。いちばん遅くなるのは最上点ではなく、左上 45° の印の所です。見かけの重力が右下を向くので、そこがいちばん高い所にあたります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 140 },
      build: loop,
    },
    {
      id: 'efd-slope',
      name: '斜面の上の帯電物体と水平な電場',
      description: '摩擦のない 30° の斜面に、右向きの電場をかけました。qE = mg tan 30° の緑は、斜面の途中に静止します。電気力がその半分の青は滑り下り、1.5 倍の桃は斜面を上ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 4.2 },
      build: slope,
    },
    {
      id: 'efd-spring',
      name: '帯電したばね振り子と電場',
      description: '同じばねと球です。右の球だけに、下向きの電場がかかっています。つり合いの位置 (灰色の印) は下へずれますが、2 つの球はいつもそろって上下し、周期は同じです。一定の力は、振動の中心をずらすだけです。',
      build: springInField,
    },
    {
      id: 'efd-alternating',
      name: '向きが入れ替わる電場の中の電荷',
      description: '左右の向きが 2 秒周期で入れ替わる電場の中で、同じ電荷を、時刻 0 秒 (青)・0.25 秒 (緑)・0.5 秒 (桃) に放します。青は行ったり来たりするだけですが、桃は止まりながらいつも左へ進みます。放した時刻で、平均の速さが決まります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: alternating,
    },
    {
      id: 'efd-dipole',
      name: '一様な電場の中の双極子',
      description: '同じ大きさの正と負の電荷を、棒でつなぎました。右向きの電場から受ける 2 つの力は打ち消し合うので、真ん中の印の所から動きません。偶力だけがはたらき、正電荷を右に向けた向きを中心に振動します。',
      camera: { x: 0, y: 0, pixelsPerMeter: 170 },
      build: dipole,
    },
    {
      id: 'efd-neutral-attraction',
      name: '中性なのに引き寄せられる双極子',
      description: '正と負の電荷を硬いばねでつないだ、電気量の合計が 0 の双極子を、固定した正電荷のそばに置きました。まず負電荷を近くへ向けるように回り、それから引き寄せられます。近い側の負電荷が受ける引力のほうが、遠い側の正電荷が受ける反発力より強いからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150 },
      build: neutralAttraction,
    },
    {
      id: 'efd-dipole-crowd',
      name: '双極子の群れがそろう',
      description: 'ばらばらの向きの双極子に、右向きの電場がかかっています。どれも向きを変え、抵抗で揺れがおさまると、正の側 (赤) が右にそろいます。水のような分子の、配向分極のモデルです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.4 },
      build: dipoleCrowd,
    },
    {
      id: 'efd-accelerate-decelerate',
      name: '加速と減速の極板を続けて通る',
      description: '上の青は、右向きの電場で加速したあと、同じ電圧の左向きの電場で減速し、もとの速さに戻ります。電場のない下の桃と比べると、最後は同じ速さですが、速く進んだ分だけ先に着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.8 },
      build: accelerateDecelerate,
    },
    {
      id: 'efd-charge-steps',
      name: '油滴の電気量の段階',
      description: '質量の同じ油滴を、上向きの電場の中で放します。電気量は e・2e・3e・4e のどれかなので、速さは中間の値を取らず、同じ間隔の 4 つの段に分かれます。段の間隔が、電気の最小の単位 e にあたります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.4 },
      build: chargeSteps,
    },
  ],
});

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;
/** 重力も、電荷どうしの力もない設定 */
const BEAM = { gravityEnabled: false, coulombEnabled: false };

const mark = (id: string, x: number, y: number): Particle => ({ ...pin(id, x, y), radius: 4, color: PALE });

function stopping(): WorldState {
  const [edge, right] = [-0.3, 2.3];
  const E = 2.25;
  return world({
    particles: [1.5, 3].map((vx, i) =>
      pt(`q${i}`, edge - vx * 0.5, i === 0 ? 0.6 : -0.6, { vx, charge: 1, color: [SKY, PINK][i], radius: 8 })
    ),
    fieldRegions: [fieldRegion('field', (edge + right) / 2, 0, right - edge, 2.4, { electricX: -E })],
    // 戻ってきた電荷をはね返して、くり返す
    walls: [wall('w_left', -2.3, -1.2, -2.3, 1.2, 1, 0)],
    settings: { ...BEAM, maxTrailLength: 200 },
  });
}

function oblique(): WorldState {
  const [x0, bottom] = [-1.9, -1];
  const [speed, E] = [3.8, 4];
  return world({
    particles: [30, 45, 60].map((deg, i) =>
      pt(`q${i}`, x0, bottom + 7 * PX, {
        vx: speed * Math.cos(deg * DEG),
        vy: speed * Math.sin(deg * DEG),
        charge: 1,
        color: COLORS[i],
        radius: 7,
      })
    ),
    fieldRegions: [fieldRegion('field', 0, bottom + 1.25, 4.4, 2.5, { electricY: -E })],
    walls: [wall('w_floor', -2.2, bottom, 2.2, bottom, 0, 3)],
    settings: { ...BEAM, maxTrailLength: 300 },
  });
}

/** 静止した粒子を、電圧 voltage の範囲で右へ加速する */
const GUN_WIDTH = 0.4;
const gun = (id: string, x: number, y: number, height: number, voltage: number) =>
  // 粒子の置いてある所が確かに範囲に入るように、左へ少し広げる
  fieldRegion(id, x + (GUN_WIDTH - 0.1) / 2, y, GUN_WIDTH + 0.1, height, { electricX: voltage / GUN_WIDTH });

function voltageSpeed(): WorldState {
  const start = -2.2;
  const lanes = [0.6, -0.6];
  return world({
    particles: lanes.map((y, i) => pt(`q${i}`, start, y, { charge: 1, color: [SKY, PINK][i], radius: 8 })),
    fieldRegions: lanes.map((y, i) => gun(`gun${i}`, start, y, 0.9, [0.5, 2][i])),
    walls: [wall('w_end', 2.2, -1.2, 2.2, 1.2, 0, 1)],
    settings: { ...BEAM, maxTrailLength: 300 },
  });
}

function ionRace(): WorldState {
  const start = -2.2;
  const ions = [
    { mass: 1, charge: 1 },
    { mass: 2, charge: 1 },
    { mass: 4, charge: 1 },
    { mass: 4, charge: 4 },
  ];
  return world({
    particles: ions.map((ion, i) =>
      pt(`ion${i}`, start, 1.05 - 0.7 * i, { ...ion, color: COLORS[i], radius: 6 + ion.mass })
    ),
    fieldRegions: [gun('gun', start, 0, 2.9, 1)],
    walls: [wall('w_end', 2.2, -1.45, 2.2, 1.45, 0, 1)],
    settings: { ...BEAM, maxTrailLength: 300 },
  });
}

function samePath(): WorldState {
  const start = -2.2;
  const y0 = -0.6;
  const ions = [
    { mass: 1, charge: 1 },
    { mass: 3, charge: 1 },
    { mass: 4, charge: 2 },
  ];
  const [left, right] = [-1.2, 0.4];
  return world({
    particles: ions.map((ion, i) => pt(`ion${i}`, start, y0, { ...ion, color: COLORS[i], radius: 7 })),
    fieldRegions: [
      gun('gun', start, y0, 0.8, 1.5),
      fieldRegion('plates', (left + right) / 2, 0, right - left, 2, { electricY: 1 }),
    ],
    walls: [
      wall('w_minus', left, 1, right, 1, 0, 1, NEGATIVE),
      wall('w_plus', left, -1, right, -1, 0, 1, POSITIVE),
      wall('w_end', 2.2, -1.4, 2.2, 1.7, 0, 1),
    ],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function levitatedBeam(): WorldState {
  const [left, right, half] = [-1.9, 0.7, 0.75];
  const E = 10;
  const mass = 0.1;
  const balanced = (mass * G0) / E;
  return world({
    particles: [0.8, 1.2, 1].map((ratio, i) =>
      pt(`q${i}`, left + 0.01, 0, { vx: 3.6, mass, charge: balanced * ratio, color: COLORS[i], radius: 7 })
    ),
    fieldRegions: [fieldRegion('plates', (left + right) / 2, 0, right - left, 2 * half, { electricY: E })],
    walls: [
      wall('w_minus', left, half, right, half, 0, 1, NEGATIVE),
      wall('w_plus', left, -half, right, -half, 0, 1, POSITIVE),
      wall('w_end', 2.2, -1.9, 2.2, 1.5, 0, 1),
      wall('w_floor', 0.9, -1.9, 2.2, -1.9, 0, 1),
    ],
    settings: { coulombEnabled: false, maxTrailLength: 260 },
  });
}

function millikan(): WorldState {
  const mass = 0.1;
  const charge = 0.1;
  const terminal = 0.5;
  const E0 = (mass * G0) / charge;
  const half = 1.35;
  const lanes = [0, 0.5, 1, 2].map((ratio, i) => ({ ratio, x: -1.65 + 1.1 * i, y: [1.1, 1.1, 0, -1.1][i] }));
  return world({
    particles: lanes.map(({ x, y }, i) => pt(`drop${i}`, x, y, { mass, charge, color: COLORS[i], radius: 8 })),
    fieldRegions: lanes
      .filter(({ ratio }) => ratio > 0)
      .map(({ ratio, x }, i) => fieldRegion(`field${i}`, x, 0, 0.9, 2 * half, { electricY: ratio * E0 })),
    walls: [
      wall('w_top', -2.15, half, 2.15, half, 0, 1),
      wall('w_bottom', -2.15, -half, 2.15, -half, 0, 1),
    ],
    settings: { coulombEnabled: false, airDrag: (mass * G0) / terminal, maxTrailLength: 200 },
  });
}

function tiltedPendulum(): WorldState {
  const length = 1.6;
  const top = { x: -0.6, y: 1.2 };
  const tilt = 30 * DEG;
  const mass = 0.5;
  const pivot = pin('pivot', top.x, top.y);
  const ball = pt('ball', top.x, top.y - length, { mass, charge: 0.5, color: SKY });
  const at = (id: string, angle: number) =>
    mark(id, top.x + (length + 0.18) * Math.sin(angle), top.y - (length + 0.18) * Math.cos(angle));
  return world({
    particles: [pivot, at('mark_low', 0), at('mark_middle', tilt), at('mark_high', 2 * tilt), ball],
    rods: [rodBetween(pivot, ball)],
    settings: {
      coulombEnabled: false,
      electricFieldX: (mass * G0 * Math.tan(tilt)) / 0.5,
      maxTrailLength: 100,
    },
  });
}

function pendulumPeriods(): WorldState {
  const length = 0.9;
  const top = 1.2;
  const angle = 15 * DEG;
  const mass = 0.5;
  const charge = 0.5;
  // 上向きの電気力が、重さの何倍か。見かけの重力は 1・4・1/4・0 倍になる
  const lifts = [0, -3, 0.75, 1];
  const lanes = lifts.map((lift, i) => {
    const x = -1.8 + 1.2 * i;
    const pivot = pin(`pivot${i}`, x, top);
    const ball = pt(`ball${i}`, x + length * Math.sin(angle), top - length * Math.cos(angle), {
      mass,
      charge,
      color: COLORS[i],
    });
    return { lift, x, pivot, ball };
  });
  return world({
    particles: lanes.flatMap((l) => [l.pivot, l.ball]),
    rods: lanes.map((l) => rodBetween(l.pivot, l.ball)),
    fieldRegions: lanes
      .filter((l) => l.lift !== 0)
      .map((l, i) => fieldRegion(`field${i}`, l.x, 0.6, 1, 1.6, { electricY: (l.lift * mass * G0) / charge })),
    settings: { coulombEnabled: false, maxTrailLength: 0 },
  });
}

function cutString(): WorldState {
  const length = 1;
  const top = { x: -0.8, y: 1.9 };
  const tilt = 35 * DEG;
  const mass = 0.5;
  const pivot = pin('pivot', top.x, top.y);
  const ball = pt('ball', top.x + length * Math.sin(tilt), top.y - length * Math.cos(tilt), {
    mass,
    charge: 0.5,
    color: PINK,
  });
  return world({
    particles: [pivot, ball],
    ropes: [{ id: 'string', aId: 'pivot', bId: 'ball', length }],
    // 床に着いた球が電場で押されてずれていかないように、すぐ右にも板を立てる
    walls: [wall('w_floor', -2, -1.66, 1.74, -1.66, 0, 3), wall('w_right', 1.74, -1.66, 1.74, -1.1, 0, 3)],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'time', time: 1.5 },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'string' },
      },
    ],
    settings: {
      coulombEnabled: false,
      electricFieldX: (mass * G0 * Math.tan(tilt)) / 0.5,
      maxTrailLength: 400,
    },
  });
}

function loop(): WorldState {
  const radius = 1.2;
  const [mass, charge] = [0.5, 0.5];
  // 電気力と重さが等しいので、見かけの重力は右下 45° へ √2 倍
  const gravity = Math.SQRT2 * G0;
  // いちばん遅い所でも、糸がたるまない速さ
  const slowest = 1.3 * gravity * radius;
  const speed = Math.sqrt(slowest + 2 * gravity * radius * (1 + Math.cos(45 * DEG)));
  const outside = radius + 0.15;
  return world({
    particles: [
      pin('pivot', 0, 0),
      pt('ball', 0, -radius, { vx: speed, mass, charge, color: PINK, radius: 8 }),
      mark('mark', -outside * Math.SQRT1_2, outside * Math.SQRT1_2),
    ],
    ropes: [{ id: 'string', aId: 'pivot', bId: 'ball', length: radius }],
    settings: {
      coulombEnabled: false,
      electricFieldX: (mass * G0) / charge,
      maxTrailLength: 60,
    },
  });
}

function slope(): WorldState {
  const tilt = 30 * DEG;
  const foot = { x: -1.9, y: -1 };
  const length = 4.4;
  const lift = 9 * PX;
  const mass = 0.5;
  const charge = 0.5;
  const at = (s: number) => ({
    x: foot.x + s * Math.cos(tilt) - lift * Math.sin(tilt),
    y: foot.y + s * Math.sin(tilt) + lift * Math.cos(tilt),
  });
  const ball = (id: string, s: number, ratio: number, color: string) =>
    pt(id, at(s).x, at(s).y, { mass, charge: charge * ratio, color, radius: 9 });
  const end = { x: foot.x + length * Math.cos(tilt), y: foot.y + length * Math.sin(tilt) };
  /** 斜面に垂直に立てた、端の板 */
  const stop = (id: string, p: { x: number; y: number }) =>
    wall(id, p.x, p.y, p.x - 0.35 * Math.sin(tilt), p.y + 0.35 * Math.cos(tilt), 0, 0);
  return world({
    particles: [ball('weak', 1.4, 0.5, SKY), ball('even', 2.1, 1, GREEN), ball('strong', 2.8, 1.5, PINK)],
    walls: [
      wall('slope', foot.x, foot.y, end.x, end.y, 0, 0),
      stop('w_foot', foot),
      stop('w_end', end),
    ],
    settings: {
      coulombEnabled: false,
      electricFieldX: (mass * G0 * Math.tan(tilt)) / charge,
      maxTrailLength: 0,
    },
  });
}

function springInField(): WorldState {
  const [top, natural, k, mass, charge] = [1.7, 0.9, 12, 0.5, 0.5];
  const sag = (mass * G0) / k;
  const extra = 0.5;
  const amplitude = 0.35;
  const lane = (key: string, x: number, shift: number, color: string) => {
    const rest = top - natural - sag - shift;
    const hook = pin(`${key}_hook`, x, top);
    const ball = pt(key, x, rest + amplitude, { mass, charge, color });
    return {
      particles: [hook, mark(`${key}_l`, x - 0.3, rest), mark(`${key}_r`, x + 0.3, rest), ball],
      spring: springBetween(hook, ball, k, 0, natural),
    };
  };
  const lanes = [lane('free', -0.7, 0, SKY), lane('pulled', 0.7, extra, PINK)];
  return world({
    particles: lanes.flatMap((l) => l.particles),
    springs: lanes.map((l) => l.spring),
    fieldRegions: [fieldRegion('field', 0.7, 0.1, 1.1, 3.4, { electricY: (-k * extra) / charge })],
    settings: { coulombEnabled: false, maxTrailLength: 0 },
  });
}

function alternating(): WorldState {
  const period = 2;
  const E = 1.6;
  const lanes = [
    { id: 'early', time: 0, y: 0.9, color: SKY },
    { id: 'middle', time: period / 8, y: 0, color: GREEN },
    { id: 'late', time: period / 4, y: -0.9, color: PINK },
  ];
  return world({
    bodies: lanes.map(({ id, time, y, color }) =>
      body(id, { kind: 'circle', radius: 0.09 }, 1.4, y, {
        motionType: time === 0 ? 'dynamic' : 'static',
        restitution: 0,
        charge: 1,
        color,
      })
    ),
    events: lanes
      .filter(({ time }) => time > 0)
      .map(({ id, time }) => ({
        id: `release_${id}`,
        trigger: { kind: 'time' as const, time },
        action: { kind: 'release' as const, targetId: id },
      })),
    fieldRegions: [
      // 左の端では電場がなく、着いた電荷が壁で止まる
      fieldRegion('field', 0.2, 0, 4.2, 2.6, { electricX: E, electricFrequency: 1 / period }),
    ],
    walls: [wall('w_left', -2.2, -1.2, -2.2, 1.2, 0, 1), wall('w_right', 2.2, -1.2, 2.2, 1.2, 0, 1)],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function dipole(): WorldState {
  const half = 0.5;
  const angle = 60 * DEG;
  const pole = (id: string, side: 1 | -1) =>
    pt(id, side * half * Math.cos(angle), side * half * Math.sin(angle), {
      charge: side,
      color: side > 0 ? POSITIVE : NEGATIVE,
    });
  const [plus, minus] = [pole('plus', 1), pole('minus', -1)];
  return world({
    particles: [mark('center', 0, 0), plus, minus],
    rods: [rodBetween(plus, minus)],
    settings: { ...BEAM, electricFieldX: 2, maxTrailLength: 60 },
  });
}

function neutralAttraction(): WorldState {
  const [x0, half] = [0.9, 0.22];
  const angle = 80 * DEG;
  const pole = (id: string, side: 1 | -1) =>
    pt(id, x0 + side * half * Math.cos(angle), side * half * Math.sin(angle), {
      charge: side * 0.2,
      mass: 0.5,
      color: side > 0 ? POSITIVE : NEGATIVE,
      radius: 8,
    });
  const [plus, minus] = [pole('plus', 1), pole('minus', -1)];
  return world({
    particles: [
      pt('fixed', -1, 0, { isFixed: true, charge: 3, color: POSITIVE, radius: 16 }),
      plus,
      minus,
    ],
    // 棒でつなぐと、ぶつかったときの熱が接触の仕事として数えられないので、硬いばねにする
    springs: [springBetween(plus, minus, 400, 8)],
    settings: {
      gravityEnabled: false,
      airDrag: 0.8,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
      maxTrailLength: 0,
    },
  });
}

function dipoleCrowd(): WorldState {
  const random = seededRandom(7);
  const half = 0.17;
  const pairs = Array.from({ length: 18 }, (_, i) => {
    const [x, y] = [-1.75 + 0.7 * (i % 6), 0.8 - 0.8 * Math.floor(i / 6)];
    const angle = 2 * Math.PI * random();
    return ([1, -1] as const).map((side) =>
      pt(`${side > 0 ? 'p' : 'n'}${i}`, x + side * half * Math.cos(angle), y + side * half * Math.sin(angle), {
        charge: side * 0.3,
        mass: 0.5,
        color: side > 0 ? POSITIVE : NEGATIVE,
        radius: 6,
      })
    );
  });
  return world({
    particles: pairs.flat(),
    rods: pairs.map(([plus, minus]) => rodBetween(plus, minus)),
    settings: { ...BEAM, electricFieldX: 2, airDrag: 0.5, maxTrailLength: 0 },
  });
}

function accelerateDecelerate(): WorldState {
  const start = -2.2;
  const speed = 0.8;
  const [width, E] = [0.5, 2.5];
  return world({
    particles: [0.5, -0.5].map((y, i) =>
      pt(`q${i}`, start, y, { vx: speed, charge: 1, color: [SKY, PINK][i], radius: 8 })
    ),
    fieldRegions: [
      fieldRegion('forward', -1.2, 0.5, width, 0.7, { electricX: E }),
      fieldRegion('backward', 0.4, 0.5, width, 0.7, { electricX: -E }),
    ],
    walls: [wall('w_end', 2.2, -0.9, 2.2, 0.9, 0, 1)],
    settings: { ...BEAM, maxTrailLength: 400 },
  });
}

function chargeSteps(): WorldState {
  const mass = 0.1;
  const unit = 0.02;
  const step = 0.3;
  // 電気量 2e の油滴が、ちょうど浮く電場
  const electricFieldY = (mass * G0) / (2 * unit);
  const counts = [1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 3, 4];
  return world({
    particles: counts.map((n, i) =>
      pt(`drop${i}`, -1.98 + 0.36 * i, -0.4, {
        mass,
        charge: n * unit,
        color: [SKY, GREEN, AMBER, PINK][n - 1],
        radius: 7,
      })
    ),
    walls: [wall('w_top', -2.2, 1.7, 2.2, 1.7, 0, 1), wall('w_bottom', -2.2, -1.6, 2.2, -1.6, 0, 1)],
    settings: {
      coulombEnabled: false,
      electricFieldY,
      airDrag: (unit * electricFieldY) / step,
      maxTrailLength: 60,
    },
  });
}
