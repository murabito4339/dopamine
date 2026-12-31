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

const view = (x: number, y: number, minWidth: number, pixelsPerMeter = 80) => ({
  x,
  y,
  pixelsPerMeter,
  minWidth,
});

/** 電気回路・抵抗と電池だけの回路 */
export default definePresets({
  field: '電磁気学',
  category: '直流回路',
  presets: [
    {
      id: 'dc-series-parallel',
      name: '抵抗の直列と並列',
      description:
        '6 V の電池に、2 Ω の抵抗 2 つをつなぎます。左の直列では合成抵抗が 4 Ω になって 1.5 A、右の並列では 1 Ω になって 6 A が流れます。右の抵抗を選ぶと、電流が 3 A ずつに分かれているのがわかります。',
      camera: view(0.1, 0.2, 6.4),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-2.6, -0.8], [-2.6, 1.2], { voltage: 6 }),
          part('A1', 'ammeter', [-2.6, 1.2], [-1.4, 1.2]),
          part('R1', 'resistor', [-1.4, 1.2], [-1.4, 0.2]),
          part('R2', 'resistor', [-1.4, 0.2], [-1.4, -0.8]),
          ...wires('v', [-2.6, -0.8], [-1.4, -0.8]),
          part('E2', 'battery', [0, -0.8], [0, 1.2], { voltage: 6 }),
          part('A2', 'ammeter', [0, 1.2], [1.2, 1.2]),
          part('R3', 'resistor', [1.2, 1.2], [1.2, -0.8]),
          part('R4', 'resistor', [2.4, 1.2], [2.4, -0.8]),
          ...wires('w', [1.2, 1.2], [2.4, 1.2]),
          ...wires('u', [0, -0.8], [2.4, -0.8]),
        ]),
    },
    {
      id: 'dc-terminal-voltage',
      name: '内部抵抗と端子電圧',
      description:
        '起電力 12 V、内部抵抗 2 Ω の電池です。2 秒と 4 秒に抵抗を並列に足すと、電流は 2 → 3 → 4 A と増えます。電池の中で 2 Ω × I だけ電圧が下がるので、端子電圧 V1 は 8 → 6 → 4 V になります。',
      camera: view(0.3, 0.2, 6.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -0.8], [-2.4, 0.2], { voltage: 12, resistance: 2 }),
            part('A1', 'ammeter', [-2.4, 0.2], [-2.4, 1.2]),
            part('V1', 'voltmeter', [-1.2, 1.2], [-1.2, -0.8]),
            part('R1', 'resistor', [0, 1.2], [0, -0.8], { resistance: 4 }),
            part('S1', 'switch', [1.2, 1.2], [1.2, 0.2], { closed: false }),
            part('R2', 'resistor', [1.2, 0.2], [1.2, -0.8], { resistance: 4 }),
            part('S2', 'switch', [2.4, 1.2], [2.4, 0.2], { closed: false }),
            part('R3', 'resistor', [2.4, 0.2], [2.4, -0.8], { resistance: 2 }),
            ...wires('w', [-2.4, 1.2], [2.4, 1.2]),
            ...wires('v', [-2.4, -0.8], [2.4, -0.8]),
          ],
          [switchAt(2, 'S1'), switchAt(4, 'S2')]
        ),
    },
    {
      id: 'dc-maximum-power',
      name: '外部の抵抗で使う電力の最大',
      description:
        '起電力 6 V、内部抵抗 2 Ω の電池に、0.5・2・8 Ω の抵抗をつなぎました。使う電力 I²R は、内部抵抗と等しいまん中の 2 Ω で最大の 4.5 W になり、両側はどちらも 2.88 W です。抵抗を選ぶと、消費電力が出ます。',
      camera: view(0.4, 0.2, 6.8),
      build: () =>
        circuitWorld(
          [0.5, 2, 8].flatMap((resistance, i) => {
            const [x, n] = [-2.6 + i * 2.2, i + 1];
            return [
              part(`E${n}`, 'battery', [x, -0.8], [x, 1.2], { voltage: 6, resistance: 2 }),
              part(`A${n}`, 'ammeter', [x, 1.2], [x + 1.2, 1.2]),
              part(`R${n}`, 'resistor', [x + 1.2, 1.2], [x + 1.2, -0.8], { resistance }),
              ...wires(`v${n}`, [x, -0.8], [x + 1.2, -0.8]),
            ];
          })
        ),
    },
    {
      id: 'dc-battery-series-parallel',
      name: '電池の直列と並列',
      description:
        '内部抵抗 0.5 Ω の 1.5 V の電池で、電球をつけます。左上は 1 個、右上は 2 個の直列、下は 2 個の並列です。直列では電圧が 2 倍になって、いちばん明るくなります。並列の電圧は 1 個と同じですが、電池 1 個の電流が半分ほどですむので、内部抵抗での電圧の低下が小さく、1 個のときより少し明るくなります。',
      camera: view(0.3, 0.2, 5),
      build: () => {
        const cell = { voltage: 1.5, resistance: 0.5 };
        const lamp = { resistance: 0.6, warmCurrent: 1 };
        return circuitWorld([
          part('E1', 'battery', [-1.8, 0.8], [-1.8, 2.4], cell),
          part('A1', 'ammeter', [-1.8, 2.4], [-0.6, 2.4]),
          part('M1', 'bulb', [-0.6, 2.4], [-0.6, 0.8], lamp),
          ...wires('t', [-1.8, 0.8], [-0.6, 0.8]),
          part('E2', 'battery', [0.8, 0.8], [0.8, 1.6], cell),
          part('E3', 'battery', [0.8, 1.6], [0.8, 2.4], cell),
          part('A2', 'ammeter', [0.8, 2.4], [2, 2.4]),
          part('M2', 'bulb', [2, 2.4], [2, 0.8], lamp),
          ...wires('u', [0.8, 0.8], [2, 0.8]),
          part('E4', 'battery', [-1.4, -1.8], [-1.4, -0.2], cell),
          part('E5', 'battery', [-0.2, -1.8], [-0.2, -0.2], cell),
          ...wires('w', [-1.4, -0.2], [-0.2, -0.2]),
          part('A3', 'ammeter', [-0.2, -0.2], [1, -0.2]),
          part('M3', 'bulb', [1, -0.2], [1, -1.8], lamp),
          ...wires('v', [-1.4, -1.8], [1, -1.8]),
        ]);
      },
    },
    {
      id: 'dc-opposing-batteries',
      name: '逆向きにつないだ電池',
      description:
        '9 V と 3 V の電池を逆向きにつなぐと、差の 6 V だけが残り、2 A が流れます。E2 には正極から電流が流れ込んで充電されるので、端子電圧 V2 は起電力 3 V より高い 4 V です。放電する E1 では、逆に 9 V より低い 8 V になります。',
      camera: view(0.3, 0.2, 5.2),
      build: () =>
        circuitWorld([
          part('V1', 'voltmeter', [-1.8, 1.2], [-1.8, -0.8]),
          part('E1', 'battery', [-0.6, -0.8], [-0.6, 1.2], { voltage: 9, resistance: 0.5 }),
          part('R1', 'resistor', [-0.6, 1.2], [0.6, 1.2], { resistance: 2 }),
          part('E2', 'battery', [0.6, -0.8], [0.6, 1.2], { voltage: 3, resistance: 0.5 }),
          part('V2', 'voltmeter', [1.8, 1.2], [1.8, -0.8]),
          part('A1', 'ammeter', [0.6, -0.8], [-0.6, -0.8]),
          ...wires('a', [-1.8, 1.2], [-0.6, 1.2]),
          ...wires('b', [-1.8, -0.8], [-0.6, -0.8]),
          ...wires('c', [0.6, 1.2], [1.8, 1.2]),
          ...wires('d', [0.6, -0.8], [1.8, -0.8]),
        ]),
    },
    {
      id: 'dc-three-batteries',
      name: '3 つの電池を含む 2 つの閉路',
      description:
        '左の閉路では 9 − 4 = 1 × I₁ + 2 × I₂、右の閉路では 4 − 2 = 2 × I₃ − 2 × I₂ となり、I₁ = I₂ + I₃ と合わせて解くと、3 A・1 A・2 A です。電流計は上向きを正に読むので、E2 と E3 では負の値になり、充電されています。',
      camera: view(0.3, 0.2, 5.2),
      build: () =>
        circuitWorld([
          ...[
            { voltage: 9, resistance: 1 },
            { voltage: 4, resistance: 2 },
            { voltage: 2, resistance: 2 },
          ].flatMap(({ voltage, resistance }, i) => {
            const [x, n] = [-1.6 + i * 1.6, i + 1];
            return [
              part(`E${n}`, 'battery', [x, -1.4], [x, -0.4], { voltage }),
              part(`R${n}`, 'resistor', [x, -0.4], [x, 0.8], { resistance }),
              part(`A${n}`, 'ammeter', [x, 0.8], [x, 1.8]),
            ];
          }),
          ...wires('w', [-1.6, 1.8], [1.6, 1.8]),
          ...wires('v', [-1.6, -1.4], [1.6, -1.4]),
        ]),
    },
    {
      id: 'dc-shorting-switches',
      name: 'スイッチで変わる合成抵抗',
      description:
        '3 Ω・1 Ω・2 Ω の直列に 12 V をかけます。2 秒に S1、4 秒に S2 を閉じると、並んだ抵抗は両端が導線でつながって電流が流れなくなります。全体の抵抗が 6 → 3 → 2 Ω と減り、電流は 2 → 4 → 6 A と増えます。',
      camera: view(0.3, 0.4, 5.2),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-1.8, -0.8], [-1.8, 1], { voltage: 12 }),
            part('R1', 'resistor', [-1.4, 1], [-0.2, 1], { resistance: 3 }),
            part('S1', 'switch', [-1.4, 1.8], [-0.2, 1.8], { closed: false }),
            ...wires('a', [-1.8, 1], [-1.4, 1], [-1.4, 1.8]),
            ...wires('b', [-0.2, 1.8], [-0.2, 1], [0.2, 1], [0.2, 1.8]),
            part('R2', 'resistor', [0.2, 1], [1.4, 1], { resistance: 1 }),
            part('S2', 'switch', [0.2, 1.8], [1.4, 1.8], { closed: false }),
            ...wires('c', [1.4, 1.8], [1.4, 1], [1.8, 1]),
            part('R3', 'resistor', [1.8, 1], [1.8, -0.8], { resistance: 2 }),
            part('A1', 'ammeter', [1.8, -0.8], [-1.8, -0.8]),
          ],
          [switchAt(2, 'S1'), switchAt(4, 'S2')]
        ),
    },
    {
      id: 'dc-ground-potential',
      name: '電位の基準と各点の電位',
      description:
        '下の線を電位の基準 (0 V) にして、抵抗 R2 と R3 の間につなぎました。電圧計は各点の電位です。電池で −6 V から +6 V へ上がり、R1 で 2 V、R2 で 4 V 下がって 0 V に戻ります。基準をどこに取っても、2 点の電位の差は変わりません。',
      camera: view(0.3, 0.2, 6),
      build: () =>
        circuitWorld([
          part('V1', 'voltmeter', [-2.4, 0.8], [-2.4, -1]),
          part('E1', 'battery', [-2.4, 0.8], [-1.2, 0.8], { voltage: 12 }),
          part('V2', 'voltmeter', [-1.2, 0.8], [-1.2, -1]),
          part('R1', 'resistor', [-1.2, 0.8], [0, 0.8], { resistance: 1 }),
          part('V3', 'voltmeter', [0, 0.8], [0, -1]),
          part('R2', 'resistor', [0, 0.8], [1.2, 0.8], { resistance: 2 }),
          part('R3', 'resistor', [1.2, 0.8], [2.4, 0.8], { resistance: 3 }),
          part('A1', 'ammeter', [2.4, 1.8], [-2.4, 1.8]),
          ...wires('w', [2.4, 0.8], [2.4, 1.8]),
          ...wires('u', [-2.4, 1.8], [-2.4, 0.8]),
          ...wires('v', [-2.4, -1], [1.2, -1], [1.2, 0.8]),
        ]),
    },
    {
      id: 'dc-resistor-ladder',
      name: 'はしご形の抵抗と黄金比',
      description:
        '1 Ω の抵抗を、はしごの形に 1 段・2 段・4 段とつなぎ、10 V をかけます。電流は 5 A、6 A、6.18 A と、段を増やすほど変わらなくなります。合成抵抗は 2、1.667、1.619 Ω となり、無限に続けると黄金比 1.618 Ω に近づきます。',
      camera: view(0, 0.2, 6.6),
      build: () => {
        let resistors = 0;
        const ladder = (n: number, x: number, y: number, stages: number) => [
          part(`E${n}`, 'battery', [x, y], [x, y + 0.8], { voltage: 10 }),
          part(`A${n}`, 'ammeter', [x, y + 0.8], [x, y + 1.6]),
          ...Array.from({ length: stages }, (_, i) => x + 1.2 * i).flatMap((left) => [
            part(`R${++resistors}`, 'resistor', [left, y + 1.6], [left + 1.2, y + 1.6], { resistance: 1 }),
            part(`R${++resistors}`, 'resistor', [left + 1.2, y + 1.6], [left + 1.2, y], { resistance: 1 }),
          ]),
          ...wires(`v${n}`, [x, y], [x + 1.2 * stages, y]),
        ];
        return circuitWorld([
          ...ladder(1, -2.8, 0.8, 1),
          ...ladder(2, -0.4, 0.8, 2),
          ...ladder(3, -2.8, -1.8, 4),
        ]);
      },
    },
    {
      id: 'dc-resistor-cube',
      name: '立方体の 12 本の抵抗',
      description:
        '6 Ω の抵抗 12 本を立方体の辺に並べ、手前の左下から、いちばん遠い奥の右上へ 30 V をかけます。対称なので電流は 3 等分されて 2 A になり、次の頂点で半分の 1 A に分かれます。全体の電流は 6 A で、合成抵抗は 5R/6 = 5 Ω です。',
      camera: view(0.6, -0.3, 6.4, 76),
      build: () => {
        const R = { resistance: 6 };
        const [o, i] = [2.4, 0.6];
        return circuitWorld([
          // 手前の面 (外側の正方形)。2 か所に電流計を入れる
          part('R1', 'resistor', [-o, -o], [0, -o], R),
          part('A2', 'ammeter', [0, -o], [o, -o]),
          part('R2', 'resistor', [o, -o], [o, 0.4], R),
          part('A3', 'ammeter', [o, 0.4], [o, o]),
          part('R3', 'resistor', [-o, o], [o, o], R),
          part('R4', 'resistor', [-o, -o], [-o, o], R),
          // 奥の面 (内側の正方形)
          part('R5', 'resistor', [-i, -i], [i, -i], R),
          part('R6', 'resistor', [i, -i], [i, i], R),
          part('R7', 'resistor', [-i, i], [i, i], R),
          part('R8', 'resistor', [-i, -i], [-i, i], R),
          // 手前と奥をつなぐ辺
          part('R9', 'resistor', [-o, -o], [-i, -i], R),
          part('R10', 'resistor', [o, -o], [i, -i], R),
          part('R11', 'resistor', [-o, o], [-i, i], R),
          part('R12', 'resistor', [o, o], [i, i], R),
          // 奥の右上から出る線は、手前の右の辺と交わるだけでつながらない
          ...wires('w', [i, i], [3.4, i], [3.4, -3.2]),
          part('E1', 'battery', [3.4, -3.2], [0.6, -3.2], { voltage: 30 }),
          part('A1', 'ammeter', [0.6, -3.2], [-o, -3.2]),
          ...wires('v', [-o, -3.2], [-o, -o]),
        ]);
      },
    },
    {
      id: 'dc-equipotential-points',
      name: '対称な回路の等電位の点',
      description:
        '同じ抵抗 3 つずつの道が 2 本あります。上と下の対応する点は電位が等しいので、2 秒と 4 秒にスイッチで結んでも、A2 と A3 に電流は流れません。全体の電流 A1 も 4 A のままです。',
      camera: view(0.2, 0.3, 5.6),
      build: () =>
        circuitWorld(
          [
            ...[1.8, 0].flatMap((y, row) =>
              [-2.2, -0.8, 0.6].map((x, i) =>
                part(`R${row * 3 + i + 1}`, 'resistor', [x, y], [x + 1.4, y])
              )
            ),
            ...[-0.8, 0.6].flatMap((x, i) => [
              part(`S${i + 1}`, 'switch', [x, 1.8], [x, 1], { closed: false }),
              part(`A${i + 2}`, 'ammeter', [x, 1], [x, 0]),
            ]),
            ...wires('a', [-2.2, 1.8], [-2.2, 0], [-2.2, -1]),
            ...wires('b', [2, 1.8], [2, 0], [2, -1]),
            part('E1', 'battery', [0, -1], [-2.2, -1], { voltage: 12 }),
            part('A1', 'ammeter', [2, -1], [0, -1]),
          ],
          [switchAt(2, 'S1'), switchAt(4, 'S2')]
        ),
    },
    {
      id: 'dc-delta-y',
      name: 'Δ–Y 変換',
      description:
        '上の R1〜R3 は輪 (Δ)、下の R4〜R6 は 1 点から分かれる形 (Y) につないであります。Y の抵抗を「となり合う 2 辺の積 ÷ 3 辺の和」に決めると、外の電池と抵抗から見た働きが同じになり、A1 と A3、A2 と A4 の読みが一致します。',
      camera: view(0.2, 0.2, 6.2),
      build: () => {
        const rig = (n: number, y: number, network: CircuitPart[]) => [
          part(`E${n}`, 'battery', [-2.4, y], [-2.4, y + 1.6], { voltage: 9 }),
          part(`A${2 * n - 1}`, 'ammeter', [-2.4, y + 1.6], [-1.2, y + 1.6]),
          ...network,
          part(`A${2 * n}`, 'ammeter', [1.2, y + 1.6], [2.4, y + 1.6]),
          part(`R${10 * n}`, 'resistor', [2.4, y + 1.6], [2.4, y], { resistance: 2 }),
          ...wires(`v${n}`, [-2.4, y], [2.4, y]),
        ];
        const [top, bottom] = [0.8, -2];
        return circuitWorld([
          ...rig(1, top, [
            part('R1', 'resistor', [-1.2, top + 1.6], [1.2, top + 1.6], { resistance: 3 }),
            part('R2', 'resistor', [1.2, top + 1.6], [1.2, top], { resistance: 6 }),
            part('R3', 'resistor', [-1.2, top + 1.6], [-1.2, top], { resistance: 9 }),
          ]),
          ...rig(2, bottom, [
            part('R4', 'resistor', [-1.2, bottom + 1.6], [0, bottom + 1.6], { resistance: 1.5 }),
            part('R5', 'resistor', [0, bottom + 1.6], [1.2, bottom + 1.6], { resistance: 1 }),
            part('R6', 'resistor', [0, bottom + 1.6], [0, bottom], { resistance: 3 }),
          ]),
        ]);
      },
    },
    {
      id: 'dc-superposition',
      name: '重ね合わせの原理',
      description:
        '上の回路には、電池が 2 つあります。下の 2 つは、電池を片方だけ残し、もう片方を導線に置き換えたものです。まん中の抵抗の電流は、下の 2 A と 1 A を足した 3 A になります。',
      camera: view(0.2, 0.2, 6.8, 76),
      build: () => {
        const tee = (n: number, x: number, y: number, left: number, right: number) => {
          const source = (id: string, sx: number, voltage: number) =>
            voltage > 0
              ? [part(id, 'battery', [sx, y], [sx, y + 1.8], { voltage })]
              : wires(`${id}_wire`, [sx, y], [sx, y + 1.8]);
          return [
            ...source(`E${2 * n - 1}`, x - 1.2, left),
            part(`R${3 * n - 2}`, 'resistor', [x - 1.2, y + 1.8], [x, y + 1.8]),
            part(`R${3 * n - 1}`, 'resistor', [x + 1.2, y + 1.8], [x, y + 1.8]),
            ...source(`E${2 * n}`, x + 1.2, right),
            part(`A${n}`, 'ammeter', [x, y + 1.8], [x, y + 0.8]),
            part(`R${3 * n}`, 'resistor', [x, y + 0.8], [x, y]),
            ...wires(`v${n}`, [x - 1.2, y], [x, y], [x + 1.2, y]),
          ];
        };
        return circuitWorld([
          ...tee(1, 0, 0.8, 12, 6),
          ...tee(2, -1.6, -2, 12, 0),
          ...tee(3, 1.6, -2, 0, 6),
        ]);
      },
    },
    {
      id: 'dc-thevenin',
      name: 'テブナンの定理',
      description:
        '上の回路の左側 (12 V の電池と 3 つの抵抗) は、下のように 8 V の電池 1 つと 3 Ω の抵抗 1 つに置き換えられます。3 秒に負荷を 5 Ω から 1 Ω に減らしても、2 つの電流計はどちらも 1 A から 2 A に変わります。',
      camera: view(0.3, 0.2, 6.4),
      build: () => {
        const load = (n: number, y: number) => [
          part(`A${n}`, 'ammeter', [0, y + 1.8], [1.2, y + 1.8]),
          part(`R${n * 10}`, 'resistor', [1.2, y + 1.8], [1.2, y], { resistance: 5 }),
          ...wires(`w${n}`, [1.2, y + 1.8], [2.4, y + 1.8]),
          part(`S${n}`, 'switch', [2.4, y + 1.8], [2.4, y + 1], { closed: false }),
          part(`R${n * 10 + 1}`, 'resistor', [2.4, y + 1], [2.4, y], { resistance: 1.25 }),
        ];
        const [top, bottom] = [0.8, -2];
        return circuitWorld(
          [
            part('E1', 'battery', [-2.4, top], [-2.4, top + 1.8], { voltage: 12 }),
            part('R1', 'resistor', [-2.4, top + 1.8], [-1.2, top + 1.8], { resistance: 3 }),
            part('R2', 'resistor', [-1.2, top + 1.8], [-1.2, top], { resistance: 6 }),
            part('R3', 'resistor', [-1.2, top + 1.8], [0, top + 1.8], { resistance: 1 }),
            ...load(1, top),
            ...wires('u', [-2.4, top], [2.4, top]),
            part('E2', 'battery', [-1.2, bottom], [-1.2, bottom + 1.8], { voltage: 8 }),
            part('R4', 'resistor', [-1.2, bottom + 1.8], [0, bottom + 1.8], { resistance: 3 }),
            ...load(2, bottom),
            ...wires('v', [-1.2, bottom], [2.4, bottom]),
          ],
          [switchAt(3, 'S1'), switchAt(3, 'S2')]
        );
      },
    },
    {
      id: 'dc-voltage-divider',
      name: '分圧と、負荷をつないだ電圧降下',
      description:
        '10 Ω の抵抗 2 つが 12 V を半分に分け、V1 は 6 V です。2 秒に 45 Ω の負荷をつなぐと 5.4 V に、4 秒に 5 Ω の負荷へつなぎ替えると 3 V まで下がります。負荷が R2 と並列になり、下側の合成抵抗が小さくなるからです。',
      camera: view(0.3, 0.2, 6.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -1], [-2.4, 1.6], { voltage: 12 }),
            ...wires('w', [-2.4, 1.6], [-1.2, 1.6]),
            part('R1', 'resistor', [-1.2, 1.6], [-1.2, 0.6], { resistance: 10 }),
            part('R2', 'resistor', [-1.2, 0.6], [-1.2, -1], { resistance: 10 }),
            part('V1', 'voltmeter', [0, 0.6], [0, -1]),
            part('S1', 'switch', [1.2, 0.6], [1.2, -0.2], { closed: false }),
            part('R3', 'resistor', [1.2, -0.2], [1.2, -1], { resistance: 45 }),
            part('S2', 'switch', [2.4, 0.6], [2.4, -0.2], { closed: false }),
            part('R4', 'resistor', [2.4, -0.2], [2.4, -1], { resistance: 5 }),
            ...wires('u', [-1.2, 0.6], [2.4, 0.6]),
            ...wires('v', [-2.4, -1], [2.4, -1]),
          ],
          [switchAt(2, 'S1'), switchAt(4, 'S1', false), switchAt(4, 'S2')]
        ),
    },
    {
      id: 'dc-household-parallel',
      name: '家庭の配線は並列',
      description:
        '上は 3 つの電球の並列、下は直列です。2 秒に、どちらも M1 と M4 のスイッチだけを切ります。並列では残りの 2 つが同じ明るさでついたままですが、直列では電流の道が切れて全部消えます。5 秒に、また閉じます。',
      camera: view(0.2, 0.2, 5.6),
      build: () => {
        const lamp = { resistance: 3, warmCurrent: 0.6 };
        return circuitWorld(
          [
            part('E1', 'battery', [-2, 0.8], [-2, 2.6], { voltage: 6 }),
            ...[-0.8, 0.6, 2].flatMap((x, i) => [
              part(`S${i + 1}`, 'switch', [x, 2.6], [x, 1.8]),
              part(`M${i + 1}`, 'bulb', [x, 1.8], [x, 0.8], lamp),
            ]),
            ...wires('w', [-2, 2.6], [2, 2.6]),
            ...wires('v', [-2, 0.8], [2, 0.8]),
            part('E2', 'battery', [-2, -1.8], [-2, -0.4], { voltage: 6 }),
            part('S4', 'switch', [-2, -0.4], [-1, -0.4]),
            part('M4', 'bulb', [-1, -0.4], [0, -0.4], lamp),
            part('M5', 'bulb', [0, -0.4], [1, -0.4], lamp),
            part('M6', 'bulb', [1, -0.4], [2, -0.4], lamp),
            ...wires('u', [2, -0.4], [2, -1.8], [-2, -1.8]),
          ],
          ['S1', 'S4'].flatMap((id) => [switchAt(2, id, false), switchAt(5, id)])
        );
      },
    },
    {
      id: 'dc-three-way-switch',
      name: '階段の 3 路スイッチ',
      description:
        '左の S1・S2 と右の S3・S4 は、それぞれ片方だけが閉じる 1 組の切り替えスイッチです。左右が同じ線を選んだときだけ、電球がつきます。1.5 秒ごとに左と右を交互に切り替えると、どちらを動かしても、つく・消えるが入れ替わります。',
      camera: view(0.2, 0.2, 5.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2, -1.2], [-2, 1], { voltage: 3 }),
            ...wires('p', [-2, 1], [-1.6, 1], [-1.6, 1.6]),
            ...wires('q', [-1.6, 1], [-1.6, 0.4]),
            part('S1', 'switch', [-1.6, 1.6], [-0.6, 1.6]),
            part('S2', 'switch', [-1.6, 0.4], [-0.6, 0.4], { closed: false }),
            ...wires('t', [-0.6, 1.6], [0.6, 1.6]),
            ...wires('b', [-0.6, 0.4], [0.6, 0.4]),
            part('S3', 'switch', [0.6, 1.6], [1.6, 1.6], { closed: false }),
            part('S4', 'switch', [0.6, 0.4], [1.6, 0.4]),
            ...wires('r', [1.6, 1.6], [1.6, 1], [2, 1]),
            ...wires('s', [1.6, 1], [1.6, 0.4]),
            part('M1', 'bulb', [2, 1], [2, -1.2], { resistance: 1, warmCurrent: 0.5 }),
            ...wires('v', [2, -1.2], [-2, -1.2]),
          ],
          // 左、右、左、右 … の順に切り替える
          Array.from({ length: 12 }, (_, i) => {
            const time = 1.5 * (i + 1);
            const [a, b] = i % 2 === 0 ? ['S1', 'S2'] : ['S3', 'S4'];
            // 左は S1 から、右は S4 から始まる
            const isUp = i % 2 === 0 ? Math.floor(i / 2) % 2 === 1 : Math.floor(i / 2) % 2 === 0;
            return [switchAt(time, a, isUp), switchAt(time, b, !isUp)];
          }).flat()
        ),
    },
    {
      id: 'dc-line-drop',
      name: '電線の抵抗と電圧降下',
      description:
        'R1 と R2 は、行きと帰りの電線の抵抗です。2 秒と 4 秒に、先のほうで使う器具 (3 Ω) を増やすと、電線の電流が増えて電圧が大きく下がります。電球 M2 は暗くなり、電線の手前の M1 は明るさが変わりません。',
      camera: view(0.3, 0.2, 6.6),
      build: () => {
        const lamp = { resistance: 4, warmCurrent: 0.6 };
        return circuitWorld(
          [
            part('E1', 'battery', [-2.6, -0.8], [-2.6, 1.2], { voltage: 6 }),
            part('M1', 'bulb', [-1.6, 1.2], [-1.6, -0.8], lamp),
            part('R1', 'resistor', [-1.4, 1.2], [-0.4, 1.2], { resistance: 0.5 }),
            part('R2', 'resistor', [-0.4, -0.8], [-1.4, -0.8], { resistance: 0.5 }),
            part('V1', 'voltmeter', [-0.4, 1.2], [-0.4, -0.8]),
            part('M2', 'bulb', [0.8, 1.2], [0.8, -0.8], lamp),
            part('S1', 'switch', [1.6, 1.2], [1.6, 0.2], { closed: false }),
            part('R3', 'resistor', [1.6, 0.2], [1.6, -0.8], { resistance: 3 }),
            part('S2', 'switch', [2.6, 1.2], [2.6, 0.2], { closed: false }),
            part('R4', 'resistor', [2.6, 0.2], [2.6, -0.8], { resistance: 3 }),
            ...wires('a', [-2.6, 1.2], [-1.4, 1.2]),
            ...wires('b', [-2.6, -0.8], [-1.4, -0.8]),
            ...wires('c', [-0.4, 1.2], [2.6, 1.2]),
            ...wires('d', [-0.4, -0.8], [2.6, -0.8]),
          ],
          [switchAt(2, 'S1'), switchAt(4, 'S2')]
        );
      },
    },
    {
      id: 'dc-r2r-converter',
      name: 'R–2R はしごの DA 変換',
      description:
        '3 組のスイッチが、2 進数の 3 けたです。各組の片方は 8 V に、もう片方は 0 V につながります。1 秒ごとに 000 から 111 まで数えると、右の電圧計は 0・1・2 … 7 V と 1 V ずつ上がります。出力に近い右のスイッチほど、2 倍ずつ重く足されるからです。',
      camera: view(0.7, 0.1, 8, 74),
      build: () => {
        const nodes = [-1.4, 0.4, 2.2];
        const [top, low, plus, ground] = [1.6, 0.4, -0.8, -1.8];
        return circuitWorld(
          [
            part('R1', 'resistor', [-3, top], [nodes[0], top], { resistance: 2 }),
            ...wires('g', [-3, top], [-3, ground]),
            ...nodes.flatMap((x, i) => [
              part(`R${2 * i + 2}`, 'resistor', [x, top], [x, low], { resistance: 2 }),
              part(`S${2 * i + 1}`, 'switch', [x, low], [x, plus], { closed: false }),
              ...wires(`l${i}`, [x, low], [x + 0.8, low]),
              part(`S${2 * i + 2}`, 'switch', [x + 0.8, low], [x + 0.8, -0.6]),
              // 8 V の線とは、交わるだけでつながらない
              ...wires(`m${i}`, [x + 0.8, -0.6], [x + 0.8, ground]),
            ]),
            part('R3', 'resistor', [nodes[0], top], [nodes[1], top], { resistance: 1 }),
            part('R5', 'resistor', [nodes[1], top], [nodes[2], top], { resistance: 1 }),
            part('E1', 'battery', [-2.4, ground], [-2.4, plus], { voltage: 8 }),
            ...wires('p', [-2.4, plus], [nodes[2], plus]),
            part('V1', 'voltmeter', [3.6, top], [3.6, ground]),
            ...wires('o', [nodes[2], top], [3.6, top]),
            ...wires('q', [-3, ground], [3.6, ground]),
          ],
          Array.from({ length: 7 }, (_, i) => i + 1).flatMap((count) =>
            [0, 1, 2]
              .filter((bit) => ((count ^ (count - 1)) >> bit) & 1)
              .flatMap((bit) => {
                const isOn = ((count >> bit) & 1) === 1;
                return [
                  switchAt(count, `S${2 * bit + 1}`, isOn),
                  switchAt(count, `S${2 * bit + 2}`, !isOn),
                ];
              })
          )
        );
      },
    },
  ],
});
