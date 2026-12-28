import { getParticlePhysicalRadius } from '../engine/collision';
import { getWorldVertices } from '../engine/rigidBodyUtils';
import { getEffectiveThrusterForce } from '../engine/forces';
import { EntityIndex } from '../engine/links';
import type { CurveMode, Particle, RigidBody, TrailPoint, Vec2, WorldState } from '../engine/types';

export interface Camera {
  x: number;
  y: number;
  pixelsPerMeter: number;
  /** ワールドを原点まわりに回して描く角度 (rad)。回転系を慣性系から見るときに使う */
  rotation?: number;
}

export const CHARGE_COLORS = { positive: '#f87171', negative: '#60a5fa' };

/** 「慣性系から見る」が有効な回転系では、座標系の回転角だけ視点を回す */
export function getViewRotation(world: WorldState): number {
  const { frame } = world.settings;
  return frame.kind === 'rotating' && frame.viewFromInertial ? (world.frameAngle ?? 0) : 0;
}

function rotate(x: number, y: number, angle: number): Vec2 {
  if (angle === 0) return { x, y };
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

export interface RenderOptions {
  showGrid: boolean;
  showTrails: boolean;
  showVectors: boolean;
  showLabels: boolean;
  showFields: boolean;
  selectedParticleId: string | null;
  selectedBodyId: string | null;
  selectedWallId: string | null;
  selectedCurveId: string | null;
  selectedPulleyId?: string | null;
  selectedTorsionId?: string | null;
  selectedHingeId?: string | null;
  selectedThrusterId?: string | null;
  hoveredParticleId: string | null;
  hoveredBodyId: string | null;
  connectStartId: string | null;
  previewStartWorld: Vec2 | null;
  previewEndWorld: Vec2 | null;
  previewCurvePoints: Vec2[];
  previewCurveMode?: CurveMode;
  previewChainPoints?: Vec2[];
  previewType:
    | 'spring'
    | 'rod'
    | 'rope'
    | 'wall'
    | 'curve'
    | 'pulley'
    | 'torsion'
    | 'hinge'
    | 'thruster'
    | null;
}

export function worldToScreen(
  wx: number,
  wy: number,
  cam: Camera,
  width: number,
  height: number
): Vec2 {
  const v = rotate(wx, wy, cam.rotation ?? 0);
  return {
    x: width / 2 + (v.x - cam.x) * cam.pixelsPerMeter,
    y: height / 2 - (v.y - cam.y) * cam.pixelsPerMeter,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: Camera,
  width: number,
  height: number
): Vec2 {
  return rotate(
    cam.x + (sx - width / 2) / cam.pixelsPerMeter,
    cam.y - (sy - height / 2) / cam.pixelsPerMeter,
    -(cam.rotation ?? 0)
  );
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  worldCam: Camera,
  width: number,
  height: number
): void {
  // 格子は画面に固定した座標系（視点が慣性系なら慣性系）のもの
  const cam = { ...worldCam, rotation: 0 };
  const stepMeters = cam.pixelsPerMeter >= 180 ? 0.5 : cam.pixelsPerMeter >= 65 ? 1 : 2;
  const topLeft = screenToWorld(0, 0, cam, width, height);
  const bottomRight = screenToWorld(width, height, cam, width, height);

  const minX = Math.floor(topLeft.x / stepMeters) * stepMeters;
  const maxX = Math.ceil(bottomRight.x / stepMeters) * stepMeters;
  const minY = Math.floor(bottomRight.y / stepMeters) * stepMeters;
  const maxY = Math.ceil(topLeft.y / stepMeters) * stepMeters;

  ctx.lineWidth = 1;
  for (let x = minX; x <= maxX + 1e-6; x += stepMeters) {
    const s = worldToScreen(x, 0, cam, width, height);
    const isOrigin = Math.abs(x) < 1e-6;
    ctx.strokeStyle = isOrigin ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x, height);
    ctx.stroke();
  }

  for (let y = minY; y <= maxY + 1e-6; y += stepMeters) {
    const s = worldToScreen(0, y, cam, width, height);
    const isOrigin = Math.abs(y) < 1e-6;
    ctx.strokeStyle = isOrigin ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(0, s.y);
    ctx.lineTo(width, s.y);
    ctx.stroke();
  }
}

function drawTrail(
  ctx: CanvasRenderingContext2D,
  trail: TrailPoint[],
  color: string,
  cam: Camera,
  width: number,
  height: number
): void {
  if (trail.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 慣性系から見るときは、各点を記録した時点の回転角で戻す
  const isRotated = (cam.rotation ?? 0) !== 0;
  const toScreen = (pt: TrailPoint) =>
    worldToScreen(pt.x, pt.y, isRotated ? { ...cam, rotation: pt.a ?? 0 } : cam, width, height);

  const n = trail.length;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const p0 = toScreen(trail[i - 1]);
    const p1 = toScreen(trail[i]);

    ctx.strokeStyle = color;
    ctx.globalAlpha = t * 0.55;
    ctx.lineWidth = 1.2 + t * 2.2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpringLine(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number
): void {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const lead = Math.min(12, dist * 0.15);
  const coils = 10;
  const amp = 6;
  const bodyLen = dist - 2 * lead;

  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + ux * lead, ay + uy * lead);

  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const sign = i % 2 === 1 ? 1 : -1;
    const px = ax + ux * (lead + bodyLen * t) + nx * amp * sign;
    const py = ay + uy * (lead + bodyLen * t) + ny * amp * sign;
    ctx.lineTo(px, py);
  }

  ctx.lineTo(bx - ux * lead, by - uy * lead);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.restore();
}

function drawSaggingRope(
  ctx: CanvasRenderingContext2D,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  worldDist: number,
  maxLength: number,
  pixelsPerMeter: number,
  color: string,
  highlight: boolean
): void {
  const slack = Math.max(0, maxLength - worldDist);
  ctx.save();
  ctx.strokeStyle = highlight ? '#ffffff' : color;
  ctx.lineWidth = highlight ? 3.2 : 2.2;
  ctx.beginPath();
  ctx.moveTo(sx1, sy1);

  if (slack > 0.01) {
    const midX = (sx1 + sx2) / 2;
    const sagPx = Math.min(120, slack * pixelsPerMeter * 0.65);
    const midY = (sy1 + sy2) / 2 + sagPx;
    ctx.quadraticCurveTo(midX, midY, sx2, sy2);
  } else {
    ctx.lineTo(sx2, sy2);
  }
  ctx.stroke();
  ctx.restore();
}

/** 剛体の電荷を示す丸い印 */
function drawChargeBadge(ctx: CanvasRenderingContext2D, x: number, y: number, charge: number): void {
  ctx.fillStyle = charge > 0 ? CHARGE_COLORS.positive : CHARGE_COLORS.negative;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  drawChargeSign(ctx, x, y, 7, charge);
}

/** 半径 r の円の中に + または − を描く */
function drawChargeSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  charge: number
): void {
  const arm = r * 0.55;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.6, r * 0.2);
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  if (charge > 0) {
    ctx.moveTo(x, y - arm);
    ctx.lineTo(x, y + arm);
  }
  ctx.stroke();
}

const FIELD_SPACING_PX = 92;

/** 一様な電場（矢印）・磁場（⊙⊗）・回転軸と、その値の一覧 */
function drawFields(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cam: Camera,
  width: number,
  height: number
): void {
  const { electricFieldX, electricFieldY, magneticField, frame } = world.settings;
  const strength = Math.hypot(electricFieldX, electricFieldY);
  const legend: { text: string; color: string }[] = [];

  ctx.save();
  if (strength > 0) {
    const e = rotate(electricFieldX, electricFieldY, cam.rotation ?? 0);
    const len = Math.min(44, 16 + strength * 3.5);
    const ux = (e.x / strength) * len;
    const uy = (-e.y / strength) * len;
    ctx.globalAlpha = 0.32;
    for (let x = FIELD_SPACING_PX / 2; x < width; x += FIELD_SPACING_PX) {
      for (let y = FIELD_SPACING_PX / 2; y < height; y += FIELD_SPACING_PX) {
        drawArrow(ctx, x - ux / 2, y - uy / 2, x + ux / 2, y + uy / 2, '#fbbf24', 1.4);
      }
    }
    legend.push({ text: `電場 E = ${strength.toFixed(1)} V/m`, color: '#fbbf24' });
  }

  if (magneticField !== 0) {
    ctx.globalAlpha = Math.min(0.6, 0.25 + Math.abs(magneticField) * 0.06);
    ctx.strokeStyle = '#c084fc';
    ctx.fillStyle = '#c084fc';
    ctx.lineWidth = 1.3;
    for (let x = 0; x < width + FIELD_SPACING_PX; x += FIELD_SPACING_PX) {
      for (let y = 0; y < height + FIELD_SPACING_PX; y += FIELD_SPACING_PX) {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        if (magneticField > 0) {
          ctx.arc(x, y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.moveTo(x - 4, y - 4);
          ctx.lineTo(x + 4, y + 4);
          ctx.moveTo(x + 4, y - 4);
          ctx.lineTo(x - 4, y + 4);
          ctx.stroke();
        }
      }
    }
    legend.push({
      text: `磁場 B = ${Math.abs(magneticField).toFixed(1)} T ${magneticField > 0 ? '⊙ 手前向き' : '⊗ 奥向き'}`,
      color: '#c084fc',
    });
  }

  if (frame.kind === 'rotating') {
    const o = worldToScreen(0, 0, cam, width, height);
    const ccw = frame.omega >= 0;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#34d399';
    ctx.fillStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // 画面上で上向きの弧。先端の矢印で回転の向きを示す
    ctx.beginPath();
    ctx.arc(o.x, o.y, 15, -Math.PI * 0.9, -Math.PI * 0.1);
    ctx.stroke();
    const tip = ccw ? -Math.PI * 0.9 : -Math.PI * 0.1;
    const tx = o.x + 15 * Math.cos(tip);
    const ty = o.y + 15 * Math.sin(tip);
    ctx.beginPath();
    ctx.moveTo(tx, ty + 6);
    ctx.lineTo(tx - 4.5, ty - 2);
    ctx.lineTo(tx + 4.5, ty - 2);
    ctx.closePath();
    ctx.fill();
    legend.push({
      text: `回転系 Ω = ${frame.omega.toFixed(2)} rad/s${frame.viewFromInertial ? '（慣性系から見た姿）' : ''}`,
      color: '#34d399',
    });
  } else if (frame.kind === 'accelerating') {
    legend.push({
      text: `加速系 A = (${frame.accelX.toFixed(1)}, ${frame.accelY.toFixed(1)}) m/s²`,
      color: '#34d399',
    });
  }

  ctx.globalAlpha = 1;
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  legend.forEach(({ text, color }, i) => {
    const y = 20 + i * 20;
    ctx.fillStyle = 'rgba(8, 9, 13, 0.8)';
    ctx.fillRect(8, y - 9, ctx.measureText(text).width + 12, 18);
    ctx.fillStyle = color;
    ctx.fillText(text, 14, y);
  });
  ctx.restore();
}

function drawRigidBody(
  ctx: CanvasRenderingContext2D,
  body: RigidBody,
  cam: Camera,
  width: number,
  height: number,
  isSelected: boolean,
  isHovered: boolean,
  showLabels: boolean
): void {
  const center = worldToScreen(body.x, body.y, cam, width, height);

  ctx.save();
  if (body.motionType === 'kinematic') {
    ctx.setLineDash([6, 4]);
  }

  ctx.fillStyle = body.color;
  ctx.strokeStyle = isSelected ? '#ffffff' : isHovered ? '#bae6fd' : body.color;
  ctx.lineWidth = isSelected ? 2.8 : isHovered ? 2.2 : 1.8;

  if (body.shape.kind === 'circle') {
    const rPx = body.shape.radius * cam.pixelsPerMeter;
    ctx.beginPath();
    ctx.arc(center.x, center.y, rPx, 0, Math.PI * 2);
    ctx.globalAlpha = body.motionType === 'static' ? 0.25 : 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();

    const rimAngle = body.angle + (cam.rotation ?? 0);
    const rimX = center.x + Math.cos(rimAngle) * rPx;
    const rimY = center.y - Math.sin(rimAngle) * rPx;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(rimX, rimY);
    ctx.stroke();
  } else {
    const verts = getWorldVertices(body);
    if (verts.length >= 3) {
      ctx.beginPath();
      verts.forEach((v, idx) => {
        const sv = worldToScreen(v.x, v.y, cam, width, height);
        if (idx === 0) ctx.moveTo(sv.x, sv.y);
        else ctx.lineTo(sv.x, sv.y);
      });
      ctx.closePath();
      ctx.globalAlpha = body.motionType === 'static' ? 0.24 : 0.26;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    }
  }

  ctx.setLineDash([]);

  if (body.motionType === 'kinematic') {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(center.x, center.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (showLabels) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`B${body.label}`, center.x, center.y - 10);
  }

  if (body.charge) drawChargeBadge(ctx, center.x, center.y + 7, body.charge);

  ctx.restore();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 2
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const angle = Math.atan2(dy, dx);
  const head = Math.min(10, len * 0.45);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cam: Camera,
  width: number,
  height: number,
  options: RenderOptions
): void {
  ctx.fillStyle = '#08090d';
  ctx.fillRect(0, 0, width, height);

  if (options.showGrid) {
    drawGrid(ctx, cam, width, height);
  }

  if (options.showFields) {
    drawFields(ctx, world, cam, width, height);
  }

  /** 画面上の速度の向き。慣性系から見るときは v + Ω×r を使う */
  const viewRotation = cam.rotation ?? 0;
  const { frame } = world.settings;
  const viewOmega = frame.kind === 'rotating' && frame.viewFromInertial ? frame.omega : 0;
  const toViewVelocity = (e: { x: number; y: number; vx: number; vy: number }) =>
    rotate(e.vx - viewOmega * e.y, e.vy + viewOmega * e.x, viewRotation);

  const particleMap = new Map<string, Particle>();
  for (const p of world.particles) particleMap.set(p.id, p);

  const bodyMap = new Map<string, RigidBody>();
  for (const b of world.bodies) bodyMap.set(b.id, b);

  const entities = new EntityIndex(world);

  // 1. 軌跡（加算合成グロー）
  if (options.showTrails) {
    for (const p of world.particles) {
      drawTrail(ctx, p.trail, p.color, cam, width, height);
    }
    for (const b of world.bodies) {
      drawTrail(ctx, b.trail, b.color, cam, width, height);
    }
  }

  // 2. 直線壁
  for (const w of world.walls) {
    const s1 = worldToScreen(w.x1, w.y1, cam, width, height);
    const s2 = worldToScreen(w.x2, w.y2, cam, width, height);
    const selected = w.id === options.selectedWallId;
    ctx.save();
    ctx.strokeStyle = selected ? '#ffffff' : w.color;
    ctx.lineWidth = selected ? 5 : 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();
    ctx.restore();
  }

  // 3. 曲線台（ramp） & レール拘束（rail）
  for (const c of world.curves) {
    if (c.points.length < 2) continue;
    const selected = c.id === options.selectedCurveId;
    const strokeColor = selected ? '#ffffff' : c.color;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const buildPath = () => {
      ctx.beginPath();
      c.points.forEach((pt, idx) => {
        const s = worldToScreen(pt.x, pt.y, cam, width, height);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
    };

    if (c.mode === 'rail') {
      // レール外枠ガイド（両側拘束を視覚化）
      ctx.strokeStyle = strokeColor;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = selected ? 12 : 10;
      buildPath();
      ctx.stroke();

      // レール芯線
      ctx.globalAlpha = 1;
      ctx.lineWidth = selected ? 3.5 : 2.2;
      buildPath();
      ctx.stroke();

      // 両端エンドキャップ
      const first = worldToScreen(c.points[0].x, c.points[0].y, cam, width, height);
      const last = worldToScreen(
        c.points[c.points.length - 1].x,
        c.points[c.points.length - 1].y,
        cam,
        width,
        height
      );
      ctx.fillStyle = strokeColor;
      for (const endPt of [first, last]) {
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = selected ? 4.5 : 3;
      buildPath();
      ctx.stroke();
    }

    ctx.restore();
  }

  // 4. 剛体
  for (const b of world.bodies) {
    drawRigidBody(
      ctx,
      b,
      cam,
      width,
      height,
      b.id === options.selectedBodyId,
      b.id === options.hoveredBodyId,
      options.showLabels
    );
  }

  // 5. バネ
  for (const s of world.springs) {
    const a = entities.anchor(s.aId, s.aLocal);
    const b = entities.anchor(s.bId, s.bLocal);
    if (!a || !b) continue;
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    drawSpringLine(ctx, sa.x, sa.y, sb.x, sb.y);
  }

  // 6. 剛体棒
  for (const r of world.rods) {
    const a = entities.anchor(r.aId, r.aLocal);
    const b = entities.anchor(r.bId, r.bLocal);
    if (!a || !b) continue;
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y);
    ctx.lineTo(sb.x, sb.y);
    ctx.stroke();
    ctx.restore();
  }

  // 7. 紐
  for (const rp of world.ropes) {
    const a = entities.anchor(rp.aId, rp.aLocal);
    const b = entities.anchor(rp.bId, rp.bLocal);
    if (!a || !b) continue;
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    drawSaggingRope(ctx, sa.x, sa.y, sb.x, sb.y, dist, rp.length, cam.pixelsPerMeter, '#fbbf24', false);
  }

  // 8. 滑車
  for (const pl of world.pulleys) {
    const p = entities.anchor(pl.pulleyId, pl.pulleyLocal);
    const a = entities.anchor(pl.aId, pl.aLocal);
    const b = entities.anchor(pl.bId, pl.bLocal);
    if (!p || !a || !b) continue;
    const sp = worldToScreen(p.x, p.y, cam, width, height);
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    const selected = pl.id === options.selectedPulleyId;

    const dA = Math.hypot(a.x - p.x, a.y - p.y);
    const dB = Math.hypot(b.x - p.x, b.y - p.y);
    const isTaut = dA + dB >= pl.length - 0.015;
    const ropeColor = isTaut ? '#fde047' : '#d97706';

    ctx.save();
    ctx.strokeStyle = selected ? '#ffffff' : ropeColor;
    ctx.lineWidth = selected ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y);
    ctx.lineTo(sp.x, sp.y);
    ctx.lineTo(sb.x, sb.y);
    ctx.stroke();

    ctx.strokeStyle = selected ? '#ffffff' : '#f59e0b';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 8.5. 剛体側の接続点
  for (const link of [...world.springs, ...world.rods, ...world.ropes, ...world.pulleys]) {
    for (const [id, local] of [
      [link.aId, link.aLocal],
      [link.bId, link.bLocal],
    ] as const) {
      const anchor = local ? entities.anchor(id, local) : null;
      if (!anchor) continue;
      const sp = worldToScreen(anchor.x, anchor.y, cam, width, height);
      ctx.save();
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 9. ねじりばね（3質点）
  for (const ts of world.torsionSprings) {
    const a = particleMap.get(ts.aId);
    const c = particleMap.get(ts.centerId);
    const b = particleMap.get(ts.bId);
    if (!a || !c || !b) continue;
    const sc = worldToScreen(c.x, c.y, cam, width, height);
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    const selected = ts.id === options.selectedTorsionId;

    const angA = Math.atan2(sa.y - sc.y, sa.x - sc.x);
    const angB = Math.atan2(sb.y - sc.y, sb.x - sc.x);
    let diff = angB - angA;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;

    ctx.save();
    ctx.strokeStyle = selected ? '#ffffff' : '#a78bfa';
    ctx.fillStyle = 'rgba(167, 139, 250, 0.16)';
    ctx.lineWidth = selected ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(sc.x, sc.y);
    ctx.arc(sc.x, sc.y, 24, angA, angA + diff, diff < 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sc.x, sc.y, 24, angA, angA + diff, diff < 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, 17, angA, angA + diff, diff < 0);
    ctx.stroke();
    ctx.restore();
  }

  // 10. 回転ジョイント＋モーター
  for (const h of world.hinges) {
    const bA = bodyMap.get(h.bodyAId);
    if (!bA) continue;
    const cosA = Math.cos(bA.angle);
    const sinA = Math.sin(bA.angle);
    const wx = bA.x + h.localAnchorA.x * cosA - h.localAnchorA.y * sinA;
    const wy = bA.y + h.localAnchorA.x * sinA + h.localAnchorA.y * cosA;
    const sp = worldToScreen(wx, wy, cam, width, height);
    const selected = h.id === options.selectedHingeId;

    ctx.save();
    if (h.springEnabled) {
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.05) {
        const ang = t * Math.PI * 3.5;
        const r = 8 + t * 9;
        const px = sp.x + Math.cos(ang) * r;
        const py = sp.y + Math.sin(ang) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    if (h.motorEnabled) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 14, -Math.PI * 0.75, Math.PI * 0.55);
      ctx.stroke();
    }

    ctx.fillStyle = selected ? '#ffffff' : h.motorEnabled ? '#38bdf8' : '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, selected ? 7.5 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 11. スラスター（ノズル＆噴射炎）
  for (const th of world.thrusters) {
    let wx = 0;
    let wy = 0;
    let worldDirAngle = th.localAngle + viewRotation;

    if (th.targetKind === 'particle') {
      const p = particleMap.get(th.targetId);
      if (!p) continue;
      wx = p.x;
      wy = p.y;
    } else {
      const b = bodyMap.get(th.targetId);
      if (!b) continue;
      const cosA = Math.cos(b.angle);
      const sinA = Math.sin(b.angle);
      wx = b.x + th.localOffset.x * cosA - th.localOffset.y * sinA;
      wy = b.y + th.localOffset.x * sinA + th.localOffset.y * cosA;
      worldDirAngle = b.angle + th.localAngle + viewRotation;
    }

    const sp = worldToScreen(wx, wy, cam, width, height);
    const fMag = getEffectiveThrusterForce(th, world.time);
    const selected = th.id === options.selectedThrusterId;

    const thrustScrX = Math.cos(worldDirAngle);
    const thrustScrY = -Math.sin(worldDirAngle);
    const exhaustScrX = -thrustScrX;
    const exhaustScrY = -thrustScrY;

    ctx.save();
    if (Math.abs(fMag) > 0.05) {
      const sign = fMag >= 0 ? 1 : -1;
      const flameLen = Math.min(58, 12 + Math.abs(fMag) * 1.4);
      const fx = sp.x + exhaustScrX * sign * flameLen;
      const fy = sp.y + exhaustScrY * sign * flameLen;
      const perpX = -exhaustScrY;
      const perpY = exhaustScrX;

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = th.mode === 'manual' ? 'rgba(56, 189, 248, 0.78)' : 'rgba(251, 146, 60, 0.8)';
      ctx.beginPath();
      ctx.moveTo(sp.x + perpX * 6, sp.y + perpY * 6);
      ctx.lineTo(fx, fy);
      ctx.lineTo(sp.x - perpX * 6, sp.y - perpY * 6);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.translate(sp.x, sp.y);
    ctx.rotate(-worldDirAngle);
    ctx.fillStyle = selected ? '#ffffff' : '#fb923c';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5.5);
    ctx.lineTo(-6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 12. 質点描画
  for (const p of world.particles) {
    const sp = worldToScreen(p.x, p.y, cam, width, height);
    const drawRadius = Math.max(
      p.radius,
      getParticlePhysicalRadius(p) * cam.pixelsPerMeter
    );
    const isSelected = p.id === options.selectedParticleId;
    const isHovered = p.id === options.hoveredParticleId;
    const isConnectStart = p.id === options.connectStartId;

    ctx.save();
    if (!p.isFixed) {
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, drawRadius * 2.1);
      grad.addColorStop(0, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, drawRadius * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (p.isFixed) {
      ctx.rect(sp.x - drawRadius, sp.y - drawRadius, drawRadius * 2, drawRadius * 2);
    } else {
      ctx.arc(sp.x, sp.y, drawRadius, 0, Math.PI * 2);
    }
    ctx.fill();
    if (p.charge) drawChargeSign(ctx, sp.x, sp.y, drawRadius, p.charge);

    if (isSelected || isHovered || isConnectStart) {
      ctx.strokeStyle = isConnectStart ? '#fbbf24' : '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, drawRadius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (options.showVectors && !p.isFixed) {
      const vScale = 0.25 * cam.pixelsPerMeter;
      const v = toViewVelocity(p);
      drawArrow(ctx, sp.x, sp.y, sp.x + v.x * vScale, sp.y - v.y * vScale, '#34d399', 1.8);
    }

    if (options.showLabels) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`P${p.label}`, sp.x + drawRadius + 4, sp.y - 4);
    }
    ctx.restore();
  }

  // 13. 速度ベクトル（剛体）
  if (options.showVectors) {
    for (const b of world.bodies) {
      if (b.motionType === 'static') continue;
      const sb = worldToScreen(b.x, b.y, cam, width, height);
      const vScale = 0.25 * cam.pixelsPerMeter;
      const v = toViewVelocity(b);
      drawArrow(ctx, sb.x, sb.y, sb.x + v.x * vScale, sb.y - v.y * vScale, '#34d399', 2);
    }
  }

  // 14. プレビュー線・有名曲線ゴーストプレビュー
  if (options.previewType) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;

    if (
      (options.previewType === 'spring' ||
        options.previewType === 'rod' ||
        options.previewType === 'rope') &&
      options.previewStartWorld &&
      options.previewEndWorld
    ) {
      const { previewStartWorld: from, previewEndWorld: to } = options;
      const s1 = worldToScreen(from.x, from.y, cam, width, height);
      const s2 = worldToScreen(to.x, to.y, cam, width, height);
      ctx.strokeStyle =
        options.previewType === 'spring'
          ? '#38bdf8'
          : options.previewType === 'rope'
          ? '#fbbf24'
          : '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
    } else if (
      (options.previewType === 'wall' || options.previewType === 'hinge') &&
      options.previewStartWorld &&
      options.previewEndWorld
    ) {
      const s1 = worldToScreen(
        options.previewStartWorld.x,
        options.previewStartWorld.y,
        cam,
        width,
        height
      );
      const s2 = worldToScreen(
        options.previewEndWorld.x,
        options.previewEndWorld.y,
        cam,
        width,
        height
      );
      ctx.strokeStyle = options.previewType === 'hinge' ? '#38bdf8' : '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
    } else if (
      options.previewType === 'thruster' &&
      options.previewStartWorld &&
      options.previewEndWorld
    ) {
      const s1 = worldToScreen(
        options.previewStartWorld.x,
        options.previewStartWorld.y,
        cam,
        width,
        height
      );
      const s2 = worldToScreen(
        options.previewEndWorld.x,
        options.previewEndWorld.y,
        cam,
        width,
        height
      );
      ctx.setLineDash([]);
      drawArrow(ctx, s1.x, s1.y, s2.x, s2.y, '#fb923c', 2.5);
    } else if (
      (options.previewType === 'pulley' || options.previewType === 'torsion') &&
      options.previewChainPoints &&
      options.previewChainPoints.length > 0 &&
      options.previewEndWorld
    ) {
      ctx.strokeStyle = options.previewType === 'pulley' ? '#fbbf24' : '#a78bfa';
      ctx.beginPath();
      options.previewChainPoints.forEach((pt, idx) => {
        const sp = worldToScreen(pt.x, pt.y, cam, width, height);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      const se = worldToScreen(
        options.previewEndWorld.x,
        options.previewEndWorld.y,
        cam,
        width,
        height
      );
      ctx.lineTo(se.x, se.y);
      ctx.stroke();
    } else if (options.previewType === 'curve' && options.previewCurvePoints.length >= 2) {
      const isRail = options.previewCurveMode === 'rail';
      ctx.strokeStyle = isRail ? '#f472b6' : '#38bdf8';
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = isRail ? 3.5 : 2.5;
      ctx.beginPath();
      options.previewCurvePoints.forEach((pt, idx) => {
        const sp = worldToScreen(pt.x, pt.y, cam, width, height);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
    }

    ctx.restore();
  }
}