import { CIRCUIT_CAMERA, definePresets, NO_GRAVITY, part, wires, world } from '../presetKit';

export default definePresets({
  field: '電磁気学',
  category: '直流回路',
  presets: [
    {
      id: 'kirchhoff-two-batteries',
      name: '2つの電池とキルヒホッフの法則',
      description:
        '6 V と 3 V の電池（内部抵抗 1 Ω）を並べて、2 Ω の抵抗につなぎます。弱いほうの電池には、電流が逆向きに 0.6 A 流れ込みます。キルヒホッフの法則の式は「式とエネルギー」に出ます。',
      camera: CIRCUIT_CAMERA,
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
      camera: CIRCUIT_CAMERA,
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
      id: 'bulb-characteristic',
      name: '電球の特性曲線',
      description:
        '電球は熱くなると抵抗が増えるので、電流は電圧に比例しません。電球を選ぶと、特性曲線の上に、いまの状態が黒い点で出ます。並列にした右の 2 つは、直列の 2 つより明るく光ります。',
      camera: CIRCUIT_CAMERA,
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
  ],
});
