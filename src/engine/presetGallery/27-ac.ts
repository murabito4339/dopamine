import { snapToGrid, type PartOf } from '../networks';
import { definePresets, part, wires, world } from '../presetKit';
import type { CircuitPart, PartKind, WorldEvent, WorldState } from '../types';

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
const CAMERA = { x: 0.3, y: 0.2, pixelsPerMeter: 80, minWidth: 6.2 };
const TAU = 2 * Math.PI;

export default definePresets({
  field: '電磁気学',
  category: '交流',
  presets: [
    {
      id: 'ac-phase',
      name: '抵抗・コイル・コンデンサーの位相',
      description:
        '同じ 0.5 Hz の交流に、流れる電流の最大値が 2 A になる抵抗・コイル・コンデンサーをつなぎました。A1 は電源の電圧と同時に最大になります。A2 は 1/4 周期 (0.5 秒) 遅れ、A3 は 1/4 周期進みます。A2 と A3 は、いつも逆向きに振れます。',
      camera: CAMERA,
      build: () => {
        const omega = TAU * 0.5;
        return network([
          ...column(-2, 1.4, -1, leadResistance('R2'), el('G1', 'ac', { amplitude: 4, frequency: 0.5 })),
          ...column(-0.6, 1.4, -1, el('A1', 'ammeter'), el('R1', 'resistor', { resistance: 2 })),
          ...column(0.8, 1.4, -1, el('A2', 'ammeter'), el('L1', 'inductor', { inductance: rounded(2 / omega), current: -2 })),
          ...column(2.2, 1.4, -1, el('A3', 'ammeter'), el('C1', 'capacitor', { capacitance: rounded(1 / (2 * omega)) })),
          ...wires('w', [-2, 1.4], [2.2, 1.4]),
          ...wires('v', [-2, -1], [2.2, -1]),
        ]);
      },
    },
    {
      id: 'ac-rms',
      name: '交流の実効値',
      description:
        '左は 3 V の直流、右は最大値が √2 倍の 4.24 V の交流で、どちらも 2 Ω の抵抗につながっています。右の電力は 0 W と 9 W の間で揺れますが、平均は左と同じ 4.5 W です。「解析」のジュール熱は、2 つを合わせて 1 秒に 9 J ずつ増えます。',
      camera: CAMERA,
      build: () =>
        network([
          ...column(-2.2, 1.2, -0.8, el('E1', 'battery', { voltage: 3 })),
          ...row(1.2, -2.2, -0.8, el('A1', 'ammeter')),
          ...column(-0.8, 1.2, -0.8, el('R1', 'resistor', { resistance: 2 })),
          ...wires('v', [-2.2, -0.8], [-0.8, -0.8]),
          ...column(0.8, 1.2, -0.8, el('G1', 'ac', { amplitude: rounded(3 * Math.SQRT2), frequency: 0.5 })),
          ...row(1.2, 0.8, 2.2, el('A2', 'ammeter')),
          ...column(2.2, 1.2, -0.8, el('R2', 'resistor', { resistance: 2 })),
          ...wires('u', [0.8, -0.8], [2.2, -0.8]),
        ]),
    },
    {
      id: 'ac-reactance',
      name: '周波数とリアクタンス',
      description:
        '上は 0.5 Hz、下は 1 Hz の交流です。電圧の最大値も、コイルとコンデンサーも同じです。下では、コイルの電流 A3 の最大値が上の半分の 1 A に、コンデンサーの電流 A4 が 2 倍の 4 A になります。コイルの通しにくさは ωL、コンデンサーは 1/ωC で決まるためです。',
      camera: { ...CAMERA, x: 0, pixelsPerMeter: 78 },
      build: () => {
        const omega = TAU * 0.5;
        return network(
          [1, 2].flatMap((times, i) => {
            const top = 1.8 - i * 2.2;
            const bottom = top - 1.6;
            const [a, b] = [2 * i + 1, 2 * i + 2];
            return [
              ...column(-1.8, top, bottom, leadResistance(`R${i + 1}`), el(`G${i + 1}`, 'ac', { amplitude: 4, frequency: 0.5 * times })),
              ...column(-0.2, top, bottom, el(`A${a}`, 'ammeter'), el(`L${i + 1}`, 'inductor', { inductance: rounded(2 / omega), current: -2 / times })),
              ...column(1.4, top, bottom, el(`A${b}`, 'ammeter'), el(`C${i + 1}`, 'capacitor', { capacitance: rounded(1 / (2 * omega)) })),
              ...wires(`w${a}`, [-1.8, top], [1.4, top]),
              ...wires(`v${a}`, [-1.8, bottom], [1.4, bottom]),
            ];
          })
        );
      },
    },
    {
      id: 'ac-capacitor-bulb',
      name: 'コンデンサーは交流を通す',
      description:
        '左は直流、右は交流に、同じ電球とコンデンサーをつなぎました。M1 は始めだけ光り、コンデンサーがいっぱいになると消えます。M2 は、充電と放電がくり返されて電流が流れ続けるので、光り続けます。',
      camera: CAMERA,
      build: () => bulbsOnDcAndAc((n) => el(`C${n}`, 'capacitor', { capacitance: 1 })),
    },
    {
      id: 'ac-coil-bulb',
      name: 'コイルを入れると交流だけ暗い',
      description:
        '左は直流、右は実効値が同じ 3 V の交流に、同じ電球とコイルをつなぎました。M1 は少し遅れて明るくつきます。M2 は暗いままです。交流では電流がいつも変わるので、コイルの起電力が妨げ続けるためです。',
      camera: CAMERA,
      build: () => bulbsOnDcAndAc((n) => el(`L${n}`, 'inductor', { inductance: 1.5 })),
    },
    {
      id: 'ac-rlc-voltages',
      name: 'RLC 直列の電圧の足し算',
      description:
        '電源の最大値は 5 V ですが、V1・V2・V3 の最大値は 3 V・6 V・2 V で、足すと 11 V になります。V2 と V3 は逆向きに振れ、V1 とは 1/4 周期ずれるので、最大になる時刻が違います。√(3² + (6 − 2)²) = 5 V と計算すれば合います。どの瞬間の値も、足すと電源の電圧になります。',
      camera: CAMERA,
      build: () => {
        const omega = TAU * 0.25;
        // 電流の最大値は 1 A。電圧より arctan(4/3) 遅れる
        const capacitance = rounded(1 / (2 * omega));
        return seriesRlc({
          amplitude: 5,
          frequency: 0.25,
          resistance: 3,
          inductance: rounded(6 / omega),
          capacitance,
          current: -0.8,
          charge: -1.2 * capacitance,
        });
      },
    },
    {
      id: 'ac-no-power',
      name: 'コイルとコンデンサーの消費電力は 0',
      description:
        '交流に、コイルだけ、コンデンサーだけをつなぎました。L1 や C1 を選ぶと、消費電力 VI の符号が 1/4 周期 (0.5 秒) ごとに変わります。正のときに受け取ったエネルギーを、負のときに電源へそのまま返します。「解析」のエネルギーは行き来するだけで、ジュール熱はほとんど出ません。',
      camera: CAMERA,
      build: () => {
        const omega = TAU * 0.5;
        return network([
          ...column(-2.2, 1.2, -0.8, el('G1', 'ac', { amplitude: 4, frequency: 0.5 })),
          ...row(1.2, -2.2, -0.8, el('A1', 'ammeter')),
          ...column(-0.8, 1.2, -0.8, el('L1', 'inductor', { inductance: rounded(1 / omega), current: -4 })),
          ...wires('v', [-2.2, -0.8], [-0.8, -0.8]),
          ...column(0.8, 1.2, -0.8, el('G2', 'ac', { amplitude: 4, frequency: 0.5 })),
          ...row(1.2, 0.8, 2.2, el('A2', 'ammeter')),
          ...column(2.2, 1.2, -0.8, leadResistance('R1', 0.001), el('C1', 'capacitor', { capacitance: rounded(1 / (4 * omega)) })),
          ...wires('u', [0.8, -0.8], [2.2, -0.8]),
        ]);
      },
    },
    {
      id: 'ac-series-resonance',
      name: 'RLC 直列共振の電圧の拡大',
      description:
        '電源の最大値は 1 V しかありませんが、周波数が 1 / (2π√(LC)) に合っているので、揺れが少しずつ育ちます。10 秒ほどたつと、コイルの V2 とコンデンサーの V3 の最大値は、電源の 5 倍の 5 V になります。2 つは逆向きで打ち消し合い、電源の電圧はすべて抵抗にかかります。',
      camera: CAMERA,
      build: () => {
        const omega = TAU * 0.5;
        return seriesRlc({
          amplitude: 1,
          frequency: 0.5,
          resistance: 0.4,
          inductance: rounded(2 / omega),
          capacitance: rounded(1 / (2 * omega)),
        });
      },
    },
    {
      id: 'ac-parallel-resonance',
      name: '並列共振 (電源の電流が最小)',
      description:
        'コイルとコンデンサーを並列にして、共振する周波数の交流につなぎました。A2 と A3 には最大 2 A が流れますが、いつも逆向きです。電流は 2 つの間を回るだけなので、電源の A1 には、抵抗に流れる最大 0.2 A しか流れません。',
      camera: CAMERA,
      build: () => {
        const omega = TAU * 0.5;
        return network([
          ...column(-2.4, 1.4, -1, leadResistance('R2'), el('G1', 'ac', { amplitude: 4, frequency: 0.5 })),
          ...row(1.4, -2.4, -1, el('A1', 'ammeter')),
          ...column(-1, 1.4, -1, el('R1', 'resistor', { resistance: 20 })),
          ...column(0.4, 1.4, -1, el('A2', 'ammeter'), el('L1', 'inductor', { inductance: rounded(2 / omega), current: -2 })),
          ...column(1.8, 1.4, -1, el('A3', 'ammeter'), el('C1', 'capacitor', { capacitance: rounded(1 / (2 * omega)) })),
          ...wires('w', [-1, 1.4], [1.8, 1.4]),
          ...wires('v', [-2.4, -1], [1.8, -1]),
        ]);
      },
    },
    {
      id: 'ac-q-factor',
      name: '共振の鋭さ (Q 値)',
      description:
        '0.5 Hz で共振する回路を 6 つ並べ、左から 0.4・0.5・0.6 Hz の交流につなぎました。15 秒ほどたつと、抵抗が 0.5 Ω の上の段では、まん中の電流だけが両隣の 2 倍を超えます。抵抗が 2 Ω の下の段では、3 つの電流があまり変わりません。抵抗が小さいほど、共振が鋭くなります。',
      camera: { x: 0.2, y: 0.1, pixelsPerMeter: 64, minWidth: 7.8 },
      build: () =>
        network(
          [0.5, 2].flatMap((resistance, j) =>
            [0.4, 0.5, 0.6].flatMap((frequency, i) => {
              const n = 3 * j + i + 1;
              const [x, top] = [-3.2 + i * 2.4, 1.8 - j * 2.4];
              const bottom = top - 1.6;
              return [
                ...column(x, top, bottom, el(`G${n}`, 'ac', { amplitude: 1.5, frequency })),
                ...row(top, x, x + 1.2, el(`C${n}`, 'capacitor', { capacitance: rounded(1 / Math.PI ** 2) })),
                ...column(x + 1.2, top, bottom, el(`L${n}`, 'inductor', { inductance: 1 }), el(`R${n}`, 'resistor', { resistance })),
                ...row(bottom, x, x + 1, el(`A${n}`, 'ammeter')),
                ...wires(`w${n}`, [x + 1, bottom], [x + 1.2, bottom]),
              ];
            })
          )
        ),
    },
    {
      id: 'ac-power-factor',
      name: '力率を改善するコンデンサー',
      description:
        'R1 と L1 は、モーターに見立てた負荷です。電流が電圧より遅れるので、電源は働きのわりに大きな電流を流しています。4 秒でコンデンサーをつなぐと、遅れた分の電流を C1 が受け持ち、A1 の最大値は 1 A から 0.45 A に減ります。負荷の A2 は変わりません。',
      camera: CAMERA,
      build: () => {
        const omega = TAU * 0.5;
        // 負荷の電流の最大値を 1 A にする。無効分の 4/√20 A を、コンデンサーで打ち消す
        return network(
          [
            ...column(-2.4, 1.4, -1, leadResistance('R2'), el('G1', 'ac', { amplitude: rounded(Math.sqrt(20)), frequency: 0.5 })),
            ...row(1.4, -2.4, -1, el('A1', 'ammeter')),
            ...column(-1, 1.4, -1, el('S1', 'switch', { closed: false }), el('C1', 'capacitor', { capacitance: rounded(0.2 / omega) })),
            ...column(0.8, 1.4, -1, el('A2', 'ammeter'), el('R1', 'resistor', { resistance: 2 }), el('L1', 'inductor', { inductance: rounded(4 / omega), current: -4 / Math.sqrt(20) })),
            ...wires('w', [-1, 1.4], [0.8, 1.4]),
            ...wires('v', [-2.4, -1], [0.8, -1]),
          ],
          [switchAt(4, 'S1', true)]
        );
      },
    },
    {
      id: 'ac-transformer-load',
      name: '変圧器と負荷の電流',
      description:
        '巻き数の比が 1 : 2 の変圧器です。4 秒で 2 つ目の抵抗をつなぐと、2 次側の A2 の最大値が 0.5 A から 1 A に増え、1 次側の A1 も 1 A から 2 A に増えます。電圧は 2 倍、電流は半分なので、1 次側と 2 次側の電力は等しくなります。',
      camera: { ...CAMERA, minWidth: 6.4 },
      build: () =>
        network(
          [
            ...column(-2.6, 1.4, -1, el('G1', 'ac', { amplitude: 3, frequency: 1 })),
            ...row(1.4, -2.6, -0.8, el('A1', 'ammeter')),
            ...column(-0.8, 1.4, -1, el('L1', 'inductor', { inductance: 10, partnerId: 'L2', coupling: 1 })),
            ...column(0, 1.4, -1, el('L2', 'inductor', { inductance: 40 })),
            ...row(1.4, 0, 1.4, el('A2', 'ammeter')),
            ...column(1.4, 1.4, -1, el('R1', 'resistor', { resistance: 12 })),
            ...column(2.6, 1.4, -1, el('S1', 'switch', { closed: false }), el('R2', 'resistor', { resistance: 12 })),
            ...wires('w', [1.4, 1.4], [2.6, 1.4]),
            ...wires('v', [-2.6, -1], [-0.8, -1]),
            ...wires('u', [0, -1], [2.6, -1]),
          ],
          [switchAt(4, 'S1', true)]
        ),
    },
    {
      id: 'ac-high-voltage',
      name: '高い電圧で送る理由',
      description:
        '送電線の抵抗 0.1 Ω を通して、同じ 2 Ω の負荷へ電気を送ります。上はそのまま、下は変圧器で電圧を 4 倍にして送り、着いてから戻します。下は送電線の電流 A2 が A1 の約 1/4 なので、送電線で出る熱 RI² は約 1/15 になります。R1 と R3 を選んで消費電力を比べてください。',
      camera: { x: 0.3, y: 0.2, pixelsPerMeter: 66, minWidth: 8.2 },
      build: () =>
        network([
          ...column(-3.2, 1.8, 0.4, el('G1', 'ac', { amplitude: 6, frequency: 1 })),
          ...row(1.8, -3.2, 3.2, el('wa', 'wire'), el('A1', 'ammeter'), el('R1', 'resistor', { resistance: 0.1 }), el('wb', 'wire')),
          ...column(3.2, 1.8, 0.4, el('R2', 'resistor', { resistance: 2 })),
          ...wires('v', [-3.2, 0.4], [3.2, 0.4]),
          ...column(-3.2, -0.4, -1.8, el('G2', 'ac', { amplitude: 6, frequency: 1 })),
          ...column(-1.4, -0.4, -1.8, el('L1', 'inductor', { inductance: 10, partnerId: 'L2', coupling: 1 })),
          ...column(-0.8, -0.4, -1.8, el('L2', 'inductor', { inductance: 160 })),
          ...row(-0.4, -0.8, 1.4, el('A2', 'ammeter'), el('R3', 'resistor', { resistance: 0.1 })),
          ...column(1.4, -0.4, -1.8, el('L3', 'inductor', { inductance: 160, partnerId: 'L4', coupling: 1 })),
          ...column(2, -0.4, -1.8, el('L4', 'inductor', { inductance: 10 })),
          ...column(3.2, -0.4, -1.8, el('R4', 'resistor', { resistance: 2 })),
          ...wires('a', [-3.2, -0.4], [-1.4, -0.4]),
          ...wires('b', [-3.2, -1.8], [-1.4, -1.8]),
          ...wires('c', [-0.8, -1.8], [1.4, -1.8]),
          ...wires('d', [2, -0.4], [3.2, -0.4]),
          ...wires('e', [2, -1.8], [3.2, -1.8]),
        ]),
    },
    {
      id: 'ac-crossover',
      name: '低い音と高い音を分ける回路',
      description:
        '0.2 Hz の G1 と 5 Hz の G2 を直列にして、2 つのスピーカーに見立てた抵抗へ送ります。コイルを通る A1 には、ゆっくりした揺れが、コンデンサーを通る A2 には、速い揺れが流れます。コイルは速い変化を、コンデンサーはゆっくりした変化を通しにくいためです。A1 と A2 を選んでグラフを比べてください。',
      camera: CAMERA,
      build: () =>
        network([
          ...column(-2, 1.4, -1, ...lowAndHigh(3, 0.2, 3, 5)),
          ...column(-0.2, 1.4, -1, el('A1', 'ammeter'), el('L1', 'inductor', { inductance: 0.32 }), el('R1', 'resistor', { resistance: 2 })),
          ...column(1.6, 1.4, -1, el('A2', 'ammeter'), el('C1', 'capacitor', { capacitance: 0.08 }), el('R2', 'resistor', { resistance: 2 })),
          ...wires('w', [-2, 1.4], [1.6, 1.4]),
          ...wires('v', [-2, -1], [1.6, -1]),
        ]),
    },
    {
      id: 'ac-lowpass',
      name: '低域通過フィルターで雑音を消す',
      description:
        '0.25 Hz の信号 G1 に、8 Hz の雑音 G2 が混ざっています。V1 のグラフは細かくぎざぎざに揺れますが、抵抗とコンデンサーを通したあとの V2 には、ゆっくりした揺れだけが残ります。速い揺れでは、コンデンサーがほとんど充電されないうちに向きが変わるためです。',
      camera: { ...CAMERA, x: 0.2, minWidth: 6.4 },
      build: () =>
        network([
          ...column(-2.4, 1.4, -1, ...lowAndHigh(3, 0.25, 1, 8)),
          ...column(-1, 1.4, -1, el('V1', 'voltmeter')),
          ...wires('w', [-2.4, 1.4], [-1, 1.4]),
          ...row(1.4, -1, 0.8, el('R1', 'resistor', { resistance: 1 })),
          ...column(0.8, 1.4, -1, el('C1', 'capacitor', { capacitance: 0.2 })),
          ...column(2.2, 1.4, -1, el('V2', 'voltmeter')),
          ...wires('u', [0.8, 1.4], [2.2, 1.4]),
          ...wires('v', [-2.4, -1], [2.2, -1]),
        ]),
    },
    {
      id: 'ac-bridge',
      name: '交流ブリッジでコイルを測る',
      description:
        'L1（抵抗 1 Ω を含む）を、抵抗とコンデンサーで測るブリッジです。始めは C1 だけなので、まん中の V1 が振れます。6 秒でスイッチを閉じて容量を 0.25 F にすると、V1 は 0 になります。このとき L = R₁ × R₃ × C = 1 H とわかります。',
      camera: { ...CAMERA, x: 0.2, minWidth: 6.4 },
      build: () =>
        network(
          [
            ...column(-2.4, 1.6, -1.2, el('G1', 'ac', { amplitude: 6, frequency: 0.5 })),
            ...column(-1, 1.6, -1.2, el('R1', 'resistor', { resistance: 2 }), el('L1', 'inductor', { inductance: 1, resistance: 1 })),
            ...row(0.2, -1, 0.4, el('V1', 'voltmeter')),
            ...column(0.4, 1.6, 0.2, el('R2', 'resistor', { resistance: 4 })),
            ...column(0.4, 0.2, -1.2, el('R3', 'resistor', { resistance: 2 })),
            ...column(1.4, 1.6, 0.2, el('C1', 'capacitor', { capacitance: 0.1 })),
            ...column(2.4, 1.6, 0.2, el('C2', 'capacitor', { capacitance: 0.15 })),
            ...row(0.2, 1.4, 2.4, el('S1', 'switch', { closed: false })),
            ...wires('u', [0.4, 0.2], [1.4, 0.2]),
            ...wires('w', [-2.4, 1.6], [2.4, 1.6]),
            ...wires('v', [-2.4, -1.2], [0.4, -1.2]),
          ],
          [switchAt(6, 'S1', true)]
        ),
    },
    {
      id: 'ac-beat',
      name: '2 つの周波数の交流のうなり',
      description:
        '2 Hz と 2.2 Hz の交流電源を直列につなぎました。2 つの山が重なると電球が明るく光り、山と谷が重なると消えます。明滅の周期は 1 / (2.2 − 2) = 5 秒です。V1 を選ぶと、振れ幅がふくらんだり縮んだりするグラフが見えます。',
      camera: CAMERA,
      build: () =>
        network([
          ...column(-1.6, 1.4, -1, el('G1', 'ac', { amplitude: 3, frequency: 2 }), el('G2', 'ac', { amplitude: 3, frequency: 2.2 })),
          ...column(0.2, 1.4, -1, el('M1', 'bulb', { resistance: 1, warmCurrent: 1.5 })),
          ...column(1.6, 1.4, -1, el('V1', 'voltmeter')),
          ...wires('w', [-1.6, 1.4], [1.6, 1.4]),
          ...wires('v', [-1.6, -1], [1.6, -1]),
        ]),
    },
    {
      id: 'ac-leakage-flux',
      name: '変圧器の漏れ磁束',
      description:
        'どちらも巻き数の比は 1 : 2 で、1 次側は最大 3 V です。上は磁束がすべて 2 次側を貫くので、V1 の最大値は 2 倍の 6 V になります。下は 2 つのコイルが離れていて、磁束の 6 割しか届かないので、V2 の最大値は 3.6 V にとどまります。',
      camera: { ...CAMERA, pixelsPerMeter: 78, minWidth: 6.6 },
      build: () =>
        network(
          [1, 0.6].flatMap((coupling, i) => {
            const top = 1.8 - i * 2.2;
            const bottom = top - 1.4;
            const [a, b] = [2 * i + 1, 2 * i + 2];
            const right = i === 0 ? -0.2 : 0.2;
            return [
              ...column(-2.6, top, bottom, el(`G${i + 1}`, 'ac', { amplitude: 3, frequency: 0.5 })),
              ...column(-0.8, top, bottom, el(`L${a}`, 'inductor', { inductance: 2, partnerId: `L${b}`, coupling })),
              ...column(right, top, bottom, el(`L${b}`, 'inductor', { inductance: 8 })),
              ...column(1.2, top, bottom, el(`R${i + 1}`, 'resistor', { resistance: 500 })),
              ...column(2.4, top, bottom, el(`V${i + 1}`, 'voltmeter')),
              ...wires(`a${a}`, [-2.6, top], [-0.8, top]),
              ...wires(`b${a}`, [-2.6, bottom], [-0.8, bottom]),
              ...wires(`c${a}`, [right, top], [2.4, top]),
              ...wires(`d${a}`, [right, bottom], [2.4, bottom]),
            ];
          })
        ),
    },
  ],
});

/** 値が図に短く出るように、有効数字 4 桁にする */
function rounded(value: number): number {
  return Number(value.toPrecision(4));
}

/** 電源までの導線の、ごく小さい抵抗。まったくないと、コンデンサーの電流を計器が正しく読めない */
const leadResistance = (id: string, resistance = 0.01) => el(id, 'resistor', { resistance });

/** 直列にした、ゆっくりした交流と速い交流 */
function lowAndHigh(low: number, lowFrequency: number, high: number, highFrequency: number): Element[] {
  return [
    el('G1', 'ac', { amplitude: low, frequency: lowFrequency }),
    el('G2', 'ac', { amplitude: high, frequency: highFrequency }),
  ];
}

/** 実効値が同じ直流と交流に、同じ電球と、確かめたい部品をつなぐ */
function bulbsOnDcAndAc(tested: (n: number) => Element): WorldState {
  return network([
    ...column(-2.2, 1.2, -1, el('E1', 'battery', { voltage: 3 })),
    ...row(1.2, -2.2, -0.8, el('A1', 'ammeter')),
    ...column(-0.8, 1.2, -1, el('M1', 'bulb', { warmCurrent: 1 }), tested(1)),
    ...wires('v', [-2.2, -1], [-0.8, -1]),
    ...column(0.8, 1.2, -1, el('G1', 'ac', { amplitude: rounded(3 * Math.SQRT2), frequency: 1 })),
    ...row(1.2, 0.8, 2.2, el('A2', 'ammeter')),
    ...column(2.2, 1.2, -1, el('M2', 'bulb', { warmCurrent: 1 }), tested(2)),
    ...wires('u', [0.8, -1], [2.2, -1]),
  ]);
}

interface SeriesRlc {
  amplitude: number;
  frequency: number;
  resistance: number;
  inductance: number;
  capacitance: number;
  current?: number;
  charge?: number;
}

/** R・L・C を横に並べ、それぞれに電圧計を付ける */
function seriesRlc({ amplitude, frequency, resistance, inductance, capacitance, current = 0, charge = 0 }: SeriesRlc) {
  const nodes = [-2, -0.6, 0.8, 2.2];
  return network([
    ...row(1.4, -2, 2.2,
      el('R1', 'resistor', { resistance }),
      el('L1', 'inductor', { inductance, current }),
      el('C1', 'capacitor', { capacitance, charge })
    ),
    ...row(0.2, -2, 2.2, el('V1', 'voltmeter'), el('V2', 'voltmeter'), el('V3', 'voltmeter')),
    ...nodes.flatMap((x, i) => wires(`n${i}`, [x, 1.4], [x, 0.2])),
    ...wires('a', [-2, 0.2], [-2, -1]),
    ...wires('b', [2.2, 0.2], [2.2, -1]),
    ...row(-1, -2, 2.2, el('G1', 'ac', { amplitude, frequency }), el('A1', 'ammeter')),
  ]);
}
