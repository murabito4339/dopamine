import type { ContactRecord } from './collision';
import { heatCapacity, MIN_TEMPERATURE } from './cylinders';
import { bodyHeatCapacity, contactConductance } from './heat';
import { CONTACT_LABEL } from './probe';
import type { EnergyFlow, Subsystem } from './subsystems';
import type { HeatEnd, HeatLink, Particle, RigidBody, WorldState } from './types';

interface Velocity {
  vx: number;
  vy: number;
  omega: number;
}

/** 熱をやりとりするもの。温度の変わらない熱源は capacity が無限大 */
interface HeatNode {
  capacity: number;
  temperature: number;
  receive(heat: number): void;
}

const omegaOf = (o: Particle | RigidBody): number => ('omega' in o ? o.omega : 0);

/**
 * 物体の温度。摩擦や衝突で失われた力学的エネルギーは、触れ合った物体を温める。
 * 熱の量は「力積 × サブステップの前後の平均の速度」で求める。計測 (probe.ts) が仕事を数える方法と
 * 同じなので、接触で減ったエネルギーと、出た熱がぴったり合う。
 */
export class HeatSolver implements Subsystem {
  readonly contactLog: ContactRecord[] = [];
  private readonly starts = new Map<object, Velocity>();
  private readonly links: { link: HeatLink; a: HeatNode; b: HeatNode; total: number }[];
  /** 接触で失われたエネルギーのうち、物体を温めた分 (J) */
  private contactHeat = 0;
  private heatIn = 0;
  private heatOut = 0;
  private elapsed = 0;

  constructor(
    private readonly world: WorldState,
    private readonly dt: number
  ) {
    this.links = world.heatLinks.flatMap((link) => {
      link.heatRate = 0;
      const [a, b] = [this.nodeAt(link.a), this.nodeAt(link.b)];
      return a && b ? [{ link, a, b, total: 0 }] : [];
    });
  }

  beforeKick(): void {
    for (const o of [...this.world.particles, ...this.world.bodies]) {
      this.starts.set(o, { vx: o.vx, vy: o.vy, omega: omegaOf(o) });
    }
  }

  finish(): void {
    this.elapsed += this.dt;
    const touching = new Map<string, [RigidBody, RigidBody]>();
    for (const contact of this.contactLog) {
      const { a, b } = contact;
      const heated = [a, b].filter((o): o is RigidBody => o !== null && 'heat' in o && !!o.heat);
      if (heated.length === 0) continue;
      const heat = this.dissipatedIn(contact);
      for (const body of heated) this.warmByContact(body, heat / heated.length);
      if (heated.length === 2) touching.set(`${heated[0].id}|${heated[1].id}`, [heated[0], heated[1]]);
    }
    this.contactLog.length = 0;

    for (const [a, b] of touching.values()) {
      this.exchange(this.bodyNode(a), this.bodyNode(b), contactConductance(a.heat!, b.heat!));
    }
    for (const item of this.links) item.total += this.exchange(item.a, item.b, item.link.conductance);
    for (const b of this.world.bodies) this.exchangeWithOutside(b);
  }

  energyFlows(): EnergyFlow[] {
    for (const { link, total } of this.links) link.heatRate = total / this.elapsed;
    return [
      { label: CONTACT_LABEL, amount: this.contactHeat },
      { label: '外から物体に入った熱', amount: this.heatIn },
      { label: '物体から外へ出た熱', amount: -this.heatOut },
    ];
  }

  /** 接触の力積が、2 つの物体から奪った力学的エネルギー */
  private dissipatedIn({ a, b, jx, jy, ax, ay, bx, by }: ContactRecord): number {
    const speedAlongImpulse = (o: Particle | RigidBody | null, rx: number, ry: number) => {
      if (!o) return 0;
      const start = this.starts.get(o) ?? { vx: o.vx, vy: o.vy, omega: omegaOf(o) };
      const omega = (start.omega + omegaOf(o)) / 2;
      const vx = (start.vx + o.vx) / 2 - omega * ry;
      const vy = (start.vy + o.vy) / 2 + omega * rx;
      return jx * vx + jy * vy;
    };
    return speedAlongImpulse(a, ax, ay) - speedAlongImpulse(b, bx, by);
  }

  private warmByContact(b: RigidBody, heat: number): void {
    const state = b.heat!;
    state.contactHeat += heat;
    if (state.isReservoir) return;
    state.temperature += heat / bodyHeatCapacity(b);
    this.contactHeat += heat;
  }

  private bodyNode(b: RigidBody): HeatNode {
    const state = b.heat!;
    return {
      capacity: state.isReservoir ? Infinity : bodyHeatCapacity(b),
      get temperature() {
        return state.temperature;
      },
      receive(heat) {
        if (heat > 0) state.heatIn += heat;
        else state.heatOut -= heat;
        if (!state.isReservoir) state.temperature += heat / bodyHeatCapacity(b);
      },
    };
  }

  private nodeAt(end: HeatEnd): HeatNode | null {
    if ('bodyId' in end) {
      const body = this.world.bodies.find((b) => b.id === end.bodyId);
      return body?.heat ? this.bodyNode(body) : null;
    }
    const c = this.world.cylinders.find((item) => item.id === end.cylinderId);
    const g = c?.chambers[end.chamber];
    // サイクルの気体は、決まった熱の出入りをするので、ほかから温めない
    if (!g || c.cycle) return null;
    return {
      get capacity() {
        return heatCapacity(g);
      },
      get temperature() {
        return g.temperature;
      },
      receive(heat) {
        if (heat > 0) g.heatIn += heat;
        else g.heatOut -= heat;
        g.temperature += heat / heatCapacity(g);
      },
    };
  }

  /** a から b へ伝わった熱。つり合いを行き過ぎないよう、温度の差を指数関数で縮める */
  private exchange(a: HeatNode, b: HeatNode, conductance: number): number {
    if (a.capacity <= 0 || b.capacity <= 0) return 0;
    const shared = 1 / (1 / a.capacity + 1 / b.capacity);
    const share = Number.isFinite(shared)
      ? shared * (1 - Math.exp((-conductance * this.dt) / shared))
      : conductance * this.dt;
    const heat = (a.temperature - b.temperature) * share;
    a.receive(-heat);
    b.receive(heat);
    // 熱源は「外」とみなす
    if (a.capacity === Infinity && b.capacity !== Infinity) this.countOutside(heat);
    if (b.capacity === Infinity && a.capacity !== Infinity) this.countOutside(-heat);
    return heat;
  }

  private exchangeWithOutside(b: RigidBody): void {
    const state = b.heat;
    if (!state || state.isReservoir) return;
    const node = this.bodyNode(b);
    if (state.heaterPower !== 0) {
      const coldest = (MIN_TEMPERATURE - state.temperature) * node.capacity;
      const heat = Math.max(coldest, state.heaterPower * this.dt);
      node.receive(heat);
      this.countOutside(heat);
    }
    if (state.surroundings) {
      const { temperature, conductance } = state.surroundings;
      this.exchange({ capacity: Infinity, temperature, receive() {} }, node, conductance);
    }
  }

  private countOutside(heat: number): void {
    if (heat > 0) this.heatIn += heat;
    else this.heatOut -= heat;
  }
}
