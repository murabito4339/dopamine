import { body, CENTER, cylinder, definePresets, hinge, INKS, withCycle, world } from '../presetKit';
import type { GasCycle, WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '熱機関',
  presets: [
    {
      id: 'engine-rectangle',
      name: '定積と定圧のサイクル (熱効率)',
      description:
        '定積加熱 → 定圧膨張 → 定積冷却 → 定圧圧縮をくり返します。p–V 図で囲んだ長方形の面積 600 J が、1 周で外にした仕事です。入った熱は 3450 J なので、熱効率は 17.4% です。',
      camera: { x: 0, y: -0.15, pixelsPerMeter: 150 },
      build: () => engine({ kind: 'rectangle', high: 2e5, low: 1e5, period: 8 }),
    },
    {
      id: 'engine-triangle',
      name: '直線で膨張するサイクル',
      description:
        '圧力を直線的に下げながら膨張させます。この直線の途中で、熱の出入りの向きが入れ替わります。矢印の向きが変わる所を探してみてください。入る熱だけを足すと、熱効率は 16.7% です。',
      camera: { x: 0, y: -0.15, pixelsPerMeter: 150 },
      build: () => engine({ kind: 'triangle', high: 2e5, low: 1e5, period: 9 }),
    },
    {
      id: 'engine-carnot',
      name: 'カルノーサイクル',
      description:
        '450 K の熱源で等温膨張、断熱膨張、300 K の熱源で等温圧縮、断熱圧縮をくり返します。熱効率は 1 − 300/450 = 33.3% で、この 2 つの温度のあいだで働く熱機関の上限です。',
      camera: { x: 0, y: -0.15, pixelsPerMeter: 150 },
      build: () => engine({ kind: 'carnot', high: 450, low: 300, period: 8 }),
    },
    {
      id: 'engine-otto',
      name: 'ガソリンエンジンのサイクル',
      description:
        '断熱圧縮した気体を一気に熱し、断熱膨張で仕事をさせます。熱効率は、押し縮める割合だけで決まります。体積を 3 分の 1 にするので、1 − (1/3)^(2/3) = 51.9% です。',
      camera: { x: 0, y: -0.15, pixelsPerMeter: 150 },
      build: () => engine({ kind: 'otto', high: 900, low: 300, period: 6 }),
    },
    {
      id: 'engine-wheel',
      name: '熱で回る車輪',
      description:
        '気体は、膨らむあいだは 600 K、縮むあいだは 300 K の熱源に触れます。熱いときに強く押し、冷えたときに押し返されにくいので、差し引きの仕事が車輪を回し続けます。車輪には、一定の強さのブレーキをかけています。',
      camera: { x: -0.6, y: 0.1, pixelsPerMeter: 125 },
      build: wheelEngine,
    },
  ],
});

/** 体積を 3〜9 × 10⁻³ m³ のあいだで変える、縦置きの熱機関 */
function engine(cycle: Pick<GasCycle, 'kind' | 'high' | 'low' | 'period'>): WorldState {
  const { cylinder: c, piston } = withCycle(
    cylinder('c1', 0, -0.9, { gas: 0.3, length: 1.3, pressure: 1e5 }),
    { ...cycle, minVolume: 0.003, maxVolume: 0.009 }
  );
  return world({ cylinders: [c], bodies: [piston], settings: { maxTrailLength: 0 } });
}

/** ピストンの往復を、棒とクランクで車輪の回転に変える */
function wheelEngine(): WorldState {
  const crank = 0.3;
  const rodLength = 1.3;
  const y = 0.1;
  const omega = -5;
  const { cylinder: c, piston } = cylinder('c1', -1.9, y, {
    angle: 0,
    gas: 0.58,
    length: 1.05,
    mass: 4,
    damping: 0,
    chambers: [
      { temperature: 450, bath: { temperature: 600, coolingTemperature: 300, conductance: 30 } },
    ],
  });
  // 始めはクランクを真上に置く。棒の長さから、車輪の中心の位置が決まる
  const pinX = piston.x + 0.05;
  const wheelX = pinX + Math.sqrt(rodLength ** 2 - crank ** 2);
  const wheel = body('wheel', { kind: 'circle', radius: 0.6 }, wheelX, y, {
    mass: 60,
    omega,
    color: INKS.blue,
  });
  piston.vx = -omega * crank;
  return world({
    cylinders: [c],
    bodies: [piston, wheel],
    rods: [
      {
        id: 'rod',
        aId: piston.id,
        aLocal: { x: pinX - piston.x, y: 0 },
        bId: wheel.id,
        bLocal: { x: 0, y: crank },
        length: rodLength,
      },
    ],
    hinges: [
      hinge('axle', wheel.id, CENTER, { x: wheelX, y }, {
        motorEnabled: true,
        motorSpeed: 0,
        maxMotorTorque: 38,
      }),
    ],
    settings: { maxTrailLength: 0 },
  });
}
