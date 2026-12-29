import { cylinder, definePresets, pipe, vessel, world } from '../presetKit';
import type { WorldEvent, WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: 'コックでつないだ気体',
  presets: [
    {
      id: 'valve-mixing',
      name: '2 つの容器の気体を混ぜる',
      description:
        '熱を通さない 2 つの容器を、2 秒後にコックを開いてつなぎます。内部エネルギーの合計は変わらないので、温度は 280 K と 400 K を物質量で重み付けした 346 K に落ち着きます。圧力も等しくなります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 122 },
      build: mixing,
    },
    {
      id: 'valve-free-expansion',
      name: '真空への自由膨張',
      description:
        '左の気体を、2 秒後に真空の容器へ広げます。押す相手がないので仕事をせず、熱の出入りもないので、広がり終えた温度は始めの 300 K に戻ります。圧力は、体積の比のとおり 3 分の 1 になります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: freeExpansion,
    },
    {
      id: 'valve-heated',
      name: '片方だけを熱した 2 つの容器',
      description:
        '細い管でつながった、同じ大きさの容器です。左を 300 K に保ち、右の熱源だけを 600 K にします。圧力は左右で等しいまま上がり、右の気体が左へ移って、物質量の比は 2 : 1 に落ち着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: heated,
    },
    {
      id: 'valve-piston',
      name: '流れ込む気体が持ち上げるピストン',
      description:
        '圧力の高い容器の気体が、2 秒後にコックを通ってシリンダーへ流れ込み、ピストンを持ち上げます。ピストンの下の圧力は一定です。持ち上げる仕事の分だけ内部エネルギーが減り、気体は冷えます。',
      camera: { x: -0.05, y: 0.2, pixelsPerMeter: 118 },
      build: liftPiston,
    },
  ],
});

const openAt = (time: number): WorldEvent => ({
  id: 'open',
  trigger: { kind: 'time', time },
  action: { kind: 'valve', pipeId: 'p1', isOpen: true },
});

function mixing(): WorldState {
  return world({
    cylinders: [
      vessel('c1', -1.7, 0, { length: 1, pressure: 3e5, gas: { temperature: 400 } }),
      vessel('c2', 0.5, 0, { length: 1.2, pressure: 1.43e5, gas: { temperature: 280 } }),
    ],
    gasPipes: [pipe('p1', ['c1', 0], ['c2', 0])],
    events: [openAt(2)],
    settings: { maxTrailLength: 0 },
  });
}

function freeExpansion(): WorldState {
  return world({
    cylinders: [
      vessel('c1', -1.75, 0, { length: 0.8, pressure: 3e5 }),
      vessel('c2', 0.15, 0, { length: 1.6, pressure: 0 }),
    ],
    gasPipes: [pipe('p1', ['c1', 0], ['c2', 0])],
    events: [openAt(2)],
    settings: { maxTrailLength: 0 },
  });
}

function heated(): WorldState {
  return world({
    cylinders: [
      vessel('c1', -1.6, 0, { gas: { bath: { temperature: 300, conductance: 10 } } }),
      vessel('c2', 0.6, 0, { gas: { bath: { temperature: 600, conductance: 10 } } }),
    ],
    gasPipes: [pipe('p1', ['c1', 0], ['c2', 0], { isOpen: true, mixingRate: 0 })],
    settings: { maxTrailLength: 0 },
  });
}

function liftPiston(): WorldState {
  const { cylinder: c, piston } = cylinder('c2', 0.75, -0.8, {
    gas: 0.25,
    mass: 30,
    length: 2,
    width: 0.85,
    damping: 200,
  });
  return world({
    cylinders: [vessel('c1', -1.7, -0.68, { length: 1.1, pressure: 3e5 }), c],
    bodies: [piston],
    gasPipes: [pipe('p1', ['c1', 0], ['c2', 0])],
    events: [openAt(2)],
    settings: { maxTrailLength: 0 },
  });
}
