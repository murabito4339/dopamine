import {
  AMBER,
  body,
  definePresets,
  DEG,
  GREEN,
  INKS,
  PALE,
  PINK,
  pt,
  rodBetween,
  rotatingFrame,
  seededRandom,
  SKY,
  SLATE,
  VIOLET,
  world,
} from '../presetKit';
import type { Particle, RigidBody, WorldSettings, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '宇宙・天体',
  presets: [
    {
      id: 'grav-mountain-cannon',
      name: '山の上から水平に打ち出す',
      description:
        '地球の高い山の上から、右へ速さを変えて打ち出します。遅い紫と黄色は地面に落ち、緑は円を描いて回り続けます。もっと速い青は楕円を描いて戻り、いちばん速い赤紫は戻ってきません。',
      camera: { x: 0, y: -0.7, pixelsPerMeter: 85, minWidth: 5 },
      build: mountainCannon,
    },
    {
      id: 'grav-escape-speed',
      name: '地球から脱出する速さ',
      description:
        '円軌道の速さ v に対して、真上へ 1.2 倍 (黄)、1.35 倍 (緑)、1.5 倍 (赤紫) の速さで打ち上げます。境目は √2 ≒ 1.41 倍です。黄と緑は止まって落ちてきますが、赤紫は遅くなっても止まらず、離れ続けます。青は、同じ高さを v で回る衛星です。',
      camera: { x: 0, y: 2.6, pixelsPerMeter: 62, minWidth: 3 },
      build: escapeSpeed,
    },
    {
      id: 'grav-equal-areas',
      name: '面積の速さは一定 (第2法則)',
      description:
        '線で区切った 12 個の扇形は、どれも面積が同じです。惑星は、太陽に近い広い角度の扇形も、遠い細い扇形も、同じ 0.7 秒で通り過ぎます。「解析」タブの角運動量も変わりません。',
      camera: { x: -0.9, y: 0, pixelsPerMeter: 110, minWidth: 4 },
      build: equalAreas,
    },
    {
      id: 'grav-hohmann-transfer',
      name: '楕円軌道へ移り、高い円軌道へ',
      description:
        '低い円を回る青い衛星が、1 秒後に燃料を後ろへ捨てて加速し、楕円に移ります。いちばん遠い所でもう一度加速すると、高い円軌道に乗ります。1 回だけだと、楕円の低い側へ戻ってしまいます。薄い点は、目標の高い円です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100, minWidth: 4.4 },
      build: hohmannTransfer,
    },
    {
      id: 'grav-two-stars',
      name: '質量の違う 2 つの星',
      description:
        '黄色の星の質量は、青い星の 3 倍です。2 つは動かない重心 (灰色の点) のまわりを同じ周期で回り、黄色の円の半径は青の 1/3 になります。いつも重心をはさんで反対側にいます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4 },
      build: twoStars,
    },
    {
      id: 'grav-release-backward',
      name: '衛星から後ろへ物を放す',
      description:
        '円軌道の衛星が、1 秒後に質量の 1/4 を後ろへ放します。軽くなった青い衛星は速くなり、もとの円の外側にふくらむ楕円に移ります。放した物は内側の楕円に移ります。どちらも、1 周すると放した所 (灰色の点) へ戻ってきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105, minWidth: 4 },
      build: releaseBackward,
    },
    {
      id: 'grav-drag-speeds-up',
      name: '空気抵抗で速くなる衛星',
      description:
        '弱い抵抗を受けて、衛星の軌道はらせんを描いて小さくなります。抵抗を受けているのに、低くなるほど速く回ります。落ちて減る位置エネルギーが、抵抗で失うエネルギーの 2 倍あるからです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 4 },
      build: dragSpeedsUp,
    },
    {
      id: 'grav-catch-up',
      name: '前の衛星に追いつくには減速する',
      description:
        '黄色の衛星を、45° 後ろから 2 機が追います。減速した青は、内側の短い軌道に移って周期が短くなり、1 周した所で黄色に追いつきます。加速した赤紫は遠回りになり、1 周するとかえって離れます。',
      camera: { x: -0.1, y: 0, pixelsPerMeter: 110, minWidth: 4 },
      build: catchUp,
    },
    {
      id: 'grav-ballistic-ellipse',
      name: '弾道軌道は楕円の一部',
      description:
        '地球から斜めに打ち上げた物は、また地面に落ちます。その軌道を地面の下まで延ばすと (点と線)、地球の中心を焦点の 1 つとする楕円になります。角度が違っても、速さが同じなら楕円の長い直径は同じです。',
      camera: { x: 0, y: 0.35, pixelsPerMeter: 130, minWidth: 3.2 },
      build: ballisticEllipse,
    },
    {
      id: 'grav-eccentricity',
      name: '離心率と軌道の形',
      description:
        '同じ所から上向きに、円軌道の 1 倍 (緑)、1.2 倍 (青)、√2 倍 (黄)、1.7 倍 (赤紫) の速さで出発します。離心率は 0、0.44、1、1.89 で、円、楕円、放物線、双曲線になります。戻ってくるのは、緑と青だけです。',
      camera: { x: -1.6, y: 1, pixelsPerMeter: 75, minWidth: 5 },
      build: eccentricities,
    },
    {
      id: 'grav-comet-deflection',
      name: '通り過ぎる彗星の曲がり方',
      description:
        '左から来る彗星が、太陽の引力で曲がります。同じ速さなら、太陽の近くを通る赤紫のほうが、離れて通る青より大きく曲がります。赤紫と同じ距離をねらっても、1.8 倍速い緑はあまり曲がりません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 80, minWidth: 6 },
      build: cometDeflection,
    },
    {
      id: 'grav-precession',
      name: '少しずつ回る楕円軌道',
      description:
        '中心の星が 1 つなら楕円は閉じますが、近くを回り合う 2 つの星だと、引力が逆 2 乗から少しずれます。そのため、青い惑星の楕円は 1 周ごとに約 6.5° ずつ向きが変わり、軌跡が花びらのように重なります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 4.4 },
      build: precession,
    },
    {
      id: 'grav-wobbling-star',
      name: '惑星に揺らされる恒星',
      description:
        '薄い灰色の惑星が回ると、黄色の恒星も、重心 (小さい点) のまわりを同じ周期で小さく回ります。惑星が暗くて見えなくても、恒星の揺れを測れば、惑星があることがわかります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 4 },
      build: wobblingStar,
    },
    {
      id: 'grav-gradient-satellite',
      name: '地球を向き続ける棒の衛星',
      description:
        '衛星と一緒に回る座標系で見ています。棒でつないだ 2 つの玉のうち、地球に近い側は引力が、遠い側は遠心力が勝ちます。そのため、30° 傾けた棒は地球の向きへ戻され、振り子のように揺れ続けます。',
      camera: { x: 0.8, y: 0, pixelsPerMeter: 150, minWidth: 2.8 },
      build: gradientSatellite,
    },
    {
      id: 'grav-tidal-disruption',
      name: '潮汐力で壊れる小天体',
      description:
        '自分の引力でまとまった粒の集まりが 2 つ、星を回ります。遠い青い集まりは、まとまったままです。近い赤紫の集まりは、星に近い側と遠い側の引力の差に負けてほどけ、軌道に沿った長い帯になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105, minWidth: 4.6 },
      build: tidalDisruption,
    },
    {
      id: 'grav-lagrange-triangle',
      name: '正三角形で回る 3 つの星',
      description:
        '質量の等しい 3 つの星が、いつも正三角形のまま、大きくなったり小さくなったりしながら回ります。1 つずつは、重心を焦点とする楕円を描きます。3 体問題の、式で表せる特別な解です (ラグランジュの解)。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 4 },
      build: lagrangeTriangle,
    },
    {
      id: 'grav-euler-line',
      name: '一直線に並んで回る 3 つの星',
      description:
        '3 つの星が、一直線に並んだまま回ります (オイラーの解)。真ん中の黄色を右へ 0.1 mm だけずらしてあるので、そのずれがどんどん大きくなり、1 周ほどで列が崩れます。このつり合いは不安定です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 80, minWidth: 4 },
      build: eulerLine,
    },
    {
      id: 'grav-cluster-collapse',
      name: '星の集まりの崩壊',
      description:
        '止まっていた 90 個の星が、互いの引力で中心へ集まります。混み合った所で勢いをもらった一部の星は外へ飛び出し、残りは中心のまわりに集まり続けます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 330, minWidth: 1.2 },
      build: clusterCollapse,
    },
    {
      id: 'grav-galaxy-encounter',
      name: 'すれ違う 2 つの銀河',
      description:
        '重い中心のまわりを軽い粒が回る円盤が 2 つ、すれ違います。近い側の粒ほど強く引かれるので、円盤がゆがんで長い腕が伸び、一部の粒は相手の銀河へ移ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 70, minWidth: 6 },
      build: galaxyEncounter,
    },
    {
      id: 'grav-fall-into-star',
      name: '止まった惑星が星へ落ちる時間',
      description:
        '公転を止められた赤紫の惑星が、まっすぐ星へ落ちます。かかる時間は、1 周の周期の 1/(4√2) ≒ 0.177 倍です。同じ距離を回る青い惑星は、そのあいだに約 64° 進み、赤紫が星に着くときに灰色の印を通ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4 },
      build: fallIntoStar,
    },
  ],
});

/** 重さが無視できる物の質量 */
const LIGHT = 1e-6;
const M = 4;

function space(
  particles: Particle[],
  settings: Partial<WorldSettings> = {},
  parts: Partial<Omit<WorldState, 'settings' | 'particles'>> = {}
): WorldState {
  return world({
    particles,
    ...parts,
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 300,
      ...settings,
    },
  });
}

const star = (opt: Partial<Particle> = {}) =>
  pt('star', 0, 0, { mass: M, isFixed: true, color: AMBER, radius: 14, ...opt });

/** 重力に影響しない、場所の印 */
const mark = (id: string, x: number, y: number, radius = 3) =>
  pt(id, x, y, { mass: 1e-9, isFixed: true, color: PALE, radius });

/** 中心から r の所を、反時計回りに速さ v で回る軽い物 */
const orbiter = (id: string, r: number, angle: number, v: number, opt: Partial<Particle> = {}) =>
  pt(id, r * Math.cos(angle), r * Math.sin(angle), {
    vx: -v * Math.sin(angle),
    vy: v * Math.cos(angle),
    mass: LIGHT,
    radius: 6,
    ...opt,
  });

/** 引力の源を中心に持つ、大きさのある地球。落ちた物は止まる */
const earth = (radius: number): { ground: RigidBody; core: Particle } => ({
  ground: body('earth', { kind: 'circle', radius }, 0, 0, {
    motionType: 'static',
    mass: 100,
    restitution: 0,
    friction: 1,
    color: SLATE,
  }),
  core: pt('core', 0, 0, { mass: M, isFixed: true, color: PALE, radius: 3 }),
});
const LANDING = { particleRestitution: 0, particleFriction: 1 };

/** 近日点の向きを angle とする楕円の、真近点角 f での位置と速度 */
function onEllipse(a: number, e: number, angle: number, f: number, mu = M) {
  const p = a * (1 - e * e);
  const r = p / (1 + e * Math.cos(f));
  const h = Math.sqrt(mu / p);
  const turn = (x: number, y: number) => ({
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  });
  const position = turn(r * Math.cos(f), r * Math.sin(f));
  const velocity = turn(-h * Math.sin(f), h * (e + Math.cos(f)));
  return { ...position, vx: velocity.x, vy: velocity.y };
}

/** 近日点を通ってからの時間の割合 (0〜1) に当たる真近点角 */
function trueAnomaly(share: number, e: number): number {
  const mean = 2 * Math.PI * share;
  let u = mean;
  for (let i = 0; i < 60; i++) u -= (u - e * Math.sin(u) - mean) / (1 - e * Math.cos(u));
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(u / 2), Math.sqrt(1 - e) * Math.cos(u / 2));
}

function mountainCannon(): WorldState {
  const { ground, core } = earth(0.8);
  const top = 1.05;
  const circular = Math.sqrt(M / top);
  const shots: [number, string][] = [
    [0.6, VIOLET],
    [0.78, AMBER],
    [1, GREEN],
    [1.18, SKY],
    [1.5, PINK],
  ];
  return space(
    [
      core,
      ...shots.map(([ratio, color], i) =>
        pt(`shot${i}`, 0, top, { vx: ratio * circular, mass: LIGHT, color, radius: 5 })
      ),
    ],
    { ...LANDING, maxTrailLength: 420 },
    {
      bodies: [
        ground,
        body('mountain', { kind: 'equilateral-triangle', size: 0.26 }, 0, 0.8 + 0.055, {
          motionType: 'static',
          restitution: 0,
          friction: 1,
          color: SLATE,
        }),
      ],
    }
  );
}

function escapeSpeed(): WorldState {
  const { ground, core } = earth(0.6);
  const r = 0.7;
  const circular = Math.sqrt(M / r);
  const shots: [number, number, string][] = [
    [-0.25, 1.2, AMBER],
    [0, 1.35, GREEN],
    [0.25, 1.5, PINK],
  ];
  return space(
    [
      core,
      ...shots.map(([lean, ratio, color], i) => {
        const angle = 90 * DEG - lean;
        const v = ratio * circular;
        return pt(`shot${i}`, r * Math.cos(angle), r * Math.sin(angle), {
          vx: v * Math.cos(angle),
          vy: v * Math.sin(angle),
          mass: LIGHT,
          color,
          radius: 7,
        });
      }),
      orbiter('satellite', r, -90 * DEG, circular, { color: SKY }),
    ],
    { ...LANDING, maxTrailLength: 200 },
    { bodies: [ground] }
  );
}

function equalAreas(): WorldState {
  const e = 0.6;
  const period = 12 * 0.7;
  const a = Math.cbrt((M * period ** 2) / (4 * Math.PI ** 2));
  const sun = star();
  const marks = Array.from({ length: 12 }, (_, i) => {
    const { x, y } = onEllipse(a, e, 0, trueAnomaly(i / 12, e));
    return mark(`mark${i}`, x, y, 4);
  });
  return space(
    [
      sun,
      ...marks,
      pt('planet', 0, 0, { ...onEllipse(a, e, 0, 0), mass: LIGHT, color: SKY, radius: 8 }),
    ],
    { maxTrailLength: 510 },
    { rods: marks.map((m) => rodBetween(sun, m)) }
  );
}

/** 進む向き (angle) に dv だけ速くなるように、質量の share を後ろへ捨てる */
const burn = (id: string, time: number, targetId: string, mass: number, share: number, dv: number, angle: number) => {
  const u = dv / share;
  return {
    id,
    trigger: { kind: 'time' as const, time },
    action: {
      kind: 'split' as const,
      targetId,
      ratio: 1 - share,
      energy: 0.5 * mass * (1 - share) * share * u * u,
      angle,
    },
  };
};

function hohmannTransfer(): WorldState {
  const [low, high] = [0.8, 1.9];
  const a = (low + high) / 2;
  const speed = (r: number, axis: number) => Math.sqrt(M * (2 / r - 1 / axis));
  const [start, half] = [1, Math.PI * Math.sqrt(a ** 3 / M)];
  // 1 秒後に真右へ来るように始める
  const from = -(speed(low, low) / low) * start;
  const share = 0.4;
  const dots = Array.from({ length: 24 }, (_, i) =>
    mark(`dot${i}`, high * Math.cos((i * Math.PI) / 12), high * Math.sin((i * Math.PI) / 12))
  );
  return space(
    [star(), ...dots, orbiter('ship', low, from, speed(low, low), { color: SKY, radius: 9 })],
    { maxTrailLength: 900 },
    {
      events: [
        burn('burn1', start, 'ship', LIGHT, share, speed(low, a) - speed(low, low), 90 * DEG),
        burn('burn2', start + half, 'ship', LIGHT * (1 - share), share, speed(high, high) - speed(high, a), -90 * DEG),
      ],
    }
  );
}

function twoStars(): WorldState {
  const [heavy, light] = [3, 1];
  const separation = 2;
  const omega = Math.sqrt((heavy + light) / separation ** 3);
  const [rHeavy, rLight] = [separation / 4, (3 * separation) / 4];
  return space([
    mark('center', 0, 0, 4),
    pt('heavy', -rHeavy, 0, { vy: -omega * rHeavy, mass: heavy, color: AMBER, radius: 17 }),
    pt('light', rLight, 0, { vy: omega * rLight, mass: light, color: SKY, radius: 10 }),
  ], { maxTrailLength: 540 });
}

function releaseBackward(): WorldState {
  const r = 1.3;
  const v = Math.sqrt(M / r);
  const start = 1;
  return space(
    [
      star(),
      mark('place', r, 0, 5),
      orbiter('ship', r, -(v / r) * start, v, { color: SKY, radius: 9 }),
    ],
    { maxTrailLength: 700 },
    { events: [burn('release', start, 'ship', LIGHT, 0.25, 0.1 * v, 90 * DEG)] }
  );
}

function dragSpeedsUp(): WorldState {
  const r = 2;
  return space([star(), orbiter('satellite', r, 0, Math.sqrt(M / r), { mass: 0.001, color: SKY, radius: 7 })], {
    airDrag: 0.000015,
    maxTrailLength: 700,
  });
}

function catchUp(): WorldState {
  const r = 1.5;
  const v = Math.sqrt(M / r);
  const lead = 1 / 8;
  // 1 周の時間が (1 − lead) 倍になる楕円に移ると、ちょうど 1 周で追いつく
  const speedFor = (periodRatio: number) => v * Math.sqrt(2 - periodRatio ** (-2 / 3));
  return space(
    [
      star(),
      orbiter('front', r, 45 * DEG, v, { color: AMBER, radius: 8 }),
      orbiter('slowed', r, 0, speedFor(1 - lead), { color: SKY, radius: 7 }),
      orbiter('hurried', r, 0, speedFor(1 + lead), { color: PINK, radius: 7 }),
    ],
    { maxTrailLength: 320 }
  );
}

function ballisticEllipse(): WorldState {
  const R = 1;
  const { ground, core } = earth(R);
  const r = R + 0.06;
  const v = 0.82 * Math.sqrt((2 * M) / r);
  const a = 1 / (2 / r - (v * v) / M);
  const shots = [
    { id: 'steep', climb: 65, at: 150, turn: -1, color: PINK },
    { id: 'low', climb: 35, at: 30, turn: 1, color: AMBER },
  ];
  const particles: Particle[] = [core];
  const rods = [];
  for (const { id, climb, at, turn, color } of shots) {
    const up = at * DEG;
    // 地面から climb の角度で、turn の向き (1 なら反時計回り) へ
    const heading = up + turn * (90 - climb) * DEG;
    const e = Math.sqrt(1 - (r * v * Math.cos(climb * DEG)) ** 2 / (M * a));
    const f0 = Math.acos((a * (1 - e * e) / r - 1) / e);
    const perihelion = up - turn * f0;
    // 着地から打ち上げの所まで、地面の下を通る部分
    const count = 13;
    const buried = Array.from({ length: count }, (_, i) => {
      const f = -f0 + (2 * f0 * i) / (count - 1);
      return mark(`${id}_${i}`, onEllipse(a, e, perihelion, f).x, onEllipse(a, e, perihelion, f).y, 3);
    });
    rods.push(...buried.slice(1).map((m, i) => rodBetween(buried[i], m)));
    particles.push(
      ...buried,
      pt(id, r * Math.cos(up), r * Math.sin(up), {
        vx: v * Math.cos(heading),
        vy: v * Math.sin(heading),
        mass: LIGHT,
        color,
        radius: 7,
      })
    );
  }
  return space(particles, { ...LANDING, maxTrailLength: 600 }, { bodies: [ground], rods });
}

function eccentricities(): WorldState {
  const r = 0.9;
  const v = Math.sqrt(M / r);
  const starts: [number, string][] = [
    [1, GREEN],
    [1.2, SKY],
    [Math.SQRT2, AMBER],
    [1.7, PINK],
  ];
  return space(
    [
      star({ color: SLATE }),
      ...starts.map(([ratio, color], i) => orbiter(`p${i}`, r, 0, ratio * v, { color })),
    ],
    { maxTrailLength: 600 }
  );
}

function cometDeflection(): WorldState {
  const comet = (id: string, y: number, vx: number, color: string) =>
    pt(id, -3, y, { vx, mass: LIGHT, color, radius: 7 });
  return space(
    [star(), comet('near', 0.8, 2, PINK), comet('far', 2, 2, SKY), comet('fast', -0.8, 3.6, GREEN)],
    { maxTrailLength: 600 }
  );
}

function precession(): WorldState {
  const half = 0.17;
  const v = Math.sqrt(M / 2 / (4 * half));
  const [a, e] = [1.35, 0.4];
  const sun = (id: string, side: number) =>
    pt(id, side * half, 0, { vy: -side * v, mass: M / 2, color: AMBER, radius: 9 });
  return space(
    [
      sun('star1', 1),
      sun('star2', -1),
      pt('planet', 0, 0, { ...onEllipse(a, e, 0, Math.PI), mass: LIGHT, color: SKY, radius: 7 }),
    ],
    { maxTrailLength: 1500 }
  );
}

function wobblingStar(): WorldState {
  const [mStar, mPlanet] = [4, 0.5];
  const separation = 1.9;
  const omega = Math.sqrt((mStar + mPlanet) / separation ** 3);
  const rStar = (separation * mPlanet) / (mStar + mPlanet);
  const rPlanet = separation - rStar;
  return space(
    [
      pt('star', -rStar, 0, { vy: -omega * rStar, mass: mStar, color: AMBER, radius: 13 }),
      pt('planet', rPlanet, 0, { vy: omega * rPlanet, mass: mPlanet, color: PALE, radius: 5 }),
      mark('center', 0, 0, 3),
    ],
    { maxTrailLength: 480 }
  );
}

function gradientSatellite(): WorldState {
  const r = 1.5;
  const half = 0.18;
  const tilt = 30 * DEG;
  // 棒が揺れるあいだの平均の引力とつり合う角速度。点の衛星より少し速い
  const omega = Math.sqrt(M / r ** 3) * GRADIENT_RATE;
  const ball = (id: string, side: number, color: string) =>
    pt(id, r + side * half * Math.cos(tilt), side * half * Math.sin(tilt), {
      mass: LIGHT * 1000,
      color,
      radius: 7,
    });
  const [near, far] = [ball('near', -1, PINK), ball('far', 1, SKY)];
  return space(
    [star({ color: SLATE, radius: 30 }), near, far],
    { frame: rotatingFrame(omega), maxTrailLength: 90, substeps: 24 },
    { rods: [rodBetween(near, far)] }
  );
}
const GRADIENT_RATE = 1.0205;

function tidalDisruption(): WorldState {
  const cluster = (id: string, distance: number, angle: number, color: string): Particle[] => {
    const center = { x: distance * Math.cos(angle), y: distance * Math.sin(angle) };
    const omega = Math.sqrt(M / distance ** 3);
    const spacing = 0.0625;
    const out: Particle[] = [];
    for (let row = -3; row <= 3; row++) {
      for (let col = -3; col <= 3; col++) {
        const x = (col + row / 2) * spacing;
        const y = row * spacing * Math.sin(60 * DEG);
        if (Math.hypot(x, y) > 3.01 * spacing) continue;
        out.push(
          pt(`${id}${out.length}`, center.x + x, center.y + y, {
            vx: -omega * (center.y + y),
            vy: omega * (center.x + x),
            mass: 0.002,
            color,
            radius: 4,
          })
        );
      }
    }
    return out;
  };
  return space([star({ radius: 9 }), ...cluster('near', 0.9, 0, PINK), ...cluster('far', 2, Math.PI, SKY)], {
    particleCollisionsEnabled: true,
    particleRestitution: 0.3,
    maxTrailLength: 0,
    substeps: 32,
  });
}

function lagrangeTriangle(): WorldState {
  // 1 つの星が受ける力は、重心にある質量 m/√3 の星の引力と同じ
  const [m, a, e] = [2, 1.15, 0.4];
  const mu = m / Math.sqrt(3);
  return space(
    [SKY, PINK, AMBER].map((color, i) =>
      pt(`star${i}`, 0, 0, { ...onEllipse(a, e, 90 * DEG + (i * 2 * Math.PI) / 3, Math.PI, mu), mass: m, color, radius: 11 })
    ),
    { maxTrailLength: 520 }
  );
}

function eulerLine(): WorldState {
  const [r, m] = [1.6, 3];
  const v = Math.sqrt((1.25 * m) / r);
  const one = (id: string, x: number, vy: number, color: string) =>
    pt(id, x, 0, { vy, mass: m, color, radius: 11 });
  return space([one('left', -r, -v, SKY), one('middle', 0.0001, 0, AMBER), one('right', r, v, PINK)], {
    maxTrailLength: 500,
    substeps: 40,
  });
}

function clusterCollapse(): WorldState {
  const random = seededRandom(7);
  const particles = Array.from({ length: 90 }, (_, i) => {
    // 円の中に、ほぼ一様に散らす。小さな世界にすると、近づいたときの引力が強くなりすぎない
    const r = 0.4 * Math.sqrt((i + 0.5) / 90);
    const angle = i * 2.39996 + 0.5 * random();
    return pt(`s${i}`, r * Math.cos(angle), r * Math.sin(angle), {
      mass: 1.5e-4,
      color: [SKY, AMBER, PINK][i % 3],
      radius: 4,
    });
  });
  return space(particles, {
    maxTrailLength: 40,
    substeps: 16,
  });
}

function galaxyEncounter(): WorldState {
  const galaxy = (id: string, x: number, y: number, vx: number, vy: number, color: string): Particle[] => {
    const core = pt(id, x, y, { vx, vy, mass: M, color: INKS.ochre, radius: 9 });
    const rings = [
      [0.4, 8],
      [0.6, 12],
      [0.8, 16],
      [1, 20],
    ];
    return [
      core,
      ...rings.flatMap(([r, count], k) =>
        Array.from({ length: count }, (_, i) => {
          const angle = ((i + k / 2) * 2 * Math.PI) / count;
          const v = Math.sqrt(M / r);
          return pt(`${id}_${k}_${i}`, x + r * Math.cos(angle), y + r * Math.sin(angle), {
            vx: vx - v * Math.sin(angle),
            vy: vy + v * Math.cos(angle),
            mass: LIGHT,
            color,
            radius: 3,
          });
        })
      ),
    ];
  };
  return space(
    [
      ...galaxy('left', -2.1, -1.3, 0.9, 0, SKY),
      ...galaxy('right', 2.1, 1.3, -0.9, 0, PINK),
    ],
    { maxTrailLength: 0, substeps: 24 }
  );
}

function fallIntoStar(): WorldState {
  const r = 1.8;
  const v = Math.sqrt(M / r);
  const share = 1 / (4 * Math.SQRT2);
  const angle = 2 * Math.PI * share;
  return space(
    [
      pt('core', 0, 0, { mass: M, isFixed: true, color: SLATE, radius: 3 }),
      mark('goal', r * Math.cos(angle), r * Math.sin(angle), 6),
      orbiter('circling', r, 0, v, { color: SKY, radius: 7 }),
      pt('falling', -r, 0, { mass: LIGHT, color: PINK, radius: 7 }),
    ],
    { ...LANDING, maxTrailLength: 300 },
    {
      bodies: [
        body('surface', { kind: 'circle', radius: 0.12 }, 0, 0, {
          motionType: 'static',
          restitution: 0,
          friction: 1,
          color: AMBER,
        }),
      ],
    }
  );
}
