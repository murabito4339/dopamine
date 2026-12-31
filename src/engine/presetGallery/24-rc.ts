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

/** 電気回路・コンデンサーの充電と放電にかかる時間 */
export default definePresets({
  field: '電磁気学',
  category: 'コンデンサーと抵抗の回路',
  presets: [
    {
      id: 'rc-discharge-time',
      name: 'コンデンサーの放電と時定数',
      description:
        '10 V に充電した 1 F を、1 秒から、左は 1 Ω、右は 2 Ω の抵抗で放電させます。電圧は RC 秒ごとに約 0.37 倍になります。3.7 V まで下がるのは、左では 1 秒後、右ではその 2 倍の 2 秒後です。',
      camera: view(0.4, 0.2, 7.8),
      build: () =>
        circuitWorld(
          [1, 2].flatMap((resistance, i) => {
            const [x, n] = [i === 0 ? -3 : 0.8, i + 1];
            return [
              part(`V${n}`, 'voltmeter', [x, 1.2], [x, -0.8]),
              part(`C${n}`, 'capacitor', [x + 1.2, 1.2], [x + 1.2, -0.8], { capacitance: 1, charge: 10 }),
              part(`S${n}`, 'switch', [x + 1.2, 1.2], [x + 2.4, 1.2], { closed: false }),
              part(`R${n}`, 'resistor', [x + 2.4, 1.2], [x + 2.4, -0.8], { resistance }),
              ...wires(`w${n}`, [x, 1.2], [x + 1.2, 1.2]),
              ...wires(`v${n}`, [x, -0.8], [x + 2.4, -0.8]),
            ];
          }),
          [switchAt(1, 'S1'), switchAt(1, 'S2')]
        ),
    },
    {
      id: 'rc-steady-state',
      name: '抵抗と組んだコンデンサーの十分あと',
      description:
        '1 秒にスイッチを閉じます。直後はコンデンサーの枝の A2 に電流が流れますが、十分にたつと 0 になります。そのとき R1 と R2 だけの直列になって 2 A が流れ、コンデンサーは R2 の電圧と同じ 8 V まで充電されます。',
      camera: view(0.4, 0.2, 6.8),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -1.4], [-2.4, 0.2], { voltage: 12 }),
            part('S1', 'switch', [-2.4, 0.2], [-2.4, 1.6], { closed: false }),
            part('R1', 'resistor', [-2.4, 1.6], [-1.2, 1.6], { resistance: 2 }),
            part('A1', 'ammeter', [-1.2, 1.6], [0, 1.6]),
            part('R2', 'resistor', [0, 1.6], [0, -1.4], { resistance: 4 }),
            part('A2', 'ammeter', [1.2, 1.6], [1.2, 0.8]),
            part('R3', 'resistor', [1.2, 0.8], [1.2, -0.2], { resistance: 1 }),
            part('C1', 'capacitor', [1.2, -0.2], [1.2, -1.4], { capacitance: 0.4 }),
            part('V1', 'voltmeter', [2.6, -0.2], [2.6, -1.4]),
            ...wires('u', [1.2, -0.2], [2.6, -0.2]),
            ...wires('w', [0, 1.6], [1.2, 1.6]),
            ...wires('v', [-2.4, -1.4], [2.6, -1.4]),
          ],
          [switchAt(1, 'S1')]
        ),
    },
    {
      id: 'rc-charge-discharge-paths',
      name: '充電と放電で時定数が違う回路',
      description:
        '1 秒に S1 を閉じると、R1 を通して充電され、V1 は 6 V に近づきます。5 秒に開くと、電池の側へは戻れないので、3 Ω の R2 だけを通して放電します。1 Ω の R1 が使える充電の時定数は 0.75 秒ですが、放電は 3 秒かかります。',
      camera: view(0.4, 0.2, 6.8),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -0.8], [-2.4, 1.2], { voltage: 8 }),
            part('S1', 'switch', [-2.4, 1.2], [-1.4, 1.2], { closed: false }),
            part('R1', 'resistor', [-1.4, 1.2], [-0.2, 1.2], { resistance: 1 }),
            part('C1', 'capacitor', [-0.2, 1.2], [-0.2, -0.8], { capacitance: 1 }),
            part('R2', 'resistor', [1.2, 1.2], [1.2, -0.8], { resistance: 3 }),
            part('V1', 'voltmeter', [2.4, 1.2], [2.4, -0.8]),
            ...wires('w', [-0.2, 1.2], [2.4, 1.2]),
            ...wires('v', [-2.4, -0.8], [2.4, -0.8]),
          ],
          [switchAt(1, 'S1'), switchAt(5, 'S1', false)]
        ),
    },
    {
      id: 'rc-bridge-capacitor',
      name: 'ブリッジの間のコンデンサー',
      description:
        '左右の点の電位の差 V1 で、コンデンサーが充電されます。始めは左が高く +2 V、3 秒に S1 を開くと抵抗の比がそろって 0 V、6 秒に S2 を閉じると右が高くなって −1.6 V と、充電される向きが変わります。',
      camera: view(0.4, 0.2, 7),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.8, -1.8], [-2.8, 1.8], { voltage: 12 }),
            part('R1', 'resistor', [-1.6, 1.8], [-1.6, 0.2], { resistance: 2 }),
            ...wires('l', [-1.6, 0.2], [-1.6, -0.6]),
            part('R2', 'resistor', [-1.6, -0.6], [-1.6, -1.8], { resistance: 4 }),
            part('C1', 'capacitor', [-1.6, 0.2], [0.8, 0.2], { capacitance: 0.2 }),
            part('V1', 'voltmeter', [-1.6, -0.6], [0.8, -0.6]),
            part('R3', 'resistor', [0.8, 1.8], [0.8, 0.2], { resistance: 2 }),
            ...wires('r', [0.8, 0.2], [0.8, -0.6]),
            part('R4', 'resistor', [0.8, -0.6], [0.8, -1.8], { resistance: 4 }),
            part('S2', 'switch', [2.2, 1.8], [2.2, 1], { closed: false }),
            part('R5', 'resistor', [2.2, 1], [2.2, 0.2], { resistance: 2 }),
            part('S1', 'switch', [2.2, 0.2], [2.2, -0.6]),
            part('R6', 'resistor', [2.2, -0.6], [2.2, -1.8], { resistance: 4 }),
            ...wires('m', [0.8, 0.2], [2.2, 0.2]),
            ...wires('w', [-2.8, 1.8], [2.2, 1.8]),
            ...wires('v', [-2.8, -1.8], [2.2, -1.8]),
          ],
          [switchAt(3, 'S1', false), switchAt(6, 'S2')]
        ),
    },
    {
      id: 'rc-midpoint-switch',
      name: '中点どうしを結ぶスイッチ',
      description:
        '直列のコンデンサーの中点は 4 V、直列の抵抗の中点は 8 V です。2 秒にスイッチを閉じると、A1 を通って 12 C の電気が左へ移り、コンデンサーの中点も 8 V になります。C1 の電気量は 8 C から 4 C に減り、C2 は 8 C から 16 C に増えます。',
      camera: view(0.4, 0.2, 7),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.8, -1.4], [-2.8, 1.6], { voltage: 12 }),
            part('C1', 'capacitor', [-1.4, 1.6], [-1.4, 0.2], { capacitance: 1, charge: 8 }),
            part('C2', 'capacitor', [-1.4, 0.2], [-1.4, -1.4], { capacitance: 2, charge: 8 }),
            part('S1', 'switch', [-1.4, 0.2], [-0.2, 0.2], { closed: false }),
            part('A1', 'ammeter', [1, 0.2], [-0.2, 0.2]),
            part('R1', 'resistor', [1, 1.6], [1, 0.2], { resistance: 0.5 }),
            part('R2', 'resistor', [1, 0.2], [1, -1.4], { resistance: 1 }),
            part('V2', 'voltmeter', [2.4, 0.2], [2.4, -1.4]),
            ...wires('u', [1, 0.2], [2.4, 0.2]),
            ...wires('w', [-2.8, 1.6], [1, 1.6]),
            ...wires('v', [-2.8, -1.4], [2.4, -1.4]),
          ],
          [switchAt(2, 'S1')]
        ),
    },
    {
      id: 'rc-three-stage-delay',
      name: '3 段の RC の遅れ',
      description:
        '抵抗とコンデンサーを 3 段つなぎ、1 秒に 6 V をかけます。前の段がたまってからでないと次の段に電気が届かないので、V1・V2・V3 の順に上がり、後ろの段ほど立ち上がりがなだらかになります。',
      camera: view(0.3, 0.6, 7.6, 76),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-3, -1.4], [-3, 0.2], { voltage: 6 }),
            part('S1', 'switch', [-3, 0.2], [-3, 1.4], { closed: false }),
            ...[1, 2, 3].flatMap((n) => {
              const nodes = [-3, -1.2, 0.6, 2.4];
              const [left, right] = [nodes[n - 1], nodes[n]];
              return [
                part(`R${n}`, 'resistor', [left, 1.4], [right, 1.4], { resistance: 1 }),
                part(`C${n}`, 'capacitor', [right, 1.4], [right, -1.4], { capacitance: 0.5 }),
                part(`V${n}`, 'voltmeter', [right, 1.4], [right, 2.8]),
              ];
            }),
            // 上の横線も 0 V。電圧計を部品の上に出すために、右を回してつなぐ
            ...wires('v', [-3, -1.4], [3.6, -1.4], [3.6, 2.8], [-1.2, 2.8]),
          ],
          [switchAt(1, 'S1')]
        ),
    },
    {
      id: 'rc-integrate-differentiate',
      name: '方形波をならす・とがらせる RC',
      description:
        '2 秒ごとに S1 と S2 を切り替え、6 V と 0 V をくり返す方形波 V1 を作ります。コンデンサーから取り出す V2 は角の丸い波に、抵抗から取り出す V3 は切り替わる瞬間だけ ±6 V になるとがった波になります。電圧計を選ぶと、グラフで見られます。',
      camera: view(0.5, 0.2, 8, 74),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-3, -1.4], [-3, 0.2], { voltage: 6 }),
            part('S1', 'switch', [-3, 0.2], [-3, 1.4], { closed: false }),
            part('S2', 'switch', [-2.2, 1.4], [-2.2, -1.4]),
            part('V1', 'voltmeter', [-1.4, 1.4], [-1.4, -1.4]),
            ...wires('w', [-3, 1.4], [-0.2, 1.4]),
            ...wires('x', [-0.2, 2.6], [-0.2, -0.2]),
            part('R1', 'resistor', [-0.2, 2.6], [1.2, 2.6], { resistance: 1 }),
            part('C1', 'capacitor', [1.2, 2.6], [1.2, 1.2], { capacitance: 0.4 }),
            part('V2', 'voltmeter', [2.4, 2.6], [2.4, 1.2]),
            ...wires('a', [1.2, 2.6], [2.4, 2.6]),
            ...wires('b', [1.2, 1.2], [3.6, 1.2], [3.6, -1.4]),
            part('C2', 'capacitor', [-0.2, -0.2], [1.2, -0.2], { capacitance: 0.4 }),
            part('R2', 'resistor', [1.2, -0.2], [1.2, -1.4], { resistance: 1 }),
            part('V3', 'voltmeter', [2.4, -0.2], [2.4, -1.4]),
            ...wires('c', [1.2, -0.2], [2.4, -0.2]),
            ...wires('v', [-3, -1.4], [3.6, -1.4]),
          ],
          Array.from({ length: 30 }, (_, i) => i).flatMap((k) => [
            switchAt(1 + 2 * k, 'S1', k % 2 === 0),
            switchAt(1 + 2 * k, 'S2', k % 2 === 1),
          ])
        ),
    },
    {
      id: 'rc-leaking-capacitor',
      name: '電気が抜けていくコンデンサー',
      description:
        '1 秒に、6 V に充電した 2 つのコンデンサーを電池から切り離します。左は並列の 10 Ω を通して少しずつ放電し、V1 は 10 秒で約 0.37 倍の 2.2 V まで下がります。通り道のない右の V2 は、6 V のままです。',
      camera: view(0.1, 0.2, 7.8),
      build: () => {
        const cell = { capacitance: 1, charge: 6 };
        return circuitWorld(
          [
            part('V1', 'voltmeter', [-3.6, 1.2], [-3.6, -0.8]),
            part('R1', 'resistor', [-2.4, 1.2], [-2.4, -0.8], { resistance: 10 }),
            part('C1', 'capacitor', [-1.4, 1.2], [-1.4, -0.8], cell),
            part('S1', 'switch', [0, 1.2], [-1.4, 1.2]),
            part('E1', 'battery', [0, -0.8], [0, 1.2], { voltage: 6 }),
            part('S2', 'switch', [0, 1.2], [1.4, 1.2]),
            part('C2', 'capacitor', [1.4, 1.2], [1.4, -0.8], cell),
            part('V2', 'voltmeter', [2.8, 1.2], [2.8, -0.8]),
            ...wires('a', [-3.6, 1.2], [-1.4, 1.2]),
            ...wires('b', [1.4, 1.2], [2.8, 1.2]),
            ...wires('v', [-3.6, -0.8], [2.8, -0.8]),
          ],
          [switchAt(1, 'S1', false), switchAt(1, 'S2', false)]
        );
      },
    },
    {
      id: 'rc-camera-flash',
      name: 'カメラのフラッシュ',
      description:
        '電池は 2 Ω の抵抗を通すので、3 A までしか流せません。6 秒かけてコンデンサーを充電し、S1 を閉じると、電球に 15 A を超える電流が一気に流れて、一瞬だけ強く光ります。6.5 秒ごとにくり返します。',
      camera: view(0.4, 0.2, 7),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.6, -0.8], [-2.6, 1.4], { voltage: 6 }),
            part('A1', 'ammeter', [-2.6, 1.4], [-1.4, 1.4]),
            part('R1', 'resistor', [-1.4, 1.4], [-0.2, 1.4], { resistance: 2 }),
            part('C1', 'capacitor', [-0.2, 1.4], [-0.2, -0.8], { capacitance: 1 }),
            part('S1', 'switch', [-0.2, 1.4], [1, 1.4], { closed: false }),
            part('A2', 'ammeter', [1, 1.4], [2.4, 1.4]),
            part('M1', 'bulb', [2.4, 1.4], [2.4, -0.8], { resistance: 0.1, warmCurrent: 3 }),
            ...wires('v', [-2.6, -0.8], [2.4, -0.8]),
          ],
          Array.from({ length: 8 }, (_, i) => 6 + 6.5 * i).flatMap((time) => [
            switchAt(time, 'S1'),
            switchAt(time + 0.5, 'S1', false),
          ])
        ),
    },
  ],
});
