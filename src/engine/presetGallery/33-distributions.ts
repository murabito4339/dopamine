import {
  addGasParticles,
  AMBER,
  boxWalls,
  COLORS,
  createGasBox,
  definePresets,
  gasWorld,
  INKS,
  PALE,
  pt,
  seededRandom,
  SKY,
  wall,
  world,
} from '../presetKit';
import type { WallLine, WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '速さの分布・ゆらぎ',
  presets: [
    {
      id: 'gas-maxwell',
      name: '速さの分布 (マクスウェル分布)',
      description: '140個の粒子が、全員同じ速さで飛び始めます。ぶつかり合ううちに速い粒子と遅い粒子に分かれ、決まった形の分布に落ち着きます。',
      build: maxwellGas,
    },
    {
      id: 'gas-mixing',
      name: '熱い気体と冷たい気体',
      description: '軽くて熱い粒子（青）と、重くて冷たい粒子（赤紫）を混ぜます。同じ温度になっても、重い粒子のほうがゆっくり動きます。',
      build: mixingGas,
    },
    {
      id: 'brownian',
      name: 'ブラウン運動',
      description: '飛び回る小さな粒子にぶつかられて、大きな粒子がふらふらと動きます。原子の存在を示した有名な現象です。',
      build: brownian,
    },
    {
      id: 'galton-board',
      name: 'ゴルトンボード (確率の山)',
      description: '釘に当たるたびに左右へ分かれて落ちる30個の玉。中央付近が高い、釣り鐘形の分布に近づきます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 125 },
      build: galtonBoard,
    },
  ],
});

function maxwellGas(): WorldState {
  const box = createGasBox('gas', -1.8, -0.9, 3.6, 2.4);
  const w = gasWorld([box]);
  addGasParticles(w, box, 140, 0.5);
  return w;
}

function mixingGas(): WorldState {
  const [left, bottom, width, height] = [-1.7, -0.8, 3.4, 2.2];
  // 半分の箱を左右に置いて詰めてから、1 つの箱に広げる
  const box = createGasBox('gas', left, bottom, width / 2, height);
  const w = gasWorld([box]);
  addGasParticles(w, box, 60, 1);
  box.x = left + width / 2;
  addGasParticles(w, box, 40, 0.1, { mass: 0.5, radius: 8, color: INKS.magenta });
  box.x = left;
  box.width = box.targetWidth = width;
  return w;
}

function brownian(): WorldState {
  const rand = seededRandom(7);
  const particles = [pt('big', 0, 0.25, { mass: 4, radius: 38, color: AMBER })];
  for (let i = 0; i < 28; i++) {
    const ring = 0.75 + 0.35 * (i % 3);
    const a = (i / 28) * 2 * Math.PI;
    const dir = rand() * 2 * Math.PI;
    particles.push(
      pt(`p${i}`, ring * Math.cos(a), 0.25 + ring * Math.sin(a), {
        vx: 3.5 * Math.cos(dir),
        vy: 3.5 * Math.sin(dir),
        mass: 0.25,
        radius: 5,
        color: SKY,
      })
    );
  }
  return world({
    particles,
    walls: boxWalls(1.9, -1.2, 1.7, 1),
    settings: {
      gravityEnabled: false,
      particleCollisionsEnabled: true,
      particleRestitution: 1,
      particleFriction: 0,
      maxTrailLength: 60,
    },
  });
}

function galtonBoard(): WorldState {
  const rand = seededRandom(20);
  const pitch = 0.24;
  const floorY = -1.9;
  const hw = pitch * 6.5;
  const walls: WallLine[] = [
    wall('w_floor', -hw, floorY, hw, floorY, 0, 0.5),
    wall('w_l', -hw, floorY, -hw, 2, 0.2, 0),
    wall('w_r', hw, floorY, hw, 2, 0.2, 0),
  ];
  // 釘: 1 段ごとに半ピッチずらす
  for (let row = 0; row < 8; row++) {
    const y = 1.6 - row * 0.21;
    for (let k = -6; k <= 6; k++) {
      const x = k * pitch + (row % 2) * (pitch / 2);
      if (Math.abs(x) < 1.5) walls.push(wall(`pin_${row}_${k}`, x - 0.008, y, x + 0.008, y, 0.5, 0, PALE));
    }
  }
  // 受け皿の仕切り
  for (let k = -6; k < 6; k++) {
    const x = (k + 0.5) * pitch;
    walls.push(wall(`bin_${k}`, x, floorY, x, -0.25, 0, 0));
  }
  const particles = Array.from({ length: 30 }, (_, i) =>
    pt(`p${i}`, (rand() - 0.5) * 0.06, 2 + i * 0.55, {
      radius: 11,
      mass: 0.2,
      color: COLORS[i % COLORS.length],
    })
  );
  return world({
    particles,
    walls,
    settings: {
      airDrag: 0.4,
      particleCollisionsEnabled: true,
      particleRestitution: 0.1,
      maxTrailLength: 12,
    },
  });
}
