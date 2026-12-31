import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  GREEN,
  PALE,
  PINK,
  pt,
  PX,
  rampCurve,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { Slider, Thruster, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '等速・等加速度・落下',
  presets: [
    {
      id: 'kin-odd-ratio',
      name: '坂を下る玉の 1:3:5',
      description: 'なめらかな坂で玉を静かに放します。色の変わり目は上から 0.5 m・2 m・4.5 m の所にあり、玉は 1 秒・2 秒・3 秒にそこを通ります。同じ加速度で速くなるので、1 秒ごとに進む距離 (色の付いた区間の長さ) は 1:3:5 になります。',
      build: oddRatio,
    },
    {
      id: 'kin-slope-angles',
      name: '坂の傾きと加速度',
      description: 'sinθ が 0.1・0.2・0.3 の 3 本のなめらかな坂で、同時に玉を放します。加速度は g sinθ なので、同じ時刻までに進んだ距離は、いつも上から 1:2:3 になっています。',
      build: slopeAngles,
    },
    {
      id: 'kin-heavy-light-fall',
      name: '重い玉と軽い玉の落下',
      description: '質量が 0.1 kg・1 kg・10 kg の玉を、空気のない所で同時に放します。重い玉ほど強く引かれますが、そのぶん動かしにくいので、どれも加速度は 9.8 m/s² で、同時に床へ着きます。',
      build: heavyLightFall,
    },
    {
      id: 'kin-passing-balls',
      name: '投げ上げと自由落下のすれ違い',
      description: '6 m 上から青い玉を落とすと同時に、下からピンクの玉を投げ上げます。初速は左が 6 m/s、右が 9 m/s です。どちらの玉にも同じ重力が働くので、近づく速さは初速のまま変わらず、左は 6÷6 = 1 秒、右は 6÷9 ≒ 0.67 秒ですれ違います。',
      camera: { x: 0, y: 3, pixelsPerMeter: 65 },
      build: passingBalls,
    },
    {
      id: 'kin-balloon-drop',
      name: '上昇する気球から放した玉',
      description: '3 m/s で昇る気球から、1 秒後に玉を切り離します。玉はすぐには落ちず、気球と同じ上向き 3 m/s のまま動き始め、約 0.3 秒のあいだ、さらに 0.46 m 昇ってから落ちます。',
      camera: { x: 0, y: 3.2, pixelsPerMeter: 62 },
      build: balloonDrop,
    },
    {
      id: 'kin-catch-up',
      name: '追いつくのはいつか',
      description: '青い車は 1 m/s の等速で、ピンクの車は止まった所から 0.5 m/s² で、同時に出発します。ピンクは 4 秒後に黄色の印の所で追いつき、そのときの速さは青の 2 倍の 2 m/s です。同じ時間に同じ距離を進んだので、平均の速さが等しくなるためです。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 95, minWidth: 6.4 },
      build: catchUp,
    },
    {
      id: 'kin-circle-chords',
      name: '円の弦を滑る時間はみな同じ',
      description: '円の頂点から、円周の 5 か所へまっすぐな針金を張り、玉を同時に放します。急な弦ほど加速は大きいのですが、そのぶん長いので、5 つの玉は同時 (約 0.78 秒後) に円周へ着きます。途中でも、玉はいつも頂点を通る 1 つの円の上に並びます。',
      build: circleChords,
    },
    {
      id: 'kin-fastest-slope',
      name: 'いちばん速い直線の坂',
      description: '横の長さが同じ 2 m で、傾きが 15°・30°・45°・60° の坂から同時に玉を放します。いちばん早く下へ着くのは 45° の緑の玉です。ゆるい坂は加速が弱く、急な坂は距離が長いので、30° と 60° は同時に着きます。',
      camera: { x: -0.9, y: 0.1, pixelsPerMeter: 110 },
      build: fastestSlope,
    },
    {
      id: 'kin-drag-stop',
      name: '速さに比例する抵抗と止まる距離',
      description: '1 m/s・2 m/s・4 m/s で進む玉に、速さに比例する抵抗が働きます (真上から見た図)。だんだん遅くなりながら進み続けますが、距離は mv₀/k で頭打ちになり、色の付いた線の所を越えません。初速が 2 倍なら、この距離も 2 倍です。',
      build: dragStop,
    },
  ],
});

/** 坂に沿って s 進んだ所の点。玉の半径だけ浮かせる */
const onSlope = (x: number, y: number, angle: number, s: number, lift = 0) => ({
  x: x + s * Math.cos(angle) + lift * Math.sin(angle),
  y: y - s * Math.sin(angle) + lift * Math.cos(angle),
});

/** 質点を、(x, y) から angle の向きへ length だけ動ける針金に通す */
const wire = (id: string, targetId: string, x: number, y: number, angle: number, length: number): Slider => ({
  id,
  targetId,
  x,
  y,
  angle,
  limitEnabled: true,
  minOffset: 0,
  maxOffset: length,
  lockRotation: false,
  restAngle: 0,
});

function oddRatio(): WorldState {
  // g sinθ = 1 m/s² にすると、t 秒で t²/2 (m) 進む
  const tilt = Math.asin(1 / 9.8);
  const top = { x: -2.35, y: 0.6 };
  const r = 10 * PX;
  const marks = [0, 0.5, 2, 4.5];
  const colors = [PINK, GREEN, AMBER];
  const start = onSlope(top.x, top.y, tilt, 0, r);
  const back = onSlope(top.x, top.y, tilt, -0.2);
  const end = onSlope(top.x, top.y, tilt, 4.7);
  return world({
    particles: [pt('ball', start.x, start.y)],
    walls: [
      wall('before', back.x, back.y, top.x, top.y, 0, 0),
      ...colors.map((color, i) => {
        const a = onSlope(top.x, top.y, tilt, marks[i]);
        const b = onSlope(top.x, top.y, tilt, marks[i + 1]);
        return wall(`part${i}`, a.x, a.y, b.x, b.y, 0, 0, color);
      }),
      ...marks.map((s, i) => {
        const a = onSlope(top.x, top.y, tilt, s, -0.02);
        const b = onSlope(top.x, top.y, tilt, s, -0.22);
        return wall(`mark${i}`, a.x, a.y, b.x, b.y, 0, 0);
      }),
      (() => {
        const a = onSlope(top.x, top.y, tilt, 4.5);
        return wall('after', a.x, a.y, end.x, end.y, 0, 0);
      })(),
      wall('stop', end.x, end.y, end.x, end.y + 0.4, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function slopeAngles(): WorldState {
  const length = 4.2;
  const r = 10 * PX;
  const tops = [1.9, 0.9, -0.5];
  const x = -2.1;
  return world({
    particles: tops.map((y, i) => {
      const p = onSlope(x, y, Math.asin(0.1 * (i + 1)), 0.1, r);
      return pt(`ball${i}`, p.x, p.y, { color: COLORS[i] });
    }),
    walls: tops.flatMap((y, i) => {
      const end = onSlope(x, y, Math.asin(0.1 * (i + 1)), length);
      return [
        wall(`slope${i}`, x, y, end.x, end.y, 0, 0),
        wall(`stop${i}`, end.x, end.y, end.x, end.y + 0.4, 0, 0),
      ];
    }),
    settings: { maxTrailLength: 0 },
  });
}

function heavyLightFall(): WorldState {
  const floor = -1.8;
  return world({
    particles: [0.1, 1, 10].map((mass, i) => {
      const radius = 6 + i * 7;
      // 玉の下の端をそろえる
      return pt(`ball${i}`, (i - 1) * 1.1, floor + 4 + radius * PX, { mass, radius, color: COLORS[i] });
    }),
    walls: [wall('floor', -2.2, floor, 2.2, floor, 0.5, 0)],
    settings: { maxTrailLength: 60 },
  });
}

function passingBalls(): WorldState {
  const gap = 6;
  const pair = (id: string, x: number, v: number) => [
    pt(`${id}_drop`, x - 0.16, gap, { color: SKY }),
    pt(`${id}_throw`, x + 0.16, 0, { vy: v, color: PINK }),
  ];
  return world({
    particles: [...pair('left', -1.6, 6), ...pair('right', 1.6, 9)],
    walls: [wall('floor', -3.2, -0.1, 3.2, -0.1, 0, 1)],
    settings: { maxTrailLength: 200 },
  });
}

function balloonDrop(): WorldState {
  const speed = 3;
  return world({
    particles: [pt('ball', 0, 0, { vy: speed, color: PINK })],
    bodies: [
      body('balloon', { kind: 'circle', radius: 0.5 }, 0, 1.1, {
        motionType: 'kinematic',
        vy: speed,
        kinematic: { vx: 0, vy: speed, omega: 0, ampX: 0, ampY: 0, freq: 1 },
      }),
    ],
    ropes: [{ id: 'string', aId: 'balloon', aLocal: { x: 0, y: -0.5 }, bId: 'ball', length: 0.6 }],
    walls: [wall('floor', -3, -0.5, 3, -0.5, 0, 1)],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'string' },
      },
    ],
    settings: { maxTrailLength: 200 },
  });
}

function catchUp(): WorldState {
  const [v, a] = [1, 0.5];
  const start = -2.7;
  const lanes = [0.7, -0.5];
  const car = { kind: 'rect', width: 0.4, height: 0.2 } as const;
  const engine: Thruster = {
    id: 'engine',
    targetKind: 'body',
    targetId: 'accel',
    localOffset: CENTER,
    localAngle: 0,
    mode: 'constant',
    force: a,
    oscAmplitude: 0,
    oscFreq: 1,
    manualActive: false,
  };
  const meet = start + (2 * v * v) / a;
  return world({
    bodies: [
      body('steady', car, start, lanes[0] + 0.1, { vx: v, friction: 0, restitution: 0, color: SKY }),
      body('accel', car, start, lanes[1] + 0.1, { friction: 0, restitution: 0, color: PINK }),
    ],
    thrusters: [engine],
    walls: lanes.flatMap((y, i) => [
      wall(`lane${i}`, -3.1, y, 3, y, 0, 0),
      wall(`stop${i}`, 3, y, 3, y + 0.35, 0, 0),
      wall(`start${i}`, start, y - 0.03, start, y - 0.25, 0, 0),
      wall(`meet${i}`, meet, y - 0.03, meet, y - 0.25, 0, 0, AMBER),
    ]),
    settings: { maxTrailLength: 0 },
  });
}

function circleChords(): WorldState {
  const R = 1.7;
  const cy = 0.2;
  const r = 9 * PX;
  const top = { x: 0, y: cy + R };
  const angles = [-155, -122, -90, -65, -35].map((deg) => deg * DEG);
  const circle = Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * 2 * Math.PI;
    return { x: (R + r + 0.01) * Math.cos(a), y: cy + (R + r + 0.01) * Math.sin(a) };
  });
  return world({
    particles: angles.map((_, i) => pt(`ball${i}`, top.x, top.y, { color: COLORS[i], radius: 9 })),
    sliders: angles.map((angle, i) =>
      wire(`chord${i}`, `ball${i}`, top.x, top.y, angle, -2 * R * Math.sin(angle))
    ),
    curves: [rampCurve('circle', circle, 0, SLATE)],
    settings: { maxTrailLength: 0 },
  });
}

function fastestSlope(): WorldState {
  const width = 2;
  const end = { x: 0.2, y: -1.7 };
  const colors = [PALE, SKY, GREEN, PINK];
  const slopes = [15, 30, 45, 60].map((deg) => deg * DEG);
  return world({
    particles: slopes.map((a, i) =>
      pt(`ball${i}`, end.x - width, end.y + width * Math.tan(a), { color: colors[i] })
    ),
    sliders: slopes.map((a, i) =>
      wire(`slope${i}`, `ball${i}`, end.x - width, end.y + width * Math.tan(a), -a, width / Math.cos(a))
    ),
    settings: { maxTrailLength: 0 },
  });
}

function dragStop(): WorldState {
  const start = -2.1;
  const speeds = [1, 2, 4];
  const rows = [1.3, 0.3, -0.7];
  const r = 10 * PX;
  return world({
    particles: speeds.map((v, i) => pt(`ball${i}`, start, rows[i], { vx: v, color: COLORS[i] })),
    walls: speeds.flatMap((v, i) => [
      // 玉の右の端が届く限界
      wall(`limit${i}`, start + v + r + 0.02, rows[i] - 0.25, start + v + r + 0.02, rows[i] + 0.25, 0, 0, COLORS[i]),
      wall(`start${i}`, start - r - 0.02, rows[i] - 0.25, start - r - 0.02, rows[i] + 0.25, 0, 0),
    ]),
    settings: { gravityEnabled: false, airDrag: 1, maxTrailLength: 220 },
  });
}
