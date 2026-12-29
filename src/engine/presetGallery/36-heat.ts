import {
  body,
  createBodyHeat,
  cylinder,
  definePresets,
  floorBody,
  heatLink,
  INKS,
  world,
} from '../presetKit';
import type { BodyHeat, RigidBody, WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '熱量と熱の移動',
  presets: [
    {
      id: 'heat-calorimetry',
      name: '熱い金属と冷たい金属 (熱量の保存)',
      description:
        '400 K の鉄を、固定した 300 K のアルミニウムに載せます。鉄が失った熱を、アルミニウムがすべて受け取ります。熱容量の比は 1 : 2 なので、鉄が 66.7 K 下がるあいだに、アルミニウムは 33.3 K 上がります。',
      camera: { x: 0, y: -0.2, pixelsPerMeter: 165 },
      build: calorimetry,
    },
    {
      id: 'heat-friction',
      name: '摩擦で温まる物体',
      description:
        '6 m/s で滑り出した 2 kg の鉛が、あらい床で止まります。失われた運動エネルギー 36 J が、すべて鉛を温めたとすると、温度は 0.14 K 上がります。すり減った運動の分が、そのまま熱の量になります。',
      camera: { x: -0.55, y: 0, pixelsPerMeter: 84 },
      build: friction,
    },
    {
      id: 'heat-plank',
      name: '板の上を滑る物体と摩擦熱',
      description:
        'なめらかな床に置いた板の上へ、物体が 4 m/s で滑り込みます。やがて同じ速さで一緒に進みます。運動量は変わりませんが、力学的エネルギーは 16 J から 5.3 J に減り、差の 10.7 J が摩擦熱になります。',
      camera: { x: -0.4, y: 0, pixelsPerMeter: 85 },
      build: plank,
    },
    {
      id: 'heat-drop',
      name: '落とした鉛の温度',
      description:
        '3 m の高さから落とした鉛が、はね返らずに止まります。失った位置エネルギー mgh が熱になるので、温度の上がり方は gh ÷ 比熱 = 0.23 K です。質量が 4 倍の右の鉛も、同じだけ温まります。',
      camera: { x: 0, y: 0.75, pixelsPerMeter: 105 },
      build: drop,
    },
    {
      id: 'heat-conduction',
      name: '2 本の棒を伝わる熱',
      description:
        '400 K と 300 K の熱源を、熱の通しやすさが 3 : 1 の 2 本の棒でつなぎます。しばらくすると、どちらの棒にも同じだけの熱が流れ、つなぎ目の温度は 375 K に落ち着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 104 },
      build: conduction,
    },
    {
      id: 'heat-cooling',
      name: 'ヒーターと冷め方',
      description:
        '同じ鉄を、同じヒーターで 6 秒温めます。左は熱が逃げず、温度はまっすぐ上がります。右は温度の差に比例した熱がまわりへ逃げるので、だんだん上がりにくくなり、切った後は指数関数で冷めます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150 },
      build: cooling,
    },
    {
      id: 'heat-gas-lift',
      name: '熱い金属で気体を温める',
      description:
        '500 K の銅から、銅線を通って気体へ熱が伝わります。気体は膨らみながらピストンを持ち上げるので、受け取った熱の一部は仕事になります。銅と気体の温度が等しくなると、熱は流れなくなります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 135 },
      build: gasLift,
    },
  ],
});

/** 温度を考えるブロック */
const block = (
  id: string,
  x: number,
  y: number,
  [width, height]: [number, number],
  heat: Partial<BodyHeat>,
  opt: Partial<RigidBody> = {}
): RigidBody =>
  body(id, { kind: 'rect', width, height }, x, y, {
    restitution: 0,
    friction: 0.5,
    heat: createBodyHeat(heat),
    ...opt,
  });

const LEAD = 130;
const COPPER = 390;
const IRON = 450;
const ALUMINIUM = 900;

function calorimetry(): WorldState {
  return world({
    bodies: [
      block('b2', 0, -0.51, [1.4, 0.7], { specificHeat: ALUMINIUM, conductance: 400 }, {
        mass: 1,
        motionType: 'static',
        color: INKS.blue,
      }),
      block('b1', 0, 0.55, [0.8, 0.6], { temperature: 400, specificHeat: IRON, conductance: 400 }, {
        mass: 1,
        color: INKS.magenta,
      }),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function friction(): WorldState {
  return world({
    bodies: [
      block('b1', -2.4, -0.21, [0.7, 0.5], { specificHeat: LEAD }, {
        mass: 2,
        vx: 6,
        color: INKS.blue,
      }),
      floorBody(-0.6, 14, 0.5),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function plank(): WorldState {
  return world({
    bodies: [
      block('b2', -0.6, -0.56, [3.4, 0.2], { specificHeat: LEAD, conductance: 0 }, {
        mass: 4,
        color: INKS.green,
      }),
      block('b1', -1.95, -0.22, [0.6, 0.48], { specificHeat: LEAD, conductance: 0 }, {
        mass: 2,
        vx: 4,
        color: INKS.magenta,
      }),
      floorBody(-0.8, 60, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function drop(): WorldState {
  const make = (id: string, x: number, size: number, mass: number, color: string) =>
    block(id, x, -0.6 + 3 + size / 2, [size, size], { specificHeat: LEAD }, { mass, color });
  return world({
    bodies: [
      make('b1', -0.9, 0.5, 1, INKS.blue),
      make('b2', 0.9, 0.8, 4, INKS.magenta),
      floorBody(-0.74, 8, 0.5),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function conduction(): WorldState {
  const source = (id: string, x: number, temperature: number, color: string) =>
    block(id, x, 0, [0.7, 0.9], { temperature, isReservoir: true }, { motionType: 'static', color });
  return world({
    bodies: [
      source('b1', -1.7, 400, INKS.magenta),
      block('b2', 0, 0, [0.7, 0.6], { specificHeat: COPPER }, {
        mass: 0.2,
        motionType: 'static',
        color: INKS.ochre,
      }),
      source('b3', 1.7, 300, INKS.blue),
    ],
    heatLinks: [heatLink('h1', 'b1', 'b2', 30), heatLink('h2', 'b2', 'b3', 10)],
    settings: { maxTrailLength: 0 },
  });
}

function cooling(): WorldState {
  const heated = (id: string, x: number, color: string, heat: Partial<BodyHeat>) =>
    block(id, x, 0, [0.9, 0.7], { specificHeat: IRON, heaterPower: 300, ...heat }, {
      mass: 0.1,
      motionType: 'static',
      color,
    });
  return world({
    bodies: [
      heated('b1', -0.8, INKS.magenta, {}),
      heated('b2', 0.8, INKS.blue, { surroundings: { temperature: 300, conductance: 15 } }),
    ],
    events: ['b1', 'b2'].map((id) => ({
      id: `off_${id}`,
      trigger: { kind: 'time', time: 6 },
      action: { kind: 'body-heater', targetId: id, power: 0 },
    })),
    settings: { maxTrailLength: 0 },
  });
}

function gasLift(): WorldState {
  const { cylinder: c, piston } = cylinder('c1', 0.6, -0.9, { gas: 0.7, length: 1.7, width: 0.85 });
  return world({
    cylinders: [c],
    bodies: [
      block('b1', -1.1, -0.78, [0.8, 0.6], { temperature: 500, specificHeat: COPPER }, {
        mass: 0.05,
        motionType: 'static',
        color: INKS.brown,
      }),
      piston,
    ],
    heatLinks: [heatLink('h1', 'b1', ['c1', 0], 6)],
    settings: { maxTrailLength: 0 },
  });
}
