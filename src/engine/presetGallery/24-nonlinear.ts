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

/** 電気回路・電流が電圧に比例しない素子 */
export default definePresets({
  field: '電磁気学',
  category: '電球・ダイオード',
  presets: [
    {
      id: 'nl-operating-point',
      name: '電球と抵抗の直列 (動作点)',
      description:
        '同じ電球と 6 V の電池に、左は 2 Ω、右は 6 Ω の抵抗を直列につなぎました。電球を選ぶと、特性曲線の上に、いまの状態が点で出ます。その点は、電池と抵抗が決める直線 V = 6 − RI の上にもあり、電球と抵抗の電圧を足すと 6 V になります。',
      camera: view(0.4, 0.2, 7.2),
      build: () =>
        circuitWorld(
          [2, 6].flatMap((resistance, i) => {
            const [x, n] = [i === 0 ? -2.6 : 0.8, i + 1];
            return [
              part(`E${n}`, 'battery', [x, -0.8], [x, 0.4], { voltage: 6 }),
              part(`A${n}`, 'ammeter', [x, 0.4], [x, 1.4]),
              part(`R${n}`, 'resistor', [x, 1.4], [x + 1.2, 1.4], { resistance }),
              part(`M${n}`, 'bulb', [x + 1.2, 1.4], [x + 1.2, -0.8], { resistance: 1.5, warmCurrent: 0.5 }),
              part(`V${n}`, 'voltmeter', [x + 2, 1.4], [x + 2, -0.8]),
              ...wires(`w${n}`, [x + 1.2, 1.4], [x + 2, 1.4]),
              ...wires(`v${n}`, [x, -0.8], [x + 2, -0.8]),
            ];
          })
        ),
    },
    {
      id: 'nl-parallel-bulbs-resistor',
      name: '並列の電球 2 つと抵抗',
      description:
        '並列の電球 M1 と M2 に、2 Ω の抵抗を直列につなぎました。抵抗には電球 2 つ分の電流 A1 が流れるので、電球の電圧は V1 = 6 − 2 × (2I) になります。4 秒に M2 を切ると、抵抗での電圧の低下が減り、M1 は明るくなります。',
      camera: view(0.3, 0.2, 5.6),
      build: () => {
        const lamp = { resistance: 1.5, warmCurrent: 0.5 };
        return circuitWorld(
          [
            part('E1', 'battery', [-2, -1], [-2, 1.4], { voltage: 6 }),
            part('A1', 'ammeter', [-2, 1.4], [-0.8, 1.4]),
            part('R1', 'resistor', [-0.8, 1.4], [0.4, 1.4], { resistance: 2 }),
            part('V1', 'voltmeter', [-0.8, 0.2], [-0.8, -1]),
            ...wires('u', [0.4, 0.2], [-0.8, 0.2]),
            ...wires('t', [0.4, 1.4], [0.4, 0.2]),
            part('M1', 'bulb', [0.4, 0.2], [0.4, -1], lamp),
            part('A2', 'ammeter', [0.4, 1.4], [1.8, 1.4]),
            part('S1', 'switch', [1.8, 1.4], [1.8, 0.2]),
            part('M2', 'bulb', [1.8, 0.2], [1.8, -1], lamp),
            ...wires('v', [-2, -1], [1.8, -1]),
          ],
          [switchAt(4, 'S1', false)]
        );
      },
    },
    {
      id: 'nl-series-wattage',
      name: '100 W 用と 40 W 用の直列',
      description:
        '100 V 用の電球で、M1 が 100 W 用、M2 が 40 W 用です。直列では同じ電流が流れるので、抵抗の大きい 40 W 用に電圧の大部分がかかり、明るいのは 40 W 用のほうです。電球を選ぶと、それぞれの消費電力が出ます。',
      camera: view(0.3, 0.2, 5.2),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-1.8, -1], [-1.8, 1.4], { voltage: 100 }),
          part('A1', 'ammeter', [-1.8, 1.4], [0.2, 1.4]),
          // どちらも、100 V のときの電流が warmCurrent の 2 倍になる
          part('M1', 'bulb', [0.2, 1.4], [0.2, 0.2], { resistance: 58.5, warmCurrent: 0.5 }),
          part('M2', 'bulb', [0.2, 0.2], [0.2, -1], { resistance: 146, warmCurrent: 0.2 }),
          part('V1', 'voltmeter', [1.6, 1.4], [1.6, 0.2]),
          part('V2', 'voltmeter', [1.6, 0.2], [1.6, -1]),
          ...wires('w', [0.2, 1.4], [1.6, 1.4]),
          ...wires('u', [0.2, 0.2], [1.6, 0.2]),
          ...wires('v', [-1.8, -1], [1.6, -1]),
        ]),
    },
    {
      id: 'nl-diode-branches',
      name: 'ダイオードの向きと分かれ道',
      description:
        '3 秒ごとに、向きの逆な 2 つの電池を切り替えます。E1 では下向きに通す D1 の枝の M1 が、E2 では上向きに通す D2 の枝の M2 がつきます。ダイオードのない M3 は、どちらの向きでもつきます。',
      camera: view(0.1, 0.2, 6.4),
      build: () => {
        const lamp = { resistance: 1.5, warmCurrent: 0.5 };
        return circuitWorld(
          [
            part('E1', 'battery', [-2.6, -1], [-2.6, 0.2], { voltage: 4 }),
            part('S1', 'switch', [-2.6, 0.2], [-2.6, 1.4]),
            part('E2', 'battery', [-1.4, 0.2], [-1.4, -1], { voltage: 4 }),
            part('S2', 'switch', [-1.4, 0.2], [-1.4, 1.4], { closed: false }),
            part('D1', 'diode', [0, 1.4], [0, 0.2], { forwardVoltage: 0.6 }),
            part('M1', 'bulb', [0, 0.2], [0, -1], lamp),
            part('D2', 'diode', [1.2, 0.2], [1.2, 1.4], { forwardVoltage: 0.6 }),
            part('M2', 'bulb', [1.2, 0.2], [1.2, -1], lamp),
            ...wires('b', [2.4, 1.4], [2.4, 0.2]),
            part('M3', 'bulb', [2.4, 0.2], [2.4, -1], lamp),
            ...wires('w', [-2.6, 1.4], [2.4, 1.4]),
            ...wires('v', [-2.6, -1], [2.4, -1]),
          ],
          [1, 2, 3, 4, 5, 6].flatMap((k) => [
            switchAt(3 * k, 'S1', k % 2 === 0),
            switchAt(3 * k, 'S2', k % 2 === 1),
          ])
        );
      },
    },
    {
      id: 'nl-half-wave',
      name: '半波整流',
      description:
        '交流電源とダイオード 1 つです。電源の電圧 V1 は正と負に振れますが、抵抗の電圧 V2 は、ダイオードが通す向きの半周期だけ山になり、残りの半周期は 0 のままです。V1 と V2 を選ぶと、グラフで比べられます。',
      camera: view(0.4, 0.2, 6),
      build: () =>
        circuitWorld([
          part('G1', 'ac', [-2, -1], [-2, 1.2], { amplitude: 6, frequency: 0.5 }),
          part('V1', 'voltmeter', [-0.8, 1.2], [-0.8, -1]),
          ...wires('a', [-2, 1.2], [-0.8, 1.2]),
          part('D1', 'diode', [-0.8, 1.2], [0.4, 1.2]),
          part('R1', 'resistor', [0.4, 1.2], [0.4, -1], { resistance: 3 }),
          part('V2', 'voltmeter', [1.8, 1.2], [1.8, -1]),
          ...wires('b', [0.4, 1.2], [1.8, 1.2]),
          ...wires('v', [-2, -1], [1.8, -1]),
        ]),
    },
    {
      id: 'nl-led-resistor',
      name: 'LED と電流を決める抵抗',
      description:
        'D1 と D2 は、順方向の電圧が 2 V の LED です。電池を 6 V から 10 V に変えても、LED の電圧 V1・V2 はほぼ 2 V のままで、残りの 4 V と 8 V を抵抗が受け持ちます。電流は (E − 2) / R となり、1 A と 2 A です。',
      camera: view(0.4, 0.2, 7.2),
      build: () =>
        circuitWorld(
          [6, 10].flatMap((voltage, i) => {
            const [x, n] = [i === 0 ? -2.6 : 0.8, i + 1];
            return [
              part(`E${n}`, 'battery', [x, -0.8], [x, 0.4], { voltage }),
              part(`A${n}`, 'ammeter', [x, 0.4], [x, 1.4]),
              part(`R${n}`, 'resistor', [x, 1.4], [x + 1.2, 1.4], { resistance: 4 }),
              part(`D${n}`, 'diode', [x + 1.2, 1.4], [x + 1.2, -0.8], { forwardVoltage: 2 }),
              part(`V${n}`, 'voltmeter', [x + 2, 1.4], [x + 2, -0.8]),
              ...wires(`w${n}`, [x + 1.2, 1.4], [x + 2, 1.4]),
              ...wires(`v${n}`, [x, -0.8], [x + 2, -0.8]),
            ];
          })
        ),
    },
    {
      id: 'nl-led-parallel',
      name: '色の違う LED の並列',
      description:
        'D1 は順方向の電圧が 1.8 V の赤い LED、D2 は 3 V の青い LED です。並列にすると電圧が 1.8 V で止まるので、青には電流が流れません。3 秒に S1 を開いて赤を外すと、電圧 V1 が 3 V に上がり、青に流れ始めます。',
      camera: view(0.3, 0.2, 6.6),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-2.4, -1.4], [-2.4, 1.4], { voltage: 5.8 }),
            part('R1', 'resistor', [-2.4, 1.4], [-1.2, 1.4], { resistance: 4 }),
            part('V1', 'voltmeter', [-1.2, 1.4], [-1.2, -1.4]),
            part('S1', 'switch', [0.2, 1.4], [0.2, 0.6]),
            part('A1', 'ammeter', [0.2, 0.6], [0.2, -0.4]),
            part('D1', 'diode', [0.2, -0.4], [0.2, -1.4], { forwardVoltage: 1.8 }),
            ...wires('b', [1.8, 1.4], [1.8, 0.6]),
            part('A2', 'ammeter', [1.8, 0.6], [1.8, -0.4]),
            part('D2', 'diode', [1.8, -0.4], [1.8, -1.4], { forwardVoltage: 3 }),
            ...wires('w', [-1.2, 1.4], [1.8, 1.4]),
            ...wires('v', [-2.4, -1.4], [1.8, -1.4]),
          ],
          [3, 6, 9, 12].map((time, i) => switchAt(time, 'S1', i % 2 === 1))
        ),
    },
    {
      id: 'nl-clipper',
      name: '電圧を頭打ちにする (クリッパー)',
      description:
        '振幅 6 V の交流に、抵抗を通して、ダイオードと 3 V の電池をつなぎました。V2 が 3 V を超えようとするとダイオードが通すので、V2 の山は 3 V で平らに切り取られます。負の側は −6 V まで、そのまま出ます。V2 を選ぶと、グラフで見られます。',
      camera: view(0.4, 0.2, 6),
      build: () =>
        circuitWorld([
          part('G1', 'ac', [-2, -1], [-2, 1.4], { amplitude: 6, frequency: 0.5 }),
          part('V1', 'voltmeter', [-0.8, 1.4], [-0.8, -1]),
          ...wires('a', [-2, 1.4], [-0.8, 1.4]),
          part('R1', 'resistor', [-0.8, 1.4], [0.4, 1.4], { resistance: 2 }),
          part('D1', 'diode', [0.4, 1.4], [0.4, 0.2]),
          part('E1', 'battery', [0.4, -1], [0.4, 0.2], { voltage: 3 }),
          part('V2', 'voltmeter', [1.8, 1.4], [1.8, -1]),
          ...wires('b', [0.4, 1.4], [1.8, 1.4]),
          ...wires('v', [-2, -1], [1.8, -1]),
        ]),
    },
    {
      id: 'nl-clamper',
      name: '波形を持ち上げる (クランパー)',
      description:
        '電源が負のときにダイオードが通し、コンデンサーを 6 V まで充電します。その 6 V が電源の電圧に足されるので、−6〜6 V だった V1 の波は、形を変えずに 0〜12 V の V2 になります。V2 を選ぶと、グラフで見られます。',
      camera: view(0.4, 0.2, 6.2),
      build: () =>
        circuitWorld([
          part('G1', 'ac', [-2.2, -1], [-2.2, 1.4], { amplitude: 6, frequency: 0.5 }),
          part('V1', 'voltmeter', [-1, 1.4], [-1, -1]),
          ...wires('a', [-2.2, 1.4], [-1, 1.4]),
          part('C1', 'capacitor', [-1, 1.4], [0.2, 1.4], { capacitance: 0.1 }),
          part('D1', 'diode', [0.2, -1], [0.2, 1.4]),
          part('R1', 'resistor', [1, 1.4], [1, -1], { resistance: 1000 }),
          part('V2', 'voltmeter', [2.2, 1.4], [2.2, -1]),
          ...wires('b', [0.2, 1.4], [2.2, 1.4]),
          ...wires('v', [-2.2, -1], [2.2, -1]),
        ]),
    },
    {
      id: 'nl-voltage-doubler',
      name: '倍電圧整流',
      description:
        '電源が負のときに D1 が C1 を充電し、正のときに、C1 の電圧と電源の電圧が足されて D2 から C2 へ入ります。1 周期ごとに V1 が段になって上がり、振幅 6 V の 2 倍の 12 V に近づきます。',
      camera: view(0.4, 0.2, 6.2),
      build: () =>
        circuitWorld([
          part('G1', 'ac', [-2.2, -1], [-2.2, 1.4], { amplitude: 6, frequency: 1 }),
          part('C1', 'capacitor', [-2.2, 1.4], [-0.8, 1.4], { capacitance: 0.1 }),
          part('D1', 'diode', [-0.8, -1], [-0.8, 1.4]),
          part('D2', 'diode', [-0.8, 1.4], [0.8, 1.4]),
          part('C2', 'capacitor', [0.8, 1.4], [0.8, -1], { capacitance: 0.1 }),
          part('V1', 'voltmeter', [2.2, 1.4], [2.2, -1]),
          ...wires('b', [0.8, 1.4], [2.2, 1.4]),
          ...wires('v', [-2.2, -1], [2.2, -1]),
        ]),
    },
    {
      id: 'nl-cockcroft-walton',
      name: 'コッククロフト・ウォルトン回路',
      description:
        '振幅 3 V の交流を、コンデンサーとダイオードの段を重ねて高い直流にします。1 段ごとに 6 V ずつ高くなり、V1・V2・V3 は 6・12・18 V に近づきます。電気は下の段から順に運ばれるので、上の段ほど遅れて充電されます。',
      camera: view(0.8, 0.3, 8, 74),
      build: () => {
        const [top, bottom, ground] = [2.2, 0, -1.6];
        const column = (k: number) => Number((-1.6 + 1.8 * k).toFixed(1));
        const store = { capacitance: 0.05 };
        return circuitWorld([
          part('G1', 'ac', [-3, ground], [-3, top], { amplitude: 3, frequency: 3 }),
          ...wires('a', [-3, top], [column(0), top]),
          ...wires('g', [column(0), bottom], [column(0), ground]),
          ...[1, 2, 3].flatMap((k) => {
            const [left, right] = [column(k - 1), column(k)];
            return [
              part(`C${2 * k - 1}`, 'capacitor', [left, top], [right, top], store),
              part(`C${2 * k}`, 'capacitor', [right, bottom], [left, bottom], store),
              part(`D${2 * k - 1}`, 'diode', [left, bottom], [right, top]),
              part(`D${2 * k}`, 'diode', [right, top], [right, bottom]),
              part(`V${k}`, 'voltmeter', [right, bottom], [right, ground]),
            ];
          }),
          ...wires('v', [-3, ground], [column(3), ground]),
        ]);
      },
    },
    {
      id: 'nl-diode-logic',
      name: 'ダイオードの OR と AND',
      description:
        '上が OR、下が AND です。スイッチを閉じると入力が 5 V になり、左右の組み合わせを 2 秒ごとに「なし・左・右・両方」と変えます。OR の V1 はどちらか 1 つで 5 V、AND の V2 は両方そろったときだけ 5 V になります。AND では、0 V の入力がダイオードを通して出力を 0 V 近くに引き下げるからです。',
      camera: view(0.5, 0.2, 7.6, 76),
      build: diodeLogic,
    },
    {
      id: 'nl-reverse-protection',
      name: '逆接続を防ぐダイオード',
      description:
        '3 秒ごとに、電池を逆向きにつなぎ替えます。じかにつないだ左の抵抗 R1 では電流 A1 の符号が変わりますが、4 つのダイオードを通した右の R2 では、A2 の向きはいつも同じです。通り道が、毎回ダイオード 2 つ分の 1.2 V を使います。',
      camera: view(0.4, 0, 8, 74),
      build: () => {
        const drop = { forwardVoltage: 0.6 };
        const [top, bottom] = [1.8, -1.8];
        return circuitWorld(
          [
            part('E1', 'battery', [-3.4, bottom], [-3.4, 0], { voltage: 6 }),
            part('S1', 'switch', [-3.4, 0], [-3.4, top]),
            part('E2', 'battery', [-2.4, 0], [-2.4, bottom], { voltage: 6 }),
            part('S2', 'switch', [-2.4, 0], [-2.4, top], { closed: false }),
            part('A1', 'ammeter', [-1.2, top], [-1.2, 0]),
            part('R1', 'resistor', [-1.2, 0], [-1.2, bottom], { resistance: 4 }),
            ...wires('t', [-3.4, top], [0.2, top], [0.2, 0], [0.8, 0]),
            // 右の列のまん中へ入る線。下の横線とは、交わるだけでつながらない
            ...wires('b', [-3.4, bottom], [1.4, bottom], [1.4, 0], [2, 0]),
            part('D1', 'diode', [0.8, 0], [0.8, 1.2], drop),
            part('D2', 'diode', [2, 0], [2, 1.2], drop),
            part('D3', 'diode', [0.8, -1.2], [0.8, 0], drop),
            part('D4', 'diode', [2, -1.2], [2, 0], drop),
            part('A2', 'ammeter', [3.2, 1.2], [3.2, 0]),
            part('R2', 'resistor', [3.2, 0], [3.2, -1.2], { resistance: 4 }),
            ...wires('p', [0.8, 1.2], [3.2, 1.2]),
            ...wires('n', [0.8, -1.2], [3.2, -1.2]),
          ],
          [1, 2, 3, 4, 5, 6].flatMap((k) => [
            switchAt(3 * k, 'S1', k % 2 === 0),
            switchAt(3 * k, 'S2', k % 2 === 1),
          ])
        );
      },
    },
  ],
});

/** どちらも、スイッチを閉じると入力が 5 V、開くと 0 V になる */
function diodeLogic(): WorldState {
  const inputs = Array.from({ length: 8 }, (_, i) => i + 1).flatMap((step) => {
    const [now, before] = [step % 4, (step - 1) % 4];
    return [0, 1].flatMap((bit) => {
      const isOn = ((now >> bit) & 1) === 1;
      if (isOn === (((before >> bit) & 1) === 1)) return [];
      return [`S${bit + 1}`, `S${bit + 3}`].map((id) => switchAt(2 * step, id, isOn));
    });
  });
  const off = { closed: false };
  return circuitWorld(
    [
      part('E1', 'battery', [-2.6, 0.2], [-2.6, 3], { voltage: 5 }),
      part('S1', 'switch', [-1.4, 3], [-1.4, 2.2], off),
      part('D1', 'diode', [-1.4, 2.2], [-1.4, 1.4]),
      part('S2', 'switch', [0, 3], [0, 2.2], off),
      part('D2', 'diode', [0, 2.2], [0, 1.4]),
      ...wires('a', [-2.6, 3], [0, 3]),
      ...wires('b', [-1.4, 1.4], [2.8, 1.4]),
      part('R1', 'resistor', [1.4, 1.4], [1.4, 0.2], { resistance: 1000 }),
      part('V1', 'voltmeter', [2.8, 1.4], [2.8, 0.2]),
      ...wires('c', [-2.6, 0.2], [2.8, 0.2]),
      part('E2', 'battery', [-2.6, -2.6], [-2.6, -0.4], { voltage: 5 }),
      part('S3', 'switch', [-1.4, -0.4], [-1.4, -1.4], off),
      part('R2', 'resistor', [-1.4, -1.4], [-1.4, -2.6], { resistance: 10 }),
      part('D3', 'diode', [0, -1.4], [-1.4, -1.4]),
      part('R3', 'resistor', [0, -0.4], [0, -1.4], { resistance: 1000 }),
      part('V2', 'voltmeter', [0.8, -1.4], [0.8, -2.6]),
      ...wires('d', [0, -1.4], [0.8, -1.4], [1.4, -1.4]),
      part('D4', 'diode', [1.4, -1.4], [2.8, -1.4]),
      part('S4', 'switch', [2.8, -0.4], [2.8, -1.4], off),
      part('R4', 'resistor', [2.8, -1.4], [2.8, -2.6], { resistance: 10 }),
      ...wires('e', [-2.6, -0.4], [2.8, -0.4]),
      ...wires('f', [-2.6, -2.6], [2.8, -2.6]),
    ],
    inputs
  );
}
