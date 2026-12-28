import {
  AMBER,
  barOn,
  body,
  CENTER,
  circuit,
  createLoop,
  definePresets,
  DEG,
  fieldRegion,
  INKS,
  NO_GRAVITY,
  PALE,
  part,
  pin,
  PINK,
  pt,
  pulleyPath,
  SKY,
  wall,
  wires,
  world,
} from '../presetKit';
import type { Circuit, Conductor, Slider, WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: '電磁誘導',
  presets: [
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
      id: 'bar-battery-then-brake',
      name: '電池で走らせ、抵抗で止める導体棒',
      description:
        '上から見た図です。始めは電池の電流が棒を右へ押し、速さは E / (Bℓ) = 0.5 m/s に近づきます。4 秒で抵抗に切り替えると、棒が発電機になって電流が逆向きに流れ、ブレーキがかかります。',
      camera: { x: -0.5, y: 0.3, pixelsPerMeter: 76 },
      build: () =>
        world({
          particles: [pt('bar', -0.6, 0.2, { mass: 4, radius: 8, color: SKY })],
          circuitParts: [
            part('E1', 'battery', [-2.6, -0.4], [-2.6, 0.4], { voltage: 1.2, resistance: 1 }),
            part('S1', 'switch', [-2.6, 0.4], [-2.6, 1.2]),
            part('R1', 'resistor', [-1.6, -0.4], [-1.6, 0.4], { resistance: 1 }),
            part('S2', 'switch', [-1.6, 0.4], [-1.6, 1.2], { closed: false }),
            ...wires('w', [-2.6, 1.2], [-1.6, 1.2], [-1.2, 1.2], [-1.2, 0.8]),
            ...wires('v', [-2.6, -0.4], [-1.6, -0.4], [-1.2, -0.4]),
            part('K1', 'conductor', [-1.2, 0.8], [-1.2, -0.4], {
              conductor: barOn('bar', 1.2, Math.PI),
            }),
          ],
          events: [
            {
              id: 'off',
              trigger: { kind: 'time', time: 4 },
              action: { kind: 'switch', circuitId: 'S1', closed: false },
            },
            {
              id: 'on',
              trigger: { kind: 'time', time: 4 },
              action: { kind: 'switch', circuitId: 'S2', closed: true },
            },
          ],
          settings: { ...NO_GRAVITY, magneticField: -2 },
        }),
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
    {
      id: 'loop-through-field',
      name: '磁場を横切るコイル',
      description: 'ほぼ一定の速さで往復する重いコイルです。電流が流れるのは、磁場に入るときと出るときだけです。中を貫く磁場の量が変わらない間は流れません。入るときと出るときでは、向きが逆になります。',
      camera: { x: 0, y: -0.35, pixelsPerMeter: 125 },
      build: loopThroughField,
    },
    {
      id: 'loops-falling',
      name: '磁場に落ちるコイル (ブレーキ)',
      description: '左の回路は閉じ、右はスイッチが開いています。磁場に入ると左だけに電流が流れ、上向きの力を受けて急に遅くなります。全体が磁場に入ると電流が止まり、また加速します。',
      camera: { x: 0, y: 0.35, pixelsPerMeter: 105 },
      build: loopsFalling,
    },
    {
      id: 'generator',
      name: '交流発電機 (回るコイル)',
      description: '磁石のN極(赤)とS極(青)の間で回るコイルを、軸の方向から見た図です。導線が磁場を真横に切るときに電圧が最大、磁場に沿って動くときに0になり、電流の向きが半回転ごとに入れ替わります。',
      camera: { x: 0, y: -0.3, pixelsPerMeter: 130 },
      build: generator,
    },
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
  ],
});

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

function loopThroughField(): WorldState {
  const [width, height] = [0.7, 0.6];
  return world({
    bodies: [
      body('loop', { kind: 'rect', width, height }, -1.9, 0.5, {
        // 重くして、電流が受ける力で遅くならないようにする
        mass: 5000,
        vx: 0.5,
        friction: 0,
      }),
    ],
    walls: [wall('w_left', -2.5, -0.5, -2.5, 1.5, 1, 0), wall('w_right', 2.5, -0.5, 2.5, 1.5, 1, 0)],
    circuits: [circuit('coil', 0, -1.4, createLoop('loop', width, height))],
    fieldRegions: [fieldRegion('magnet', 0, 0.5, 1.6, 1.6, { magnetic: 4 })],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function loopsFalling(): WorldState {
  const [width, height] = [0.7, 0.6];
  const xs = [-1.1, 1.1];
  return world({
    bodies: xs.map((x, i) =>
      body(`loop${i}`, { kind: 'rect', width, height }, x, 1.1, {
        mass: 0.3,
        color: i === 0 ? SKY : PINK,
        restitution: 0,
      })
    ),
    walls: [wall('w_floor', -2.2, -1.9, 2.2, -1.9, 0, 0.5)],
    circuits: xs.map((x, i) =>
      circuit(`c${i}`, x, 2.4, createLoop(`loop${i}`, width, height), { closed: i === 0 })
    ),
    fieldRegions: [fieldRegion('magnet', 0, -0.75, 4.4, 1.7, { magnetic: 3 })],
    settings: { maxTrailLength: 0 },
  });
}

/** 左から右へ向かう磁場の中で、2 本の導線が軸のまわりを回る */
function generator(): WorldState {
  const radius = 0.6;
  // 紙面に垂直な 2 本の導線。片方で手前に流れた電流は、もう片方で奥へ戻る
  const side = (sign: 1 | -1): Conductor => ({
    targetId: 'coil',
    targetLocal: { x: sign * radius * 0.85, y: 0 },
    angle: sign * 90 * DEG,
    shape: { kind: 'wire', length: 4, outward: sign === 1 },
    field: 0.5,
  });
  const pole = (id: string, x: number, color: string) =>
    body(id, { kind: 'rect', width: 0.7, height: 1.1 }, x, 0.4, { motionType: 'static', color });
  return world({
    bodies: [
      pole('north', -1.3, INKS.positive),
      pole('south', 1.3, INKS.negative),
      body('coil', { kind: 'circle', radius }, 0, 0.4, {
        motionType: 'kinematic',
        color: PALE,
        kinematic: { vx: 0, vy: 0, omega: Math.PI, ampX: 0, ampY: 0, freq: 1 },
      }),
    ],
    circuits: [circuit('load', 0, -1.4, [side(1), side(-1)], { resistance: 5 })],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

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
