import { CIRCUIT_CAMERA, definePresets, NO_GRAVITY, part, wires, world } from '../presetKit';

export default definePresets({
  field: '電磁気学',
  category: '交流・電気振動',
  presets: [
    {
      id: 'lc-oscillation',
      name: '電気振動',
      description:
        '充電したコンデンサーをコイルにつなぐと、電気量が振動します。周期は 2π√(LC) = 1.99 秒です。2 つのエネルギーが入れ替わり、合計は変わりません。',
      camera: CIRCUIT_CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('C1', 'capacitor', [-1, 1.2], [-1, -0.6], { capacitance: 0.1, charge: 0.5 }),
            part('A1', 'ammeter', [-1, 1.2], [1, 1.2]),
            part('L1', 'inductor', [1, 1.2], [1, -0.6], { inductance: 1 }),
            ...wires('w', [-1, -0.6], [1, -0.6]),
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'rlc-tuning',
      name: '共振する回路だけが光る',
      description:
        '1 Hz の交流電源に、コイルとコンデンサーの組を 3 つ並べました。1 / (2π√(LC)) が 1 Hz になるまん中の電球だけが、明るく光ります。G1 を選んで周波数を 0.7 Hz にすると左、1.4 Hz にすると右が光ります。',
      camera: CIRCUIT_CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('G1', 'ac', [-2, -1], [-2, 1.4], { amplitude: 3, frequency: 1 }),
            ...[0.01723, 0.00844, 0.00431].flatMap((capacitance, i) => {
              const x = -0.8 + i * 1.2;
              return [
                part(`M${i + 1}`, 'bulb', [x, 1.4], [x, 0.6], { resistance: 1, warmCurrent: 1.5 }),
                part(`L${i + 1}`, 'inductor', [x, 0.6], [x, -0.2], { inductance: 3 }),
                part(`C${i + 1}`, 'capacitor', [x, -0.2], [x, -1], { capacitance }),
              ];
            }),
            ...wires('w', [-2, 1.4], [1.6, 1.4]),
            ...wires('v', [-2, -1], [1.6, -1]),
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'transformer',
      name: '変圧器',
      description:
        '2 つのコイルが同じ磁束を共有します。インダクタンスが 4 倍の L2 は、巻き数が L1 の 2 倍にあたるので、電圧も 2 倍になります。',
      camera: { ...CIRCUIT_CAMERA, pixelsPerMeter: 72 },
      build: () =>
        world({
          circuitParts: [
            part('G1', 'ac', [-2.2, -0.6], [-2.2, 1.2], { amplitude: 3, frequency: 1 }),
            part('L1', 'inductor', [-0.4, 1.2], [-0.4, -0.6], {
              inductance: 1,
              partnerId: 'L2',
              coupling: 1,
            }),
            part('L2', 'inductor', [0.4, 1.2], [0.4, -0.6], { inductance: 4 }),
            part('V1', 'voltmeter', [-1.6, 1.2], [-1.6, 0.4]),
            part('V2', 'voltmeter', [1.2, 1.2], [1.2, 0.4]),
            ...wires('a', [-1.6, 0.4], [-1.6, -0.6]),
            ...wires('b', [1.2, 0.4], [1.2, -0.6]),
            part('R1', 'resistor', [2.2, 1.2], [2.2, -0.6], { resistance: 8 }),
            ...wires('w', [-2.2, 1.2], [-0.4, 1.2]),
            ...wires('v', [-2.2, -0.6], [-0.4, -0.6]),
            ...wires('u', [0.4, 1.2], [2.2, 1.2]),
            ...wires('t', [0.4, -0.6], [2.2, -0.6]),
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'diode-bridge',
      name: '4つのダイオードによる整流',
      description:
        '電源の向きが変わっても、抵抗にはいつも同じ向きに電流が流れます。右下のボタンでスイッチを閉じると、コンデンサーが電圧の谷を埋めて、直流に近づきます。',
      camera: CIRCUIT_CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('G1', 'ac', [-1.2, 0.2], [0, 0.2], { amplitude: 6, frequency: 0.5 }),
            part('D1', 'diode', [-1.2, 0.2], [-1.2, 1.2]),
            part('D2', 'diode', [0, 0.2], [0, 1.2]),
            part('D3', 'diode', [-1.2, -0.8], [-1.2, 0.2]),
            part('D4', 'diode', [0, -0.8], [0, 0.2]),
            part('S1', 'switch', [1, 1.2], [1, 0.4], { closed: false }),
            part('C1', 'capacitor', [1, 0.4], [1, -0.8], { capacitance: 1 }),
            part('R1', 'resistor', [2, 1.2], [2, -0.8], { resistance: 3 }),
            ...wires('w', [-1.2, 1.2], [2, 1.2]),
            ...wires('v', [-1.2, -0.8], [2, -0.8]),
          ],
          events: [
            {
              id: 'smooth',
              trigger: { kind: 'button' },
              action: { kind: 'switch', circuitId: 'S1', closed: true },
            },
          ],
          settings: NO_GRAVITY,
        }),
    },
  ],
});
