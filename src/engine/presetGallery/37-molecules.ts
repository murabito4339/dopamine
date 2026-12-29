import { REST_DISTANCE } from '../molecules';
import { addGasParticles, createGasBox, definePresets, gasWorld, INKS, PX, pt, wall, world } from '../presetKit';
import type { GasBox, WorldSettings, WorldState } from '../types';

export default definePresets({
  field: '熱・統計',
  category: '分子間力',
  presets: [
    {
      id: 'molecule-pair',
      name: 'くっつく分子と離れる分子',
      description:
        '引き合う 2 個を、離れる向きに動かします。上の組は勢いが足りず、くっついたまま振動します。下の組の運動エネルギーは、引き離すのに要る ε の 1.5 倍なので、遅くなりながらも離れていきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150 },
      build: pairs,
    },
    {
      id: 'molecule-condensation',
      name: '冷えて液体になる気体',
      description:
        '飛び回る分子を、冷たい壁で冷やします。遅くなった分子は引き合う力から逃げられなくなり、集まって下にたまります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 145 },
      build: condensation,
    },
    {
      id: 'molecule-melting',
      name: '固体が溶けて蒸発するまで',
      description:
        'きれいに並んだ固体を、熱い壁の箱で温めます。まず並びが崩れて液体のように形を変え、やがて表面から分子が飛び出していきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: melting,
    },
    {
      id: 'molecule-expansion',
      name: '広がると冷える気体',
      description:
        '6 秒後に仕切りを外し、真空へ広げます。引き合う分子どうしが離れると位置エネルギーが増え、その分だけ運動エネルギーが減るので、温度が下がります。引き合わない気体なら、温度は変わりません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125 },
      build: expansion,
    },
    {
      id: 'molecule-surface-tension',
      name: '丸くなるしずく (表面張力)',
      description:
        '重力のない所に置いた、細長い分子の集まりです。表面の分子は内側へ引かれるので、表面が短くなるように動き、だんだん丸い形に近づきます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 130 },
      build: droplet,
    },
  ],
});

/** 分子 1 個の見た目と質量 */
const MOLECULE = { mass: 0.1, radius: 7, color: INKS.blue };
/** 引き離すのに要るエネルギー (J) */
const DEPTH = 0.2;

const attraction = (depth = DEPTH): Partial<WorldSettings> => ({
  molecularForceEnabled: true,
  molecularEnergy: depth,
  maxTrailLength: 0,
});

function pairs(): WorldState {
  const [mass, radius, depth] = [1, 20, 0.05];
  const gap = REST_DISTANCE * 2 * radius * PX;
  // 2 個の相対運動のエネルギー (m/4) v² を、ε の ratio 倍にする
  const pair = (id: string, y: number, ratio: number, color: string) => {
    const v = Math.sqrt((4 * ratio * depth) / mass) / 2;
    return [-1, 1].map((side) =>
      pt(`${id}${side}`, (side * gap) / 2, y, { mass, radius, color, vx: side * v })
    );
  };
  return world({
    particles: [...pair('bound', 0.6, 0.6, INKS.blue), ...pair('free', -0.6, 1.5, INKS.magenta)],
    settings: { gravityEnabled: false, ...attraction(depth) },
  });
}

/** いちばん安定な間隔で、三角形の網目に並べる。(x, y) は左下の分子の位置 */
function addCrystal(w: WorldState, box: GasBox, columns: number, rows: number, x: number, y: number, kT: number): void {
  const step = REST_DISTANCE * 2 * MOLECULE.radius * PX;
  const speed = Math.sqrt((2 * kT) / MOLECULE.mass);
  for (let i = 0; i < columns * rows; i++) {
    const row = Math.floor(i / columns);
    // 向きを一定の角度ずつ変え、全体としては動かないようにする
    const direction = i * 2.4;
    w.particles.push(
      pt(`m${i}`, x + ((i % columns) + (row % 2) / 2) * step, y + row * step * Math.sin(Math.PI / 3), {
        ...MOLECULE,
        label: `${i + 1}`,
        gasBoxId: box.id,
        vx: speed * Math.cos(direction),
        vy: speed * Math.sin(direction),
      })
    );
  }
}

function condensation(): WorldState {
  const box = createGasBox('gas', -1.3, -0.9, 2.6, 1.8);
  const w = gasWorld([box], { ...attraction(), gravityEnabled: true, gravityY: 1.5 });
  addGasParticles(w, box, 90, 0.7 * DEPTH, MOLECULE);
  box.wallTemperature = 0.25 * DEPTH;
  return w;
}

function melting(): WorldState {
  const box = createGasBox('gas', -1.5, -1, 3, 2);
  const w = gasWorld([box], { ...attraction(), gravityEnabled: true, gravityY: 0.6 });
  addCrystal(w, box, 13, 7, -0.75, -0.94, 0.2 * DEPTH);
  box.wallTemperature = 0.9 * DEPTH;
  return w;
}

/** 左の 1/3 に詰めてから箱を広げ、仕切りで止めておく */
function expansion(): WorldState {
  const [left, width] = [-1.8, 3.6];
  const box = createGasBox('gas', left, -1, width / 3, 2);
  const w = gasWorld([box], attraction());
  addGasParticles(w, box, 100, 1.4 * DEPTH, MOLECULE);
  box.width = box.targetWidth = width;
  w.walls = [wall('partition', left + width / 3, -1, left + width / 3, 1, 1, 0)];
  w.events = [
    {
      id: 'open',
      trigger: { kind: 'time', time: 6 },
      action: { kind: 'remove', targetKind: 'wall', targetId: 'partition' },
    },
  ];
  return w;
}

function droplet(): WorldState {
  const box = createGasBox('gas', -1.5, -1.2, 3, 2.4);
  const w = gasWorld([box], attraction());
  addCrystal(w, box, 18, 5, -1.05, -0.2, 0.75 * DEPTH);
  return w;
}
