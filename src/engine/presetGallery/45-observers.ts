import {
  AMBER,
  body,
  boxWalls,
  CENTER,
  definePresets,
  DEG,
  GREEN,
  PALE,
  PINK,
  pt,
  seededRandom,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { Particle, WallLine, WorldState } from '../types';

export default definePresets({
  field: '座標系',
  category: '動く人から見る',
  presets: [
    {
      id: 'obs-river-boats',
      name: '川を渡る舟',
      description: '右へ流れる川を、水に対する速さが同じ 2 そうの舟が渡ります。へさきを真横に向けた青は流されますが、3.5 秒でいちばん早く着きます。上流へ向けたピンクは真向かいへ最短の距離で渡りますが、約 4.4 秒かかります。灰色の浮きが水の動きです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130, minWidth: 5 },
      build: riverBoats,
    },
    {
      id: 'obs-train-rain',
      name: '電車の窓から見た雨',
      description: '真下に降る雨を、右へ走る電車の窓から見ます。上から順に、停車中、雨の半分の速さ、雨と同じ速さです。電車が速いほど雨は後ろ向きに傾き、同じ速さになると 45° に見えます。',
      build: trainRain,
    },
    {
      id: 'obs-train-throw',
      name: '並んで走る電車から見た投げ上げ',
      description: '同じ投げ上げを、上は一緒に走る電車から、下は地上から見ています。車内では真上に上がって戻る玉が、地上からは放物線を描きます。高さと時間はどちらも同じで、玉はいつも台車の真上にいます (下の台車は右端で止まります)。',
      build: trainThrow,
    },
    {
      id: 'obs-passing-trains',
      name: 'すれ違う列車の相対速度',
      description: '右へ 1.5 m/s で走る黄の列車に乗って見ています。どちらも 1 m/s で走る同じ長さの列車ですが、向かってくるピンクは 2.5 m/s で近づき約 1.3 秒ですれ違います。同じ向きの青は 0.5 m/s でしか動かず、追い越すのに 5 倍の時間がかかります。',
      build: passingTrains,
    },
    {
      id: 'obs-center-collision',
      name: '重心から見た衝突',
      description: '2 kg の青が 1 kg のピンクに弾性衝突します。上は床から、下は重心と一緒に動く人から見た同じ衝突です。床から見ると 2 つの速さは変わりますが、重心から見ると、それぞれ速さはそのままで向きだけが逆になります。',
      build: centerCollision,
    },
    {
      id: 'obs-center-oblique',
      name: '重心から見た斜めの衝突',
      description: '同じ質量の玉の斜めの弾性衝突を、上は床から、下は重心と一緒に動く人から見ています。床から見ると、当たったあとの 2 つは直角に分かれます。重心から見ると、同じ速さのまま正反対の向きへ飛びます。',
      build: centerOblique,
    },
    {
      id: 'obs-moon-path',
      name: '太陽から見た月の道すじ',
      description: '太陽のまわりを回る青い地球と、そのまわりを回る月です (見やすいように、月の軌道と速さは誇張してあります)。太陽から見た月の道すじは、輪を描いたり後戻りしたりせず、地球の軌道に沿ってわずかに波打つだけです。月が受ける力は、地球より太陽からのほうが大きいためです。',
      build: moonPath,
    },
  ],
});

function riverBoats(): WorldState {
  const speed = 0.6;
  const flow = 0.36;
  const half = 1.05;
  const boat = (id: string, x: number, heading: number, color: string) => {
    const vx = speed * Math.cos(heading) + flow;
    const vy = speed * Math.sin(heading);
    const path = Math.atan2(vy, vx);
    return {
      hull: body(id, { kind: 'rect', width: 0.44, height: 0.18 }, x, -half, { angle: heading, vx, vy, color }),
      // 進む道すじ。向こう岸で止め、へさきの向きを保つ
      groove: {
        id: `sl_${id}`,
        targetId: id,
        targetLocal: CENTER,
        x,
        y: -half,
        angle: path,
        limitEnabled: true,
        minOffset: 0,
        maxOffset: (2 * half) / Math.sin(path),
        lockRotation: true,
        restAngle: heading,
      },
    };
  };
  const boats = [
    boat('across', -2, 90 * DEG, SKY),
    boat('upstream', 0.4, 90 * DEG + Math.asin(flow / speed), PINK),
  ];
  const bank = (id: string, y: number) => wall(id, -2.6, y, 2.6, y, 0, 0, SLATE);
  return world({
    bodies: boats.map(({ hull }) => hull),
    sliders: boats.map(({ groove }) => groove),
    particles: [0.6, 0, -0.6].map((y, i) => pt(`float${i}`, 0.9 + 0.15 * i, y, { vx: flow, color: PALE, radius: 6 })),
    walls: [bank('near', -1.4), bank('far', 1.4)],
    settings: { gravityEnabled: false, maxTrailLength: 400 },
  });
}

function trainRain(): WorldState {
  const fall = 0.25;
  const height = 1.2;
  const random = seededRandom(7);
  const rows = [
    { bottom: 1.25, train: 0, color: SKY },
    { bottom: -0.25, train: fall / 2, color: GREEN },
    { bottom: -1.75, train: fall, color: PINK },
  ];
  const drops: Particle[] = [];
  const walls: WallLine[] = [];
  rows.forEach(({ bottom, train, color }, row) => {
    for (let i = 0; i < 16; i++) {
      drops.push(
        pt(`rain${row}_${i}`, -1.1 + i * 0.22, bottom + 0.35 + (height - 0.4) * random(), {
          vx: -train,
          vy: -fall,
          radius: 4,
          color,
        })
      );
    }
    walls.push(
      wall(`sill${row}`, -2.4, bottom, 2.4, bottom, 0, 1),
      wall(`top${row}`, -2.4, bottom + height, 2.4, bottom + height, 0, 1),
      wall(`left${row}`, -2.4, bottom, -2.4, bottom + height, 0, 1),
      wall(`right${row}`, 2.4, bottom, 2.4, bottom + height, 0, 1)
    );
  });
  return world({
    particles: drops,
    walls,
    settings: { gravityEnabled: false, maxTrailLength: 900 },
  });
}

function trainThrow(): WorldState {
  const speed = 1;
  const throwSpeed = 4.4;
  const scene = (id: string, x: number, y: number, vx: number, color: string) => ({
    cart: body(`cart${id}`, { kind: 'rect', width: 0.7, height: 0.16 }, x, y, {
      vx,
      mass: 5000,
      friction: 0,
      restitution: 0,
      color: SLATE,
    }),
    ball: pt(`ball${id}`, x, y + 0.08 + 10 / 130 + 0.001, { vx, vy: throwSpeed, color }),
  });
  const inside = scene('1', 0, 0.75, 0, PINK);
  const outside = scene('2', -2.3, -1.6, speed, SKY);
  return world({
    bodies: [inside.cart, outside.cart],
    particles: [inside.ball, outside.ball],
    // 台車のレール。右端で止まる
    sliders: [inside.cart, outside.cart].map(({ id, y }) => ({
      id: `sl_${id}`,
      targetId: id,
      targetLocal: CENTER,
      x: 0,
      y,
      angle: 0,
      limitEnabled: true,
      minOffset: -2.3,
      maxOffset: 2.15,
      lockRotation: true,
      restAngle: 0,
    })),
    walls: [
      wall('ground', -2.7, -1.72, 2.7, -1.72, 0, 0),
      // 台車が止まる所の真上で、玉も止める
      wall('stop', 2.15 + 10 / 130, -1.45, 2.15 + 10 / 130, 0.1, 0, 0, PALE),
    ],
    // 台車で弾ませて、同じ投げ上げをくり返す
    settings: { particleRestitution: 1, particleFriction: 0, substeps: 40, maxTrailLength: 400 },
  });
}

function passingTrains(): WorldState {
  const own = 1.5;
  const length = 1.6;
  const train = (id: string, y: number, groundSpeed: number, color: string) =>
    body(id, { kind: 'rect', width: length, height: 0.36 }, length, y, {
      vx: groundSpeed - own,
      restitution: 0,
      friction: 0,
      color,
    });
  return world({
    bodies: [
      body('own', { kind: 'rect', width: length, height: 0.36 }, 0, 0.2, { motionType: 'static', color: AMBER }),
      train('oncoming', 0.9, -1, PINK),
      train('ahead', -0.5, 1, SKY),
    ],
    // 通り過ぎた所で止める線路
    sliders: ['oncoming', 'ahead'].map((id) => ({
      id: `sl_${id}`,
      targetId: id,
      targetLocal: CENTER,
      x: 0,
      y: id === 'oncoming' ? 0.9 : -0.5,
      angle: 0,
      limitEnabled: true,
      minOffset: -1.85,
      maxOffset: 1.85,
      lockRotation: true,
      restAngle: 0,
    })),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

/** 弾性衝突を、床からと、重心からの 2 通りに並べるときの設定 */
const ELASTIC = {
  gravityEnabled: false,
  particleCollisionsEnabled: true,
  particleRestitution: 1,
  particleFriction: 0,
};

function centerCollision(): WorldState {
  const speed = 0.9;
  const center = (2 * speed) / 3;
  const row = (id: string, y: number, shift: number, moving: number) => [
    pt(`heavy${id}`, -1.8 - shift, y, { mass: 2, vx: speed - moving, radius: 17 }),
    pt(`light${id}`, -shift, y, { vx: -moving, radius: 12, color: PINK }),
  ];
  const rows = [0.95, -0.75];
  return world({
    particles: [...row('1', rows[0], 0, 0), ...row('2', rows[1], -1.2, center)],
    walls: [
      ...rows.flatMap((y, i) => [
        wall(`left${i}`, -2.6, y - 0.4, -2.6, y + 0.4, 0, 1),
        wall(`right${i}`, 2.6, y - 0.4, 2.6, y + 0.4, 0, 1),
        wall(`floor${i}`, -2.6, y - 0.4, 2.6, y - 0.4, 0, 0, PALE),
      ]),
      // 重心の位置
      wall('center', 0, rows[1] - 0.65, 0, rows[1] - 0.45, 0, 0, GREEN),
    ],
    settings: { ...ELASTIC, maxTrailLength: 300 },
  });
}

function centerOblique(): WorldState {
  const speed = 1;
  const radius = 15;
  // 中心を結ぶ線が、進む向きと約 37° をなして当たる
  const gap = 0.6 * 2 * (radius / 130);
  const row = (id: string, y: number, shift: number, moving: number) => [
    pt(`a${id}`, -1.6 + shift, y + gap / 2, { vx: speed - moving, radius }),
    pt(`b${id}`, shift, y - gap / 2, { vx: -moving, radius, color: PINK }),
  ];
  const stops = (id: string, bottom: number, top: number) =>
    boxWalls(2.6, bottom, top, 0).map((w) => ({ ...w, id: `${w.id}${id}`, friction: 1 }));
  return world({
    particles: [...row('1', 1.45, -0.6, 0), ...row('2', -0.95, 0.8, speed / 2)],
    walls: [...stops('1', 0.35, 2.55), ...stops('2', -2.05, 0.15)],
    settings: { ...ELASTIC, maxTrailLength: 400 },
  });
}

function moonPath(): WorldState {
  const radius = 2.1;
  const year = 14;
  const months = 6;
  const omega = (2 * Math.PI) / year;
  const gap = 0.02 * radius;
  // 近い所では引力がわずかに弱められているので、その分だけ重くする
  const softened = (gap * gap + 1e-4) ** 1.5;
  const G = 1e-3;
  const spin = months * omega;
  const sun = (omega * omega * radius ** 3) / G;
  const earth = (spin * spin * softened) / G;
  return world({
    particles: [
      pt('sun', 0, 0, { isFixed: true, mass: sun, color: AMBER, radius: 26 }),
      pt('earth', 0, radius, { vx: -omega * radius, mass: earth, radius: 5 }),
      pt('moon', 0, radius + gap, { vx: -omega * radius - spin * gap, mass: 1e-4, radius: 3, color: PINK }),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      G,
      substeps: 40,
      maxTrailLength: 900,
    },
  });
}
