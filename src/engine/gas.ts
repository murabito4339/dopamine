import { getParticlePhysicalRadius } from './collision';
import { INKS } from './palette';
import type { GasBox, Particle, WallLine, WorldState } from './types';

/**
 * 気体の箱。内側の壁に当たった粒子の力積から圧力を求める。
 * 右の壁はピストンで、targetWidth まで一定の速さで動く。
 * 温度はボルツマン定数 k を掛けた kT (J) で表す。2 次元なので、粒子 1 個の
 * 平均の運動エネルギーがちょうど kT になる。
 */

export const GAS_PARTICLE = { mass: 0.1, radius: 4, color: INKS.blue };
export const DEFAULT_KT = 0.5;
export const MIN_BOX_SIZE = 0.4;
export const MAX_GAS_PARTICLES = 200;
/** 箱の面積のうち、粒子で埋めてよい割合 */
const MAX_FILLING = 0.3;
/** 温度を保つ壁に当たった粒子のうち、壁と熱をやりとりする割合。残りはそのままはね返る */
const ACCOMMODATION = 0.15;
/** ピストンで押し縮められる限界の割合 */
const MAX_COMPRESSED_FILLING = 0.5;

export function createGasBox(id: string, x: number, y: number, width: number, height: number): GasBox {
  return { id, x, y, width, height, targetWidth: width, pistonSpeed: 0.3, randomState: 1 };
}

/** 0 以上 1 未満の乱数。状態を箱に持たせ、最初に戻したとき同じ動きになるようにする */
function nextRandom(box: GasBox): number {
  box.randomState = (box.randomState + 0x6d2b79f5) | 0;
  let t = box.randomState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 箱の粒子はいつも中にあるとみなす。速すぎて壁を越えても、はね返せるようにするため */
export function isInGasBox(box: GasBox, p: Particle): boolean {
  if (p.gasBoxId !== undefined) return p.gasBoxId === box.id;
  return p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height;
}

/** 箱に入れられる粒子の数 */
export function gasBoxCapacity(box: GasBox): number {
  const r = getParticlePhysicalRadius(GAS_PARTICLE);
  const width = Math.min(box.width, box.targetWidth);
  return Math.min(
    MAX_GAS_PARTICLES,
    Math.floor((MAX_FILLING * width * box.height) / (Math.PI * r * r))
  );
}

/** ピストンの行き先を決める。粒子がすし詰めになる手前で止める */
export function setPistonTarget(world: WorldState, box: GasBox, width: number): void {
  box.targetWidth = Math.max(minBoxLength(world, box, box.height), width);
}

/** もう一方の辺の長さが other のとき、粒子が収まる辺の長さ */
function minBoxLength(world: WorldState, box: GasBox, other: number): number {
  let area = 0;
  for (const p of world.particles) {
    if (isInGasBox(box, p)) area += Math.PI * getParticlePhysicalRadius(p) ** 2;
  }
  return Math.max(MIN_BOX_SIZE, area / MAX_COMPRESSED_FILLING / other);
}

/** 同じ速さで向きだけばらばらな粒子を、すき間に加える */
export function addGasParticles(
  world: WorldState,
  box: GasBox,
  count: number,
  kT: number,
  look: { mass: number; radius: number; color: string } = GAS_PARTICLE
): void {
  const r = getParticlePhysicalRadius(look);
  const spacing = 2.2 * r;
  const columns = Math.floor((box.width - 2 * r) / spacing);
  const rows = Math.floor((box.height - 2 * r) / spacing);
  const cells = Array.from({ length: Math.max(0, columns * rows) }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(box) * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  const others = world.particles.filter((p) => isInGasBox(box, p));
  const speed = Math.sqrt((2 * kT) / look.mass);
  let number = world.particles.length;
  for (const cell of cells) {
    if (count <= 0) break;
    const x = box.x + r + ((cell % columns) + 0.5) * spacing;
    const y = box.y + r + (Math.floor(cell / columns) + 0.5) * spacing;
    const isFree = others.every(
      (o) => Math.hypot(o.x - x, o.y - y) > r + getParticlePhysicalRadius(o)
    );
    if (!isFree) continue;
    const direction = 2 * Math.PI * nextRandom(box);
    number++;
    world.particles.push({
      id: `${box.id}_${number}_${Math.floor(nextRandom(box) * 1e9).toString(36)}`,
      label: String(number),
      x,
      y,
      vx: speed * Math.cos(direction),
      vy: speed * Math.sin(direction),
      isFixed: false,
      trail: [],
      gasBoxId: box.id,
      ...look,
    });
    count--;
  }
}

/** 箱の粒子の数を合わせる。増やす粒子は、いまの温度に合わせる */
export function setGasParticleCount(world: WorldState, box: GasBox, count: number): void {
  const own = world.particles.filter((p) => p.gasBoxId === box.id);
  const target = Math.min(count, gasBoxCapacity(box));
  if (target > own.length) {
    const kT = own.length > 0 ? meanKineticEnergy(own) : (box.wallTemperature ?? DEFAULT_KT);
    addGasParticles(world, box, target - own.length, kT);
  } else {
    const removed = new Set(own.slice(target).map((p) => p.id));
    world.particles = world.particles.filter((p) => !removed.has(p.id));
  }
}

export function removeGasBox(world: WorldState, id: string): void {
  world.gasBoxes = world.gasBoxes.filter((b) => b.id !== id);
  world.particles = world.particles.filter((p) => p.gasBoxId !== id);
}

/** 高さを変える。はみ出す粒子は中へ寄せる */
export function setGasBoxHeight(world: WorldState, box: GasBox, height: number): void {
  const inside = world.particles.filter((p) => isInGasBox(box, p));
  box.height = Math.max(minBoxLength(world, box, Math.min(box.width, box.targetWidth)), height);
  for (const p of inside) p.y = Math.min(p.y, box.y + box.height - getParticlePhysicalRadius(p));
}

export function meanKineticEnergy(particles: readonly Particle[]): number {
  let sum = 0;
  for (const p of particles) sum += 0.5 * p.mass * (p.vx * p.vx + p.vy * p.vy);
  return particles.length > 0 ? sum / particles.length : 0;
}

/** 剛体との衝突に使う 4 枚の壁 */
export function gasBoxWalls(box: GasBox): WallLine[] {
  const [x1, y1, x2, y2] = [box.x, box.y, box.x + box.width, box.y + box.height];
  const wall = (side: string, ax: number, ay: number, bx: number, by: number): WallLine => ({
    id: `${box.id}_${side}`,
    x1: ax,
    y1: ay,
    x2: bx,
    y2: by,
    restitution: 0,
    friction: 0,
    color: INKS.charcoal,
  });
  return [
    wall('bottom', x1, y1, x2, y1),
    wall('top', x1, y2, x2, y2),
    wall('left', x1, y1, x1, y2),
    wall('right', x2, y1, x2, y2),
  ];
}

/** ピストンを進め、その速度を返す */
export function movePiston(box: GasBox, dt: number): number {
  const rest = box.targetWidth - box.width;
  const step = Math.max(-box.pistonSpeed * dt, Math.min(box.pistonSpeed * dt, rest));
  box.width += step;
  return step / dt;
}

/** 粒子を内側の壁ではね返し、壁が受けた力積の大きさを返す */
export function bounceInGasBox(box: GasBox, p: Particle, pistonVelocity: number): number {
  const r = getParticlePhysicalRadius(p);
  return (
    bounce(box, p, 'x', box.x + r, 1, 0) +
    bounce(box, p, 'x', box.x + box.width - r, -1, pistonVelocity) +
    bounce(box, p, 'y', box.y + r, 1, 0) +
    bounce(box, p, 'y', box.y + box.height - r, -1, 0)
  );
}

/** 箱の外から当たった粒子をはね返す */
export function bounceOffGasBox(
  box: GasBox,
  p: Particle,
  pistonVelocity: number,
  restitution: number
): void {
  const nearX = Math.max(box.x, Math.min(box.x + box.width, p.x));
  const nearY = Math.max(box.y, Math.min(box.y + box.height, p.y));
  const distance = Math.hypot(p.x - nearX, p.y - nearY);
  const r = getParticlePhysicalRadius(p);
  if (distance >= r || distance < 1e-9) return;
  const nx = (p.x - nearX) / distance;
  const ny = (p.y - nearY) / distance;
  p.x = nearX + nx * r;
  p.y = nearY + ny * r;
  const wallVelocity = nearX === box.x + box.width ? pistonVelocity : 0;
  const vn = (p.vx - wallVelocity) * nx + p.vy * ny;
  if (vn >= 0) return;
  p.vx -= (1 + restitution) * vn * nx;
  p.vy -= (1 + restitution) * vn * ny;
}

/** side は、壁から箱の内側へ向かう方向 (±1) */
function bounce(
  box: GasBox,
  p: Particle,
  axis: 'x' | 'y',
  limit: number,
  side: 1 | -1,
  wallVelocity: number
): number {
  const depth = (limit - p[axis]) * side;
  if (depth <= 0) return 0;
  // 越えた分だけ内側へ折り返す。壁の位置で止めると、重力があるときに少しずつ冷えていく
  p[axis] = limit + depth * side;
  const v = axis === 'x' ? 'vx' : 'vy';
  const incoming = (p[v] - wallVelocity) * side;
  if (incoming >= 0) return 0;

  let outgoing = -incoming;
  if (box.wallTemperature !== undefined && nextRandom(box) < ACCOMMODATION) {
    // 熱い壁: その温度の気体が壁から飛び出してくるときの速度分布から選び直す
    const spread = Math.sqrt(box.wallTemperature / p.mass);
    outgoing = spread * Math.sqrt(-2 * Math.log(1 - nextRandom(box)));
    const along = axis === 'x' ? 'vy' : 'vx';
    p[along] =
      spread *
      Math.sqrt(-2 * Math.log(1 - nextRandom(box))) *
      Math.cos(2 * Math.PI * nextRandom(box));
  }
  p[v] = wallVelocity + outgoing * side;
  return p.mass * (outgoing - incoming);
}
