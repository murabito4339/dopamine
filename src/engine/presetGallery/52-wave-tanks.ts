import {
  createWaveObserver,
  createWaveRegion,
  createWaveSource,
  createWaveTank,
  definePresets,
  GREEN,
  PINK,
  rampCurve,
  wall,
  world,
  type PresetCamera,
} from '../presetKit';
import type { WallLine, WaveSource, WaveTank, WorldState } from '../types';

const CAMERA: PresetCamera = { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.6 };

export default definePresets({
  field: '波',
  category: '水面を広がる波',
  presets: [
    {
      id: 'wave-interference',
      name: '2 つの波源の干渉',
      description:
        '同じ拍子で揺れる 2 つの波源です。観測点 1 は 2 つから同じ距離なので強め合い、観測点 2 は距離の差が半波長なので打ち消し合って、ほとんど揺れません。右のグラフは、スクリーンの上での波の強さです。',
      camera: CAMERA,
      build: interference,
    },
    {
      id: 'wave-beats',
      name: 'うなり',
      description:
        '振動数 3 Hz と 3.5 Hz の波源です。観測点では、揺れが大きくなったり小さくなったりします。くり返す回数は、振動数の差と同じ 1 秒に 0.5 回です。',
      camera: CAMERA,
      build: beats,
    },
    {
      id: 'wave-diffraction',
      name: 'すき間の幅と回折',
      description:
        'まっすぐな波が、壁のすき間を通ります。上のすき間は波長より狭く、波は円形に広がります。下のすき間は波長の 4 倍で、波はほぼまっすぐ進み、端だけが回り込みます。',
      camera: CAMERA,
      build: diffraction,
    },
    {
      id: 'wave-double-slit',
      name: '2 つのすき間を通る波 (ヤングの実験)',
      description:
        '1 つのまっすぐな波が、2 つのすき間を通って重なります。2 つのすき間が、同じ拍子で揺れる波源のようにはたらき、スクリーンには強い所と弱い所が交互に並びます。',
      camera: CAMERA,
      build: doubleSlit,
    },
    {
      id: 'wave-refraction',
      name: '波の屈折',
      description:
        '下半分は水が浅く、波の速さが 0.6 倍です。斜めに入った波は、境目で波長が短くなり、向きが変わります。境目に垂直な線から測った角度は、45° から約 25° になります。',
      camera: CAMERA,
      build: refraction,
    },
    {
      id: 'wave-parabola',
      name: '放物線の壁で反射する波',
      description:
        '放物線の焦点から出た円形の波が、壁ではね返ってまっすぐな波になります。焦点から壁を通ってその先へ進む道のりが、どこで反射しても等しいためです。',
      camera: CAMERA,
      build: parabola,
    },
    {
      id: 'wave-doppler-source',
      name: 'ドップラー効果 (動く波源)',
      description:
        '2 Hz の波源が、波の 0.3 倍の速さで右へ動きます。前では波長が縮んで振動数が約 2.9 Hz に上がり、後ろでは波長が伸びて約 1.5 Hz に下がります。',
      camera: CAMERA,
      build: dopplerSource,
    },
    {
      id: 'wave-doppler-observer',
      name: 'ドップラー効果 (動く観測者)',
      description:
        '波源は止まっていて、観測者が波の 0.3 倍の速さで動きます。波長は変わりませんが、近づく観測点 1 は 1 秒に受け取る波が増えて 2.6 Hz、遠ざかる観測点 2 は減って 1.4 Hz になります。',
      camera: CAMERA,
      build: dopplerObserver,
    },
    {
      id: 'wave-shock',
      name: '波より速い波源 (衝撃波)',
      description:
        '波源が、波の 1.8 倍の速さで進みます。波は波源の前に出られず、くさび形に重なって強い波になります。くさびの半分の角度は、sin θ = 1/1.8 から約 34° です。',
      camera: CAMERA,
      build: shock,
    },
  ],
});

const WIDTH = 4.4;

const tank = (height: number, opt: Partial<WaveTank>, y = 0): WaveTank =>
  createWaveTank(`tank${y}`, -WIDTH / 2, y - height / 2, WIDTH, height, opt);

/** 左の端から右へ進む、まっすぐな波 */
const planeSource = (id: string, y: number, length: number, opt: Partial<WaveSource> = {}): WaveSource =>
  createWaveSource(id, -1.9, y, { kind: 'line', length, ...opt });

/** 縦の壁。gaps は、すき間の中心と幅 */
function slitWall(id: string, x: number, bottom: number, top: number, gaps: [number, number][]): WallLine[] {
  const edges = [bottom, ...gaps.flatMap(([y, width]) => [y - width / 2, y + width / 2]), top];
  return Array.from({ length: edges.length / 2 }, (_, i) =>
    wall(`${id}${i}`, x, edges[2 * i], x, edges[2 * i + 1])
  );
}

function interference(): WorldState {
  const [x, gap, wavelength] = [-1.6, 1, 1 / 3];
  // 距離の差が半波長になる高さを、二分法で求める
  const target = 1;
  let [low, high] = [0, 1.4];
  for (let i = 0; i < 40; i++) {
    const y = (low + high) / 2;
    const difference = Math.hypot(target - x, y + gap / 2) - Math.hypot(target - x, y - gap / 2);
    if (difference < wavelength / 2) low = y;
    else high = y;
  }
  return world({
    waveTanks: [
      tank(3, {
        sources: [createWaveSource('a', x, gap / 2), createWaveSource('b', x, -gap / 2)],
        observers: [
          createWaveObserver('strong', target, 0, { color: PINK }),
          createWaveObserver('weak', target, low, { color: GREEN }),
        ],
        screenX: 1.7,
      }),
    ],
  });
}

function beats(): WorldState {
  return world({
    waveTanks: [
      tank(3, {
        sources: [
          createWaveSource('a', -1.2, 0.8, { frequency: 3 }),
          createWaveSource('b', -1.2, -0.8, { frequency: 3.5 }),
        ],
        observers: [createWaveObserver('o', 1, 0, { color: PINK })],
      }),
    ],
  });
}

function diffraction(): WorldState {
  const [height, x] = [1.45, -1];
  const make = (y: number, width: number) => ({
    tank: tank(height, { sources: [planeSource(`s${y}`, y, height, { frequency: 5 })], contrast: 1.5 }, y),
    walls: slitWall(`w${y}`, x, y - height / 2, y + height / 2, [[y, width]]),
  });
  const [narrow, wide] = [make(0.8, 0.12), make(-0.8, 0.8)];
  return world({
    waveTanks: [narrow.tank, wide.tank],
    walls: [...narrow.walls, ...wide.walls],
  });
}

function doubleSlit(): WorldState {
  return world({
    waveTanks: [
      tank(3, { sources: [planeSource('s', 0, 3, { frequency: 4, amplitude: 0.08 })], screenX: 1.7, contrast: 2.5 }),
    ],
    walls: slitWall('w', -1.2, -1.5, 1.5, [
      [-0.4, 0.14],
      [0.4, 0.14],
    ]),
  });
}

function refraction(): WorldState {
  return world({
    waveTanks: [
      tank(3, {
        sources: [
          createWaveSource('s', -1.3, 0.75, { kind: 'line', length: 1.9, angle: Math.PI / 4 }),
        ],
        regions: [
          createWaveRegion('shallow', 0, -0.75, { kind: 'rect', width: WIDTH, height: 1.5 }, 0.6),
        ],
      }),
    ],
  });
}

function parabola(): WorldState {
  const [focus, vertex] = [0.55, -1.9];
  const points = Array.from({ length: 61 }, (_, i) => {
    const y = -1.4 + (2.8 * i) / 60;
    return { x: vertex + (y * y) / (4 * focus), y };
  });
  return world({
    waveTanks: [tank(3, { sources: [createWaveSource('s', vertex + focus, 0, { frequency: 4 })] })],
    curves: [rampCurve('mirror', points)],
  });
}

function dopplerSource(): WorldState {
  return world({
    waveTanks: [
      tank(2.4, {
        sources: [createWaveSource('s', -1.3, 0, { frequency: 2, vx: 0.3 })],
        observers: [
          createWaveObserver('front', 1.9, 0, { color: PINK }),
          createWaveObserver('back', -1.9, 0, { color: GREEN }),
        ],
      }),
    ],
  });
}

function dopplerObserver(): WorldState {
  return world({
    waveTanks: [
      tank(2.4, {
        sources: [createWaveSource('s', -1.6, 0, { frequency: 2 })],
        observers: [
          createWaveObserver('toward', 2, 0.35, { color: PINK, vx: -0.3 }),
          createWaveObserver('away', -1.1, -0.35, { color: GREEN, vx: 0.3 }),
        ],
      }),
    ],
  });
}

function shock(): WorldState {
  return world({
    waveTanks: [
      tank(3, { speed: 0.5, sources: [createWaveSource('s', -2, 0, { frequency: 2.5, vx: 0.9 })] }),
    ],
  });
}
