import { isMolecularPair } from './molecules';
import { collideBodyWithPolyline } from './polylineCollision';
import { computeBodyInertia, getLocalVertices, getWorldVertices } from './rigidBodyUtils';
import type { SolidWall } from './subsystems';
import type { Particle, RigidBody, Vec2, WorldState } from './types';

export const PARTICLE_METERS_PER_PX = 1 / 130;

const IMPULSE_ITERATIONS = 8;
const RESTING_VELOCITY_THRESHOLD = 0.22;
const POSITION_SLOP = 0.0015;
const POSITION_CORRECTION_PERCENT = 0.45;

interface Actor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  omega: number;
  invMass: number;
  invInertia: number;
  applyImpulse(jx: number, jy: number, rx: number, ry: number): void;
  shiftPosition(dx: number, dy: number): void;
  syncBack(): void;
}

/**
 * 触れ合った 2 つの物のあいだの力積。b が (jx, jy) を、a が逆向きの力積を受ける。
 * a が null なら、壁や曲線の台
 */
export interface ContactRecord {
  a: Particle | RigidBody | null;
  b: Particle | RigidBody | null;
  jx: number;
  jy: number;
  /** それぞれの重心から見た、触れた点 */
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

interface ContactPoint {
  x: number;
  y: number;
  penetration: number;
  normalImpulse: number;
  tangentImpulse: number;
}

interface Manifold {
  a: Actor;
  b: Actor;
  normalX: number; // A -> B 向き
  normalY: number;
  restitution: number;
  friction: number;
  contacts: ContactPoint[];
}

function makeParticleActor(p: Particle): Actor {
  const invMass = p.isFixed || p.mass <= 0 ? 0 : 1 / p.mass;
  const actor: Actor = {
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    omega: 0,
    invMass,
    invInertia: 0,
    applyImpulse(jx, jy) {
      if (invMass === 0) return;
      actor.vx += jx * invMass;
      actor.vy += jy * invMass;
    },
    shiftPosition(dx, dy) {
      if (invMass === 0) return;
      actor.x += dx;
      actor.y += dy;
    },
    syncBack() {
      p.x = actor.x;
      p.y = actor.y;
      p.vx = actor.vx;
      p.vy = actor.vy;
    },
  };
  return actor;
}

function makeRigidBodyActor(b: RigidBody): Actor {
  const isDynamic = b.motionType === 'dynamic' && b.mass > 0;
  const invMass = isDynamic ? 1 / b.mass : 0;
  const inertia = isDynamic ? computeBodyInertia(b.shape, b.mass) : 0;
  const invInertia = inertia > 0 ? 1 / inertia : 0;

  const actor: Actor = {
    x: b.x,
    y: b.y,
    vx: b.vx,
    vy: b.vy,
    omega: b.omega,
    invMass,
    invInertia,
    applyImpulse(jx, jy, rx, ry) {
      if (invMass === 0) return;
      actor.vx += jx * invMass;
      actor.vy += jy * invMass;
      actor.omega += (rx * jy - ry * jx) * invInertia;
    },
    shiftPosition(dx, dy) {
      if (invMass === 0) return;
      actor.x += dx;
      actor.y += dy;
    },
    syncBack() {
      b.x = actor.x;
      b.y = actor.y;
      b.vx = actor.vx;
      b.vy = actor.vy;
      b.omega = actor.omega;
    },
  };
  return actor;
}

/** 動かない相手（壁・曲線台）。どんな力積を受けても変化しない */
const STATIC_ACTOR: Actor = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  omega: 0,
  invMass: 0,
  invInertia: 0,
  applyImpulse() {},
  shiftPosition() {},
  syncBack() {},
};

export function getParticlePhysicalRadius(p: { radius: number }): number {
  return Math.max(0.03, p.radius * PARTICLE_METERS_PER_PX);
}

// --- 幾何衝突検出 ---

function detectCircleVsCircle(
  a: Actor,
  ra: number,
  b: Actor,
  rb: number,
  restitution: number,
  friction: number
): Manifold | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rSum = ra + rb;
  const distSq = dx * dx + dy * dy;
  if (distSq >= rSum * rSum) return null;

  const dist = Math.sqrt(distSq);
  const nx = dist > 1e-9 ? dx / dist : 0;
  const ny = dist > 1e-9 ? dy / dist : 1;
  const penetration = rSum - dist;

  return {
    a,
    b,
    normalX: nx,
    normalY: ny,
    restitution,
    friction,
    contacts: [
      {
        x: a.x + nx * (ra - penetration * 0.5),
        y: a.y + ny * (ra - penetration * 0.5),
        penetration,
        normalImpulse: 0,
        tangentImpulse: 0,
      },
    ],
  };
}

function detectCircleVsPolygon(
  circleActor: Actor,
  radius: number,
  polyActor: Actor,
  polyBody: RigidBody,
  restitution: number,
  friction: number
): Manifold | null {
  const localVerts = getLocalVertices(polyBody.shape);
  if (localVerts.length < 3) return null;

  // 円中心を多角形のローカル座標へ変換
  const dx = circleActor.x - polyBody.x;
  const dy = circleActor.y - polyBody.y;
  const cos = Math.cos(polyBody.angle);
  const sin = Math.sin(polyBody.angle);
  const cx = dx * cos + dy * sin;
  const cy = -dx * sin + dy * cos;

  // 各辺との符号付き距離を調べて最大分離辺を見つける
  let maxSep = -Infinity;
  let bestEdge = 0;

  for (let i = 0; i < localVerts.length; i++) {
    const v1 = localVerts[i];
    const v2 = localVerts[(i + 1) % localVerts.length];
    const ex = v2.x - v1.x;
    const ey = v2.y - v1.y;
    const eLen = Math.hypot(ex, ey);
    const nx = ey / eLen;
    const ny = -ex / eLen;
    const sep = (cx - v1.x) * nx + (cy - v1.y) * ny;
    if (sep > radius) return null; // 分離している
    if (sep > maxSep) {
      maxSep = sep;
      bestEdge = i;
    }
  }

  const v1 = localVerts[bestEdge];
  const v2 = localVerts[(bestEdge + 1) % localVerts.length];
  const ex = v2.x - v1.x;
  const ey = v2.y - v1.y;
  const eLen = Math.hypot(ex, ey);
  const edgeNx = ey / eLen;
  const edgeNy = -ex / eLen;

  let localNormalX: number;
  let localNormalY: number;
  let localContactX: number;
  let localContactY: number;
  let penetration: number;

  if (maxSep <= 0) {
    // 円中心が多角形内部にある
    localContactX = cx - edgeNx * maxSep;
    localContactY = cy - edgeNy * maxSep;
    // normal は circle -> poly の向きなので内向き (-edgeNormal)
    localNormalX = -edgeNx;
    localNormalY = -edgeNy;
    penetration = radius - maxSep;
  } else {
    // 辺の Voronoi 領域判定
    const dot1 = (cx - v1.x) * ex + (cy - v1.y) * ey;
    const dot2 = (cx - v2.x) * -ex + (cy - v2.y) * -ey;

    let qx: number;
    let qy: number;
    if (dot1 <= 0) {
      qx = v1.x;
      qy = v1.y;
    } else if (dot2 <= 0) {
      qx = v2.x;
      qy = v2.y;
    } else {
      const t = dot1 / (eLen * eLen);
      qx = v1.x + t * ex;
      qy = v1.y + t * ey;
    }

    const qdx = qx - cx;
    const qdy = qy - cy;
    const dist = Math.hypot(qdx, qdy);
    if (dist >= radius) return null;

    localContactX = qx;
    localContactY = qy;
    if (dist > 1e-9) {
      localNormalX = qdx / dist;
      localNormalY = qdy / dist;
    } else {
      localNormalX = -edgeNx;
      localNormalY = -edgeNy;
    }
    penetration = radius - dist;
  }

  // ワールド座標に戻す
  const worldNormalX = localNormalX * cos - localNormalY * sin;
  const worldNormalY = localNormalX * sin + localNormalY * cos;
  const worldContactX = polyBody.x + localContactX * cos - localContactY * sin;
  const worldContactY = polyBody.y + localContactX * sin + localContactY * cos;

  return {
    a: circleActor,
    b: polyActor,
    normalX: worldNormalX,
    normalY: worldNormalY,
    restitution,
    friction,
    contacts: [
      {
        x: worldContactX,
        y: worldContactY,
        penetration,
        normalImpulse: 0,
        tangentImpulse: 0,
      },
    ],
  };
}

function getEdgeNormals(verts: Vec2[]): Vec2[] {
  const normals: Vec2[] = [];
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey);
    normals.push({ x: ey / len, y: -ex / len });
  }
  return normals;
}

function findMinSeparationAxis(vertsA: Vec2[], vertsB: Vec2[]) {
  const normalsA = getEdgeNormals(vertsA);
  let bestSep = -Infinity;
  let bestEdgeIdx = 0;

  for (let i = 0; i < normalsA.length; i++) {
    const n = normalsA[i];
    const vA = vertsA[i];

    // B の中で -n 方向に最も突き出た頂点を探す
    let minProj = Infinity;
    for (const vB of vertsB) {
      const proj = (vB.x - vA.x) * n.x + (vB.y - vA.y) * n.y;
      if (proj < minProj) minProj = proj;
    }

    if (minProj > bestSep) {
      bestSep = minProj;
      bestEdgeIdx = i;
    }
    if (bestSep > 0) return { sep: bestSep, edgeIdx: bestEdgeIdx };
  }

  return { sep: bestSep, edgeIdx: bestEdgeIdx };
}

function clipSegmentToLine(
  v1: Vec2,
  v2: Vec2,
  nx: number,
  ny: number,
  offset: number
): Vec2[] {
  const out: Vec2[] = [];
  const d1 = v1.x * nx + v1.y * ny - offset;
  const d2 = v2.x * nx + v2.y * ny - offset;

  if (d1 >= 0) out.push(v1);
  if (d2 >= 0) out.push(v2);

  if (d1 * d2 < 0) {
    const t = d1 / (d1 - d2);
    out.push({
      x: v1.x + t * (v2.x - v1.x),
      y: v1.y + t * (v2.y - v1.y),
    });
  }
  return out;
}

function detectPolygonVsPolygon(
  actorA: Actor,
  bodyA: RigidBody,
  actorB: Actor,
  bodyB: RigidBody,
  restitution: number,
  friction: number
): Manifold | null {
  const vertsA = getWorldVertices(bodyA);
  const vertsB = getWorldVertices(bodyB);
  if (vertsA.length < 3 || vertsB.length < 3) return null;

  const axisA = findMinSeparationAxis(vertsA, vertsB);
  if (axisA.sep > 0) return null;

  const axisB = findMinSeparationAxis(vertsB, vertsA);
  if (axisB.sep > 0) return null;

  // わずかに A 側を優先して安定させる
  const useA = axisA.sep >= axisB.sep - 1e-4;
  const refVerts = useA ? vertsA : vertsB;
  const incVerts = useA ? vertsB : vertsA;
  const refEdgeIdx = useA ? axisA.edgeIdx : axisB.edgeIdx;

  const refV1 = refVerts[refEdgeIdx];
  const refV2 = refVerts[(refEdgeIdx + 1) % refVerts.length];
  const edgeDx = refV2.x - refV1.x;
  const edgeDy = refV2.y - refV1.y;
  const edgeLen = Math.hypot(edgeDx, edgeDy);
  const tanX = edgeDx / edgeLen;
  const tanY = edgeDy / edgeLen;
  const refNormalX = tanY;
  const refNormalY = -tanX;

  // Incident Edge（参照法線に最も逆向きな辺）を選択
  const incNormals = getEdgeNormals(incVerts);
  let minDot = Infinity;
  let incEdgeIdx = 0;
  for (let i = 0; i < incNormals.length; i++) {
    const dot = incNormals[i].x * refNormalX + incNormals[i].y * refNormalY;
    if (dot < minDot) {
      minDot = dot;
      incEdgeIdx = i;
    }
  }

  const incV1 = incVerts[incEdgeIdx];
  const incV2 = incVerts[(incEdgeIdx + 1) % incVerts.length];

  // 参照辺の両端面でクリッピング
  const sideOffset1 = refV1.x * tanX + refV1.y * tanY;
  const clip1 = clipSegmentToLine(incV1, incV2, tanX, tanY, sideOffset1);
  if (clip1.length < 2) return null;

  const sideOffset2 = -(refV2.x * tanX + refV2.y * tanY);
  const clip2 = clipSegmentToLine(clip1[0], clip1[1], -tanX, -tanY, sideOffset2);
  if (clip2.length < 2) return null;

  // 参照辺の内側に入っている点のみをコンタクトにする
  const refFrontOffset = refV1.x * refNormalX + refV1.y * refNormalY;
  const contacts: ContactPoint[] = [];

  for (const pt of clip2) {
    const sep = pt.x * refNormalX + pt.y * refNormalY - refFrontOffset;
    if (sep <= 0) {
      contacts.push({
        x: pt.x,
        y: pt.y,
        penetration: -sep,
        normalImpulse: 0,
        tangentImpulse: 0,
      });
    }
  }

  if (contacts.length === 0) return null;

  // normal は常に A -> B 向きに揃える
  return {
    a: actorA,
    b: actorB,
    normalX: useA ? refNormalX : -refNormalX,
    normalY: useA ? refNormalY : -refNormalY,
    restitution,
    friction,
    contacts,
  };
}

// --- Sequential Impulse ソルバー ---

function solveManifolds(manifolds: Manifold[], record?: (m: Manifold) => void): void {
  if (manifolds.length === 0) return;

  // 反発後の目標速度は衝突前の速度から一度だけ決める。
  // 反復のたびに計算し直すと、跳ね返りが次の反復で打ち消されてしまう。
  const bounceVelocities = manifolds.map(({ a, b, normalX: nx, normalY: ny, restitution, contacts }) =>
    contacts.map((c) => {
      const rvx = b.vx - b.omega * (c.y - b.y) - (a.vx - a.omega * (c.y - a.y));
      const rvy = b.vy + b.omega * (c.x - b.x) - (a.vy + a.omega * (c.x - a.x));
      const vn = rvx * nx + rvy * ny;
      return vn < -RESTING_VELOCITY_THRESHOLD ? -restitution * vn : 0;
    })
  );

  for (let iter = 0; iter < IMPULSE_ITERATIONS; iter++) {
    for (let mi = 0; mi < manifolds.length; mi++) {
      const { a, b, normalX: nx, normalY: ny, friction, contacts } = manifolds[mi];
      const tx = -ny;
      const ty = nx;

      for (let ci = 0; ci < contacts.length; ci++) {
        const c = contacts[ci];
        const rax = c.x - a.x;
        const ray = c.y - a.y;
        const rbx = c.x - b.x;
        const rby = c.y - b.y;

        // 相対速度 B - A
        const vax = a.vx - a.omega * ray;
        const vay = a.vy + a.omega * rax;
        const vbx = b.vx - b.omega * rby;
        const vby = b.vy + b.omega * rbx;
        const rvx = vbx - vax;
        const rvy = vby - vay;

        // 法線インパルス
        const vn = rvx * nx + rvy * ny;
        const ran = rax * ny - ray * nx;
        const rbn = rbx * ny - rby * nx;
        const kNormal =
          a.invMass +
          b.invMass +
          ran * ran * a.invInertia +
          rbn * rbn * b.invInertia;
        if (kNormal <= 0) continue;

        const djn = (bounceVelocities[mi][ci] - vn) / kNormal;
        const prevJn = c.normalImpulse;
        c.normalImpulse = Math.max(0, prevJn + djn);
        const appliedJn = c.normalImpulse - prevJn;

        a.applyImpulse(-appliedJn * nx, -appliedJn * ny, rax, ray);
        b.applyImpulse(appliedJn * nx, appliedJn * ny, rbx, rby);

        // 再計算した相対速度で接線（摩擦）インパルス
        const vax2 = a.vx - a.omega * ray;
        const vay2 = a.vy + a.omega * rax;
        const vbx2 = b.vx - b.omega * rby;
        const vby2 = b.vy + b.omega * rbx;
        const rvx2 = vbx2 - vax2;
        const rvy2 = vby2 - vay2;

        const vt = rvx2 * tx + rvy2 * ty;
        const rat = rax * ty - ray * tx;
        const rbt = rbx * ty - rby * tx;
        const kTangent =
          a.invMass +
          b.invMass +
          rat * rat * a.invInertia +
          rbt * rbt * b.invInertia;
        if (kTangent <= 0) continue;

        const djt = -vt / kTangent;
        const maxFriction = friction * c.normalImpulse;
        const prevJt = c.tangentImpulse;
        c.tangentImpulse = Math.max(-maxFriction, Math.min(maxFriction, prevJt + djt));
        const appliedJt = c.tangentImpulse - prevJt;

        a.applyImpulse(-appliedJt * tx, -appliedJt * ty, rax, ray);
        b.applyImpulse(appliedJt * tx, appliedJt * ty, rbx, rby);
      }
    }
  }

  // 触れた点の位置は、めり込みを直す前の重心から測る
  if (record) manifolds.forEach(record);
  for (const m of manifolds) correctPenetration(m);
}

/** めり込みの位置補正 */
function correctPenetration({ a, b, normalX: nx, normalY: ny, contacts }: Manifold): void {
  const invMassSum = a.invMass + b.invMass;
  if (invMassSum <= 0) return;

  let maxPen = 0;
  for (const c of contacts) {
    if (c.penetration > maxPen) maxPen = c.penetration;
  }
  const corrMag =
    (Math.max(0, maxPen - POSITION_SLOP) / invMassSum) * POSITION_CORRECTION_PERCENT;
  if (corrMag <= 0) return;

  a.shiftPosition(-corrMag * a.invMass * nx, -corrMag * a.invMass * ny);
  b.shiftPosition(corrMag * b.invMass * nx, corrMag * b.invMass * ny);
}

function recordContacts(
  { a, b, normalX: nx, normalY: ny, contacts }: Manifold,
  owners: ReadonlyMap<Actor, Particle | RigidBody>,
  log: ContactRecord[]
): void {
  for (const c of contacts) {
    log.push({
      a: owners.get(a) ?? null,
      b: owners.get(b) ?? null,
      jx: c.normalImpulse * nx - c.tangentImpulse * ny,
      jy: c.normalImpulse * ny + c.tangentImpulse * nx,
      ax: c.x - a.x,
      ay: c.y - a.y,
      bx: c.x - b.x,
      by: c.y - b.y,
    });
  }
}

/**
 * 気体の粒子の衝突。1 組ずつ、エネルギーを失わない衝突として解く。
 * まとめて反復して解くと、混み合ったときに気体が少しずつ熱くなる。
 */
function bounceElastically(manifolds: Manifold[]): void {
  for (const m of manifolds) {
    const { a, b, normalX: nx, normalY: ny } = m;
    for (const c of m.contacts) {
      const [rax, ray, rbx, rby] = [c.x - a.x, c.y - a.y, c.x - b.x, c.y - b.y];
      const vn =
        (b.vx - b.omega * rby - a.vx + a.omega * ray) * nx +
        (b.vy + b.omega * rbx - a.vy - a.omega * rax) * ny;
      if (vn >= 0) continue;
      const ran = rax * ny - ray * nx;
      const rbn = rbx * ny - rby * nx;
      const j =
        (-2 * vn) /
        (a.invMass + b.invMass + ran * ran * a.invInertia + rbn * rbn * b.invInertia);
      a.applyImpulse(-j * nx, -j * ny, rax, ray);
      b.applyImpulse(j * nx, j * ny, rbx, rby);
    }
  }
  for (const m of manifolds) correctPenetration(m);
}

/** 剛体と、直線壁または曲線台との接触 */
function detectBodyVsSurface(
  actor: Actor,
  body: RigidBody,
  points: Vec2[],
  surface: { restitution: number; friction: number }
): Manifold[] {
  const manifolds: Manifold[] = [];
  for (const c of collideBodyWithPolyline(body, points)) {
    const contact: ContactPoint = {
      x: c.x,
      y: c.y,
      penetration: c.penetration,
      normalImpulse: 0,
      tangentImpulse: 0,
    };
    const sameFace = manifolds.find((m) => m.normalX * c.nx + m.normalY * c.ny > 0.99999);
    if (sameFace) {
      sameFace.contacts.push(contact);
      continue;
    }
    manifolds.push({
      a: STATIC_ACTOR,
      b: actor,
      normalX: c.nx,
      normalY: c.ny,
      restitution: Math.max(body.restitution, surface.restitution),
      friction: Math.sqrt(body.friction * surface.friction),
      contacts: [contact],
    });
  }
  return manifolds;
}

/**
 * 触れているかもしれない質点の組を、添字の順で返す。
 * 左端の順に並べ、横に重なる相手とだけ比べるので、総当たりより速い。
 */
function findNearbyParticles(particles: readonly Particle[]): [number, number][] {
  const spans = particles
    .map((p, index) => {
      const r = getParticlePhysicalRadius(p);
      return { index, y: p.y, r, left: p.x - r, right: p.x + r };
    })
    .sort((a, b) => a.left - b.left);
  const pairs: [number, number][] = [];
  for (let a = 0; a < spans.length; a++) {
    const sa = spans[a];
    for (let b = a + 1; b < spans.length && spans[b].left <= sa.right; b++) {
      const sb = spans[b];
      if (Math.abs(sa.y - sb.y) > sa.r + sb.r) continue;
      pairs.push(sa.index < sb.index ? [sa.index, sb.index] : [sb.index, sa.index]);
    }
  }
  // 解く順番で結果がわずかに変わるため、いつも同じ順にそろえる
  return pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

/**
 * ワールド内の質点・剛体間の衝突と、剛体と壁・曲線台の衝突を検出して解決する。
 * （質点と壁・曲線台の衝突は solver.ts で個別に処理する）
 * walls は剛体が当たる直線の壁で、気体の箱の壁も含む。
 * contactLog を渡すと、触れた所の力積を書き足す（動きは変わらない）。
 */
export function resolveAllCollisions(
  world: WorldState,
  walls: readonly SolidWall[],
  contactLog?: ContactRecord[]
): void {
  const { particles, bodies, curves, settings } = world;
  const particleActors = particles.map(makeParticleActor);
  const bodyActors = bodies.map(makeRigidBodyActor);
  const manifolds: Manifold[] = [];

  // 気体の粒子は、設定によらず、いつもエネルギーを失わずにぶつかる
  const isGas = particles.map((p) => p.gasBoxId !== undefined);
  const gasManifolds: Manifold[] = [];

  // 1. 質点 vs 質点
  if (settings.particleCollisionsEnabled || isGas.includes(true)) {
    for (const [i, j] of findNearbyParticles(particles)) {
      const isGasPair = isGas[i] || isGas[j];
      if (!isGasPair && !settings.particleCollisionsEnabled) continue;
      const pa = particleActors[i];
      const pb = particleActors[j];
      if (pa.invMass === 0 && pb.invMass === 0) continue;
      // 分子間力は反発する力も含むので、衝突としては扱わない
      if (isMolecularPair(world, particles[i], particles[j])) continue;
      const m = detectCircleVsCircle(
        pa,
        getParticlePhysicalRadius(particles[i]),
        pb,
        getParticlePhysicalRadius(particles[j]),
        settings.particleRestitution,
        settings.particleFriction
      );
      if (m) (isGasPair ? gasManifolds : manifolds).push(m);
    }
  }

  // 2. 質点 vs 剛体
  for (let i = 0; i < particles.length; i++) {
    const pa = particleActors[i];
    const pRadius = getParticlePhysicalRadius(particles[i]);
    for (let j = 0; j < bodies.length; j++) {
      const ba = bodyActors[j];
      if (pa.invMass === 0 && ba.invMass === 0) continue;
      const body = bodies[j];
      const restitution = Math.max(settings.particleRestitution, body.restitution);
      const friction = Math.sqrt(settings.particleFriction * body.friction);

      const m =
        body.shape.kind === 'circle'
          ? detectCircleVsCircle(pa, pRadius, ba, body.shape.radius, restitution, friction)
          : detectCircleVsPolygon(pa, pRadius, ba, body, restitution, friction);
      if (m) (isGas[i] ? gasManifolds : manifolds).push(m);
    }
  }

  // 3. 剛体 vs 剛体（かみ合う歯車と、衝突しない設定の回転軸でつないだ組は除く）
  const skippedPairs = new Set<string>();
  const skipPair = (a: string, b: string) => skippedPairs.add(`${a}|${b}`).add(`${b}|${a}`);
  for (const g of world.gears) skipPair(g.bodyAId, g.bodyBId);
  for (const h of world.hinges) if (h.noCollide && h.bodyBId) skipPair(h.bodyAId, h.bodyBId);

  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const ba = bodyActors[i];
      const bb = bodyActors[j];
      if (ba.invMass === 0 && bb.invMass === 0) continue;

      const bodyA = bodies[i];
      const bodyB = bodies[j];
      if (skippedPairs.size > 0 && skippedPairs.has(`${bodyA.id}|${bodyB.id}`)) continue;
      const restitution = Math.max(bodyA.restitution, bodyB.restitution);
      const friction = Math.sqrt(bodyA.friction * bodyB.friction);

      let m: Manifold | null = null;
      if (bodyA.shape.kind === 'circle' && bodyB.shape.kind === 'circle') {
        m = detectCircleVsCircle(
          ba,
          bodyA.shape.radius,
          bb,
          bodyB.shape.radius,
          restitution,
          friction
        );
      } else if (bodyA.shape.kind === 'circle') {
        m = detectCircleVsPolygon(
          ba,
          bodyA.shape.radius,
          bb,
          bodyB,
          restitution,
          friction
        );
      } else if (bodyB.shape.kind === 'circle') {
        const rev = detectCircleVsPolygon(
          bb,
          bodyB.shape.radius,
          ba,
          bodyA,
          restitution,
          friction
        );
        if (rev) {
          m = {
            a: ba,
            b: bb,
            normalX: -rev.normalX,
            normalY: -rev.normalY,
            restitution: rev.restitution,
            friction: rev.friction,
            contacts: rev.contacts,
          };
        }
      } else {
        m = detectPolygonVsPolygon(ba, bodyA, bb, bodyB, restitution, friction);
      }

      if (m) manifolds.push(m);
    }
  }

  // 4. 剛体 vs 直線壁・曲線台（レールは質点専用）
  for (let i = 0; i < bodies.length; i++) {
    if (bodyActors[i].invMass === 0) continue;
    for (const w of walls) {
      if (w.ignoredIds?.includes(bodies[i].id)) continue;
      const line = [
        { x: w.x1, y: w.y1 },
        { x: w.x2, y: w.y2 },
      ];
      manifolds.push(...detectBodyVsSurface(bodyActors[i], bodies[i], line, w));
    }
    for (const c of curves) {
      if (c.mode === 'rail') continue;
      manifolds.push(...detectBodyVsSurface(bodyActors[i], bodies[i], c.points, c));
    }
  }

  if (contactLog) {
    const owners = new Map<Actor, Particle | RigidBody>();
    particles.forEach((p, i) => owners.set(particleActors[i], p));
    bodies.forEach((b, i) => owners.set(bodyActors[i], b));
    solveManifolds(manifolds, (m) => recordContacts(m, owners, contactLog));
  } else {
    solveManifolds(manifolds);
  }
  bounceElastically(gasManifolds);

  for (const a of particleActors) a.syncBack();
  for (const a of bodyActors) a.syncBack();
}