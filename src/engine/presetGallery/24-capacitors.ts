import { definePresets, part, wires, world } from '../presetKit';
import type { CircuitPart, WorldEvent, WorldState } from '../types';

/** 回路の部品だけの世界 */
const circuitWorld = (circuitParts: CircuitPart[], events: WorldEvent[] = []): WorldState =>
  world({ circuitParts, events, settings: { gravityEnabled: false } });

/** 時刻 time に、スイッチ id を閉じるか開く */
const switchAt = (time: number, id: string, closed = true): WorldEvent => ({
  id: `${id}_${time}`,
  trigger: { kind: 'time', time },
  action: { kind: 'switch', circuitId: id, closed },
});

/** 時刻 time から、極板の間隔 (÷ 比誘電率) を separation 倍へ動かす */
const platesAt = (time: number, partId: string, separation: number): WorldEvent => ({
  id: `${partId}_${time}`,
  trigger: { kind: 'time', time },
  action: { kind: 'plates', partId, separation },
});

const view = (x: number, y: number, minWidth: number, pixelsPerMeter = 80) => ({
  x,
  y,
  pixelsPerMeter,
  minWidth,
});

/** 電気回路・コンデンサーのつなぎ方と、電気量・エネルギー */
export default definePresets({
  field: '電磁気学',
  category: 'コンデンサー',
  presets: [
    {
      id: 'cap-parallel',
      name: 'コンデンサーの並列',
      description:
        '1 秒にスイッチを閉じて、1 F と 2 F の並列に 6 V をかけます。どちらの電圧も 6 V になるので、電気量は電気容量に比例して 6 C と 12 C に分かれます。',
      camera: view(0.4, 0.2, 6.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.2, -0.8], [-2.2, 1.2], { voltage: 6 }),
            part('S1', 'switch', [-2.2, 1.2], [-1.2, 1.2], { closed: false }),
            part('R1', 'resistor', [-1.2, 1.2], [0, 1.2], { resistance: 0.2 }),
            part('C1', 'capacitor', [0, 1.2], [0, -0.8], { capacitance: 1 }),
            part('C2', 'capacitor', [1.2, 1.2], [1.2, -0.8], { capacitance: 2 }),
            part('V1', 'voltmeter', [2.4, 1.2], [2.4, -0.8]),
            ...wires('w', [0, 1.2], [2.4, 1.2]),
            ...wires('v', [-2.2, -0.8], [2.4, -0.8]),
          ],
          [switchAt(1, 'S1')]
        ),
    },
    {
      id: 'cap-series',
      name: 'コンデンサーの直列',
      description:
        '1 秒にスイッチを閉じて、1 F と 2 F の直列に 6 V をかけます。同じ電流が流れるので、電気量はどちらも 4 C です。電圧は電気容量に反比例して、4 V と 2 V に分かれます。',
      camera: view(0.4, 0.2, 5.6),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-1.8, -1.2], [-1.8, 1.4], { voltage: 6 }),
            part('S1', 'switch', [-1.8, 1.4], [-0.8, 1.4], { closed: false }),
            part('R1', 'resistor', [-0.8, 1.4], [0.4, 1.4], { resistance: 0.2 }),
            part('C1', 'capacitor', [0.4, 1.4], [0.4, 0.2], { capacitance: 1 }),
            part('C2', 'capacitor', [0.4, 0.2], [0.4, -1.2], { capacitance: 2 }),
            part('V1', 'voltmeter', [1.8, 1.4], [1.8, 0.2]),
            part('V2', 'voltmeter', [1.8, 0.2], [1.8, -1.2]),
            ...wires('w', [0.4, 1.4], [1.8, 1.4]),
            ...wires('u', [0.4, 0.2], [1.8, 0.2]),
            ...wires('v', [-1.8, -1.2], [1.8, -1.2]),
          ],
          [switchAt(1, 'S1')]
        ),
    },
    {
      id: 'cap-mixed',
      name: '3 つのコンデンサーの混合接続',
      description:
        'C2 と C3 の並列は 6 F、それと C1 (3 F) の直列は 2 F になるので、9 V で 18 C がたまります。C1 は 18 C で 6 V、残りの 3 V が C2 と C3 にかかり、6 C と 12 C に分かれます。',
      camera: view(0.4, 0.2, 6.6),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -1.2], [-2.4, 1.4], { voltage: 9 }),
            part('S1', 'switch', [-2.4, 1.4], [-1.4, 1.4], { closed: false }),
            part('R1', 'resistor', [-1.4, 1.4], [-0.2, 1.4], { resistance: 0.1 }),
            part('C1', 'capacitor', [-0.2, 1.4], [-0.2, 0.2], { capacitance: 3 }),
            part('V1', 'voltmeter', [1.2, 1.4], [1.2, 0.2]),
            part('C2', 'capacitor', [-0.2, 0.2], [-0.2, -1.2], { capacitance: 2 }),
            part('C3', 'capacitor', [1.2, 0.2], [1.2, -1.2], { capacitance: 4 }),
            part('V2', 'voltmeter', [2.4, 0.2], [2.4, -1.2]),
            ...wires('w', [-0.2, 1.4], [1.2, 1.4]),
            ...wires('u', [-0.2, 0.2], [2.4, 0.2]),
            ...wires('v', [-2.4, -1.2], [2.4, -1.2]),
          ],
          [switchAt(1, 'S1')]
        ),
    },
    {
      id: 'cap-opposite-polarity',
      name: '逆の極性でつなぐコンデンサー',
      description:
        '6 V に充電した 2 F (12 C) と 1 F (6 C) を、極性を逆にしてつなぎます。電気量は打ち消し合って差の 6 C だけが残り、4 C と 2 C に分かれて、どちらも 2 V になります。始めの 54 J のうち、48 J が抵抗で熱になります。',
      camera: view(0.3, 0.2, 6.4),
      build: () =>
        circuitWorld(
          [
            part('V1', 'voltmeter', [-2.2, 1.2], [-2.2, -0.8]),
            part('C1', 'capacitor', [-1, 1.2], [-1, -0.8], { capacitance: 2, charge: 12 }),
            part('S1', 'switch', [-1, 1.2], [0, 1.2], { closed: false }),
            part('R1', 'resistor', [0, 1.2], [1, 1.2], { resistance: 0.5 }),
            // 上の極板が負になるように充電してある
            part('C2', 'capacitor', [1, 1.2], [1, -0.8], { capacitance: 1, charge: -6 }),
            part('V2', 'voltmeter', [2.2, 1.2], [2.2, -0.8]),
            ...wires('a', [-2.2, 1.2], [-1, 1.2]),
            ...wires('b', [1, 1.2], [2.2, 1.2]),
            ...wires('v', [-2.2, -0.8], [2.2, -0.8]),
          ],
          [switchAt(2, 'S1')]
        ),
    },
    {
      id: 'cap-dielectric-connected',
      name: '誘電体を入れる (電池につないだまま)',
      description:
        '1 秒から、比誘電率 3 の誘電体を入れます (図では、極板の間隔が 3 分の 1 になることと同じに扱います)。電圧は 6 V のままなので、電気量は 6 C から 18 C に増え、入れている間だけ電池から電流 A1 が流れます。',
      camera: view(0.4, 0.2, 5.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-1.8, -0.8], [-1.8, 1.2], { voltage: 6 }),
            part('A1', 'ammeter', [-1.8, 1.2], [0.2, 1.2]),
            part('C1', 'capacitor', [0.2, 1.2], [0.2, -0.8], {
              capacitance: 1,
              charge: 6,
              separationSpeed: 0.25,
            }),
            part('V1', 'voltmeter', [1.8, 1.2], [1.8, -0.8]),
            ...wires('w', [0.2, 1.2], [1.8, 1.2]),
            ...wires('v', [-1.8, -0.8], [1.8, -0.8]),
          ],
          [platesAt(1, 'C1', 1 / 3)]
        ),
    },
    {
      id: 'cap-dielectric-isolated',
      name: '誘電体を入れる (電池を切ってから)',
      description:
        '1 秒に電池を切り離し、2 秒から比誘電率 3 の誘電体を入れます (図では、極板の間隔が 3 分の 1 になることと同じに扱います)。電気量は 6 C のまま変わらず、電圧は 6 V から 2 V に、エネルギーは 18 J から 6 J に減ります。',
      camera: view(0.4, 0.2, 5.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-1.8, -0.8], [-1.8, 1.2], { voltage: 6 }),
            part('S1', 'switch', [-1.8, 1.2], [0.2, 1.2]),
            part('C1', 'capacitor', [0.2, 1.2], [0.2, -0.8], {
              capacitance: 1,
              charge: 6,
              separationSpeed: 0.25,
            }),
            part('V1', 'voltmeter', [1.8, 1.2], [1.8, -0.8]),
            ...wires('w', [0.2, 1.2], [1.8, 1.2]),
            ...wires('v', [-1.8, -0.8], [1.8, -0.8]),
          ],
          [switchAt(1, 'S1', false), platesAt(2, 'C1', 1 / 3)]
        ),
    },
    {
      id: 'cap-metal-plate',
      name: '金属板を差し込む',
      description:
        '左の C1 は 1 F です。その間隔の 3 分の 1 の厚さの金属板を入れると、上下のすき間の直列とみなせます。まん中では 3 F と 3 F、端に寄せると 6 F と 2 F ですが、合成容量はどちらも 1.5 F で、たまる電気量は 6 C から 9 C に増えます。',
      camera: view(0.4, 0.2, 6.4),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-2.4, -1.2], [-2.4, 1.4], { voltage: 6 }),
          part('C1', 'capacitor', [-1, 1.4], [-1, -1.2], { capacitance: 1, charge: 6 }),
          part('C2', 'capacitor', [0.6, 1.4], [0.6, 0.2], { capacitance: 3, charge: 9 }),
          part('C3', 'capacitor', [0.6, 0.2], [0.6, -1.2], { capacitance: 3, charge: 9 }),
          part('C4', 'capacitor', [2.2, 1.4], [2.2, 0.2], { capacitance: 6, charge: 9 }),
          part('C5', 'capacitor', [2.2, 0.2], [2.2, -1.2], { capacitance: 2, charge: 9 }),
          ...wires('w', [-2.4, 1.4], [2.2, 1.4]),
          ...wires('v', [-2.4, -1.2], [2.2, -1.2]),
        ]),
    },
    {
      id: 'cap-half-dielectric',
      name: '半分だけ誘電体を入れる (縦と横)',
      description:
        '左の C1 は 2 F です。比誘電率 3 の誘電体で面の半分をうめると、1 F と 3 F の並列 (C2・C3) で 4 F になります。厚さの半分をうめると、4 F と 12 F の直列 (C4・C5) で 3 F です。6 V でたまる電気量は、12 C、24 C、18 C と違います。',
      camera: view(0.5, 0.2, 7.4, 76),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-2.8, -1.2], [-2.8, 1.4], { voltage: 6 }),
          part('C1', 'capacitor', [-1.6, 1.4], [-1.6, -1.2], { capacitance: 2, charge: 12 }),
          part('C2', 'capacitor', [-0.2, 1.4], [-0.2, -1.2], { capacitance: 1, charge: 6 }),
          part('C3', 'capacitor', [1.2, 1.4], [1.2, -1.2], { capacitance: 3, charge: 18 }),
          part('C4', 'capacitor', [2.6, 1.4], [2.6, 0.2], { capacitance: 4, charge: 18 }),
          part('C5', 'capacitor', [2.6, 0.2], [2.6, -1.2], { capacitance: 12, charge: 18 }),
          ...wires('w', [-2.8, 1.4], [2.6, 1.4]),
          ...wires('v', [-2.8, -1.2], [2.6, -1.2]),
        ]),
    },
    {
      id: 'cap-charging-energy',
      name: '充電では電池の仕事の半分が熱になる',
      description:
        '1 F を、左は 1 Ω、右は 3 Ω の抵抗を通して 6 V で充電します。かかる時間は 3 倍違いますが、どちらも電池が 36 J の仕事をし、18 J がたまり、18 J が熱になります。「解析」では、2 つの合計の 72 J と 36 J に近づきます。',
      camera: view(0.4, 0.2, 7.4, 78),
      build: () =>
        circuitWorld(
          [1, 3].flatMap((resistance, i) => {
            const [x, n] = [i === 0 ? -2.8 : 0.8, i + 1];
            return [
              part(`E${n}`, 'battery', [x, -0.8], [x, 0.2], { voltage: 6 }),
              part(`S${n}`, 'switch', [x, 0.2], [x, 1.2], { closed: false }),
              part(`R${n}`, 'resistor', [x, 1.2], [x + 1.2, 1.2], { resistance }),
              part(`A${n}`, 'ammeter', [x + 1.2, 1.2], [x + 2.2, 1.2]),
              part(`C${n}`, 'capacitor', [x + 2.2, 1.2], [x + 2.2, -0.8], { capacitance: 1 }),
              ...wires(`v${n}`, [x, -0.8], [x + 2.2, -0.8]),
            ];
          }),
          [switchAt(1, 'S1'), switchAt(1, 'S2')]
        ),
    },
    {
      id: 'cap-repeated-transfer',
      name: 'スイッチをくり返す充電',
      description:
        '1 秒ごとに S1 と S2 を交互に閉じ、C1 を 6 V に充電しては、同じ 1 F の C2 と電気を分け合わせます。C2 の電圧 V2 は 3、4.5、5.25 V と上がり、6 V までの残りが毎回半分になります。',
      camera: view(0.4, 0.2, 7.2),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.6, -0.8], [-2.6, 1.2], { voltage: 6 }),
            part('S1', 'switch', [-2.6, 1.2], [-1.6, 1.2]),
            part('R1', 'resistor', [-1.6, 1.2], [-0.6, 1.2], { resistance: 0.1 }),
            part('C1', 'capacitor', [-0.6, 1.2], [-0.6, -0.8], { capacitance: 1 }),
            part('S2', 'switch', [-0.6, 1.2], [0.4, 1.2], { closed: false }),
            part('R2', 'resistor', [0.4, 1.2], [1.4, 1.2], { resistance: 0.1 }),
            part('C2', 'capacitor', [1.4, 1.2], [1.4, -0.8], { capacitance: 1 }),
            part('V2', 'voltmeter', [2.6, 1.2], [2.6, -0.8]),
            ...wires('w', [1.4, 1.2], [2.6, 1.2]),
            ...wires('v', [-2.6, -0.8], [2.6, -0.8]),
          ],
          Array.from({ length: 15 }, (_, i) => i + 1).flatMap((k) => [
            switchAt(k, 'S1', k % 2 === 0),
            switchAt(k, 'S2', k % 2 === 1),
          ])
        ),
    },
    {
      id: 'cap-series-one-widened',
      name: '直列の片方だけ極板を広げる',
      description:
        '1 F を 2 つ直列にして 6 V につなぎ、1 秒から C2 の間隔だけを 2 倍に広げます。電池につながったままなので、電気量は 3 C から 2 C に減ります。電圧は 3 V と 3 V から、C1 が 2 V、C2 が 4 V に変わります。',
      camera: view(0.4, 0.2, 5.6),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-1.8, -1.2], [-1.8, 1.4], { voltage: 6 }),
            part('A1', 'ammeter', [-1.8, 1.4], [0.4, 1.4]),
            part('C1', 'capacitor', [0.4, 1.4], [0.4, 0.2], { capacitance: 1, charge: 3 }),
            part('C2', 'capacitor', [0.4, 0.2], [0.4, -1.2], { capacitance: 1, charge: 3 }),
            part('V1', 'voltmeter', [1.8, 1.4], [1.8, 0.2]),
            part('V2', 'voltmeter', [1.8, 0.2], [1.8, -1.2]),
            ...wires('w', [0.4, 1.4], [1.8, 1.4]),
            ...wires('u', [0.4, 0.2], [1.8, 0.2]),
            ...wires('v', [-1.8, -1.2], [1.8, -1.2]),
          ],
          [platesAt(1, 'C2', 2)]
        ),
    },
    {
      id: 'cap-bridge',
      name: 'コンデンサーのブリッジ',
      description:
        '左右とも、上と下の電気容量の比が 1 : 2 なので、まん中の電圧計は 0 V です。3 秒から C4 の間隔を 2 倍に広げると比がくずれ、右の点の電位が上がって、V1 は −2 V になります。',
      camera: view(0.4, 0.2, 6.6),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -1.4], [-2.4, 1.6], { voltage: 12 }),
            part('C1', 'capacitor', [-1, 1.6], [-1, 0.2], { capacitance: 1, charge: 8 }),
            part('C2', 'capacitor', [-1, 0.2], [-1, -1.4], { capacitance: 2, charge: 8 }),
            part('V1', 'voltmeter', [-1, 0.2], [1.6, 0.2]),
            part('C3', 'capacitor', [1.6, 1.6], [1.6, 0.2], { capacitance: 2, charge: 16 }),
            part('C4', 'capacitor', [1.6, 0.2], [1.6, -1.4], { capacitance: 4, charge: 16 }),
            ...wires('w', [-2.4, 1.6], [1.6, 1.6]),
            ...wires('v', [-2.4, -1.4], [1.6, -1.4]),
          ],
          [platesAt(3, 'C4', 2)]
        ),
    },
    {
      id: 'cap-interleaved-plates',
      name: '多数の極板を交互につなぐ',
      description:
        '極板を 1 枚ずつ交互に重ねると、向かい合う面が 1 つずつ増え、0.5 F のコンデンサーの並列とみなせます。1.5 秒ごとに 1 枚足すと、そのたびに A1 に電流が流れて 3 C ずつたまり、極板 5 枚では 4 つ分の 2 F・12 C になります。',
      camera: view(0.5, 0.2, 7.6, 76),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-3, -1.2], [-3, 0.2], { voltage: 6 }),
            part('A1', 'ammeter', [-3, 0.2], [-3, 1.4]),
            part('R1', 'resistor', [-3, 1.4], [-1.6, 1.4], { resistance: 0.2 }),
            ...[1, 2, 3, 4].flatMap((n) => {
              const x = [-1.6, -0.2, 1.2, 2.6][n - 1];
              return [
                n === 1
                  ? wires('first', [x, 1.4], [x, 0.4])
                  : [part(`S${n}`, 'switch', [x, 1.4], [x, 0.4], { closed: false })],
                part(`C${n}`, 'capacitor', [x, 0.4], [x, -1.2], {
                  capacitance: 0.5,
                  charge: n === 1 ? 3 : 0,
                }),
              ].flat();
            }),
            ...wires('w', [-1.6, 1.4], [2.6, 1.4]),
            ...wires('v', [-3, -1.2], [2.6, -1.2]),
          ],
          [2, 3, 4].map((n) => switchAt(1.5 * (n - 1), `S${n}`))
        ),
    },
    {
      id: 'cap-voltage-rating',
      name: '耐電圧と直列のコンデンサー',
      description:
        'どちらも 6 V までしか耐えられない 1 F と 3 F を、直列にします。電圧は 3 : 1 に分かれるので、左の 8 V で 1 F のほうが先に 6 V の限界に達します。右の 12 V では 9 V かかり、限界を超えます。2 つで 12 V まで耐えられるわけではありません。',
      camera: view(0.4, 0.2, 7.8, 76),
      build: () =>
        circuitWorld(
          [8, 12].flatMap((voltage, i) => {
            const [x, n] = [i === 0 ? -3 : 0.8, i + 1];
            const charge = (voltage * 3) / 4;
            return [
              part(`E${n}`, 'battery', [x, -1.2], [x, 1.4], { voltage }),
              part(`C${2 * n - 1}`, 'capacitor', [x + 1.2, 1.4], [x + 1.2, 0.2], { capacitance: 1, charge }),
              part(`C${2 * n}`, 'capacitor', [x + 1.2, 0.2], [x + 1.2, -1.2], { capacitance: 3, charge }),
              part(`V${2 * n - 1}`, 'voltmeter', [x + 2.4, 1.4], [x + 2.4, 0.2]),
              part(`V${2 * n}`, 'voltmeter', [x + 2.4, 0.2], [x + 2.4, -1.2]),
              ...wires(`w${n}`, [x, 1.4], [x + 2.4, 1.4]),
              ...wires(`u${n}`, [x + 1.2, 0.2], [x + 2.4, 0.2]),
              ...wires(`v${n}`, [x, -1.2], [x + 2.4, -1.2]),
            ];
          })
        ),
    },
  ],
});
