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

/** 横 3.6 m ほどの回路と、その右の値までが入る視点 */
const CAMERA = { x: 0.2, y: 0.2, pixelsPerMeter: 80, minWidth: 5.6 };

export default definePresets({
  field: '電磁気学',
  category: '自己誘導と相互誘導',
  presets: [
    {
      id: 'ind-rise',
      name: 'コイルの電流の立ち上がり',
      description:
        '1 秒でスイッチを閉じます。コイルが電流の変化を妨げるので、A1 と A2 の電流は 0 から少しずつ増え、どちらも E/R = 3 A に近づきます。始めの増え方は E/L で決まり、L が 2 倍の右は、増え方が半分です。3 A の 63% になるまでの時間 L/R は、左が 1 秒、右が 2 秒です。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2, 1.4, -1, el('E1', 'battery', { voltage: 6 })),
            ...row(1.4, -2, -0.6, el('S1', 'switch', { closed: false })),
            ...column(-0.6, 1.4, -1, el('A1', 'ammeter'), el('R1', 'resistor'), el('L1', 'inductor', { inductance: 2 })),
            ...column(1.2, 1.4, -1, el('A2', 'ammeter'), el('R2', 'resistor'), el('L2', 'inductor', { inductance: 4 })),
            ...wires('w', [-0.6, 1.4], [1.2, 1.4]),
            ...wires('v', [-2, -1], [1.2, -1]),
          ],
          [switchAt(1, 'S1', true)]
        ),
    },
    {
      id: 'ind-bulb-flash',
      name: 'スイッチを切ると光る電球',
      description:
        '電球 M1 と並べたコイルに、始めから 3 A が流れています。1.5 秒でスイッチを開くと、コイルが 3 A を保とうとして、それまで 1 A に満たなかった電球に逆向きに流し込みます。V1 の大きさは電池の 3 V の 6 倍を超え、電球は切った直後だけ強く光って消えます。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2, 1.4, -1, el('E1', 'battery', { voltage: 3 })),
            ...row(1.4, -2, -0.6, el('S1', 'switch')),
            ...column(-0.6, 1.4, -1, el('L1', 'inductor', { inductance: 4, resistance: 1, current: 3 })),
            ...column(0.6, 1.4, -1, el('A1', 'ammeter'), el('M1', 'bulb', { resistance: 2, warmCurrent: 0.5 })),
            ...column(1.8, 1.4, -1, el('V1', 'voltmeter')),
            ...wires('w', [-0.6, 1.4], [0.6, 1.4], [1.8, 1.4]),
            ...wires('v', [-2, -1], [1.8, -1]),
          ],
          [switchAt(1.5, 'S1', false)]
        ),
    },
    {
      id: 'ind-delayed-bulb',
      name: 'コイルの側だけ遅れてつく電球',
      description:
        '同じ電球を 2 つ並べ、左には 1 Ω の抵抗、右には巻き線の抵抗が 1 Ω のコイルを直列につなぎました。1 秒でスイッチを閉じると、M1 はすぐにつき、M2 は遅れて明るくなります。コイルが電流の増えるのを妨げるためで、十分にたつと A1 と A2 は同じ値になります。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2, 1.4, -1, el('E1', 'battery', { voltage: 6 })),
            ...row(1.4, -2, -0.6, el('S1', 'switch', { closed: false })),
            ...column(-0.6, 1.4, -1, el('A1', 'ammeter'), el('M1', 'bulb', { warmCurrent: 1 }), el('R1', 'resistor', { resistance: 1 })),
            ...column(1.2, 1.4, -1, el('A2', 'ammeter'), el('M2', 'bulb', { warmCurrent: 1 }), el('L1', 'inductor', { inductance: 6, resistance: 1 })),
            ...wires('w', [-0.6, 1.4], [1.2, 1.4]),
            ...wires('v', [-2, -1], [1.2, -1]),
          ],
          [switchAt(1, 'S1', true)]
        ),
    },
    {
      id: 'ind-energy-heat',
      name: 'コイルのエネルギーが熱になる',
      description:
        '電源から切り離した直後の、3 A が流れる 2 H のコイルです。上は 1 Ω、下は 4 Ω の抵抗につながっています。下は V2 が大きく、4 倍の速さで電流が消えますが、出る熱はどちらも LI²/2 = 9 J です。「解析」のジュール熱が、2 つの合計の 18 J に近づきます。',
      camera: CAMERA,
      build: () =>
        network(
          [1, 4].flatMap((resistance, i) => {
            const n = i + 1;
            const top = 1.6 - i * 2.2;
            const bottom = top - 1.4;
            return [
              ...column(-1.6, top, bottom, el(`L${n}`, 'inductor', { inductance: 2, current: -3 })),
              ...row(top, -1.6, 0.2, el(`A${n}`, 'ammeter')),
              ...column(0.2, top, bottom, el(`R${n}`, 'resistor', { resistance })),
              ...column(1.4, top, bottom, el(`V${n}`, 'voltmeter')),
              ...wires(`w${n}`, [0.2, top], [1.4, top]),
              ...wires(`v${n}`, [-1.6, bottom], [1.4, bottom]),
            ];
          })
        ),
    },
    {
      id: 'ind-flyback-diode',
      name: '還流ダイオード',
      description:
        '2 A が流れるコイルを、1 秒でどちらも電池から切り離します。上は、切れたあとの電流がダイオード D1 を回って静かに減り、V1 は 0 V のままです。下は 50 Ω の抵抗にしか逃げられないので、V2 の大きさが一瞬 80 V を超えます。この高い電圧が、スイッチの火花のもとです。',
      camera: { ...CAMERA, pixelsPerMeter: 78 },
      build: () =>
        network(
          [1.6, -0.6].flatMap((top, i) => {
            const n = i + 1;
            const bottom = top - 1.4;
            return [
              ...column(-2, top, bottom, el(`E${n}`, 'battery', { voltage: 4 })),
              ...row(top, -2, -0.8, el(`S${n}`, 'switch')),
              ...column(-0.8, top, bottom, el(`L${n}`, 'inductor', { inductance: 6, resistance: 2, current: 2 })),
              ...(i === 0
                ? [part('D1', 'diode', [0.4, bottom], [0.4, top])]
                : column(0.4, top, bottom, el('R1', 'resistor', { resistance: 50 }))),
              ...column(1.6, top, bottom, el(`V${n}`, 'voltmeter')),
              ...wires(`w${n}`, [-0.8, top], [0.4, top], [1.6, top]),
              ...wires(`v${n}`, [-2, bottom], [1.6, bottom]),
            ];
          }),
          [switchAt(1, 'S1', false), switchAt(1, 'S2', false)]
        ),
    },
    {
      id: 'ind-series-parallel',
      name: 'コイルの直列と並列',
      description:
        '同じ 6 H のコイルを、1 つだけ・2 つ直列・2 つ並列にして、1 秒で 3 V の電池につなぎます。閉じた直後の電流の増え方は、直列が 1 つのときの半分、並列が 2 倍です。合成の L が、抵抗と同じ規則で 12 H と 3 H になるためです。どの枝も、抵抗で決まる 3 A に近づきます。',
      camera: { x: 0.3, y: 0.2, pixelsPerMeter: 76, minWidth: 6.4 },
      build: () => {
        const coil = (n: number) => el(`L${n}`, 'inductor', { inductance: 6 });
        const head = (n: number) => [el(`A${n}`, 'ammeter'), el(`R${n}`, 'resistor', { resistance: 1 })];
        return network(
          [
            ...column(-2.6, 1.6, -1.2, el('E1', 'battery', { voltage: 3 })),
            ...row(1.6, -2.6, -1.4, el('S1', 'switch', { closed: false })),
            ...column(-1.4, 1.6, 0.2, ...head(1)),
            ...column(-1.4, 0.2, -1.2, coil(1)),
            ...column(0, 1.6, 0.2, ...head(2)),
            ...column(0, 0.2, -1.2, coil(2), coil(3)),
            ...column(1.4, 1.6, 0.2, ...head(3)),
            ...column(1.4, 0.2, -1.2, coil(4)),
            ...column(2.4, 0.2, -1.2, coil(5)),
            ...wires('u', [1.4, 0.2], [2.4, 0.2]),
            ...wires('w', [-1.4, 1.6], [0, 1.6], [1.4, 1.6]),
            ...wires('v', [-2.6, -1.2], [2.4, -1.2]),
          ],
          [switchAt(1, 'S1', true)]
        );
      },
    },
    {
      id: 'ind-series-aiding',
      name: '向かい合わせのコイルの直列',
      description:
        '近くに置いた 2 H のコイルを 2 つ直列にしました。相互インダクタンス M は 1 H です。左は磁束が強め合って合成の L が 2 + 2 + 2M = 6 H、右は片方の向きが逆で打ち消し合い、2 + 2 − 2M = 2 H です。1 秒でスイッチを閉じると、右の電流は左の 3 倍の速さで増え始めます。黒い点は、巻き始めの側です。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2, 1.6, -1.2, el('E1', 'battery', { voltage: 6 })),
            ...row(1.6, -2, -0.6, el('S1', 'switch', { closed: false })),
            ...[0.5, -0.5].flatMap((coupling, i) => [
              ...column(
                -0.6 + i * 1.8,
                1.6,
                -1.2,
                el(`A${i + 1}`, 'ammeter'),
                el(`R${i + 1}`, 'resistor', { resistance: 2 }),
                el(`L${2 * i + 1}`, 'inductor', { inductance: 2, partnerId: `L${2 * i + 2}`, coupling }),
                el(`L${2 * i + 2}`, 'inductor', { inductance: 2 })
              ),
            ]),
            ...wires('w', [-0.6, 1.6], [1.2, 1.6]),
            ...wires('v', [-2, -1.2], [1.2, -1.2]),
          ],
          [switchAt(1, 'S1', true)]
        ),
    },
    {
      id: 'ind-mutual-switch',
      name: 'スイッチで 2 次側に出る電流',
      description:
        '左の回路のスイッチを 1 秒で閉じ、5 秒で開きます。右の回路には電池がありませんが、A2 は閉じたときと開いたときに一瞬だけ振れ、向きは逆です。左の電流が変わらないあいだは、コイルを貫く磁束も変わらないので、右には流れません。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2.2, 1.4, -1, el('E1', 'battery', { voltage: 6 }), el('R1', 'resistor', { resistance: 3 })),
            ...row(1.4, -2.2, -0.4, el('S1', 'switch', { closed: false }), el('A1', 'ammeter')),
            ...column(-0.4, 1.4, -1, el('L1', 'inductor', { inductance: 1, partnerId: 'L2', coupling: 0.95 })),
            ...column(0.4, 1.4, -1, el('L2', 'inductor', { inductance: 1 })),
            ...row(1.4, 0.4, 1.8, el('A2', 'ammeter')),
            ...column(1.8, 1.4, -1, el('R2', 'resistor', { resistance: 3 })),
            ...wires('v', [-2.2, -1], [-0.4, -1]),
            ...wires('u', [0.4, -1], [1.8, -1]),
          ],
          [switchAt(1, 'S1', true), switchAt(5, 'S1', false)]
        ),
    },
    {
      id: 'ind-winding-direction',
      name: '巻く向きと 2 次側の電圧の向き',
      description:
        '上と下は、右のコイルを巻く向きだけが逆です。同じ交流につなぐと、V1 と V2 は大きさが同じで、符号がいつも逆になります。黒い点の付いた端どうしに、同じ向きの電圧が生じます。',
      camera: { x: 0.4, y: 0.2, pixelsPerMeter: 76, minWidth: 6.4 },
      build: () =>
        network(
          [1.6, -0.6].flatMap((top, i) => {
            const bottom = top - 1.4;
            const [a, b] = [2 * i + 1, 2 * i + 2];
            return [
              ...column(-2, top, bottom, el(`G${i + 1}`, 'ac', { amplitude: 3, frequency: 0.25 })),
              ...column(-0.4, top, bottom, el(`L${a}`, 'inductor', { inductance: 1, partnerId: `L${b}`, coupling: i === 0 ? 1 : -1 })),
              ...column(0.4, top, bottom, el(`L${b}`, 'inductor', { inductance: 1 })),
              ...column(1.4, top, bottom, el(`R${i + 1}`, 'resistor', { resistance: 5 })),
              ...column(2.4, top, bottom, el(`V${i + 1}`, 'voltmeter')),
              ...wires(`w${a}`, [-2, top], [-0.4, top]),
              ...wires(`v${a}`, [-2, bottom], [-0.4, bottom]),
              ...wires(`w${b}`, [0.4, top], [2.4, top]),
              ...wires(`v${b}`, [0.4, bottom], [2.4, bottom]),
            ];
          })
        ),
    },
    {
      id: 'ind-ignition',
      name: '点火コイル',
      description:
        '6 V の電池で左のコイルに電流をため、2 秒・7 秒・12 秒にスイッチを開きます。1 次側の電流が急に消えるので、巻き数が 10 倍（L が 100 倍）の 2 次側に、約 200 V の電圧が一瞬だけ出ます。V1 を選ぶと、グラフに鋭い山が並びます。自動車のプラグの火花は、これで飛ばします。',
      camera: { ...CAMERA, minWidth: 6.8 },
      build: () =>
        network(
          [
            ...column(-2.6, 1.4, -1, el('E1', 'battery', { voltage: 6 }), el('R1', 'resistor', { resistance: 1 })),
            ...row(1.4, -2.6, -0.8, el('S1', 'switch'), el('A1', 'ammeter')),
            ...column(-0.8, 1.4, -1, el('L1', 'inductor', { inductance: 0.5, partnerId: 'L2', coupling: 0.98 })),
            ...column(0, 1.4, -1, el('L2', 'inductor', { inductance: 50 })),
            ...column(1.2, 1.4, -1, el('R2', 'resistor', { resistance: 400 })),
            ...column(2.4, 1.4, -1, el('V1', 'voltmeter')),
            ...wires('v', [-2.6, -1], [-0.8, -1]),
            ...wires('u', [0, -1], [2.4, -1]),
            ...wires('t', [0, 1.4], [2.4, 1.4]),
          ],
          [2, 7, 12].flatMap((t) => [switchAt(t, 'S1', false), switchAt(t + 2, 'S1', true)])
        ),
    },
    {
      id: 'ind-boost-chopper',
      name: '昇圧チョッパー',
      description:
        'スイッチを 0.2 秒ごとに入れたり切ったりします。閉じているあいだにコイルにエネルギーがたまり、開くとコイルの電圧が電池に加わって、ダイオードの先へ送り込まれます。V1 は電池の 3 V の 2 倍の、約 6 V に落ち着きます。12 秒で切り替えを止めると、V1 は 3 V に戻ります。',
      camera: { ...CAMERA, minWidth: 6.4 },
      build: () =>
        network(
          [
            ...column(-2.2, 1.2, -1, el('E1', 'battery', { voltage: 3 })),
            ...row(1.2, -2.2, -0.8, el('L1', 'inductor', { inductance: 1 })),
            ...column(-0.8, 1.2, -1, el('S1', 'switch', { closed: false })),
            ...row(1.2, -0.8, 0.2, el('D1', 'diode')),
            ...column(0.2, 1.2, -1, el('C1', 'capacitor', { capacitance: 0.3, charge: 0.9 })),
            ...column(1.2, 1.2, -1, el('R1', 'resistor', { resistance: 6 })),
            ...column(2.2, 1.2, -1, el('V1', 'voltmeter')),
            ...wires('w', [0.2, 1.2], [2.2, 1.2]),
            ...wires('v', [-2.2, -1], [2.2, -1]),
          ],
          chopping('S1', 0, 12, 0.4, 0.5)
        ),
    },
    {
      id: 'ind-buck-chopper',
      name: '降圧チョッパー',
      description:
        '12 V の電池につながるスイッチを、0.4 秒の周期で入れたり切ったりします。始めの 8 秒は、入れている時間が 25% で、V1 は 3 V のまわりに落ち着きます。次の 8 秒は 75% にするので、9 V のまわりに上がります。切れているあいだも、コイルの電流がダイオードを回って流れ続けます。',
      camera: { ...CAMERA, minWidth: 6.4 },
      build: () =>
        network(
          [
            ...column(-2.2, 1.2, -1, el('E1', 'battery', { voltage: 12 })),
            ...row(1.2, -2.2, -1, el('S1', 'switch', { closed: false })),
            part('D1', 'diode', [-1, -1], [-1, 1.2]),
            ...row(1.2, -1, 0.2, el('L1', 'inductor', { inductance: 1 })),
            ...column(0.2, 1.2, -1, el('C1', 'capacitor', { capacitance: 0.2 })),
            ...column(1.2, 1.2, -1, el('R1', 'resistor', { resistance: 2 })),
            ...column(2.2, 1.2, -1, el('V1', 'voltmeter')),
            ...wires('w', [0.2, 1.2], [2.2, 1.2]),
            ...wires('v', [-2.2, -1], [2.2, -1]),
          ],
          [...chopping('S1', 0, 8, 0.4, 0.25), ...chopping('S1', 8, 16, 0.4, 0.75)]
        ),
    },
  ],
});

/** from 秒から to 秒まで、周期 period のうち duty の割合だけスイッチを閉じる */
function chopping(id: string, from: number, to: number, period: number, duty: number): WorldEvent[] {
  return Array.from({ length: Math.round((to - from) / period) }, (_, i) => {
    const start = Number((from + i * period).toFixed(3));
    return [switchAt(start, id, true), switchAt(Number((start + duty * period).toFixed(3)), id, false)];
  }).flat();
}
