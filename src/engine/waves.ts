import { INKS } from './palette';
import { advanceWaveLine } from './waveLines';
import { advanceWaveTank, isInside } from './waveTanks';
import type {
  Vec2,
  WaveLine,
  WaveObserver,
  WaveRegion,
  WaveSource,
  WaveTank,
  WorldState,
} from './types';

/**
 * 波。物体の運動とは別に計算し、力もエネルギーもやりとりしない。
 * 弦と気柱 (WaveLine) は waveLines.ts、水面 (WaveTank) は waveTanks.ts で進める。
 * 波の形は保存せず、設定だけをワールドに持つ。読み込むと、波は始めからになる。
 */

export const MAX_WAVE_SPEED = 5;
export const MIN_WAVE_SPEED = 0.1;
export const MIN_LINE_LENGTH = 0.3;
export const MIN_TANK_SIZE = 0.6;
/** 気柱の管の、中心から壁まで (m) */
export const PIPE_RADIUS = 0.25;

export const OBSERVER_COLORS = [INKS.magenta, INKS.green, INKS.purple, INKS.brown];

export function createWaveLine(
  id: string,
  x: number,
  y: number,
  length: number,
  opt: Partial<WaveLine> = {}
): WaveLine {
  return {
    id,
    kind: 'string',
    x,
    y,
    length,
    speed: 1,
    left: 'fixed',
    right: 'fixed',
    damping: 0,
    pulses: [],
    showParts: false,
    showEnvelope: false,
    ...opt,
  };
}

/** (x, y) は左下の角 */
export function createWaveTank(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opt: Partial<WaveTank> = {}
): WaveTank {
  return {
    id,
    x,
    y,
    width,
    height,
    speed: 1,
    openX: true,
    openY: true,
    damping: 0,
    sources: [],
    regions: [],
    observers: [],
    ...opt,
  };
}

export function createWaveSource(
  id: string,
  x: number,
  y: number,
  opt: Partial<WaveSource> = {}
): WaveSource {
  return {
    id,
    kind: 'point',
    x,
    y,
    length: 1,
    angle: Math.PI / 2,
    amplitude: 0.05,
    frequency: 3,
    phase: 0,
    vx: 0,
    vy: 0,
    ...opt,
  };
}

export const createWaveObserver = (
  id: string,
  x: number,
  y: number,
  opt: Partial<WaveObserver> = {}
): WaveObserver => ({ id, x, y, vx: 0, vy: 0, color: OBSERVER_COLORS[0], ...opt });

/** (x, y) は範囲の中心 */
export const createWaveRegion = (
  id: string,
  x: number,
  y: number,
  shape: WaveRegion['shape'],
  speed: number,
  angle = 0
): WaveRegion => ({ id, x, y, shape, angle, speed });

export const hasWaves = ({ waveLines, waveTanks }: WorldState): boolean =>
  waveLines.length + waveTanks.length > 0;

/** すべての波を dt 秒だけ進める */
export function advanceWaves(world: WorldState, dt: number): void {
  for (const line of world.waveLines) advanceWaveLine(line, dt);
  for (const tank of world.waveTanks) advanceWaveTank(world, tank, dt);
}

/** その点を含む水面。重なっていれば、あとに置いたほう */
export const tankAt = ({ waveTanks }: WorldState, at: Vec2): WaveTank | null =>
  [...waveTanks].reverse().find((tank) => isInside(tank, at)) ?? null;

const itemsOf = (tank: WaveTank) => [...tank.sources, ...tank.regions, ...tank.observers];

/** 水面そのものか、その上の波源・浅い所・観測点の id から、水面を探す */
export const tankOf = ({ waveTanks }: WorldState, id: string): WaveTank | null =>
  waveTanks.find((tank) => tank.id === id || itemsOf(tank).some((item) => item.id === id)) ?? null;

/** 波の要素を 1 つ消す。水面を消すと、その上のものも消える */
export function removeWaveItem(world: WorldState, id: string): void {
  world.waveLines = world.waveLines.filter((line) => line.id !== id);
  world.waveTanks = world.waveTanks.filter((tank) => tank.id !== id);
  for (const tank of world.waveTanks) {
    tank.sources = tank.sources.filter((item) => item.id !== id);
    tank.regions = tank.regions.filter((item) => item.id !== id);
    tank.observers = tank.observers.filter((item) => item.id !== id);
  }
}

/** 波の要素を 1 つ動かす。水面を動かすと、その上のものも動く */
export function moveWaveItem(world: WorldState, id: string, dx: number, dy: number): void {
  const tank = tankOf(world, id);
  if (tank?.id === id) {
    moveWaveTank(tank, dx, dy);
    return;
  }
  const item = [...world.waveLines, ...(tank ? itemsOf(tank) : [])].find((i) => i.id === id);
  if (!item) return;
  item.x += dx;
  item.y += dy;
}

/** 水面を、波源・観測点・浅い所・スクリーンごと動かす */
function moveWaveTank(tank: WaveTank, dx: number, dy: number): void {
  for (const item of [tank, ...itemsOf(tank)]) {
    item.x += dx;
    item.y += dy;
  }
  if (tank.screenX !== undefined) tank.screenX += dx;
}

/** 弦や気柱が共鳴する振動数 (Hz)。小さい順に count 個。端から波が出ていくか、途中で速さが変われば空 */
export function resonances(line: WaveLine, count: number): number[] {
  if (line.left === 'absorbing' || line.right === 'absorbing' || line.joint) return [];
  const isHalf = line.left !== line.right;
  return Array.from({ length: count }, (_, i) =>
    isHalf ? ((2 * i + 1) * line.speed) / (4 * line.length) : ((i + 1) * line.speed) / (2 * line.length)
  );
}
