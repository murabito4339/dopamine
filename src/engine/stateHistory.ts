import type { WorldState } from './types';

/** 1 つの物体について記録する値: x, y, vx, vy, 角度, 角速度 */
const FIELDS = 6;

export interface RecordedState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
}

/**
 * すべての物体の動きの記録。古いものから上書きする。
 * 全員分を残すので、見る物体や軸をあとから切り替えても、過去の軌道がそのまま出る。
 */
export class StateHistory {
  /** 記録が変わるたびに増える。描き直しが必要かの判定に使う */
  version = 0;
  length = 0;
  private data = new Float32Array(0);
  /** その記録の前で線を切るか（手で動かしたあとなど） */
  private breaks = new Uint8Array(0);
  private next = 0;
  private slots = new Map<string, number>();
  private breakPending = false;

  constructor(readonly capacity: number) {}

  clear(): void {
    this.length = 0;
    this.next = 0;
    this.breakPending = false;
    this.version++;
  }

  /** 次の記録とのあいだで線を切る */
  breakLine(): void {
    this.breakPending = true;
  }

  record(world: WorldState): void {
    this.matchSlots(world);
    const base = this.next * this.slots.size * FIELDS;
    let k = base;
    for (const p of world.particles) {
      this.data.set([p.x, p.y, p.vx, p.vy, 0, 0], k);
      k += FIELDS;
    }
    for (const b of world.bodies) {
      this.data.set([b.x, b.y, b.vx, b.vy, b.angle, b.omega], k);
      k += FIELDS;
    }
    this.breaks[this.next] = this.breakPending || this.length === 0 ? 1 : 0;
    this.breakPending = false;
    this.next = (this.next + 1) % this.capacity;
    this.length = Math.min(this.length + 1, this.capacity);
    this.version++;
  }

  has(id: string): boolean {
    return this.slots.has(id);
  }

  /** i は 0 が最も古い記録 */
  read(id: string, i: number): RecordedState {
    const row = this.row(i);
    const k = (row * this.slots.size + (this.slots.get(id) ?? 0)) * FIELDS;
    const d = this.data;
    return { x: d[k], y: d[k + 1], vx: d[k + 2], vy: d[k + 3], angle: d[k + 4], omega: d[k + 5] };
  }

  startsNewLine(i: number): boolean {
    return i === 0 || this.breaks[this.row(i)] === 1;
  }

  private row(i: number): number {
    return (this.next - this.length + i + this.capacity) % this.capacity;
  }

  /** 物体の増減があれば、記録を作り直す */
  private matchSlots(world: WorldState): void {
    const ids = [...world.particles, ...world.bodies].map((o) => o.id);
    const same =
      ids.length === this.slots.size && ids.every((id, i) => this.slots.get(id) === i);
    if (same && this.data.length > 0) return;
    this.slots = new Map(ids.map((id, i) => [id, i]));
    this.data = new Float32Array(this.capacity * ids.length * FIELDS);
    this.breaks = new Uint8Array(this.capacity);
    this.clear();
  }
}
