import { snapToGrid, type PartOf } from '../networks';
import {
  AMBER,
  body,
  CENTER,
  circuit,
  COLORS,
  definePresets,
  DEG,
  fieldRegion,
  INKS,
  PALE,
  part,
  pin,
  PINK,
  pt,
  rodBetween,
  seededRandom,
  SKY,
  SLATE,
  springBetween,
  wall,
  wires,
  world,
} from '../presetKit';
import type { CircuitPart, Conductor, PartKind, RigidBody, Slider, WorldEvent, WorldState } from '../types';
type Point = [x: number, y: number];
type Element = (from: Point, to: Point) => CircuitPart;

/** 列や行に並べる部品。電源は、列では上、行では左が正極になる */
const el =
  <K extends PartKind>(id: string, kind: K, values: Partial<PartOf<K>> = {}): Element =>
  (from, to) =>
    kind === 'battery' || kind === 'ac' ? part(id, kind, to, from, values) : part(id, kind, from, to, values);

const line = (from: Point, to: Point, elements: Element[]): CircuitPart[] => {
  // 端は 0.2 m の方眼にそろえる
  const at = (i: number): Point => {
    const { x, y } = snapToGrid({
      x: from[0] + ((to[0] - from[0]) * i) / elements.length,
      y: from[1] + ((to[1] - from[1]) * i) / elements.length,
    });
    return [x, y];
  };
  return elements.map((make, i) => make(at(i), at(i + 1)));
};
/** 上から下へ並べる */
const column = (x: number, top: number, bottom: number, ...elements: Element[]) =>
  line([x, top], [x, bottom], elements);
/** 左から右へ並べる */
const row = (y: number, left: number, right: number, ...elements: Element[]) =>
  line([left, y], [right, y], elements);

const switchAt = (time: number, circuitId: string, closed: boolean): WorldEvent => ({
  id: `${circuitId}_${closed ? 'on' : 'off'}_${time}`,
  trigger: { kind: 'time', time },
  action: { kind: 'switch', circuitId, closed },
});

/** 回路だけの世界 */
const network = (circuitParts: CircuitPart[], events: WorldEvent[] = []): WorldState =>
  world({ circuitParts, events, settings: { gravityEnabled: false } });
/** 横 4 m ほどの回路と、その右の値までが入る視点 */
const CAMERA = { x: 0.3, y: 0.2, pixelsPerMeter: 80, minWidth: 6.6 };

export default definePresets({
  field: '電磁気学',
  category: '身近な機器',
  presets: [
    {
      id: 'dev-speaker',
      name: 'スピーカー',
      description:
        '磁場の中のコイルに交流をつないで、ばねで支えた振動板を揺らします。電圧の最大値はどれも 2 V で、周波数は左から 0.5・1・2 Hz です。振動板とばねの振動数 1 Hz に合う中央が最も大きく揺れ、速すぎる右はほとんど動きません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 90, minWidth: 6 },
      build: speakers,
    },
    {
      id: 'dev-mic-to-speaker',
      name: 'マイクで受けてスピーカーで鳴らす',
      description:
        '左の板は、音で揺さぶられるマイクの振動板です。磁場の中で動くコイルに起電力が生じ、電池のない回路に電流が流れます。その電流が、つながった右のコイルを押すので、離れた右の板も、同じ 1 Hz で半分ほどの幅で揺れます。同じつくりの装置が、発電機にもモーターにもなります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 105, minWidth: 4 },
      build: microphone,
    },
    {
      id: 'dev-pickup',
      name: 'エレキギターのピックアップ',
      description:
        '弾いた弦の揺れを、コイルの起電力として取り出します。回路を選ぶと、少しずつ弱まる波の形が見えます。起電力は弦の速さに比例するので、まん中を通る瞬間に最大、端で折り返す瞬間に 0 です。右の弦は質量が 1/4 で、振動数が 2 倍です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100, minWidth: 5.4 },
      build: guitarPickup,
    },
    {
      id: 'dev-seismometer',
      name: '地震計の電磁ブレーキ',
      description:
        '天井ごと地面が揺れ、ばねでつるしたおもりは、始めに引き下げてあります。左はスイッチが開いていて、おもり自身のゆっくりした揺れがいつまでも残ります。右はコイルに電流が流れてブレーキがかかり、自分の揺れはすぐおさまって、地面の揺れだけに応じるようになります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 100, minWidth: 4.6 },
      build: seismometers,
    },
    {
      id: 'dev-induction-cooker',
      name: '電磁調理器',
      description:
        '電磁調理器を変圧器とみた回路です。鍋の底は、1 巻きで抵抗がとても小さい 2 次側のコイル L2 にあたります。電圧は 1/20 の 0.5 V に下がりますが、電流は 20 倍の約 50 A になり、鍋そのものが熱を出します。R1 を選ぶと、消費電力が見られます。',
      camera: CAMERA,
      build: () =>
        network([
          ...column(-2.4, 1.2, -1, el('G1', 'ac', { amplitude: 10, frequency: 1 })),
          ...row(1.2, -2.4, -0.6, el('A1', 'ammeter')),
          ...column(-0.6, 1.2, -1, el('L1', 'inductor', { inductance: 4, partnerId: 'L2', coupling: 1 })),
          ...column(0.2, 1.2, -1, el('L2', 'inductor', { inductance: 0.01 })),
          ...row(1.2, 0.2, 2, el('A2', 'ammeter')),
          ...column(2, 1.2, -1, el('R1', 'resistor', { resistance: 0.01 })),
          ...wires('v', [-2.4, -1], [-0.6, -1]),
          ...wires('u', [0.2, -1], [2, -1]),
        ]),
    },
    {
      id: 'dev-wireless-charging',
      name: 'ワイヤレス充電',
      description:
        '離れた 2 つのコイルは、磁束の 2 割しか共有していません。上はコイルだけで、電球はつきません。下は両方にコンデンサーを入れて、電源の 1 Hz で共振させました。コイルの起電力をコンデンサーが打ち消すので大きな電流が流れ、結び付きが弱くても電球が光ります。',
      camera: { ...CAMERA, pixelsPerMeter: 76, minWidth: 6.8 },
      build: wirelessCharging,
    },
    {
      id: 'dev-ac-adapter',
      name: 'AC アダプター',
      description:
        '変圧器で電圧を 20 V から 5 V に下げ、4 つのダイオードで向きをそろえ、コンデンサーで谷を埋めます。V1 は、交流が 0 V を横切るときも 4 V より下がらず、ほぼ一定の直流になります。L2 と R1 のグラフを比べてください。',
      camera: { x: 0.8, y: 0.1, pixelsPerMeter: 68, minWidth: 9.2 },
      build: acAdapter,
    },
    {
      id: 'dev-radio-detector',
      name: 'ラジオの検波',
      description:
        '周波数の近い 3 つの交流を足すと、10 Hz の速い波の振れ幅が、0.3 Hz の「音」に合わせて変わる電波になります。V1 が電波、V2 がダイオードとコンデンサーを通したあとの電圧です。V2 は速い波をならして、振れ幅の変化だけをなぞります。',
      camera: CAMERA,
      build: () =>
        network([
          ...column(-2.4, 1.6, -1.2, el('G1', 'ac', { amplitude: 3, frequency: 10 }), el('G2', 'ac', { amplitude: 1, frequency: 10.3 }), el('G3', 'ac', { amplitude: 1, frequency: 9.7 })),
          ...column(-1, 1.6, -1.2, el('V1', 'voltmeter')),
          ...wires('w', [-2.4, 1.6], [-1, 1.6]),
          ...row(1.6, -1, 0.4, el('D1', 'diode')),
          ...column(0.4, 1.6, -1.2, el('C1', 'capacitor', { capacitance: 0.4 })),
          ...column(1.4, 1.6, -1.2, el('R1', 'resistor', { resistance: 1 })),
          ...column(2.4, 1.6, -1.2, el('V2', 'voltmeter')),
          ...wires('u', [0.4, 1.6], [2.4, 1.6]),
          ...wires('v', [-2.4, -1.2], [2.4, -1.2]),
        ]),
    },
    {
      id: 'dev-dynamo',
      name: '自転車のダイナモの明るさ',
      description:
        '同じ発電機を、左から 1 : 3 : 9 の速さで回します。起電力は速さに比例して 9 倍になりますが、電流の最大値は 0.9 A、1.7 A、2 A と頭打ちになります。速く回すほど周波数も上がり、コイルの自己誘導が電流を妨げるためです。坂を下っても、電球が切れません。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 88, minWidth: 6.4 },
      build: dynamos,
    },
    {
      id: 'dev-microwave',
      name: '電子レンジで回る水分子',
      description:
        '正（赤）と負（青）の電荷を棒でつないだ、水分子の模型です。電場の向きが 1 秒に 1.5 回入れ替わるたびに、分子は向きをそろえようとして回り、まわりの分子にぶつかります。始めは止まっていた分子が、数秒で激しく動き回るようになります。食品の温度が上がるのは、この動きが大きくなるためです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: microwaveOven,
    },
    {
      id: 'dev-ic-card',
      name: 'IC カードの電源',
      description:
        '左は読み取り機、右は電池のないカードです。2 秒でカードをかざす（スイッチを閉じる）と、読み取り機の磁場の変化がカードのコイルに電圧を起こします。ダイオードで向きをそろえて C1 に少しずつため、V1 は 5 秒ほどで 4 V を超えます。この電圧で、カードの回路を動かします。',
      camera: { x: 0.6, y: 0.2, pixelsPerMeter: 72, minWidth: 8.6 },
      build: () =>
        network(
          [
            ...column(-3, 1.4, -1, el('G1', 'ac', { amplitude: 5, frequency: 2 })),
            ...column(-1.4, 1.4, -1, el('L1', 'inductor', { inductance: 1, partnerId: 'L2', coupling: 0.3 })),
            ...column(-0.8, 1.4, -1, el('L2', 'inductor', { inductance: 25 })),
            ...row(1.4, -0.8, 1, el('S1', 'switch', { closed: false }), el('D1', 'diode')),
            ...column(1, 1.4, -1, el('C1', 'capacitor', { capacitance: 0.01 })),
            ...column(2.2, 1.4, -1, el('R1', 'resistor', { resistance: 2000 })),
            ...column(3.6, 1.4, -1, el('V1', 'voltmeter')),
            ...row(-1, 1, 3.6, el('w1', 'wire')),
            ...wires('w', [-3, 1.4], [-1.4, 1.4]),
            ...wires('v', [-3, -1], [-1.4, -1]),
            ...wires('u', [1, 1.4], [3.6, 1.4]),
            ...wires('t', [-0.8, -1], [1, -1]),
          ],
          [switchAt(2, 'S1', true)]
        ),
    },
    {
      id: 'dev-aed',
      name: 'AED の放電波形',
      description:
        '200 V で充電したコンデンサーを、1 秒で体に見立てた 50 Ω の抵抗へ放電します（実物は数百倍速く終わります）。上はコイルがなく、A1 は一瞬で 4 A に跳ね上がります。下はコイルを通すので、A2 はなめらかに立ち上がり、最大値も低い山形になります。',
      camera: CAMERA,
      build: () =>
        network(
          [1, 2].flatMap((n) => {
            const top = 1.8 - (n - 1) * 2.2;
            const bottom = top - 1.4;
            return [
              ...column(-2, top, bottom, el(`C${n}`, 'capacitor', { capacitance: 0.02, charge: 4 })),
              ...row(top, -2, 0.8, el(`S${n}`, 'switch', { closed: false }), n === 1 ? el('w1', 'wire') : el('L1', 'inductor', { inductance: 20 })),
              ...row(top, 0.8, 2, el(`A${n}`, 'ammeter')),
              ...column(2, top, bottom, el(`R${n}`, 'resistor', { resistance: 50 })),
              ...wires(`v${n}`, [-2, bottom], [2, bottom]),
            ];
          }),
          [switchAt(1, 'S1', true), switchAt(1, 'S2', true)]
        ),
    },
    {
      id: 'dev-maglev-control',
      name: '磁気浮上の位置の制御',
      description:
        'コイルを付けた台が、磁場から受ける力だけで浮いています。台が下がると電圧を上げ、上がると下げる制御をしているので、決まった高さに戻って止まります。4 秒でおもりが落ちてくると、台は少しだけ沈み、電流 I が増えて、増えた重さを支えます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 120 },
      build: maglev,
    },
  ],
});

/** 縦にだけ動けるようにする案内 */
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

/** 物体に巻いたコイル。電流が正のとき、上向きの力を受ける。side を −1 にすると下向き */
const coilOn = (targetId: string, coupling: number, side: 1 | -1 = 1): Conductor => ({
  targetId,
  targetLocal: CENTER,
  angle: side * 90 * DEG,
  shape: { kind: 'coil', turns: 20, radius: 0.05 },
  field: coupling / (2 * Math.PI),
});

/** 質点に付けるコイル。剛体と違って、取り付ける点は書かない */
const coilOnString = (targetId: string): Conductor => ({
  targetId,
  angle: 90 * DEG,
  shape: { kind: 'coil', turns: 20, radius: 0.05 },
  field: 0.4 / (2 * Math.PI),
});

/** 下のばねで支えた振動板。damping は、空気を押す抵抗の代わり */
function diaphragm(id: string, x: number, y: number, frequency: number, damping: number, color: string) {
  const mass = 0.2;
  const plate = body(id, { kind: 'rect', width: 0.8, height: 0.12 }, x, y, { mass, color, friction: 0 });
  const foot = pin(`${id}_foot`, x, y - 0.9);
  return {
    plate,
    foot,
    slider: upright(id, x),
    spring: {
      id: `${id}_spring`,
      aId: foot.id,
      bId: id,
      bLocal: { x: 0, y: -0.06 },
      k: mass * (2 * Math.PI * frequency) ** 2,
      damping,
      restLength: 0.84,
    },
  };
}

function speakers(): WorldState {
  const units = [0.5, 1, 2].map((frequency, i) => {
    const x = (i - 1) * 2;
    return { ...diaphragm(`cone${i}`, x, 0.9, 1, 0.1, COLORS[i]), x, frequency };
  });
  return world({
    bodies: units.map((u) => u.plate),
    particles: units.map((u) => u.foot),
    springs: units.map((u) => u.spring),
    sliders: units.map((u) => u.slider),
    circuits: units.map((u, i) =>
      circuit(`c${i}`, u.x, -1, [coilOn(u.plate.id, 1.26)], {
        resistance: 8,
        source: { kind: 'ac', amplitude: 2, frequency: u.frequency },
      })
    ),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function microphone(): WorldState {
  const speaker = diaphragm('speaker', 1.1, 0.8, 1, 0.25, PINK);
  return world({
    bodies: [
      body('mic', { kind: 'rect', width: 0.8, height: 0.12 }, -1.1, 0.8, {
        motionType: 'kinematic',
        color: SKY,
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0.2, freq: 1 },
      }),
      speaker.plate,
    ],
    particles: [speaker.foot],
    springs: [speaker.spring],
    sliders: [speaker.slider],
    circuits: [circuit('line', 0, -1, [coilOn('mic', 1), coilOn('speaker', 1)], { resistance: 4 })],
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function guitarPickup(): WorldState {
  const y = 0.8;
  const strings = [0.4, 0.1].map((mass, i) => {
    const x = i === 0 ? -1.3 : 1.3;
    const [left, right] = [pin(`nut${i}`, x - 1, y), pin(`bridge${i}`, x + 1, y)];
    const middle = pt(`string${i}`, x, y, { mass, color: COLORS[i], radius: 8 });
    // 張った弦。まん中を 0.3 m はじいた所から放す
    const springs = [left, right].map((end) => springBetween(end, middle, 10, 0, 0.5));
    return { x, middle: { ...middle, y: y + 0.3 }, ends: [left, right], springs };
  });
  return world({
    particles: strings.flatMap((s) => [...s.ends, s.middle]),
    springs: strings.flatMap((s) => s.springs),
    circuits: strings.map((s, i) =>
      circuit(`pickup${i}`, s.x, -1, [coilOnString(s.middle.id)], { resistance: i === 0 ? 1 : 4 })
    ),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function seismometers(): WorldState {
  const [mass, k] = [1, 9];
  const units = [-1.2, 1.2].map((x, i) => {
    const ceiling = body(`ground${i}`, { kind: 'rect', width: 1.6, height: 0.16 }, x, 2, {
      motionType: 'kinematic',
      color: SLATE,
      kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0, ampY: 0.05, freq: 1.5 },
    });
    const weight = body(`weight${i}`, { kind: 'rect', width: 0.5, height: 0.4 }, x, 0.35, { mass, color: COLORS[i] });
    return {
      ceiling,
      weight,
      slider: upright(weight.id, x),
      spring: {
        id: `spring${i}`,
        aId: ceiling.id,
        aLocal: { x: 0, y: -0.08 },
        bId: weight.id,
        bLocal: { x: 0, y: 0.2 },
        k,
        damping: 0,
        restLength: 1.02,
      },
      // 磁石は地面と一緒に動くので、起電力は、おもりと地面の速さの差で決まる
      circuit: circuit(`c${i}`, x, -1.4, [coilOn(weight.id, 2), coilOn(ceiling.id, 2, -1)], {
        resistance: 1,
        closed: i === 1,
      }),
    };
  });
  return world({
    bodies: units.flatMap((u) => [u.ceiling, u.weight]),
    springs: units.map((u) => u.spring),
    sliders: units.map((u) => u.slider),
    circuits: units.map((u) => u.circuit),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function wirelessCharging(): WorldState {
  return network(
    [0, 1].flatMap((i) => {
      const n = i + 1;
      const top = 1.8 - i * 2.4;
      const bottom = top - 1.4;
      const isTuned = i === 1;
      const tuner = (id: string) =>
        isTuned ? el(id, 'capacitor', { capacitance: 0.02533 }) : el(`w_${id}_${n}`, 'wire');
      const right = 0.4;
      return [
        ...column(-2.6, top, bottom, el(`G${n}`, 'ac', { amplitude: 3, frequency: 1 })),
        ...row(top, -2.6, -0.6, tuner('C1')),
        ...column(-0.6, top, bottom, el(`L${2 * i + 1}`, 'inductor', { inductance: 1, partnerId: `L${2 * i + 2}`, coupling: 0.2 })),
        ...column(right, top, bottom, el(`L${2 * i + 2}`, 'inductor', { inductance: 1 })),
        ...row(top, right, 2.4, tuner('C2')),
        ...column(2.4, top, bottom, el(`M${n}`, 'bulb', { resistance: 1, warmCurrent: 1 })),
        ...wires(`a${n}`, [-2.6, bottom], [-0.6, bottom]),
        ...wires(`b${n}`, [right, bottom], [2.4, bottom]),
      ];
    })
  );
}

function acAdapter(): WorldState {
  return network([
    ...column(-3.4, 0.8, -0.6, el('G1', 'ac', { amplitude: 20, frequency: 1 })),
    ...column(-1.4, 0.8, -0.6, el('L1', 'inductor', { inductance: 16, partnerId: 'L2', coupling: 1 })),
    ...column(-0.8, 0.8, -0.6, el('L2', 'inductor', { inductance: 1 })),
    ...wires('a', [-3.4, 0.8], [-1.4, 0.8]),
    ...wires('b', [-3.4, -0.6], [-1.4, -0.6]),
    ...wires('c', [-0.8, 0.8], [0.4, 0.8]),
    ...wires('d', [-0.8, -0.6], [1.2, -0.6]),
    part('D1', 'diode', [0.4, 0.8], [0.4, 1.8]),
    part('D2', 'diode', [1.2, -0.6], [1.2, 1.8]),
    part('D3', 'diode', [0.4, -1.6], [0.4, 0.8]),
    part('D4', 'diode', [1.2, -1.6], [1.2, -0.6]),
    ...column(1.8, 1.8, -1.6, el('C1', 'capacitor', { capacitance: 0.2 })),
    ...column(3, 1.8, -1.6, el('R1', 'resistor', { resistance: 10 })),
    ...column(4, 1.8, -1.6, el('V1', 'voltmeter')),
    ...wires('w', [0.4, 1.8], [4, 1.8]),
    ...wires('v', [0.4, -1.6], [4, -1.6]),
  ]);
}

/** 横向きの磁場の中で、2 本の導線が軸のまわりを回る発電機を 3 台 */
function dynamos(): WorldState {
  const radius = 0.4;
  const arm = radius * 0.85;
  const units = [2, 6, 18].map((omega, i) => {
    const x = (i - 1) * 2.1;
    const id = `rotor${i}`;
    const side = (sign: 1 | -1): Conductor => ({
      targetId: id,
      targetLocal: { x: sign * arm, y: 0 },
      angle: sign * 90 * DEG,
      shape: { kind: 'wire', length: 2 / arm, outward: sign === 1 },
      field: 0.5,
    });
    const pole = (key: string, dx: number, color: string): RigidBody =>
      body(`${key}${i}`, { kind: 'rect', width: 0.3, height: 0.8 }, x + dx, 0.7, { motionType: 'static', color });
    return {
      bodies: [
        pole('north', -0.65, INKS.positive),
        pole('south', 0.65, INKS.negative),
        body(id, { kind: 'circle', radius }, x, 0.7, {
          motionType: 'kinematic',
          color: PALE,
          kinematic: { vx: 0, vy: 0, omega, ampX: 0, ampY: 0, freq: 1 },
        }),
      ],
      circuit: circuit(`c${i}`, x, -0.9, [side(1), side(-1)], { resistance: 4, inductance: 1 }),
    };
  });
  return world({
    bodies: units.flatMap((u) => u.bodies),
    circuits: units.map((u) => u.circuit),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function microwaveOven(): WorldState {
  const [halfWidth, halfHeight, half] = [1.9, 1.2, 0.11];
  const random = seededRandom(8);
  const molecules = Array.from({ length: 24 }, (_, i) => {
    const angle = 2 * Math.PI * random();
    const [x, y] = [-1.55 + (i % 6) * 0.62, -0.9 + Math.floor(i / 6) * 0.6];
    return ([1, -1] as const).map((sign) =>
      pt(`${sign > 0 ? 'plus' : 'minus'}${i}`, x + sign * half * Math.cos(angle), y + sign * half * Math.sin(angle), {
        mass: 0.1,
        charge: sign * 0.1,
        color: sign > 0 ? INKS.positive : INKS.negative,
        radius: 8,
      })
    );
  });
  return world({
    particles: molecules.flat(),
    rods: molecules.map(([a, b]) => rodBetween(a, b)),
    walls: [
      wall('w_b', -halfWidth, -halfHeight, halfWidth, -halfHeight, 1, 0),
      wall('w_t', -halfWidth, halfHeight, halfWidth, halfHeight, 1, 0),
      wall('w_l', -halfWidth, -halfHeight, -halfWidth, halfHeight, 1, 0),
      wall('w_r', halfWidth, -halfHeight, halfWidth, halfHeight, 1, 0),
    ],
    fieldRegions: [fieldRegion('oven', 0, 0, 2 * halfWidth, 2 * halfHeight, { electricY: 6, electricFrequency: 1.5 })],
    settings: {
      gravityEnabled: false,
      coulombEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 0.9,
      particleFriction: 0,
      maxTrailLength: 0,
    },
  });
}

function maglev(): WorldState {
  const height = 0;
  return world({
    bodies: [
      body('platform', { kind: 'rect', width: 1, height: 0.14 }, 0, height - 0.4, { mass: 1, color: SKY, restitution: 0 }),
      body('load', { kind: 'rect', width: 0.36, height: 0.3 }, 0, 1.2, {
        mass: 0.8,
        motionType: 'static',
        restitution: 0,
        color: AMBER,
      }),
    ],
    sliders: [upright('platform', 0)],
    circuits: [
      circuit('coil', 0, -1.4, [coilOn('platform', 6.3)], {
        resistance: 2,
        source: { kind: 'position', maxVoltage: 12, k: 3, origin: height },
      }),
    ],
    events: [{ id: 'drop', trigger: { kind: 'time', time: 4 }, action: { kind: 'release', targetId: 'load' } }],
    settings: { maxTrailLength: 0 },
  });
}
