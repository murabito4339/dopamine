import { addGasParticles, createGasBox, definePresets, gasWorld, INKS, wall } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '気体',
  presets: [
    {
      id: 'gas-maxwell',
      name: '速さの分布 (マクスウェル分布)',
      description: '140個の粒子が、全員同じ速さで飛び始めます。ぶつかり合ううちに速い粒子と遅い粒子に分かれ、決まった形の分布に落ち着きます。',
      build: maxwellGas,
    },
    {
      id: 'gas-piston',
      name: 'ピストンで気体を押し縮める',
      description: '熱を通さない箱を、右のピストンがゆっくり半分に縮めます。粒子は近づいてくる壁にはね返されて速くなり、温度も圧力も上がります。',
      build: pistonGas,
    },
    {
      id: 'gas-boyle',
      name: '広さと圧力 (ボイルの法則)',
      description: '同じ数・同じ温度の気体を、広さが2倍違う箱に入れました。狭い箱の圧力は、広い箱のおよそ2倍になります。',
      build: boyleGas,
    },
    {
      id: 'gas-heating',
      name: '壁で温める気体',
      description: '冷たい気体を、熱い壁の箱に入れました。壁に触れた粒子から速くなり、やがて全体が壁と同じ温度になります。',
      build: heatedGas,
    },
    {
      id: 'gas-mixing',
      name: '熱い気体と冷たい気体',
      description: '軽くて熱い粒子（青）と、重くて冷たい粒子（赤紫）を混ぜます。同じ温度になっても、重い粒子のほうがゆっくり動きます。',
      build: mixingGas,
    },
    {
      id: 'gas-atmosphere',
      name: '重力と気体 (大気の濃さ)',
      description: '重力のある箱の気体は、下ほど濃く、上ほど薄くなります。温度を上げると、粒子が高い所まで広がります。',
      build: atmosphereGas,
    },
    {
      id: 'gas-free-expansion',
      name: '戻らない気体 (仕切りを外す)',
      description: '2秒後に、まん中の仕切りが外れます。上の80個は箱全体に広がり、もう左半分には戻りません。下の3個は、ときどき全部が左に戻ります。粒子が多いほど、そろって戻る偶然が起こりにくくなるからです。広がっても温度は変わりません。',
      build: freeExpansion,
    },
  ],
});

function maxwellGas(): WorldState {
  const box = createGasBox('gas', -1.8, -0.9, 3.6, 2.4);
  const w = gasWorld([box]);
  addGasParticles(w, box, 140, 0.5);
  return w;
}

function pistonGas(): WorldState {
  const box = createGasBox('gas', -1.7, -0.7, 3.2, 2);
  const w = gasWorld([box]);
  addGasParticles(w, box, 100, 0.4);
  box.targetWidth = 1.6;
  box.pistonSpeed = 0.1;
  return w;
}

function boyleGas(): WorldState {
  const narrow = createGasBox('narrow', -2, -0.7, 1.1, 2);
  const wide = createGasBox('wide', -0.4, -0.7, 2.2, 2);
  const w = gasWorld([narrow, wide]);
  for (const box of [narrow, wide]) addGasParticles(w, box, 50, 0.5);
  return w;
}

function heatedGas(): WorldState {
  const box = createGasBox('gas', -1.5, -0.7, 3, 2);
  const w = gasWorld([box]);
  addGasParticles(w, box, 100, 0.1);
  box.wallTemperature = 1;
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

function atmosphereGas(): WorldState {
  const box = createGasBox('gas', -1.1, -1.3, 2.2, 3.2);
  const w = gasWorld([box], { gravityEnabled: true });
  box.wallTemperature = 0.6;
  addGasParticles(w, box, 120, 0.6);
  return w;
}

/** 左半分に詰めてから箱を広げ、仕切りで止めておく。仕切りは 1 枚で、上下の箱を貫く */
function freeExpansion(): WorldState {
  const [left, width] = [-1.8, 3.6];
  const [many, few] = [
    createGasBox('many', left, 0.2, width / 2, 1.8),
    createGasBox('few', left, -1.8, width / 2, 1.8),
  ];
  const w = gasWorld([many, few]);
  addGasParticles(w, many, 80, 0.5);
  addGasParticles(w, few, 3, 0.5);
  for (const box of [many, few]) box.width = box.targetWidth = width;
  w.walls = [wall('partition', 0, -1.8, 0, 2, 1, 0)];
  w.events = [
    {
      id: 'open',
      trigger: { kind: 'time', time: 2 },
      action: { kind: 'remove', targetKind: 'wall', targetId: 'partition' },
    },
  ];
  return w;
}
