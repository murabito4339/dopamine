import { getWorldVertices } from './rigidBodyUtils';
import type { Vec2, WaveObserver, WaveSource, WaveTank, WorldState } from './types';

/**
 * 水面の波。格子の上で ∂²u/∂t² = ∇·(c²∇u) を解く（浅い水の波。c² は深さに比例する）。
 * 壁は「隣り合う 2 点のつながりを切る」ことで表す。水が壁を通り抜けないので、波は山のまま
 * はね返る。開いた端の外側には、見えない所に波を吸い取る帯を置く。ふつうの抵抗で弱めると、
 * 波長の長い波が帯の入り口ではね返るので、どの向きと波長の波もはね返さない層にする
 * (完全整合層。Grote–Sim の式)。
 */

/** 長い辺を分ける数、弱める帯の幅 (点の数)、1/60 秒に進める回数の上限 */
const CELLS = 260;
const PAD = 20;
/** 帯の中で波を吸い取る強さ */
const ABSORPTION = 10;
const MAX_STEPS_PER_FRAME = 40;
/** 1 回に波が進む距離 (点の間隔の何倍か)。1/√2 を超えると計算が壊れる */
const COURANT = 0.68;
/** 観測点の記録の長さ (s) */
const HISTORY_SECONDS = 6;

export interface ObserverRecord {
  times: number[];
  values: number[];
}

export interface WaveTankState {
  /** 格子の点の間隔 (m) と数。見える範囲は (padX, padY) から始まる */
  dx: number;
  columns: number;
  rows: number;
  padX: number;
  padY: number;
  visibleColumns: number;
  visibleRows: number;
  /** 水面の高さ (m)。行は下から順に並ぶ */
  height: Float32Array;
  time: number;
  observers: Map<string, ObserverRecord>;
  /** スクリーンの上の各点での、高さの 2 乗の平均。下から順 */
  intensity: Float64Array | null;
}

/** 弱める帯の中で、右隣（step = 1）か上隣とのあいだに足す流れ */
interface Absorber {
  step: number;
  links: Int32Array;
  /** linkX か linkY */
  link: Float32Array;
  absorb: Float32Array;
  turn: Float32Array;
  flow: Float32Array;
}

/** 波源 1 つの揺れ strength × sin(phase + offset)。strength は rise を経て target に近づく */
interface SourceMotion {
  points: Vec2[];
  omega: number;
  offset: number;
  phase: number;
  target: number;
  rise: number;
  strength: number;
  /** 直前 2 回の揺れ */
  now: number;
  before: number;
}

interface Runtime extends WaveTankState {
  gridKey: string;
  coefficientKey: string;
  dt: number;
  rest: number;
  previous: Float32Array;
  /** 右隣・上隣とのつながりの強さ c² dt² / dx²。壁で隔てられていれば 0 */
  linkX: Float32Array;
  linkY: Float32Array;
  /** 次の値 = gain (inertia × u + 流れこみ) − (2 gain − 1) × 前の値 */
  gain: Float32Array;
  inertia: Float32Array;
  absorbers: Absorber[];
  sources: Map<string, SourceMotion>;
  screenColumn: number;
}

const runtimes = new WeakMap<WaveTank, Runtime>();

const maxSpeed = (tank: WaveTank) =>
  tank.regions.reduce((max, r) => Math.max(max, r.speed), tank.speed);

const gridKeyOf = (tank: WaveTank) =>
  JSON.stringify([tank.width, tank.height, tank.openX, tank.openY, maxSpeed(tank)]);

/** 障害物になる線。直線の壁、台の曲線、固定した剛体のふち */
function obstacleLines({ walls, curves, bodies }: WorldState): Vec2[][] {
  const lines: Vec2[][] = walls.map((w) => [
    { x: w.x1, y: w.y1 },
    { x: w.x2, y: w.y2 },
  ]);
  for (const c of curves) if (c.mode !== 'rail') lines.push(c.points);
  for (const b of bodies) {
    if (b.motionType !== 'static') continue;
    if (b.shape.kind === 'circle') {
      const { radius } = b.shape;
      lines.push(
        Array.from({ length: 49 }, (_, i) => ({
          x: b.x + radius * Math.cos((i * Math.PI) / 24),
          y: b.y + radius * Math.sin((i * Math.PI) / 24),
        }))
      );
    } else {
      const corners = getWorldVertices(b);
      lines.push([...corners, corners[0]]);
    }
  }
  return lines;
}

function createRuntime(tank: WaveTank): Runtime {
  // 小さくて速い水面では、1/60 秒に進める回数が上限に収まるまで目を粗くする
  const dx = Math.max(
    Math.max(tank.width, tank.height) / CELLS,
    maxSpeed(tank) / (60 * MAX_STEPS_PER_FRAME * COURANT)
  );
  const visibleColumns = Math.max(8, Math.round(tank.width / dx));
  const visibleRows = Math.max(8, Math.round(tank.height / dx));
  // 端の 1 点は、計算を簡単にするための余白
  const padX = tank.openX ? PAD : 1;
  const padY = tank.openY ? PAD : 1;
  const columns = visibleColumns + 2 * padX;
  const rows = visibleRows + 2 * padY;
  const size = columns * rows;
  const array = () => new Float32Array(size);
  const dt = (COURANT * dx) / maxSpeed(tank);
  return {
    gridKey: gridKeyOf(tank),
    coefficientKey: '',
    dx,
    dt,
    columns,
    rows,
    padX,
    padY,
    visibleColumns,
    visibleRows,
    height: array(),
    previous: array(),
    linkX: array(),
    linkY: array(),
    gain: array(),
    inertia: array(),
    absorbers: [],
    time: 0,
    rest: 0,
    sources: new Map(),
    observers: new Map(),
    intensity: null,
    screenColumn: -1,
  };
}

/**
 * 開いた端に届いた壁を、見えない帯の外側まで延ばす。
 * 帯の中を壁ぞいに進む波は弱まらないので、延ばさないと、壁の端の外を回りこんでしまう。
 */
function extendIntoAbsorber(tank: WaveTank, dx: number, line: Vec2[]): Vec2[] {
  const beyond = (p: Vec2, next: Vec2): Vec2[] => {
    const length = Math.hypot(p.x - next.x, p.y - next.y);
    if (length === 0 || !reachesOpenEdge(tank, dx, p, next)) return [];
    const k = (3 * PAD * dx) / length;
    return [{ x: p.x + (p.x - next.x) * k, y: p.y + (p.y - next.y) * k }];
  };
  const last = line.length - 1;
  if (last < 1 || (line[0].x === line[last].x && line[0].y === line[last].y)) return line;
  return [...beyond(line[0], line[1]), ...line, ...beyond(line[last], line[last - 1])];
}

/** 波の速さ・壁・弱める帯を、格子の点ごとの係数にする */
function fillCoefficients(tank: WaveTank, lines: Vec2[][], s: Runtime): void {
  const { columns, rows, padX, padY, visibleColumns, visibleRows, dx, dt } = s;
  const squares = new Float32Array(columns * rows);
  const clamp = (v: number, top: number) => Math.max(0, Math.min(top, v));
  // 帯の中で波を吸い取る割合 (1 回あたり)。見える範囲から離れるほど強い
  const strength = ((ABSORPTION * tank.speed) / (PAD * dx)) * dt;
  const depth = (n: number, pad: number, visible: number) =>
    Math.max(pad - n, n - (pad + visible - 1), 0) / PAD;
  const absorbX = (i: number) => (tank.openX ? strength * depth(i, padX, visibleColumns) ** 2 : 0);
  const absorbY = (j: number) => (tank.openY ? strength * depth(j, padY, visibleRows) ** 2 : 0);
  const regions = tank.regions.map((r) => ({
    ...r,
    cos: Math.cos(r.angle),
    sin: Math.sin(r.angle),
  }));
  for (let j = 0; j < rows; j++) {
    // 帯の中では、いちばん近い見える点と同じ速さにする
    const y = tank.y + (clamp(j - padY, visibleRows - 1) + 0.5) * dx;
    for (let i = 0; i < columns; i++) {
      const x = tank.x + (clamp(i - padX, visibleColumns - 1) + 0.5) * dx;
      let speed = tank.speed;
      for (const r of regions) {
        const lx = (x - r.x) * r.cos + (y - r.y) * r.sin;
        const ly = -(x - r.x) * r.sin + (y - r.y) * r.cos;
        const isInside =
          r.shape.kind === 'circle'
            ? lx * lx + ly * ly < r.shape.radius ** 2
            : Math.abs(lx) < r.shape.width / 2 && Math.abs(ly) < r.shape.height / 2;
        if (isInside) speed = r.speed;
      }
      const k = j * columns + i;
      squares[k] = ((speed * dt) / dx) ** 2;
      const sum = absorbX(i) + absorbY(j);
      s.gain[k] = 1 / (1 + tank.damping * dt + sum / 2);
      s.inertia[k] = 2 - absorbX(i) * absorbY(j);
    }
  }

  // 水の行き来する量は両側で同じなので、2 点のあいだでは調和平均をとる
  const mean = (a: number, b: number) => (2 * a * b) / (a + b);
  s.linkX.fill(0);
  s.linkY.fill(0);
  for (let j = 1; j < rows - 1; j++) {
    for (let i = 1; i < columns - 1; i++) {
      const k = j * columns + i;
      if (i < columns - 2) s.linkX[k] = mean(squares[k], squares[k + 1]);
      if (j < rows - 2) s.linkY[k] = mean(squares[k], squares[k + columns]);
    }
  }

  const flows = s.absorbers.map((a) => a.flow);
  s.absorbers = [true, false].map((isAlongX) => createAbsorber(s, isAlongX, absorbX, absorbY));
  s.absorbers.forEach((a, n) => flows[n] && a.flow.set(flows[n]));

  // 壁をまたぐつながりを切る。格子の点にちょうど重なると通り抜けるので、わずかにずらす
  const toGrid = (p: Vec2) => ({
    x: (p.x - tank.x) / dx - 0.5 + padX + 1.7e-4,
    y: (p.y - tank.y) / dx - 0.5 + padY + 2.3e-4,
  });
  for (const line of lines.map((l) => extendIntoAbsorber(tank, dx, l))) {
    for (let n = 0; n + 1 < line.length; n++) {
      const a = toGrid(line[n]);
      const b = toGrid(line[n + 1]);
      const [low, high] = a.y < b.y ? [a, b] : [b, a];
      for (let j = Math.max(0, Math.ceil(low.y)); j <= Math.min(rows - 1, Math.floor(high.y)); j++) {
        const i = Math.floor(low.x + ((j - low.y) / (high.y - low.y)) * (high.x - low.x));
        if (i >= 0 && i < columns) s.linkX[j * columns + i] = 0;
      }
      const [near, far] = a.x < b.x ? [a, b] : [b, a];
      for (let i = Math.max(0, Math.ceil(near.x)); i <= Math.min(columns - 1, Math.floor(far.x)); i++) {
        const j = Math.floor(near.y + ((i - near.x) / (far.x - near.x)) * (far.y - near.y));
        if (j >= 0 && j < rows) s.linkY[j * columns + i] = 0;
      }
    }
  }
}

/** 帯の中の、右隣（上隣）とのつながりを集める */
function createAbsorber(
  s: Runtime,
  isAlongX: boolean,
  absorbX: (i: number) => number,
  absorbY: (j: number) => number
): Absorber {
  const { columns, rows } = s;
  const links: number[] = [];
  const absorb: number[] = [];
  const turn: number[] = [];
  for (let j = 1; j < rows - 1; j++) {
    for (let i = 1; i < columns - 1; i++) {
      const ax = absorbX(isAlongX ? i + 0.5 : i);
      const ay = absorbY(isAlongX ? j : j + 0.5);
      if (ax === 0 && ay === 0) continue;
      links.push(j * columns + i);
      absorb.push((isAlongX ? ax : ay) / 2);
      turn.push(isAlongX ? ay - ax : ax - ay);
    }
  }
  return {
    step: isAlongX ? 1 : columns,
    links: Int32Array.from(links),
    link: isAlongX ? s.linkX : s.linkY,
    absorb: Float32Array.from(absorb),
    turn: Float32Array.from(turn),
    flow: new Float32Array(links.length),
  };
}

function runtimeOf(world: WorldState, tank: WaveTank): Runtime {
  let s = runtimes.get(tank);
  if (!s || s.gridKey !== gridKeyOf(tank)) {
    s = createRuntime(tank);
    runtimes.set(tank, s);
  }
  const lines = obstacleLines(world);
  const key = JSON.stringify([tank.x, tank.y, tank.speed, tank.damping, tank.regions, lines]);
  if (s.coefficientKey !== key) {
    fillCoefficients(tank, lines, s);
    s.coefficientKey = key;
  }
  return s;
}

export const waveTankState = (world: WorldState, tank: WaveTank): WaveTankState =>
  runtimeOf(world, tank);

/** 水面を静かにして、波をやり直す */
export const restartWaveTank = (tank: WaveTank): boolean => runtimes.delete(tank);

/** 3 次の B スプライン。動く波源でも、格子の目にかかわらずなめらかに力を配れる */
function spline(u: number): number {
  const a = Math.abs(u);
  if (a >= 2) return 0;
  return a < 1 ? 2 / 3 - a * a + (a * a * a) / 2 : (2 - a) ** 3 / 6;
}

function addAt(s: Runtime, tank: WaveTank, x: number, y: number, amount: number): void {
  const gx = (x - tank.x) / s.dx - 0.5 + s.padX;
  const gy = (y - tank.y) / s.dx - 0.5 + s.padY;
  // 端からはみ出す分は、端の点に加える。捨てると、壁ぎわだけ波が弱くなる
  const clamp = (n: number, top: number) => Math.max(1, Math.min(top, n));
  for (let j = Math.floor(gy) - 1; j <= Math.floor(gy) + 2; j++) {
    const row = clamp(j, s.rows - 2) * s.columns;
    for (let i = Math.floor(gx) - 1; i <= Math.floor(gx) + 2; i++) {
      s.previous[row + clamp(i, s.columns - 2)] += amount * spline(gy - j) * spline(gx - i);
    }
  }
}

const linePoints = (source: WaveSource, dx: number) => Math.max(2, Math.ceil(source.length / dx));

/**
 * next から p へ向かう線が、p で開いた端に届いているか。
 * 届いた壁と線の波源は、見えない帯の中まで延ばす。離れた所にある、ほかの水面の壁は延ばさない。
 */
function reachesOpenEdge(tank: WaveTank, dx: number, p: Vec2, next: Vec2): boolean {
  /** 端から外へ測った距離 out と、外へ向かう成分 step */
  const isAtEdge = (out: number, step: number) =>
    step > 0 && out > -2 * dx && out < (PAD + 1) * dx;
  const right = p.x - (tank.x + tank.width);
  const top = p.y - (tank.y + tank.height);
  return (
    (tank.openX && (isAtEdge(right, p.x - next.x) || isAtEdge(tank.x - p.x, next.x - p.x))) ||
    (tank.openY && (isAtEdge(top, p.y - next.y) || isAtEdge(tank.y - p.y, next.y - p.y)))
  );
}

/** 波源の上の点。線の波源は、格子より細かく点を並べる */
function sourcePoints(tank: WaveTank, source: WaveSource, s: Runtime): Vec2[] {
  if (source.kind === 'point') return isInside(tank, source) ? [{ x: source.x, y: source.y }] : [];
  const count = linePoints(source, s.dx);
  const at = (i: number): Vec2 => {
    const along = ((i + 0.5) / count - 0.5) * source.length;
    return {
      x: source.x + along * Math.cos(source.angle),
      y: source.y + along * Math.sin(source.angle),
    };
  };
  const extra = Math.ceil(1.5 * PAD);
  const first = reachesOpenEdge(tank, s.dx, at(0), at(1)) ? -extra : 0;
  const last = count + (reachesOpenEdge(tank, s.dx, at(count - 1), at(count - 2)) ? extra : 0);
  const [marginX, marginY] = [(s.padX - 1) * s.dx, (s.padY - 1) * s.dx];
  return Array.from({ length: last - first }, (_, i) => at(first + i)).filter(
    (p) =>
      p.x >= tank.x - marginX &&
      p.x <= tank.x + tank.width + marginX &&
      p.y >= tank.y - marginY &&
      p.y <= tank.y + tank.height + marginY
  );
}

export const isInside = (tank: WaveTank, p: Vec2): boolean =>
  p.x >= tank.x && p.x <= tank.x + tank.width && p.y >= tank.y && p.y <= tank.y + tank.height;

/** 1 点あたりの揺れの強さ。点は 1 波長離れた所、線は出ていく平面波の高さが、振幅になるようにする */
function sourceStrength(tank: WaveTank, source: WaveSource, dx: number): number {
  const k = (2 * Math.PI * source.frequency) / tank.speed;
  return source.kind === 'point'
    ? (4 * Math.PI * source.amplitude) / (k * k)
    : (2 * source.amplitude * source.length) / (k * linePoints(source, dx));
}

/**
 * 波源の揺れを加える。揺れ g(t) の 2 階微分を力とするので、水面の平均の高さは変わらない。
 * 強さはなめらかに変え、消した波源も揺れが 0 に戻るまで続ける。途中でやめると、水が増減したままになる。
 * previous には、進めた直後の「次の値」が入っている。
 */
function drive(tank: WaveTank, s: Runtime): void {
  for (const source of tank.sources) {
    source.x += source.vx * s.dt;
    source.y += source.vy * s.dt;
    let wave = s.sources.get(source.id);
    if (!wave) {
      wave = {
        points: [],
        omega: 0,
        offset: 0,
        phase: 0,
        target: 0,
        rise: 0,
        strength: 0,
        now: 0,
        before: 0,
      };
      s.sources.set(source.id, wave);
    }
    const points = sourcePoints(tank, source, s);
    wave.target = 0;
    if (points.length === 0 || source.frequency <= 0) continue;
    wave.points = points;
    wave.omega = 2 * Math.PI * source.frequency;
    wave.offset = source.phase;
    wave.target = sourceStrength(tank, source, s.dx);
  }
  for (const [id, wave] of s.sources) {
    if (!tank.sources.some((source) => source.id === id)) {
      wave.target = 0;
      if (Math.abs(wave.strength) < 1e-9) s.sources.delete(id);
    }
    const share = 1 - Math.exp(-0.6 * wave.omega * s.dt);
    wave.rise += share * (wave.target - wave.rise);
    wave.strength += share * (wave.rise - wave.strength);
    wave.phase += wave.omega * s.dt;
    const next = wave.strength * Math.sin(wave.phase + wave.offset);
    const bend = next - 2 * wave.now + wave.before;
    wave.before = wave.now;
    wave.now = next;
    for (const p of wave.points) addAt(s, tank, p.x, p.y, bend / (s.dx * s.dx));
  }
}

function stepTank(tank: WaveTank, s: Runtime): void {
  const { columns, rows, height: u, previous: old, linkX, linkY, gain, inertia } = s;
  for (let j = 1; j < rows - 1; j++) {
    const start = j * columns + 1;
    const end = start + columns - 2;
    for (let k = start; k < end; k++) {
      const h = u[k];
      const flow =
        linkX[k] * (u[k + 1] - h) +
        linkX[k - 1] * (u[k - 1] - h) +
        linkY[k] * (u[k + columns] - h) +
        linkY[k - columns] * (u[k - columns] - h);
      old[k] = gain[k] * (inertia[k] * h + flow) - (2 * gain[k] - 1) * old[k];
    }
  }
  for (const { step, links, link, absorb, turn, flow } of s.absorbers) {
    for (let n = 0; n < links.length; n++) {
      const k = links[n];
      old[k] += gain[k] * flow[n];
      old[k + step] -= gain[k + step] * flow[n];
    }
    for (let n = 0; n < links.length; n++) {
      const k = links[n];
      const slope = (old[k + step] - old[k] + u[k + step] - u[k]) / 2;
      flow[n] = ((1 - absorb[n]) * flow[n] + turn[n] * link[k] * slope) / (1 + absorb[n]);
    }
  }
  drive(tank, s);
  s.height = old;
  s.previous = u;
}

/** その場所の水面の高さ (m)。まわりの 4 点から補う */
export function heightAt(s: WaveTankState, tank: WaveTank, x: number, y: number): number {
  const gx = (x - tank.x) / s.dx - 0.5 + s.padX;
  const gy = (y - tank.y) / s.dx - 0.5 + s.padY;
  const i = Math.max(0, Math.min(s.columns - 2, Math.floor(gx)));
  const j = Math.max(0, Math.min(s.rows - 2, Math.floor(gy)));
  const [fx, fy] = [gx - i, gy - j];
  const k = j * s.columns + i;
  const h = s.height;
  return (
    (1 - fy) * ((1 - fx) * h[k] + fx * h[k + 1]) +
    fy * ((1 - fx) * h[k + s.columns] + fx * h[k + s.columns + 1])
  );
}

function record(tank: WaveTank, s: Runtime): void {
  for (const o of tank.observers) {
    o.x += o.vx * s.dt;
    o.y += o.vy * s.dt;
    if (!isInside(tank, o)) continue;
    let r = s.observers.get(o.id);
    if (!r) s.observers.set(o.id, (r = { times: [], values: [] }));
    r.times.push(s.time);
    r.values.push(heightAt(s, tank, o.x, o.y));
    while (r.times[0] < s.time - HISTORY_SECONDS) {
      r.times.shift();
      r.values.shift();
    }
  }

  if (tank.screenX === undefined) {
    s.intensity = null;
    return;
  }
  const column = Math.max(
    0,
    Math.min(s.visibleColumns - 1, Math.floor((tank.screenX - tank.x) / s.dx))
  );
  if (!s.intensity || s.screenColumn !== column) {
    s.intensity = new Float64Array(s.visibleRows);
    s.screenColumn = column;
  }
  const slowest = tank.sources.reduce((min, q) => Math.min(min, q.frequency || Infinity), Infinity);
  const share = 1 - Math.exp(-s.dt / (slowest === Infinity ? 1 : 3 / slowest));
  for (let j = 0; j < s.visibleRows; j++) {
    const h = s.height[(j + s.padY) * s.columns + column + s.padX];
    s.intensity[j] += share * (h * h - s.intensity[j]);
  }
}

export function advanceWaveTank(world: WorldState, tank: WaveTank, dt: number): void {
  const s = runtimeOf(world, tank);
  s.rest += dt;
  while (s.rest >= s.dt - 1e-12) {
    s.rest -= s.dt;
    s.time += s.dt;
    stepTank(tank, s);
    record(tank, s);
  }
}

/** 記録から振動数 (Hz) を求める。下から上へ 0 を横切る間隔を使う。2 回に満たなければ null */
export function measuredFrequency(r: ObserverRecord | undefined): number | null {
  if (!r) return null;
  const top = r.values.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const crossings: number[] = [];
  let hasDipped = false;
  for (let i = 1; i < r.values.length; i++) {
    const [a, b] = [r.values[i - 1], r.values[i]];
    // 小さな揺れを数えないよう、いちど十分に下がってから上がったときだけ数える
    if (b < -0.2 * top) hasDipped = true;
    if (!hasDipped || a >= 0 || b < 0) continue;
    crossings.push(r.times[i - 1] + ((r.times[i] - r.times[i - 1]) * -a) / (b - a));
    hasDipped = false;
  }
  if (crossings.length < 2) return null;
  return (crossings.length - 1) / (crossings[crossings.length - 1] - crossings[0]);
}

/** 観測点の、直近の記録での振幅 (m) */
export const measuredAmplitude = (r: ObserverRecord | undefined): number =>
  r ? r.values.reduce((max, v) => Math.max(max, Math.abs(v)), 0) : 0;

export const recordOf = (s: WaveTankState, o: WaveObserver) => s.observers.get(o.id);
