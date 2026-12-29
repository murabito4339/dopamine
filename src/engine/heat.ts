import { chamberLabel, chamberSpans, cylinderPoint, pistonsOf, ROOM_TEMPERATURE } from './cylinders';
import { nearestPort } from './gasPipes';
import { getWorldVertices } from './rigidBodyUtils';
import type { BodyHeat, HeatEnd, HeatLink, RigidBody, Vec2, WorldState } from './types';

/** 物体の温度と熱。温度は物体の中でいつも一様とみなす */

/** よく使う比熱 (J/(kg·K)) */
export const MATERIALS: readonly { name: string; specificHeat: number }[] = [
  { name: '水', specificHeat: 4200 },
  { name: 'アルミニウム', specificHeat: 900 },
  { name: '鉄', specificHeat: 450 },
  { name: '銅', specificHeat: 390 },
  { name: '鉛', specificHeat: 130 },
];

export function createBodyHeat(opt: Partial<BodyHeat> = {}): BodyHeat {
  return {
    temperature: ROOM_TEMPERATURE,
    specificHeat: 450,
    conductance: 200,
    heaterPower: 0,
    contactHeat: 0,
    heatIn: 0,
    heatOut: 0,
    ...opt,
  };
}

/** 熱容量 mc (J/K) */
export const bodyHeatCapacity = (b: RigidBody): number => (b.heat ? b.mass * b.heat.specificHeat : 0);

/** 触れ合った 2 つの物体のあいだの、熱の通しやすさ (W/K)。それぞれの表面を続けて通るとみなす */
export function contactConductance(a: BodyHeat, b: BodyHeat): number {
  const sum = a.conductance + b.conductance;
  return sum > 0 ? (a.conductance * b.conductance) / sum : 0;
}

export function createHeatLink(id: string, a: HeatEnd, b: HeatEnd, conductance = 20): HeatLink {
  return { id, a, b, conductance, heatRate: 0 };
}

/** 始めから受け取った熱の差し引き (J) */
export const heatGained = (h: BodyHeat): number => h.contactHeat + h.heatIn - h.heatOut;

export const isSameEnd = (a: HeatEnd, b: HeatEnd): boolean =>
  'bodyId' in a
    ? 'bodyId' in b && a.bodyId === b.bodyId
    : !('bodyId' in b) && a.cylinderId === b.cylinderId && a.chamber === b.chamber;

export function endLabel(world: WorldState, end: HeatEnd): string {
  if ('bodyId' in end) return `B${world.bodies.find((b) => b.id === end.bodyId)?.label ?? '?'}`;
  const c = world.cylinders.find((item) => item.id === end.cylinderId);
  return c ? chamberLabel(world, c, end.chamber) : '?';
}

/** 物体の中心から点 to へ向かう線が、ふちを通る点 */
function edgeToward(b: RigidBody, to: Vec2): Vec2 {
  const [dx, dy] = [to.x - b.x, to.y - b.y];
  const size = Math.hypot(dx, dy);
  if (size < 1e-9) return { x: b.x, y: b.y };
  const [ux, uy] = [dx / size, dy / size];
  let reach = 0;
  if (b.shape.kind === 'circle') {
    reach = b.shape.radius;
  } else {
    const vertices = getWorldVertices(b);
    vertices.forEach((p, i) => {
      const q = vertices[(i + 1) % vertices.length];
      const [ex, ey] = [q.x - p.x, q.y - p.y];
      const cross = ux * ey - uy * ex;
      if (Math.abs(cross) < 1e-12) return;
      const along = ((p.x - b.x) * ey - (p.y - b.y) * ex) / cross;
      const share = ((p.x - b.x) * uy - (p.y - b.y) * ux) / cross;
      if (along > 0 && share >= -1e-9 && share <= 1 + 1e-9) reach = Math.max(reach, along);
    });
  }
  const s = Math.min(reach, size);
  return { x: b.x + s * ux, y: b.y + s * uy };
}

/** 熱の通り道の、図の上での両端 */
export function heatLinkEnds(world: WorldState, link: Pick<HeatLink, 'a' | 'b'>): [Vec2, Vec2] | null {
  const center = (end: HeatEnd): Vec2 | null => {
    if ('bodyId' in end) return world.bodies.find((b) => b.id === end.bodyId) ?? null;
    const c = world.cylinders.find((item) => item.id === end.cylinderId);
    const span = c && chamberSpans(c, pistonsOf(world, c))[end.chamber];
    return c && span ? cylinderPoint(c, (span[0] + span[1]) / 2) : null;
  };
  const [ca, cb] = [center(link.a), center(link.b)];
  if (!ca || !cb) return null;
  const place = (end: HeatEnd, own: Vec2, other: Vec2) =>
    'bodyId' in end
      ? edgeToward(world.bodies.find((b) => b.id === end.bodyId)!, other)
      : (nearestPort(world, end, other) ?? own);
  return [place(link.a, ca, cb), place(link.b, cb, ca)];
}

/** 温度を考える物体ごとの、受け取った熱と温度の変化の式 (LaTeX) */
export function heatEquations(world: WorldState): { body: RigidBody; latex: string }[] {
  return world.bodies.flatMap((body) => {
    const { heat, label, mass } = body;
    if (!heat || heat.isReservoir) return [];
    const q = heatGained(heat);
    const number = (v: number) => {
      const text = Number(v.toPrecision(3)).toString();
      return Math.abs(v) < 5e-4 ? '0' : v < 0 ? `(${text})` : text;
    };
    const change = number(q / bodyHeatCapacity(body));
    return [
      {
        body,
        latex: `Q_{B_{${label}}} = mc\\Delta T:\\; ${number(q)} = ${number(mass)} \\cdot ${number(heat.specificHeat)} \\cdot ${change}`,
      },
    ];
  });
}
