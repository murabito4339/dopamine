import { getParticlePhysicalRadius } from '../engine/collision';
import { getWorldVertices } from '../engine/rigidBodyUtils';
import { getEffectiveThrusterForce } from '../engine/forces';
import { EntityIndex } from '../engine/links';
import type { CurveMode, Particle, RigidBody, Vec2, WorldState } from '../engine/types';

export interface Camera {
  x: number;
  y: number;
  pixelsPerMeter: number;
}

export interface RenderOptions {
  showGrid: boolean;
  showTrails: boolean;
  showVectors: boolean;
  showLabels: boolean;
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
  return {
    x: width / 2 + (wx - cam.x) * cam.pixelsPerMeter,
    y: height / 2 - (wy - cam.y) * cam.pixelsPerMeter,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: Camera,
  width: number,
  height: number
): Vec2 {
  return {
    x: cam.x + (sx - width / 2) / cam.pixelsPerMeter,
    y: cam.y - (sy - height / 2) / cam.pixelsPerMeter,
  };
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  width: number,
  height: number
): void {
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
  trail: Vec2[],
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

  const n = trail.length;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const p0 = worldToScreen(trail[i - 1].x, trail[i - 1].y, cam, width, height);
    const p1 = worldToScreen(trail[i].x, trail[i].y, cam, width, height);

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

    const rimX = center.x + Math.cos(body.angle) * rPx;
    const rimY = center.y - Math.sin(body.angle) * rPx;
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
    let worldDirAngle = th.localAngle;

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
      worldDirAngle = b.angle + th.localAngle;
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

    if (isSelected || isHovered || isConnectStart) {
      ctx.strokeStyle = isConnectStart ? '#fbbf24' : '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, drawRadius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (options.showVectors && !p.isFixed) {
      const vScale = 0.25 * cam.pixelsPerMeter;
      drawArrow(ctx, sp.x, sp.y, sp.x + p.vx * vScale, sp.y - p.vy * vScale, '#34d399', 1.8);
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
      drawArrow(ctx, sb.x, sb.y, sb.x + b.vx * vScale, sb.y - b.vy * vScale, '#34d399', 2);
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