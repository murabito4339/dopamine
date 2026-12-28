import {
  AMBER,
  bareWorld,
  COLORS,
  definePresets,
  DEG,
  GREEN,
  INKS,
  PALE,
  PINK,
  pt,
  ROSE,
  rotatingFrame,
  SKY,
  VIOLET,
  world,
} from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '宇宙・天体',
  presets: [
    {
      id: 'three-body',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      name: '3体問題 (8の字軌道)',
      description: '万有引力のみで引き合う3つの天体が無限の8の字を描く有名な周期解です。',
      build: threeBody,
    },
    {
      id: 'solar-system',
      name: 'ミニ太陽系 (月つき惑星)',
      description: '内側の惑星ほど速く回ります。緑の惑星は、小さな月を連れて公転しています。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115 },
      build: solarSystem,
    },
    {
      id: 'kepler-comets',
      name: 'ケプラーの第3法則 (同時に帰る彗星)',
      description: '円から細長い楕円まで形は違っても、長半径が同じなら周期は同じ。4つの彗星は約4.1秒ごとに同時に出発点へ戻ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115 },
      build: keplerComets,
    },
    {
      id: 'binary-stars',
      name: '連星をまわる惑星',
      description: '互いに回り合う2つの恒星と、その外側を回る2つの惑星。太陽が2つある世界です。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115 },
      build: binaryStars,
    },
    {
      id: 'three-body-moth',
      name: '3体問題 (蛾の軌道)',
      description: '2013年に発表された3体問題の周期解の1つ。約15秒かけて、3つの星が蛾の羽のような模様を描きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 18 },
      build: threeBodyMoth,
    },
    {
      id: 'trojan-asteroids',
      name: 'トロヤ群の小惑星 (ラグランジュ点)',
      description: '太陽 (黄) と惑星 (緑) が止まって見える回転系です。惑星の60°前と後ろに置いた青と紫の小惑星は、そのまわりに留まり続けます。太陽と惑星を結ぶ直線上のつり合いの点に置いた赤紫は、すぐに離れていきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100 },
      build: trojanAsteroids,
    },
    {
      id: 'gravity-assist',
      name: 'スイングバイ (惑星で加速する探査機)',
      description: '上へ動く惑星の近くを、同じ速さの2機が通ります。惑星の後ろを通る青は速くなり、前を通る赤紫は遅くなります。惑星から見れば、どちらも近づく前と離れた後の速さは同じです。',
      camera: { x: 0, y: 0, pixelsPerMeter: 95 },
      build: gravityAssist,
    },
  ],
});

function threeBody(): WorldState {
  return bareWorld({
    particles: [
      { id: 'p1', label: '1', x: -0.97000436, y: 0.24308753, vx: 0.466203685, vy: 0.43236573, mass: 1, isFixed: false, color: INKS.blue, radius: 9, trail: [] },
      { id: 'p2', label: '2', x: 0.97000436, y: -0.24308753, vx: 0.466203685, vy: 0.43236573, mass: 1, isFixed: false, color: INKS.magenta, radius: 9, trail: [] },
      { id: 'p3', label: '3', x: 0, y: 0, vx: -0.93240737, vy: -0.86473146, mass: 1, isFixed: false, color: INKS.ochre, radius: 9, trail: [] },
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 24,
      maxTrailLength: 280,
    },
  });
}

function solarSystem(): WorldState {
  const sunMass = 4;
  const sun = pt('sun', 0, 0, { isFixed: true, mass: sunMass, radius: 20, color: INKS.ochre });
  const orbits: [number, number, string, number][] = [
    [0.45, 0.4, PALE, 5],
    [0.7, 2.6, AMBER, 7],
    [1.0, 4.4, SKY, 8],
    [1.32, 5.5, VIOLET, 9],
  ];
  const planets = orbits.map(([r, a, color, radius], i) => {
    const v = Math.sqrt(sunMass / r);
    return pt(`pl${i}`, r * Math.cos(a), r * Math.sin(a), {
      vx: -v * Math.sin(a),
      vy: v * Math.cos(a),
      mass: 0.001,
      color,
      radius,
    });
  });
  // 月を連れた惑星（重いと他の惑星の軌道を乱すので、軽くして一番外側に置く）
  const r = 2.1;
  const hostMass = 0.02;
  const moonDistance = 0.1;
  const v = Math.sqrt(sunMass / r);
  const planet = pt('host', r, 0, { vy: v, mass: hostMass, color: GREEN, radius: 8 });
  const moon = pt('moon', r + moonDistance, 0, {
    vy: v + Math.sqrt(hostMass / moonDistance),
    mass: 0.00001,
    color: PALE,
    radius: 3,
  });
  return world({
    particles: [sun, ...planets, planet, moon],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 150,
    },
  });
}

function keplerComets(): WorldState {
  const M = 4;
  const a = 1.2;
  const sun = pt('sun', 0, 0, { isFixed: true, mass: M, radius: 16, color: INKS.ochre });
  const comets = [0, 0.3, 0.55, 0.75].map((e, i) => {
    const dir = (i * Math.PI) / 2 + 0.3;
    const r = a * (1 + e);
    const v = Math.sqrt(((M / a) * (1 - e)) / (1 + e));
    return pt(`c${i}`, r * Math.cos(dir), r * Math.sin(dir), {
      vx: -v * Math.sin(dir),
      vy: v * Math.cos(dir),
      mass: 0.0001,
      color: COLORS[i],
      radius: 8,
    });
  });
  return world({
    particles: [sun, ...comets],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 250,
    },
  });
}

function binaryStars(): WorldState {
  const m = 2;
  const half = 0.3;
  const v = Math.sqrt((2 * m) / (2 * half)) / 2;
  const planet = (id: string, r: number, dir: number, color: string) => {
    const vp = Math.sqrt((2 * m) / r) * dir;
    return pt(id, 0, r * dir, { vx: -vp * dir, mass: 0.0005, color, radius: 7 });
  };
  return world({
    particles: [
      pt('s1', half, 0, { vy: v, mass: m, radius: 14, color: AMBER }),
      pt('s2', -half, 0, { vy: -v, mass: m, radius: 14, color: ROSE }),
      planet('p1', 1.4, 1, SKY),
      planet('p2', 2.1, -1, GREEN),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 300,
    },
  });
}

/** Šuvakov & Dmitrašinović (2013) の周期解「蛾 I」の初期条件 */
function threeBodyMoth(): WorldState {
  // 近接時の力の緩和 (softening) の影響を減らすため、同じ周期のまま 10 倍に拡大して解く
  const scale = 10;
  const vx = 0.46444 * scale;
  const vy = 0.39606 * scale;
  return world({
    particles: [
      pt('p1', -scale, 0, { vx, vy, color: SKY, radius: 9 }),
      pt('p2', scale, 0, { vx, vy, color: PINK, radius: 9 }),
      pt('p3', 0, 0, { vx: -2 * vx, vy: -2 * vy, color: AMBER, radius: 9 }),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      G: scale ** 3,
      substeps: 60,
      maxTrailLength: 900,
    },
  });
}

/** 円制限三体問題。太陽と惑星の重心を原点にして、2 つが止まって見える回転系で解く */
function trojanAsteroids(): WorldState {
  const separation = 1.7;
  const omega = 2;
  const ratio = 0.01;
  const total = omega ** 2 * separation ** 3;
  const sun = pt('sun', -ratio * separation, 0, {
    isFixed: true,
    mass: total * (1 - ratio),
    radius: 18,
    color: INKS.ochre,
  });
  const planet = pt('planet', (1 - ratio) * separation, 0, {
    isFixed: true,
    mass: total * ratio,
    radius: 10,
    color: GREEN,
  });
  const asteroid = (id: string, x: number, y: number, color: string) =>
    pt(id, x, y, { mass: 1e-6, radius: 5, color });
  // 惑星から前後に 60° の点と、そこから少しずらした点
  const trojans = [60, 72, -60, -72].map((degrees, i) => {
    const a = degrees * DEG;
    return asteroid(
      `trojan${i}`,
      sun.x + separation * Math.cos(a),
      separation * Math.sin(a),
      degrees > 0 ? SKY : VIOLET
    );
  });
  return world({
    particles: [
      sun,
      planet,
      ...trojans,
      asteroid('inner', collinearPoint(-1), 0, PINK),
      asteroid('outer', collinearPoint(1), 0, PINK),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 24,
      maxTrailLength: 900,
      frame: rotatingFrame(omega),
    },
  });

  /** 惑星の内側 (−1) か外側 (1) で、2 つの引力と遠心力がつり合う点 */
  function collinearPoint(side: 1 | -1): number {
    const pull = (x: number) =>
      omega ** 2 * x - sun.mass / (x - sun.x) ** 2 - (side * planet.mass) / (x - planet.x) ** 2;
    let near = planet.x + side * 0.05;
    let far = planet.x + side * 0.6;
    for (let i = 0; i < 60; i++) {
      const middle = (near + far) / 2;
      if (pull(middle) * side < 0) near = middle;
      else far = middle;
    }
    return near;
  }
}

function gravityAssist(): WorldState {
  const planetSpeed = 0.5;
  const probe = (id: string, y: number, color: string) =>
    pt(id, -2.6, y, { vx: 1, mass: 1e-6, radius: 6, color });
  return world({
    particles: [
      pt('planet', 0, -1.3, { vy: planetSpeed, mass: 0.3, radius: 15, color: GREEN }),
      probe('behind', -0.45, SKY),
      probe('front', 0.45, PINK),
    ],
    settings: {
      gravityEnabled: false,
      universalGravitationEnabled: true,
      substeps: 32,
      maxTrailLength: 700,
    },
  });
}
