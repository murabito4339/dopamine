import { getBoundingRadius, getWorldVertices } from './rigidBodyUtils';
import type { RigidBody, Vec2 } from './types';

/**
 * 剛体と折れ線（直線壁・曲線台）の接触判定。
 *
 * 折れ線には厚みがないので、剛体の重心がある側を「表」とみなして押し戻す。
 * 線分ごとに分離軸判定を行い、曲線の途中の継ぎ目に引っかからないよう、
 * 継ぎ目では曲線として有り得る向きの法線だけを採用する。
 */

export interface SurfaceContact {
  x: number;
  y: number;
  /** 折れ線から剛体へ向かう単位法線 */
  nx: number;
  ny: number;
  penetration: number;
}

interface Segment {
  a: Vec2;
  b: Vec2;
  length: number;
  /** 進行方向の単位ベクトル */
  tx: number;
  ty: number;
  /** 前後につながる線分（端なら null） */
  prev: Segment | null;
  next: Segment | null;
}

/** 線分の優先度: 多角形の辺の法線は、これ以上はっきり浅いときだけ採用する */
const FACE_BIAS = 1e-3;
/** 継ぎ目の法線が使えないとき、線分の法線で代用してよいめり込み差の上限 (m) */
const MAX_JOINT_FALLBACK = 0.05;
/** これより滑らかな継ぎ目では法線を補間する (cos 25°) */
const SMOOTH_JOINT_COS = 0.906;
/** 向きがこれより近い接触は同じ面とみなす (cos 25°) */
const SAME_FACE_COS = 0.906;

function buildSegments(points: Vec2[]): Segment[] {
  const segs: Segment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 1e-9) continue;
    const seg: Segment = {
      a,
      b,
      length,
      tx: (b.x - a.x) / length,
      ty: (b.y - a.y) / length,
      prev: segs[segs.length - 1] ?? null,
      next: null,
    };
    if (seg.prev) seg.prev.next = seg;
    segs.push(seg);
  }
  const first = segs[0];
  const last = segs[segs.length - 1];
  if (segs.length > 2 && Math.hypot(first.a.x - last.b.x, first.a.y - last.b.y) < 1e-6) {
    first.prev = last;
    last.next = first;
  }
  return segs;
}

function closestOnSegment(seg: Segment, x: number, y: number) {
  const along = (x - seg.a.x) * seg.tx + (y - seg.a.y) * seg.ty;
  const s = Math.max(0, Math.min(seg.length, along));
  const qx = seg.a.x + seg.tx * s;
  const qy = seg.a.y + seg.ty * s;
  return { s, qx, qy, dist: Math.hypot(x - qx, y - qy) };
}

/** 線分上の位置 s での法線。滑らかな曲線では隣の線分と補間する */
function smoothNormal(seg: Segment, s: number, side: number): Vec2 {
  const u = s / seg.length;
  const neighbor = u < 0.5 ? seg.prev : seg.next;
  let tx = seg.tx;
  let ty = seg.ty;
  if (neighbor && neighbor.tx * tx + neighbor.ty * ty > SMOOTH_JOINT_COS) {
    const w = Math.abs(u - 0.5);
    tx = tx * (1 - w) + neighbor.tx * w;
    ty = ty * (1 - w) + neighbor.ty * w;
    const len = Math.hypot(tx, ty);
    tx /= len;
    ty /= len;
  }
  return { x: -ty * side, y: tx * side };
}

/** 重心が折れ線の左側 (+1) と右側 (-1) のどちらにあるか */
function findSide(segs: Segment[], x: number, y: number): 1 | -1 {
  let best = segs[0];
  let hit = closestOnSegment(best, x, y);
  for (const seg of segs) {
    const h = closestOnSegment(seg, x, y);
    if (h.dist < hit.dist) {
      hit = h;
      best = seg;
    }
  }
  // 継ぎ目が最近点のときは、両側の線分の法線の和で判定する
  let nx = -best.ty;
  let ny = best.tx;
  const joined =
    hit.s <= 1e-9 ? best.prev : hit.s >= best.length - 1e-9 ? best.next : null;
  if (joined) {
    nx -= joined.ty;
    ny += joined.tx;
  }
  return (x - hit.qx) * nx + (y - hit.qy) * ny >= 0 ? 1 : -1;
}

function collideCircle(
  segs: Segment[],
  x: number,
  y: number,
  radius: number,
  side: number
): SurfaceContact[] {
  const contacts: SurfaceContact[] = [];
  for (const seg of segs) {
    const { s, qx, qy, dist } = closestOnSegment(seg, x, y);
    if (dist >= radius) continue;

    const smooth = smoothNormal(seg, s, side);
    let nx = smooth.x;
    let ny = smooth.y;
    if (dist > 1e-9) {
      const gx = (x - qx) / dist;
      const gy = (y - qy) / dist;
      // 角や端点では、最近点から中心へ向かう向きをそのまま使う
      if (gx * nx + gy * ny < SMOOTH_JOINT_COS) {
        nx = gx;
        ny = gy;
      }
    }
    contacts.push({
      x: x - nx * radius,
      y: y - ny * radius,
      nx,
      ny,
      penetration: radius - dist,
    });
  }
  return contacts;
}

/** 継ぎ目の頂点で、法線 (nx, ny) が前後の線分の法線の間に収まっているか */
function isNormalInJoint(before: Segment, after: Segment, side: number, nx: number, ny: number) {
  const turn = before.tx * after.ty - before.ty * after.tx;
  // 剛体のいる側へ出っ張った継ぎ目だけが、頂点で接触できる
  if (turn * side >= 0) return false;
  const sign = Math.sign(turn);
  const n1x = -before.ty * side;
  const n1y = before.tx * side;
  const n2x = -after.ty * side;
  const n2y = after.tx * side;
  const eps = 0.02;
  return (
    (n1x * ny - n1y * nx) * sign >= -eps &&
    (nx * n2y - ny * n2x) * sign >= -eps &&
    nx * (n1x + n2x) + ny * (n1y + n2y) > 0
  );
}

/** p→q のうち、(dx, dy) 方向の座標が [min, max] に入る部分。無ければ null */
function clipToRange(
  p: Vec2,
  q: Vec2,
  dx: number,
  dy: number,
  min: number,
  max: number
): [Vec2, Vec2] | null {
  const dp = p.x * dx + p.y * dy;
  const dq = q.x * dx + q.y * dy;
  if (Math.abs(dq - dp) < 1e-12) return dp >= min && dp <= max ? [p, q] : null;
  let t0 = (min - dp) / (dq - dp);
  let t1 = (max - dp) / (dq - dp);
  if (t0 > t1) [t0, t1] = [t1, t0];
  t0 = Math.max(0, t0);
  t1 = Math.min(1, t1);
  if (t0 > t1) return null;
  const at = (t: number): Vec2 => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  return [at(t0), at(t1)];
}

function collidePolygon(segs: Segment[], verts: Vec2[], side: number): SurfaceContact[] {
  const contacts: SurfaceContact[] = [];
  const count = verts.length;
  const normals = verts.map((v, i) => {
    const w = verts[(i + 1) % count];
    const len = Math.hypot(w.x - v.x, w.y - v.y);
    return { x: (w.y - v.y) / len, y: -(w.x - v.x) / len };
  });

  for (const seg of segs) {
    const nx = -seg.ty * side;
    const ny = seg.tx * side;

    // 分離軸 1: 線分の法線
    let segSep = Infinity;
    for (const v of verts) {
      segSep = Math.min(segSep, (v.x - seg.a.x) * nx + (v.y - seg.a.y) * ny);
    }
    if (segSep > 0) continue;

    // 分離軸 2: 多角形の各辺の法線
    let faceSep = -Infinity;
    let face = 0;
    let deepestIsA = true;
    for (let i = 0; i < count; i++) {
      const m = normals[i];
      const da = (seg.a.x - verts[i].x) * m.x + (seg.a.y - verts[i].y) * m.y;
      const db = (seg.b.x - verts[i].x) * m.x + (seg.b.y - verts[i].y) * m.y;
      const sep = Math.min(da, db);
      if (sep > faceSep) {
        faceSep = sep;
        face = i;
        deepestIsA = da <= db;
      }
    }
    if (faceSep > 0) continue;

    if (faceSep > segSep + FACE_BIAS) {
      const m = normals[face];
      const before = deepestIsA ? seg.prev : seg;
      const after = deepestIsA ? seg : seg.next;
      if (!before || !after || isNormalInJoint(before, after, side, -m.x, -m.y)) {
        // 折れ線の端または出っ張った頂点が、多角形の辺に当たっている
        const v = verts[face];
        const w = verts[(face + 1) % count];
        const ex = -m.y;
        const ey = m.x;
        const clipped = clipToRange(
          seg.a,
          seg.b,
          ex,
          ey,
          v.x * ex + v.y * ey,
          w.x * ex + w.y * ey
        );
        for (const pt of clipped ?? []) {
          const sep = (pt.x - v.x) * m.x + (pt.y - v.y) * m.y;
          if (sep <= 0) {
            contacts.push({ x: pt.x, y: pt.y, nx: -m.x, ny: -m.y, penetration: -sep });
          }
        }
        continue;
      }
      if (segSep < faceSep - MAX_JOINT_FALLBACK) continue;
    }

    // 多角形の角または辺が、線分に当たっている
    let incident = 0;
    let minDot = Infinity;
    for (let i = 0; i < count; i++) {
      const dot = normals[i].x * nx + normals[i].y * ny;
      if (dot < minDot) {
        minDot = dot;
        incident = i;
      }
    }
    const start = seg.a.x * seg.tx + seg.a.y * seg.ty;
    const clipped = clipToRange(
      verts[incident],
      verts[(incident + 1) % count],
      seg.tx,
      seg.ty,
      start,
      start + seg.length
    );
    for (const pt of clipped ?? []) {
      const sep = (pt.x - seg.a.x) * nx + (pt.y - seg.a.y) * ny;
      if (sep > 0) continue;
      const s = Math.max(0, Math.min(seg.length, pt.x * seg.tx + pt.y * seg.ty - start));
      const n = smoothNormal(seg, s, side);
      contacts.push({ x: pt.x, y: pt.y, nx: n.x, ny: n.y, penetration: -sep });
    }
  }
  return contacts;
}

/**
 * 細かい線分ごとの接触を、面ごとに「最も深い点」と「そこから最も遠い点」に絞る。
 * 同じ面の接触が多数残ると、めり込みの補正が重複して剛体が跳ね上がる。
 */
function reduceContacts(contacts: SurfaceContact[], maxPerFace: number): SurfaceContact[] {
  const sorted = [...contacts].sort((p, q) => q.penetration - p.penetration);
  const faces: SurfaceContact[][] = [];
  for (const c of sorted) {
    const face = faces.find(([d]) => d.nx * c.nx + d.ny * c.ny > SAME_FACE_COS);
    if (face) face.push(c);
    else faces.push([c]);
  }
  return faces.flatMap((face) => {
    const deepest = face[0];
    if (maxPerFace === 1) return [deepest];
    let far: SurfaceContact | null = null;
    let maxDist = 1e-3;
    for (const c of face) {
      const d = Math.hypot(c.x - deepest.x, c.y - deepest.y);
      if (d > maxDist) {
        maxDist = d;
        far = c;
      }
    }
    return far ? [deepest, far] : [deepest];
  });
}

export function collideBodyWithPolyline(body: RigidBody, points: Vec2[]): SurfaceContact[] {
  if (points.length < 2) return [];

  // 広域判定: 剛体の外接円に触れない折れ線は調べない
  const reach = getBoundingRadius(body.shape);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  if (
    body.x + reach < minX ||
    body.x - reach > maxX ||
    body.y + reach < minY ||
    body.y - reach > maxY
  ) {
    return [];
  }

  const segs = buildSegments(points);
  const near = segs.filter((seg) => closestOnSegment(seg, body.x, body.y).dist < reach);
  if (near.length === 0) return [];

  const side = findSide(near, body.x, body.y);
  return body.shape.kind === 'circle'
    ? reduceContacts(collideCircle(near, body.x, body.y, body.shape.radius, side), 1)
    : reduceContacts(collidePolygon(near, getWorldVertices(body), side), 2);
}
