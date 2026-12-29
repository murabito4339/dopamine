import {
  body,
  cylinder,
  definePresets,
  INKS,
  pin,
  PINK,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '気体の圧力と状態変化',
  presets: [
    {
      id: 'cylinder-weights',
      name: '等温と断熱で押し縮める',
      description:
        '同じ気体に、同じ 40 kg のおもりを載せます。左は熱源に触れて 300 K のままなので、圧力と体積は反比例します。右は熱を通さないので、押された仕事の分だけ熱くなり、左ほどは縮みません。',
      camera: { x: 0.2, y: 0, pixelsPerMeter: 104 },
      build: weights,
    },
    {
      id: 'cylinder-heating',
      name: '定圧と定積で温める',
      description:
        '同じ量の気体を、同じヒーターで 4 秒温めます。左はピストンが動けるので、熱の一部が外を押す仕事になります。右はピストンが固定されているので、熱がすべて温度を上げるのに使われます。温度の上がり方は 3 : 5 です。',
      camera: { x: 0.2, y: 0, pixelsPerMeter: 104 },
      build: heating,
    },
    {
      id: 'cylinder-stopper',
      name: 'ストッパーに載ったピストン',
      description:
        '重いピストンが、ストッパーに載っています。温め始めは体積が変わらず、圧力だけが上がります。圧力が、大気圧とピストンの重さの分をあわせた値に届くと、浮き上がって定圧変化に変わります。',
      camera: { x: 0, y: -0.15, pixelsPerMeter: 150 },
      build: stopper,
    },
    {
      id: 'cylinder-spring',
      name: 'ばねにつないだピストン',
      description:
        '温められた気体が、ばねを押し縮めながら膨らみます。圧力は、ばねの縮みに比例して増えるので、p–V 図は右上がりの直線になります。気体のした仕事は、直線の下の台形の面積です。',
      camera: { x: 0.05, y: 0.2, pixelsPerMeter: 106 },
      build: springPiston,
    },
    {
      id: 'cylinder-oscillation',
      name: '気体のばねの振動 (比熱比)',
      description:
        '少し押し下げて放したピストンが、気体をばねにして振動します。右の断熱のほうが、左の等温より速く振動します。周期の比は比熱比の平方根で、単原子分子なら √(5/3) = 1.29 倍です。',
      camera: { x: 0.2, y: 0, pixelsPerMeter: 104 },
      build: oscillation,
    },
    {
      id: 'cylinder-two-rooms',
      name: '仕切りで隔てた 2 つの気体',
      description:
        '左の気体だけを 5 秒温めると、膨らんで仕切りを右へ押します。右の気体は熱を受け取らないのに、断熱圧縮されて温度が上がります。仕切りが止まれば、左右の圧力は等しくなります。',
      camera: { x: -0.05, y: 0.2, pixelsPerMeter: 115 },
      build: twoRooms,
    },
  ],
});

const BASE = -0.9;
const LEFT = -1.1;
const RIGHT = 0.8;

/** 左右に並べた 2 つの筒 */
function pair(
  left: Parameters<typeof cylinder>[3],
  right: Parameters<typeof cylinder>[3]
): { cylinders: WorldState['cylinders']; bodies: WorldState['bodies'] } {
  // 気体の状態を中に書けるように、筒を広めに描く。力は断面積で決まるので、変わらない
  const a = cylinder('c1', LEFT, BASE, { width: 0.85, ...left });
  const b = cylinder('c2', RIGHT, BASE, { width: 0.85, ...right });
  return { cylinders: [a.cylinder, b.cylinder], bodies: [a.piston, b.piston] };
}

const weight = (id: string, x: number, y: number, mass: number) =>
  body(id, { kind: 'rect', width: 0.36, height: 0.3 }, x, y, {
    mass,
    restitution: 0,
    color: INKS.brown,
  });

function weights(): WorldState {
  const shared = { gas: 1, length: 1.6 };
  const { cylinders, bodies } = pair(
    { ...shared, chambers: [{ bath: { temperature: 300 } }] },
    shared
  );
  return world({
    cylinders,
    bodies: [
      ...bodies,
      weight('w1', LEFT, BASE + 1.45, 40),
      weight('w2', RIGHT, BASE + 1.45, 40),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function heating(): WorldState {
  const shared = { gas: 0.7, length: 1.7, chambers: [{ heaterPower: 120 }] };
  const { cylinders, bodies } = pair(shared, { ...shared, piston: { motionType: 'static' } });
  return world({
    cylinders,
    bodies,
    events: cylinders.map(({ id }) => ({
      id: `off_${id}`,
      trigger: { kind: 'time', time: 4 },
      action: { kind: 'heater', cylinderId: id, chamber: 0, power: 0 },
    })),
    settings: { maxTrailLength: 0 },
  });
}

function stopper(): WorldState {
  const { cylinder: c, piston } = cylinder('c1', 0, BASE, {
    gas: 0.6,
    mass: 30,
    pressure: 1e5,
    length: 1.7,
    minStop: 0.6,
    chambers: [{ heaterPower: 80 }],
  });
  return world({
    cylinders: [c],
    bodies: [piston],
    events: [
      {
        id: 'off',
        trigger: { kind: 'time', time: 10 },
        action: { kind: 'heater', cylinderId: 'c1', chamber: 0, power: 0 },
      },
    ],
    settings: { maxTrailLength: 0 },
  });
}

function springPiston(): WorldState {
  const { cylinder: c, piston } = cylinder('c1', -1.6, 0.2, {
    angle: 0,
    gas: 0.6,
    mass: 5,
    length: 1.7,
    chambers: [{ heaterPower: 150 }],
  });
  const wall = pin('wall', 1.7, 0.2);
  return world({
    cylinders: [c],
    bodies: [piston],
    particles: [wall],
    springs: [
      {
        id: 'spring',
        aId: piston.id,
        aLocal: { x: 0, y: 0.05 },
        bId: wall.id,
        k: 2000,
        damping: 0,
        restLength: wall.x - piston.x - 0.05,
      },
    ],
    events: [
      {
        id: 'off',
        trigger: { kind: 'time', time: 6 },
        action: { kind: 'heater', cylinderId: 'c1', chamber: 0, power: 0 },
      },
    ],
    settings: { maxTrailLength: 0 },
  });
}

function oscillation(): WorldState {
  // 質量を増やして、目で追える速さにする。つり合いの位置から 0.05 m 押し下げて始める
  const start = 0.75;
  const pushed = 0.05;
  const shared = { mass: 60, gas: start - pushed, length: 1.4, damping: 0 };
  const balanced = 1e5 + (60 * 9.8) / 0.01;
  const ratio = start / (start - pushed);
  const { cylinders, bodies } = pair(
    { ...shared, pressure: balanced * ratio, chambers: [{ bath: { temperature: 300 } }] },
    {
      ...shared,
      pressure: balanced * ratio ** (5 / 3),
      chambers: [{ temperature: 300 * ratio ** (2 / 3) }],
    }
  );
  return world({ cylinders, bodies, settings: { maxTrailLength: 0 } });
}

function twoRooms(): WorldState {
  const { cylinder: c, piston } = cylinder('c1', -1.4, 0.2, {
    angle: 0,
    isClosed: true,
    length: 2.7,
    gas: 1.3,
    mass: 5,
    chambers: [{ heaterPower: 200 }],
    piston: { color: PINK },
  });
  return world({
    cylinders: [c],
    bodies: [piston],
    events: [
      {
        id: 'off',
        trigger: { kind: 'time', time: 5 },
        action: { kind: 'heater', cylinderId: 'c1', chamber: 0, power: 0 },
      },
    ],
    settings: { maxTrailLength: 0 },
  });
}
