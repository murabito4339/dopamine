import {
  barOn,
  definePresets,
  part,
  pin,
  PINK,
  pt,
  SKY,
  springBetween,
  wires,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

const NO_GRAVITY = { gravityEnabled: false };
/** 狭い画面でも、右端の部品の値まで入る視点 */
const CAMERA = { x: 0.15, y: 0.2, pixelsPerMeter: 80 };

/** 電気回路・枝分かれのある回路 */
export default definePresets({
  field: '電磁気学',
  category: '枝分かれのある回路',
  presets: [
    {
      id: 'kirchhoff-two-batteries',
      name: '2 つの電池とキルヒホッフの法則',
      description:
        '6 V と 3 V の電池（内部抵抗 1 Ω）を並べて、2 Ω の抵抗につなぎます。弱いほうの電池には、電流が逆向きに 0.6 A 流れ込みます。キルヒホッフの法則の式は「式とエネルギー」に出ます。',
      camera: CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('E1', 'battery', [-1.6, -0.6], [-1.6, 0.4], { voltage: 6, resistance: 1 }),
            part('A1', 'ammeter', [-1.6, 0.4], [-1.6, 1.2]),
            part('E2', 'battery', [0, -0.6], [0, 0.4], { voltage: 3, resistance: 1 }),
            part('A2', 'ammeter', [0, 0.4], [0, 1.2]),
            part('R1', 'resistor', [1.6, 1.2], [1.6, -0.6], { resistance: 2 }),
            ...wires('w', [-1.6, 1.2], [0, 1.2], [1.6, 1.2]),
            ...wires('v', [-1.6, -0.6], [0, -0.6], [1.6, -0.6]),
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'wheatstone-bridge',
      name: 'ホイートストンブリッジ',
      description:
        'R1 / R2 = R3 / R4 なので、まん中の電流計には電流が流れません。R4 を選んで値を変えるとつり合いが破れ、大きくしたときと小さくしたときで、逆向きに流れます。',
      camera: CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('R1', 'resistor', [-1.2, 0.4], [0, 1.4], { resistance: 1 }),
            part('R2', 'resistor', [0, 1.4], [1.2, 0.4], { resistance: 2 }),
            part('R3', 'resistor', [-1.2, 0.4], [0, -0.6], { resistance: 3 }),
            part('R4', 'resistor', [0, -0.6], [1.2, 0.4], { resistance: 6 }),
            part('A1', 'ammeter', [0, 1.4], [0, -0.6]),
            part('E1', 'battery', [0.4, -1.4], [-0.4, -1.4], { voltage: 6 }),
            ...wires('w', [-0.4, -1.4], [-1.8, -1.4], [-1.8, 0.4], [-1.2, 0.4]),
            ...wires('v', [0.4, -1.4], [1.8, -1.4], [1.8, 0.4], [1.2, 0.4]),
          ],
          settings: NO_GRAVITY,
        }),
    },
    {
      id: 'transient-rc-rl',
      name: 'スイッチを入れた直後と十分あと',
      description:
        '1 秒でスイッチを閉じます。直後のコンデンサーはただの導線、コイルは切れた線のようにふるまいます。十分に時間がたつと、逆に、コンデンサーには電流が流れず、コイルがただの導線になります。',
      camera: CAMERA,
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
      camera: CAMERA,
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
      camera: CAMERA,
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
    {
      id: 'lc-oscillation',
      name: '電気振動',
      description:
        '充電したコンデンサーをコイルにつなぐと、電気量が振動します。周期は 2π√(LC) = 1.99 秒です。2 つのエネルギーが入れ替わり、合計は変わりません。',
      camera: CAMERA,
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
      camera: CAMERA,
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
      camera: { ...CAMERA, pixelsPerMeter: 72 },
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
      name: '4 つのダイオードによる整流',
      description:
        '電源の向きが変わっても、抵抗にはいつも同じ向きに電流が流れます。右下のボタンでスイッチを閉じると、コンデンサーが電圧の谷を埋めて、直流に近づきます。',
      camera: CAMERA,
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
    {
      id: 'bulb-characteristic',
      name: '電球の特性曲線',
      description:
        '電球は熱くなると抵抗が増えるので、電流は電圧に比例しません。電球を選ぶと、特性曲線の上に、いまの状態が黒い点で出ます。並列にした右の 2 つは、直列の 2 つより明るく光ります。',
      camera: CAMERA,
      build: () =>
        world({
          circuitParts: [
            part('E1', 'battery', [-2, -0.8], [-2, 1.2], { voltage: 6 }),
            part('A1', 'ammeter', [-0.8, 1.2], [-0.8, 0.6]),
            part('M1', 'bulb', [-0.8, 0.6], [-0.8, -0.2], { resistance: 2, warmCurrent: 0.5 }),
            part('M2', 'bulb', [-0.8, -0.2], [-0.8, -0.8], { resistance: 2, warmCurrent: 0.5 }),
            part('A2', 'ammeter', [0.6, 1.2], [0.6, 0.4]),
            part('M3', 'bulb', [0.6, 0.4], [0.6, -0.8], { resistance: 2, warmCurrent: 0.5 }),
            part('M4', 'bulb', [1.6, 0.4], [1.6, -0.8], { resistance: 2, warmCurrent: 0.5 }),
            ...wires('w', [-2, 1.2], [0.6, 1.2]),
            ...wires('u', [0.6, 0.4], [1.6, 0.4]),
            ...wires('v', [-2, -0.8], [1.6, -0.8]),
          ],
          settings: NO_GRAVITY,
        }),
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
      id: 'spring-circuit-analogy',
      name: 'ばねと電気振動は同じ式',
      description:
        'おもりの質量とコイル、ばね定数と 1/C を同じ数にそろえました。おもりの速さと電流は、大きさがいつも同じ数になります。周期はどちらも 1.99 秒です。下の段は、ばねの減衰と同じ数の抵抗を入れたので、同じように弱まります。',
      camera: { x: 0.1, y: 0.2, pixelsPerMeter: 80 },
      build: springCircuitAnalogy,
    },
  ],
});

/** m = L, k = 1/C, 減衰 = R, 位置のずれ = 電気量 と置くと、2 つの式は同じになる */
function springCircuitAnalogy(): WorldState {
  const [mass, k, start] = [1, 10, 0.4];
  const rows = [
    { y: 1.2, damping: 0, color: SKY },
    { y: -0.8, damping: 0.2, color: PINK },
  ].map(({ y, damping, color }, i) => {
    const hook = pin(`hook${i}`, -2.2, y);
    const weight = pt(`weight${i}`, -1.2 + start, y, { mass, color, radius: 13 });
    const [top, bottom] = [y + 0.6, y - 0.6];
    const n = i + 1;
    return {
      particles: [hook, weight],
      spring: springBetween(hook, weight, k, damping, 1),
      parts: [
        part(`C${n}`, 'capacitor', [0.2, top], [0.2, bottom], { capacitance: 1 / k, charge: start }),
        part(`A${n}`, 'ammeter', [0.2, top], [1, top]),
        ...(damping > 0
          ? [part(`R${n}`, 'resistor', [1, top], [1.8, top], { resistance: damping })]
          : wires(`t${n}`, [1, top], [1.8, top])),
        part(`L${n}`, 'inductor', [1.8, top], [1.8, bottom], { inductance: mass }),
        ...wires(`b${n}`, [0.2, bottom], [1.8, bottom]),
      ],
    };
  });
  return world({
    particles: rows.flatMap((r) => r.particles),
    springs: rows.map((r) => r.spring),
    circuitParts: rows.flatMap((r) => r.parts),
    settings: { ...NO_GRAVITY, maxTrailLength: 0 },
  });
}
