import {
  circuit,
  CIRCUIT_CAMERA,
  definePresets,
  NO_GRAVITY,
  part,
  wires,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '電磁気学',
  category: 'コンデンサーと過渡現象',
  presets: [
    {
      id: 'switch-capacitor',
      name: 'コンデンサーの充電 (1秒後にスイッチ)',
      description: '1秒後にスイッチが閉じます。電流は始めの2Aから減っていき、コンデンサーの電圧は電源の4Vに近づきます。RC = 1秒たつごとに、残りの差が約0.37倍になります。回路を選ぶとグラフが見られます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: switchedCapacitor,
    },
    {
      id: 'transient-rc-rl',
      name: 'スイッチを入れた直後と十分あと',
      description:
        '1 秒でスイッチを閉じます。直後のコンデンサーはただの導線、コイルは切れた線のようにふるまいます。十分に時間がたつと、逆に、コンデンサーには電流が流れず、コイルがただの導線になります。',
      camera: CIRCUIT_CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('E1', 'battery', [-1.8, -0.8], [-1.8, 1.2], { voltage: 6 }),
            part('S1', 'switch', [-1.8, 1.2], [-0.6, 1.2], { closed: false }),
            ...wires('w', [-0.6, 1.2], [1.2, 1.2]),
            part('R1', 'resistor', [-0.6, 1.2], [-0.6, 0.2], { resistance: 3 }),
            part('C1', 'capacitor', [-0.6, 0.2], [-0.6, -0.8], { capacitance: 0.3 }),
            part('R2', 'resistor', [1.2, 1.2], [1.2, 0.2], { resistance: 3 }),
            part('L1', 'inductor', [1.2, 0.2], [1.2, -0.8], { inductance: 3 }),
            ...wires('v', [-1.8, -0.8], [-0.6, -0.8], [1.2, -0.8]),
          ],
          events: [
            {
              id: 'on',
              trigger: { kind: 'time', time: 1 },
              action: { kind: 'switch', circuitId: 'S1', closed: true },
            },
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'capacitor-reconnect',
      name: 'コンデンサーのつなぎ替え',
      description:
        '6 V で充電した C1 を電池から離し、空の C2 につなぎます。電気量 6 C は 2 C と 4 C に分かれ、電圧はどちらも 2 V になります。18 J のうち 12 J は熱になり、この量は抵抗の値を変えても同じです。',
      camera: CIRCUIT_CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('E1', 'battery', [-1.8, -0.8], [-1.8, 1.2], { voltage: 6 }),
            part('S1', 'switch', [-1.8, 1.2], [-0.4, 1.2]),
            part('C1', 'capacitor', [-0.4, 1.2], [-0.4, -0.8], { capacitance: 1, charge: 6 }),
            part('S2', 'switch', [-0.4, 1.2], [0.8, 1.2], { closed: false }),
            part('R1', 'resistor', [0.8, 1.2], [1.8, 1.2], { resistance: 1 }),
            part('C2', 'capacitor', [1.8, 1.2], [1.8, -0.8], { capacitance: 2 }),
            ...wires('v', [-1.8, -0.8], [-0.4, -0.8], [1.8, -0.8]),
          ],
          events: [
            {
              id: 'off',
              trigger: { kind: 'time', time: 1 },
              action: { kind: 'switch', circuitId: 'S1', closed: false },
            },
            {
              id: 'on',
              trigger: { kind: 'time', time: 2 },
              action: { kind: 'switch', circuitId: 'S2', closed: true },
            },
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'capacitor-plates',
      name: '極板を引き離す',
      description:
        '1 秒から、極板の間隔を 2 倍に広げます。電池につないだ C1 は、電圧が変わらず電気量が半分になります。切り離した C2 は、電気量が変わらず電圧が 2 倍になります。広げるのに要した仕事は「解析」に出ます。',
      camera: CIRCUIT_CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('E1', 'battery', [-2, -0.6], [-2, 1], { voltage: 4 }),
            part('C1', 'capacitor', [-0.6, 1], [-0.6, -0.6], { capacitance: 0.5, charge: 2 }),
            ...wires('w', [-2, 1], [-0.6, 1]),
            ...wires('v', [-2, -0.6], [-0.6, -0.6]),
            part('C2', 'capacitor', [0.8, 1], [0.8, -0.6], { capacitance: 0.5, charge: 2 }),
            part('V1', 'voltmeter', [2, 1], [2, -0.6]),
            ...wires('u', [0.8, 1], [2, 1]),
            ...wires('t', [0.8, -0.6], [2, -0.6]),
          ],
          events: ['C1', 'C2'].map((partId) => ({
            id: `pull_${partId}`,
            trigger: { kind: 'time', time: 1 },
            action: { kind: 'plates', partId, separation: 2 },
          })),
          settings: NO_GRAVITY,
        }),
    },
  ],
});

function switchedCapacitor(): WorldState {
  return world({
    circuits: [
      circuit('rc', 0, 0, [], {
        closed: false,
        resistance: 2,
        capacitance: 0.5,
        source: { kind: 'dc', voltage: 4 },
      }),
    ],
    events: [
      {
        id: 'close',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'switch', circuitId: 'rc', closed: true },
      },
    ],
  });
}
