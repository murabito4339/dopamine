import type { WaveEnd, WaveLine, WavePulse } from './types';

/**
 * 弦と気柱の波。右向きに進む波と左向きに進む波を別々に持ち、1 回に 1 目盛りずつずらす。
 * 目盛りの間隔を「速さ × 時間の刻み」に合わせるので、波の形は崩れない（ダランベールの解）。
 * 変位は 2 つの和で、端と境目での反射だけが 2 つの波を結びつける。
 */

/** 目盛りの数の目安と、1/60 秒に進める回数の上限 */
const NODES = 400;
const MIN_NODES = 24;
const MAX_STEPS_PER_FRAME = 64;

/** 速さが一定の部分。right と left は、各目盛りの、右向きと左向きの波の変位 */
interface Part {
  right: Float64Array;
  left: Float64Array;
}

export interface WaveLineState {
  dt: number;
  parts: Part[];
  /** 端からの距離 (m)。境目の点は、両側の部分に 1 つずつある */
  positions: Float64Array;
  /** 直前の 1 周期での、変位の大きさの最大。測れるまでは null */
  envelope: Float64Array | null;
  time: number;
}

interface Runtime extends WaveLineState {
  key: string;
  /** まだ進めていない時間 (s) */
  rest: number;
  /** 波源の位相 (rad) */
  phase: number;
  peak: Float64Array;
  peakTime: number;
}

const runtimes = new WeakMap<WaveLine, Runtime>();

const REFLECTION: Record<WaveEnd, number> = { fixed: -1, free: 1, absorbing: 0 };

/** 右向きに進む波が、境目ではね返る割合。張力が等しく、速さだけが違う弦を考える */
export const jointReflection = (speed: number, next: number): number =>
  (next - speed) / (next + speed);

/** パルスの、中心から u (幅の半分が 1) の所の変位 */
function pulseShape(pulse: WavePulse, u: number): number {
  if (Math.abs(u) >= 1) return 0;
  switch (pulse.shape) {
    case 'hump':
      return pulse.amplitude * Math.cos((Math.PI / 2) * u) ** 2;
    case 'triangle':
      return pulse.amplitude * (1 - Math.abs(u));
    case 'square':
      return pulse.amplitude;
    case 'sine':
      return -pulse.amplitude * Math.sin(Math.PI * u);
  }
}

const settingsKey = ({ length, speed, joint, pulses }: WaveLine) =>
  JSON.stringify([length, speed, joint, pulses]);

function createRuntime(line: WaveLine): Runtime {
  const { length, speed, joint } = line;
  const first = joint ? length * joint.position : length;
  const second = length - first;
  const crossing = first / speed + (joint ? second / joint.speed : 0);
  const nodes = Math.max(
    MIN_NODES,
    Math.min(NODES, Math.floor(crossing * 60 * MAX_STEPS_PER_FRAME))
  );
  const count = Math.max(2, Math.round((nodes * first) / speed / crossing));
  const dt = first / speed / count;
  const counts = joint ? [count, Math.max(2, Math.round(second / joint.speed / dt))] : [count];

  const parts = counts.map((n) => ({
    right: new Float64Array(n + 1),
    left: new Float64Array(n + 1),
  }));
  const positions = new Float64Array(counts.reduce((sum, n) => sum + n + 1, 0));
  let k = 0;
  parts.forEach((part, i) => {
    const n = counts[i];
    for (let j = 0; j <= n; j++, k++) {
      positions[k] = i === 0 ? (first * j) / n : first + (second * j) / n;
      for (const pulse of line.pulses) {
        const y = pulseShape(pulse, (2 * (positions[k] - pulse.center)) / pulse.width);
        if (pulse.direction === 'right') part.right[j] += y;
        else if (pulse.direction === 'left') part.left[j] += y;
        else {
          // 静かに放した形は、両向きに半分ずつ進む
          part.right[j] += y / 2;
          part.left[j] += y / 2;
        }
      }
    }
  });
  return {
    key: settingsKey(line),
    dt,
    parts,
    positions,
    envelope: null,
    time: 0,
    rest: 0,
    phase: 0,
    peak: new Float64Array(positions.length),
    peakTime: 0,
  };
}

/** いまの波の形。長さや速さが変わっていれば、始めから作り直す */
function runtimeOf(line: WaveLine): Runtime {
  const last = runtimes.get(line);
  if (last && last.key === settingsKey(line)) return last;
  const created = createRuntime(line);
  runtimes.set(line, created);
  return created;
}

export const waveLineState = (line: WaveLine): WaveLineState => runtimeOf(line);

/** 波を、始めの形からやり直す */
export const restartWaveLine = (line: WaveLine): boolean => runtimes.delete(line);

/** 腹の大きさを測り直す間隔 (s)。波源の 1 周期か、波が往復する時間 */
const envelopePeriod = (line: WaveLine) =>
  line.source && line.source.frequency > 0
    ? 1 / line.source.frequency
    : (2 * line.length) / line.speed;

function stepLine(line: WaveLine, s: Runtime): void {
  const decay = Math.exp(-line.damping * s.dt);
  for (const { right, left } of s.parts) {
    right.copyWithin(1, 0, right.length - 1);
    left.copyWithin(0, 1);
    if (decay !== 1) {
      for (let j = 0; j < right.length; j++) {
        right[j] *= decay;
        left[j] *= decay;
      }
    }
  }

  let wave = 0;
  const { source } = line;
  if (source) {
    s.phase += 2 * Math.PI * source.frequency * s.dt;
    const isOver = source.cycles !== undefined && s.phase > 2 * Math.PI * source.cycles;
    if (!isOver) wave = source.amplitude * Math.sin(s.phase);
  }
  const head = s.parts[0];
  head.right[0] = REFLECTION[line.left] * head.left[0] + wave;

  const tail = s.parts[s.parts.length - 1];
  const end = tail.right.length - 1;
  if (line.joint && s.parts.length === 2) {
    const n = head.right.length - 1;
    const r = jointReflection(line.speed, line.joint.speed);
    const [from, back] = [head.right[n], tail.left[0]];
    head.left[n] = r * from + (1 - r) * back;
    tail.right[0] = (1 + r) * from - r * back;
  }
  tail.left[end] = REFLECTION[line.right] * tail.right[end];
}

export function advanceWaveLine(line: WaveLine, dt: number): void {
  const s = runtimeOf(line);
  s.rest += dt;
  while (s.rest >= s.dt - 1e-12) {
    s.rest -= s.dt;
    s.time += s.dt;
    stepLine(line, s);

    let k = 0;
    for (const { right, left } of s.parts) {
      for (let j = 0; j < right.length; j++, k++) {
        const size = Math.abs(right[j] + left[j]);
        if (size > s.peak[k]) s.peak[k] = size;
      }
    }
    s.peakTime += s.dt;
    if (s.peakTime >= envelopePeriod(line)) {
      s.envelope = s.peak;
      s.peak = new Float64Array(s.positions.length);
      s.peakTime = 0;
    }
  }
}

/** 端からの距離ごとの変位 (m)。part を指定すると、片方の向きに進む波だけ */
export function lineDisplacement(state: WaveLineState, part: 'sum' | 'right' | 'left' = 'sum'): Float64Array {
  const out = new Float64Array(state.positions.length);
  let k = 0;
  for (const { right, left } of state.parts) {
    for (let j = 0; j < right.length; j++, k++) {
      out[k] = (part === 'left' ? 0 : right[j]) + (part === 'right' ? 0 : left[j]);
    }
  }
  return out;
}

/** 節（ほとんど揺れない点）の、端からの距離 (m)。揺れがそろっていなければ空 */
export function findNodes(state: WaveLineState): number[] {
  const { envelope, positions } = state;
  if (!envelope) return [];
  const top = envelope.reduce((max, v) => Math.max(max, v), 0);
  if (top <= 0) return [];
  const out: number[] = [];
  let start = -1;
  for (let k = 0; k <= envelope.length; k++) {
    const isQuiet = k < envelope.length && envelope[k] < 0.25 * top;
    if (isQuiet && start < 0) start = k;
    if (!isQuiet && start >= 0) {
      let lowest = start;
      for (let j = start; j < k; j++) if (envelope[j] < envelope[lowest]) lowest = j;
      out.push(positions[lowest]);
      start = -1;
    }
  }
  return out;
}
