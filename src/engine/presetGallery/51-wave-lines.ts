import { createWaveLine, definePresets, world } from '../presetKit';
import type { WaveLine, WavePulse, WorldState } from '../types';

export default definePresets({
  field: '波',
  category: '弦と気柱',
  presets: [
    {
      id: 'wave-ends',
      name: '固定端と自由端の反射',
      description:
        '同じ山を、2 本の弦の右端ではね返らせます。上の固定端では谷になって戻り、下の自由端では山のまま戻ります。自由端に届いた瞬間は、行きと帰りの波が重なって 2 倍の高さになります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: ends,
    },
    {
      id: 'wave-superposition',
      name: '波の重ね合わせ',
      description:
        '向かい合って進む 2 つの波がぶつかります。重なっているあいだの高さは 2 つの和で、上の山と山では高くなり、下の山と谷では平らに近づきます。すれ違ったあとは、どちらも元の形に戻ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: superposition,
    },
    {
      id: 'wave-standing',
      name: '定常波ができるまで',
      description:
        '左から送り続けた波が右の固定端ではね返り、行きと帰りの波が重なります。まったく揺れない「節」が半波長ごとに並び、波は進んでいないように見えます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: standing,
    },
    {
      id: 'wave-string-modes',
      name: '弦の基本振動と倍振動',
      description:
        '両端を固定した同じ弦を、共鳴する振動数で揺らします。上から基本振動、2 倍振動、3 倍振動で、弦の長さに半波長がちょうど 1 個、2 個、3 個入ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: modes,
    },
    {
      id: 'wave-resonance',
      name: '共鳴する弦としない弦',
      description:
        '左端を同じ幅で揺らします。上は 2 倍振動の振動数に合っているので、揺れがどんどん大きくなります。下は 1.25 倍ずれているので、大きくなりません。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: resonance,
    },
    {
      id: 'wave-pipes',
      name: '閉管と開管の共鳴 (音の波)',
      description:
        '上の 2 本は右端を閉じた管で、基本振動と 3 倍振動です。下は両端が開いた管の基本振動です。開いた端は腹、閉じた端は節になります。粒は空気の動きで、節では粒が動かず、混んだり空いたりします。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: pipes,
    },
    {
      id: 'wave-joint',
      name: '太さの違う弦のつなぎ目',
      description:
        '太い弦では波が遅く、細い弦では速く伝わります。細い側から来た山は、つなぎ目で一部が谷になって戻ります。太い側から来た山は、山のまま戻ります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 150, minWidth: 4.5 },
      build: joints,
    },
  ],
});

const LENGTH = 4;

const line = (id: string, y: number, opt: Partial<WaveLine>): WaveLine =>
  createWaveLine(id, -LENGTH / 2, y, LENGTH, opt);

const pulse = (center: number, opt: Partial<WavePulse> = {}): WavePulse => ({
  shape: 'hump',
  center,
  width: 0.8,
  amplitude: 0.35,
  direction: 'right',
  ...opt,
});

function ends(): WorldState {
  return world({
    waveLines: [
      line('fixed', 0.7, { pulses: [pulse(1)] }),
      line('free', -0.7, { right: 'free', pulses: [pulse(1)] }),
    ],
  });
}

function superposition(): WorldState {
  const open = { left: 'absorbing', right: 'absorbing', speed: 0.6, showParts: true } as const;
  return world({
    waveLines: [
      line('add', 0.6, { ...open, pulses: [pulse(0.7), pulse(3.3, { direction: 'left' })] }),
      line('cancel', -0.8, {
        ...open,
        pulses: [pulse(0.7), pulse(3.3, { direction: 'left', amplitude: -0.35 })],
      }),
    ],
  });
}

function standing(): WorldState {
  return world({
    waveLines: [
      line('string', 0, {
        left: 'absorbing',
        source: { amplitude: 0.25, frequency: 0.75 },
        showParts: true,
        showEnvelope: true,
      }),
    ],
  });
}

/** 弦を張り直さず、振動数だけを変えて揺らす。共鳴する振動数は 0.25 Hz の整数倍 */
const driven = (id: string, y: number, frequency: number, amplitude: number): WaveLine =>
  line(id, y, {
    speed: 2,
    damping: 0.1,
    source: { amplitude, frequency },
    showEnvelope: true,
  });

function modes(): WorldState {
  return world({
    waveLines: [1, 2, 3].map((n) => driven(`mode${n}`, 2 - n, 0.25 * n, 0.06)),
  });
}

function resonance(): WorldState {
  return world({
    waveLines: [driven('match', 0.7, 0.5, 0.08), driven('miss', -0.7, 0.625, 0.08)],
  });
}

function pipes(): WorldState {
  const pipe = (id: string, y: number, frequency: number, right: 'fixed' | 'free') =>
    line(id, y, {
      kind: 'pipe',
      speed: 4,
      left: 'free',
      right,
      damping: 0.2,
      source: { amplitude: 0.045, frequency },
      showEnvelope: true,
    });
  return world({
    waveLines: [
      pipe('closed1', 0.95, 0.25, 'fixed'),
      pipe('closed3', 0, 0.75, 'fixed'),
      pipe('open1', -0.95, 0.5, 'free'),
    ],
  });
}

function joints(): WorldState {
  return world({
    waveLines: [
      line('light-heavy', 0.7, { speed: 1, joint: { position: 0.5, speed: 0.5 }, pulses: [pulse(1)] }),
      line('heavy-light', -0.7, {
        speed: 0.5,
        joint: { position: 0.5, speed: 1 },
        pulses: [pulse(1.4, { width: 0.5 })],
      }),
    ],
  });
}
