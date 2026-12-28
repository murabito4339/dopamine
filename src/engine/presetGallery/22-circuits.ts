import {
  AMBER,
  barOn,
  body,
  CENTER,
  circuit,
  definePresets,
  DEG,
  PALE,
  pin,
  PINK,
  pt,
  pulleyPath,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { Circuit, Slider, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '回路',
  presets: [
    {
      id: 'kibble-moving',
      name: 'キッブルバランス 1 (コイルを一定の速さで動かす)',
      description: '磁場の中のコイルを、秒速3cmで下ろします。スイッチは開いているので電流は流れず、速さ v に比例した起電力 V₁ = Bℓv だけが読めます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 120 },
      build: () => kibbleBalance('moving'),
    },
    {
      id: 'kibble-weighing',
      name: 'キッブルバランス 2 (電流で重さを支える)',
      description: '同じ装置の皿に、0.2kgのおもりを2つ載せました。皿が下がると電流が増え、電磁力 BℓI が重さとつり合って止まります。1の起電力と組み合わせると、Bℓを知らなくても質量が求まります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 120 },
      build: () => kibbleBalance('weighing'),
    },
    {
      id: 'falling-bars',
      name: '磁場の中を落ちる導体棒',
      description: '落ちる棒に誘導電流が流れ、ブレーキがかかります。やがて重力とつり合って一定の速さになり、抵抗が2倍の右の棒は、2倍の速さで落ちます。',
      build: () => fallingBars([{ resistance: 1 }, { resistance: 2 }]),
    },
    {
      id: 'two-bars',
      name: '2本の導体棒 (離れていても押し合う)',
      description: 'レールを上から見た図です。青い棒だけを走らせると、誘導電流が青を遅く、赤紫を速くし、同じ速さにそろいます。運動量は変わらず、運動エネルギーの半分が熱になります。',
      build: twoBarsOnRails,
    },
    {
      id: 'bar-capacitor',
      name: '導体棒とコンデンサー',
      description: '左は抵抗、右はコンデンサーにつないだ棒です。左はすぐ一定の速さになりますが、右は電気をため続けるので、重力の10分の1の加速度でどんどん速くなります。',
      build: () =>
        fallingBars([{ resistance: 1 }, { resistance: 0.2, capacitance: 0.225 }]),
    },
    {
      id: 'bar-inductor',
      name: '導体棒とコイル (落ちた棒が戻ってくる)',
      description: '抵抗のない回路のコイルにつなぐと、落ちた棒は止まって引き返し、ばねにつるしたように往復します。インダクタンスが2倍の右は、振れ幅も2倍です。',
      build: () =>
        fallingBars([
          { resistance: 0, inductance: 1 },
          { resistance: 0, inductance: 2 },
        ]),
    },
  ],
});

/** 滑車の一方にコイルを巻いた皿、もう一方につり合うおもりを下げた、重さをはかる装置 */
function kibbleBalance(mode: 'moving' | 'weighing'): WorldState {
  const wheel = 0.6;
  const isMoving = mode === 'moving';
  const y = isMoving ? 0.7 : 0;
  const pan = body('pan', { kind: 'rect', width: 0.8, height: 0.12 }, -wheel, y, {
    color: AMBER,
    restitution: 0,
    ...(isMoving && {
      motionType: 'kinematic',
      kinematic: { vx: 0, vy: -0.03, omega: 0, ampX: 0, ampY: 0, freq: 1 },
    }),
  });
  const counter = body('counter', { kind: 'rect', width: 0.3, height: 0.3 }, wheel, -y, {
    color: PALE,
  });
  // 糸の左右に同じ重さを載せて、皿を傾けない
  const loads = [-0.22, 0.22].map((dx, i) =>
    body(`load${i}`, { kind: 'rect', width: 0.18, height: 0.18 }, -wheel + dx, y + 0.15, {
      mass: 0.2,
      color: PINK,
      restitution: 0,
    })
  );
  const axle = pin('axle', 0, 1.7);
  const upright = (id: string, x: number): Slider => ({
    id: `s_${id}`,
    targetId: id,
    targetLocal: CENTER,
    x,
    y: 0,
    angle: 90 * DEG,
    limitEnabled: false,
    minOffset: -1,
    maxOffset: 1,
    lockRotation: true,
    restAngle: 0,
  });
  return world({
    particles: [axle],
    bodies: isMoving ? [pan, counter] : [pan, counter, ...loads],
    sliders: isMoving
      ? [upright('counter', wheel)]
      : [upright('pan', -wheel), upright('counter', wheel)],
    pulleys: [
      {
        id: 'string',
        aId: 'pan',
        aLocal: CENTER,
        pulleyId: 'axle',
        bId: 'counter',
        bLocal: CENTER,
        radius: wheel,
        length: pulleyPath(pan, counter, axle, wheel)!.length,
      },
    ],
    circuits: [
      circuit(
        'coil',
        -wheel,
        -1.75,
        [
          {
            targetId: 'pan',
            targetLocal: CENTER,
            angle: 90 * DEG,
            shape: { kind: 'coil', turns: 50, radius: 0.1 },
            field: 0.2,
          },
        ],
        isMoving
          ? { closed: false, resistance: 2 }
          : { resistance: 2, source: { kind: 'position', maxVoltage: 3, k: 2, origin: 0 } }
      ),
    ],
    settings: { maxTrailLength: 0 },
  });
}

/** 縦のレールに沿って落ちる導体棒を 2 本並べ、つなぐ回路だけを変える */
function fallingBars(circuits: [Partial<Circuit>, Partial<Circuit>]): WorldState {
  const length = 0.8;
  const top = 1.8;
  const bottom = -0.6;
  const xs = [-1, 1];
  return world({
    particles: xs.map((x, i) =>
      pt(`bar${i}`, x, top, { mass: 0.1, radius: 6, color: i === 0 ? SKY : PINK })
    ),
    walls: xs.map((x, i) => wall(`w_stop${i}`, x - length / 2, bottom, x + length / 2, bottom, 0)),
    circuits: xs.map((x, i) =>
      circuit(`c${i}`, x, bottom - 0.65, [barOn(`bar${i}`, length, 90 * DEG)], circuits[i])
    ),
    settings: { magneticField: 2.5, maxTrailLength: 0 },
  });
}

function twoBarsOnRails(): WorldState {
  const end = 2.2;
  return world({
    particles: [
      pt('chaser', -end, 0.4, { vx: 1, mass: 0.5, radius: 7, color: SKY }),
      pt('target', -0.8, 0.4, { mass: 0.5, radius: 7, color: PINK }),
    ],
    walls: [wall('w_end', end, -0.2, end, 1, 0)],
    circuits: [
      // 棒→向かいの棒と一周するので、2 本目では正の電流の向きが逆になる
      circuit('rails', 0, -1, [barOn('chaser', 1, 0), barOn('target', 1, 180 * DEG)], {
        resistance: 4,
      }),
    ],
    settings: {
      gravityEnabled: false,
      magneticField: 1,
      maxTrailLength: 0,
      particleCollisionsEnabled: true,
      particleRestitution: 0,
    },
  });
}
