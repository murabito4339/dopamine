import {
  AMBER,
  body,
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
  seededRandom,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { Particle, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '静電気と電気伝導',
  presets: [
    {
      id: 'stc-disc-edge',
      name: '円板の中の電荷は端へ逃げる',
      description: '円い囲いの中を自由に動ける、同じ符号の 40 個の電荷です。始めは一様に散らばっていますが、互いに反発して外へ動き、落ち着くと 30 個ほどがふちに並びます。導体に与えた電荷が表面に集まるのと同じ理由です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 140 },
      build: discEdge,
    },
    {
      id: 'stc-electroscope',
      name: 'はく検電器のはくの開き',
      description: '3 つの検電器の、2 枚のはくに電荷を与えました。電気量は、左から順に 1・2・3 倍です。電気量が多いほど反発力が強く、重力とつり合うはくの開きが大きくなります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 5 },
      build: electroscope,
    },
    {
      id: 'stc-salt-cleavage',
      name: '食塩の結晶がずれて割れる',
      description: '左の結晶は、正と負のイオンが隣り合って引き合い、形を保ちます。右は、上の 2 段を 1 個分だけ横へずらした並びです (はみ出した端は除いてあります)。境目で同じ符号のイオンが向き合うので、反発して上下に割れます。両側の板は、横へずれて戻るのを防いでいます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120, minWidth: 4.6 },
      build: saltCleavage,
    },
    {
      id: 'stc-polar-molecules',
      name: '向きのある分子の集まり',
      description: '正の端と負の端を持つ 12 個の分子を、ばらばらの向きに置きました。全体では中性の分子どうしでも、正の端と隣の負の端が引き合い、向きを変えながら鎖のようにつながります。水の分子が互いに引き合うしくみの、簡単なモデルです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 140 },
      build: polarMolecules,
    },
    {
      id: 'stc-precipitator',
      name: '電気集じん機',
      description: '煙突の中を、ちりが上へ流れていきます。左向きの電場の中で、負に帯電した青いちりだけが右の極板へ引き寄せられて付きます。帯電していない灰色のちりは、そのまま上へ出ていきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: precipitator,
    },
    {
      id: 'stc-inkjet',
      name: 'インクジェットプリンター',
      description: '一列に飛ぶインクの滴に、1 滴ずつ違う電気量を与えてあります。同じ偏向板の間を通ると、上への曲がりが電気量に比例するので、右の紙に同じ間隔で縦に並んで着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105, minWidth: 5.2 },
      build: inkjet,
    },
    {
      id: 'stc-painting',
      name: '静電塗装の回り込み',
      description: '左から、塗料の粒を平行に吹き付けます。帯電した赤い粒は、反対の電荷を持つ中央の物に引かれて曲がり、裏側にも付きます。帯電していない灰色の粒は、正面に当たるもののほかは、まっすぐ通り過ぎます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115 },
      build: painting,
    },
  ],
});

const POSITIVE = INKS.positive;
const NEGATIVE = INKS.negative;

function discEdge(): WorldState {
  const radius = 1.4;
  const count = 40;
  return world({
    // ひまわりの種の並べ方で、一様に散らす
    particles: Array.from({ length: count }, (_, i) => {
      const r = 0.92 * radius * Math.sqrt((i + 0.5) / count);
      const angle = i * 137.5 * DEG;
      return pt(`q${i}`, r * Math.cos(angle), r * Math.sin(angle), {
        charge: 0.1,
        mass: 0.2,
        color: POSITIVE,
        radius: 6,
      });
    }),
    curves: [
      rampCurve(
        'ring',
        Array.from({ length: 121 }, (_, i) => ({
          x: radius * Math.sin(3 * i * DEG),
          y: radius * Math.cos(3 * i * DEG),
        })),
        0,
        SLATE
      ),
    ],
    settings: { gravityEnabled: false, airDrag: 0.3, substeps: 10, maxTrailLength: 0 },
  });
}

function electroscope(): WorldState {
  const [top, leaf, mass] = [0.4, 0.42, 0.01];
  // 1 倍の電気量で、はくが 10° ずつ開く
  const angle = 10 * DEG;
  const gap = 2 * leaf * Math.sin(angle);
  const unit = Math.sqrt((mass * G0 * Math.tan(angle) * gap ** 2) / 5);
  const scopes = [1, 2, 3].map((n, i) => {
    const x = -1.9 + 1.9 * i;
    const pivot = pin(`pivot${i}`, x, top);
    const leaves = ([-1, 1] as const).map((side) =>
      pt(`leaf${i}${side < 0 ? 'l' : 'r'}`, x + side * leaf * Math.sin(5 * DEG), top - leaf * Math.cos(5 * DEG), {
        mass,
        charge: n * unit,
        color: AMBER,
        radius: 7,
      })
    );
    return {
      particles: [pivot, ...leaves],
      rods: leaves.map((l) => rodBetween(pivot, l)),
      bodies: [
        body(`stem${i}`, { kind: 'rect', width: 0.06, height: 0.7 }, x, top + 0.42, {
          motionType: 'static',
          color: PALE,
        }),
        body(`plate${i}`, { kind: 'rect', width: 0.7, height: 0.08 }, x, top + 0.81, {
          motionType: 'static',
          color: PALE,
        }),
      ],
      // ガラスびん
      walls: [
        wall(`w_l${i}`, x - 0.75, top - 0.85, x - 0.75, top + 0.25, 0, 0),
        wall(`w_r${i}`, x + 0.75, top - 0.85, x + 0.75, top + 0.25, 0, 0),
        wall(`w_b${i}`, x - 0.75, top - 0.85, x + 0.75, top - 0.85, 0, 0),
      ],
    };
  });
  return world({
    particles: scopes.flatMap((s) => s.particles),
    rods: scopes.flatMap((s) => s.rods),
    bodies: scopes.flatMap((s) => s.bodies),
    walls: scopes.flatMap((s) => s.walls),
    settings: { airDrag: 0.015, maxTrailLength: 0 },
  });
}

function saltCleavage(): WorldState {
  const radius = 11;
  const spacing = 2 * radius * PX * 1.02;
  const right = 1.1;
  // 横に少しだけ余裕を持たせた、板までの距離
  const side = 2.6 * spacing + radius * PX;
  const crystal = (key: string, cx: number, isShifted: boolean): Particle[] =>
    Array.from({ length: 4 }, (_, row) => row).flatMap((row) =>
      Array.from({ length: 6 }, (_, column) => {
        // 1 個分ずらすと、上の 2 段の符号が入れ替わる
        const isPositive = (row + column) % 2 === (isShifted && row >= 2 ? 1 : 0);
        return pt(
          `${key}${row}${column}`,
          cx + (column - 2.5) * spacing,
          (row - 1.5) * spacing,
          {
            charge: isPositive ? 0.1 : -0.1,
            mass: 0.1,
            color: isPositive ? POSITIVE : NEGATIVE,
            radius,
          }
        );
      })
    );
  return world({
    particles: [...crystal('a', -1.2, false), ...crystal('b', right, true)],
    walls: [
      wall('w_l', right - side, -1.4, right - side, 1.4, 0, 0),
      wall('w_r', right + side, -1.4, right + side, 1.4, 0, 0),
    ],
    settings: {
      gravityEnabled: false,
      molecularForceEnabled: true,
      molecularEnergy: 0.02,
      airDrag: 0.08,
      maxTrailLength: 0,
    },
  });
}

function polarMolecules(): WorldState {
  const random = seededRandom(5);
  const half = 0.09;
  const molecules = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = [-0.9 + 0.6 * (i % 4), 0.6 - 0.6 * Math.floor(i / 4)];
    const angle = 2 * Math.PI * random();
    return ([1, -1] as const).map((side) =>
      pt(`${side > 0 ? 'p' : 'n'}${i}`, x + side * half * Math.cos(angle), y + side * half * Math.sin(angle), {
        charge: side * 0.15,
        mass: 0.1,
        color: side > 0 ? POSITIVE : NEGATIVE,
        radius: 9,
      })
    );
  });
  return world({
    particles: molecules.flat(),
    springs: molecules.map(([plus, minus]) => springBetween(plus, minus, 200, 0)),
    settings: {
      gravityEnabled: false,
      molecularForceEnabled: true,
      molecularEnergy: 0.02,
      airDrag: 0.12,
      maxTrailLength: 0,
    },
  });
}

function precipitator(): WorldState {
  const [half, bottom, top] = [0.8, -1.2, 1.4];
  const random = seededRandom(3);
  return world({
    particles: Array.from({ length: 28 }, (_, i) => {
      const isCharged = i % 2 === 0;
      return pt(`dust${i}`, -0.6 + (1.2 * ((i * 5) % 28)) / 27, -1.85 + 0.6 * random(), {
        vy: 0.7,
        mass: 0.1,
        charge: isCharged ? -0.01 : 0,
        color: isCharged ? NEGATIVE : INKS.steel,
        radius: 4,
      });
    }),
    fieldRegions: [fieldRegion('field', 0, (bottom + top) / 2, 2 * half, top - bottom, { electricX: -2.6 })],
    walls: [
      wall('w_minus', -half, bottom, -half, top, 0, 3, NEGATIVE),
      wall('w_plus', half, bottom, half, top, 0, 3, POSITIVE),
      wall('w_out', -half, 2.1, half, 2.1, 0, 3),
    ],
    settings: { gravityEnabled: false, coulombEnabled: false, maxTrailLength: 40 },
  });
}

function inkjet(): WorldState {
  const [left, right, half] = [-1.3, 0, 0.6];
  const speed = 2.5;
  const charges = [0, 1, 2, 3, 4, 5, 6];
  return world({
    particles: charges.map((n, i) =>
      pt(`drop${i}`, -1.5 - 0.16 * i, -0.5, { vx: speed, charge: n / 6, color: COLORS[i % 6], radius: 6 })
    ),
    fieldRegions: [fieldRegion('plates', (left + right) / 2, 0, right - left, 2 * half, { electricY: 3.2 })],
    walls: [
      wall('w_minus', left, 0.65, right, 0.65, 0, 3, NEGATIVE),
      wall('w_plus', left, -0.65, right, -0.65, 0, 3, POSITIVE),
      wall('w_paper', 2.2, -1, 2.2, 1.9, 0, 5),
    ],
    settings: { gravityEnabled: false, coulombEnabled: false, maxTrailLength: 200 },
  });
}

function painting(): WorldState {
  const rows = 15;
  const spray = (key: string, x: number, charge: number, color: string) =>
    Array.from({ length: rows }, (_, i) =>
      pt(`${key}${i}`, x, 0.2 * (i - (rows - 1) / 2), { vx: 1.2, mass: 0.02, charge, color, radius: 4 })
    );
  return world({
    bodies: [
      body('target', { kind: 'circle', radius: 0.45 }, 0.3, 0, {
        motionType: 'static',
        charge: -2,
        friction: 1,
        restitution: 0,
        color: SKY,
      }),
    ],
    particles: [...spray('paint', -1.9, 0.003, POSITIVE), ...spray('plain', -2.1, 0, INKS.steel)],
    walls: [wall('w_back', 2.3, -1.6, 2.3, 1.6, 0, 3, PINK)],
    settings: {
      gravityEnabled: false,
      airDrag: 0.004,
      particleRestitution: 0,
      particleFriction: 1,
      maxTrailLength: 200,
    },
  });
}
