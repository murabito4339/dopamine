import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  GREEN,
  hinge,
  PALE,
  pin,
  PINK,
  pt,
  PX,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { Particle, RigidBody, Rope, WorldEvent, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '運動量と力積',
  presets: [
    {
      id: 'mom-spring-carts',
      name: 'ばねで離れる 2 つの台車',
      description: '1 kg と 3 kg の台車で縮めたばねを挟み、糸で結んでおきます。1 秒後に糸を切ると、受ける力積の大きさが同じなので、軽い青は重いピンクの 3 倍の速さで離れます。右の壁までの 3 倍の距離にある左の壁へ、青はピンクと同時に着きます。ばねは伸びきった所で外します。',
      build: springCarts,
    },
    {
      id: 'mom-car-on-plank',
      name: '板の上を走る車と、後ろへ動く板',
      description: 'なめらかな床の 4 kg の板の上で、2 kg の車が走り出します。タイヤが板を後ろへ押すので、板は左へ動き、その距離は車の進む距離の半分です。外から横向きの力を受けないので、全体の重心は床の黄色い印の真上から動きません。車と板をつなぐ綱が張ると、どちらも止まります。',
      build: carOnPlank,
    },
    {
      id: 'mom-spring-bumper',
      name: 'ばね付きの台車への衝突',
      description: '1 kg の青い台車が 1.5 m/s で、ばねの付いた 2 kg の台車に当たります。青のほうが速いあいだ、ばねは縮み続けるので、最も縮むのは 2 台の速さがどちらも 0.5 m/s になる瞬間です。その後は、青が 0.5 m/s ではね返り、ピンクが 1 m/s で進みます。',
      build: springBumper,
    },
    {
      id: 'mom-staging-rocket',
      name: '多段ロケット',
      description: '全体 8 kg のうち先端の 1 kg を加速するために、残りの 7 kg を、先端から見て 1.2 m/s で後ろへ捨てます。上から、1 回・2 回・3 回に分けて捨てます。軽くなった後の切り離しは速さを大きく増やすので、最後の速さは 1.05・1.55・1.8 m/s と、分けるほど大きくなります。',
      build: stagingRocket,
    },
    {
      id: 'mom-firework-center',
      name: '花火の重心',
      description: '空中で 3 回分裂し、8 つに散ります。灰色は、分裂しない玉を同じように投げたものです。分裂で働くのは互いに押し合う内力だけなので、かけら全体の重心は、最初のかけらが着地するまで、灰色と同じ放物線を進みます。',
      camera: { x: 0, y: 2.6, pixelsPerMeter: 62 },
      build: fireworkCenter,
    },
    {
      id: 'mom-sand-on-cart',
      name: '走る台車に積もる砂',
      description: '1 m/s で走る 3 kg の台車に、真上から 0.25 kg の砂袋が次々と落ちます。砂袋は横向きの運動量を持たないので、摩擦で砂袋を同じ速さにするたびに台車は遅くなります。12 個で全体が 2 倍の 6 kg になると、速さは半分の 0.5 m/s です。',
      build: sandOnCart,
    },
  ],
});

/** 剛体は、床にこれだけ沈んだ所で落ち着く (m)。始めから沈めておく */
const SINK = 0.0014;

const smooth = (
  id: string,
  width: number,
  height: number,
  x: number,
  floor: number,
  opt: Partial<RigidBody> = {}
) =>
  body(id, { kind: 'rect', width, height }, x, floor + height / 2 - SINK, { friction: 0, restitution: 0, ...opt });

function springCarts(): WorldState {
  const floor = -0.5;
  const [k, rest, squeeze] = [60, 0.7, 0.35];
  const [m1, m2] = [1, 3];
  const [w1, w2] = [0.4, 0.6];
  const gap = rest - squeeze;
  const x1 = 0.75;
  const x2 = x1 + w1 / 2 + gap + w2 / 2;
  // 壁までの距離を、速さの比 3:1 に合わせる
  const reach = 0.85;
  const left = smooth('light', w1, 0.3, x1, floor, { mass: m1, color: SKY });
  const right = smooth('heavy', w2, 0.5, x2, floor, { mass: m2, color: PINK });
  const ends = {
    aId: 'light',
    aLocal: { x: w1 / 2, y: 0 },
    bId: 'heavy',
    bLocal: { x: -w2 / 2, y: left.y - right.y },
  };
  const quarter = (Math.PI / 2) * Math.sqrt((m1 * m2) / (m1 + m2) / k);
  return world({
    bodies: [left, right],
    springs: [{ id: 'spring', ...ends, k, damping: 0, restLength: rest }],
    ropes: [{ id: 'string', ...ends, length: gap }],
    events: [
      { id: 'cut', trigger: { kind: 'time', time: 1 }, action: { kind: 'remove', targetKind: 'rope', targetId: 'string' } },
      {
        id: 'free',
        trigger: { kind: 'time', time: 1 + quarter },
        action: { kind: 'remove', targetKind: 'spring', targetId: 'spring' },
      },
    ],
    walls: [
      wall('floor', x1 - w1 / 2 - 3 * reach, floor, x2 + w2 / 2 + reach, floor, 0, 0),
      wall('left', x1 - w1 / 2 - 3 * reach, floor, x1 - w1 / 2 - 3 * reach, floor + 0.8, 0, 0),
      wall('right', x2 + w2 / 2 + reach, floor, x2 + w2 / 2 + reach, floor + 0.8, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function carOnPlank(): WorldState {
  const floor = -0.7;
  const [length, thick] = [3, 0.16];
  const top = floor + thick - SINK;
  const r = 0.12;
  const plankX = 0.35;
  const carX = -0.75;
  const wheels = [-0.2, 0.2];
  const plank = smooth('plank', length, thick, plankX, floor, { mass: 4, color: AMBER });
  // 板の摩擦は、床ではなく車輪にだけ働かせる
  plank.friction = 1;
  const car = body('car', { kind: 'rect', width: 0.64, height: 0.18 }, carX, top + r + 0.12, {
    mass: 1.8,
    friction: 0,
    restitution: 0,
    color: SKY,
  });
  const center = (4 * plankX + 2 * carX) / 6;
  return world({
    bodies: [
      plank,
      car,
      ...wheels.map((dx, i) =>
        body(`wheel${i}`, { kind: 'circle', radius: r }, carX + dx, top + r - SINK, {
          mass: 0.1,
          friction: 1,
          restitution: 0,
          color: SLATE,
        })
      ),
    ],
    hinges: [
      ...wheels.map((dx, i) =>
        hinge(`axle${i}`, 'car', { x: dx, y: -0.12 - SINK }, CENTER, {
          bodyBId: `wheel${i}`,
          noCollide: true,
          motorEnabled: true,
          motorSpeed: -15,
          maxMotorTorque: 0.12,
        })
      ),
    ],
    // 車が端まで行くと張る綱
    ropes: [
      {
        id: 'tether',
        aId: 'plank',
        aLocal: { x: -length / 2, y: thick / 2 },
        bId: 'car',
        bLocal: { x: -0.32, y: 0 },
        length: 2.2,
      },
    ],
    walls: [
      wall('floor', -2.5, floor, 2.5, floor, 0, 0),
      wall('center', center, floor - 0.04, center, floor - 0.35, 0, 0, AMBER),
    ],
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function springBumper(): WorldState {
  const floor = -0.4;
  const size = 0.4;
  const [k, rest] = [12, 0.8];
  const plateWidth = 0.08;
  const target = 0.6;
  const plateX = target - 0.25 - rest - plateWidth / 2;
  return world({
    bodies: [
      smooth('blue', 0.4, size, -2.2, floor, { mass: 1, vx: 1.5, color: SKY }),
      smooth('plate', plateWidth, size, plateX, floor, { mass: 0.008, color: SLATE }),
      smooth('pink', 0.5, size, target, floor, { mass: 2, color: PINK }),
    ],
    springs: [
      {
        id: 'spring',
        aId: 'plate',
        aLocal: { x: plateWidth / 2, y: 0 },
        bId: 'pink',
        bLocal: { x: -0.25, y: 0 },
        k,
        damping: 0.02,
        restLength: rest,
      },
    ],
    walls: [
      wall('floor', -2.7, floor, 2.7, floor, 0, 0),
      wall('left', -2.7, floor, -2.7, floor + 0.7, 0, 0),
      wall('right', 2.7, floor, 2.7, floor + 0.7, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function stagingRocket(): WorldState {
  const [total, speed] = [8, 1.2];
  const rows = [1.5, 0.2, -1.1];
  const events: WorldEvent[] = rows.flatMap((_, row) => {
    const stages = row + 1;
    // 毎回、質量が同じ割合になるように切り離す
    const ratio = total ** (-1 / stages);
    return Array.from({ length: stages }, (_, n): WorldEvent => {
      const mass = total * ratio ** n;
      const reduced = mass * ratio * (1 - ratio);
      return {
        id: `stage${row}_${n}`,
        trigger: { kind: 'time', time: 0.8 * (n + 1) },
        action: { kind: 'split', targetId: `rocket${row}`, ratio, energy: (reduced * speed * speed) / 2, angle: 0 },
      };
    });
  });
  return world({
    particles: rows.map((y, i) => pt(`rocket${i}`, -1.2, y, { mass: total, radius: 24, color: COLORS[i] })),
    walls: [
      ...rows.map((y, i) => wall(`start${i}`, -1.2, y - 0.25, -1.2, y - 0.4, 0, 0)),
      wall('left', -2.6, -1.6, -2.6, 2, 0, 1),
      wall('right', 2.6, -1.6, 2.6, 2, 0, 1),
    ],
    events,
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function fireworkCenter(): WorldState {
  const launch = { vx: 1.6, vy: 9.5 };
  const from = { x: -1.6, y: 0 };
  // 分かれたかけらの id は、元の id と、そのときの質点の数で決まる
  const bursts: [time: number, id: string, angle: number][] = [
    [0.6, 'shell', 20],
    [0.9, 'shell', 75],
    [0.9, 'shell_split2', 110],
    [1.2, 'shell', 130],
    [1.2, 'shell_split2', 10],
    [1.2, 'shell_split3', 60],
    [1.2, 'shell_split2_split4', 165],
  ];
  const energies: Record<number, number> = { 0.6: 1, 0.9: 0.4, 1.2: 0.15 };
  return world({
    particles: [
      pt('whole', from.x, from.y, { ...launch, color: PALE, radius: 8 }),
      pt('shell', from.x, from.y, { ...launch, color: PINK, radius: 15 }),
    ],
    walls: [
      wall('ground', -4.6, -0.12, 4.6, -0.12, 0, 1),
      wall('left', -4.6, -0.12, -4.6, 5, 0, 0),
      wall('right', 4.6, -0.12, 4.6, 5, 0, 0),
    ],
    events: bursts.map(([time, targetId, angle], i) => ({
      id: `burst${i}`,
      trigger: { kind: 'time', time },
      action: { kind: 'split', targetId, ratio: 0.5, energy: energies[time], angle: angle * DEG },
    })),
    settings: { maxTrailLength: 130 },
  });
}

function sandOnCart(): WorldState {
  const floor = -1.3;
  const [cartMass, grain, count, v0] = [3, 0.25, 12, 1];
  const [length, height] = [1.7, 0.26];
  const radius = 7;
  const [interval, first] = [0.3, 0.3];
  const fall = 1.9;
  const landing = floor + height - SINK + radius * PX;
  const drop = Math.sqrt((2 * fall) / 9.8);
  const start = -1.75;
  const hang = 0.15;
  const particles: Particle[] = [];
  const ropes: Rope[] = [];
  const events: WorldEvent[] = [];
  // 積もるたびに遅くなる台車の、落ちる瞬間の位置を先に求める
  let x = start + v0 * (first + drop);
  for (let n = 0; n < count; n++) {
    const spot = x + (n / (count - 1) - 0.5) * (length - 0.25);
    const y = landing + fall;
    particles.push(
      pin(`hook${n}`, spot, y + hang),
      pt(`bag${n}`, spot, y, { mass: grain, radius, color: n % 2 ? AMBER : GREEN })
    );
    ropes.push({ id: `string${n}`, aId: `hook${n}`, bId: `bag${n}`, length: hang });
    events.push({
      id: `cut${n}`,
      trigger: { kind: 'time', time: first + n * interval },
      action: { kind: 'remove', targetKind: 'rope', targetId: `string${n}` },
    });
    x += (interval * cartMass * v0) / (cartMass + (n + 1) * grain);
  }
  return world({
    particles,
    ropes,
    events,
    bodies: [smooth('cart', length, height, start, floor, { mass: cartMass, vx: v0, friction: 1, color: SKY })],
    walls: [wall('floor', -2.7, floor, 2.9, floor, 0, 0), wall('stop', 2.9, floor, 2.9, floor + 0.7, 0, 0)],
    settings: { particleRestitution: 0, particleFriction: 1, substeps: 30, maxTrailLength: 0 },
  });
}
