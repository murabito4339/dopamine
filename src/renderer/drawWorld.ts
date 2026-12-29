import { loadRatio } from '../engine/breakage';
import { getParticlePhysicalRadius } from '../engine/collision';
import { pulleyPath } from '../engine/constraints';
import { getEffectiveThrusterForce } from '../engine/forces';
import { EntityIndex } from '../engine/links';
import { INKS } from '../engine/palette';
import { getWorldVertices } from '../engine/rigidBodyUtils';
import type {
  Breakable,
  CurveMode,
  GasBox,
  Particle,
  RigidBody,
  TrailPoint,
  Vec2,
  WorldState,
} from '../engine/types';
import type { ForceReading } from '../engine/probe';
import { drawForces } from './forceArrows';
import { rotate, screenToWorld, worldToScreen, type Camera } from './camera';
import { drawCircuits, type CurrentFlow } from './circuits';
import { drawCylinders, type GasMotion } from './cylinders';
import { bodyFill, drawBodyTemperatures, drawHeatLinks, drawPipes } from './heat';
import { drawNetworks } from './networks';
import {
  drawElectricLines,
  drawEquipotentials,
  drawWireLines,
  FIELD_COLORS,
  fieldLineLegend,
} from './fieldLines';
import { drawFieldMark, drawFieldRegions, drawWireMark } from './fieldRegions';
import {
  getGearOutline,
  getGearShape,
  getSliderRail,
  getToothedDiscs,
  type ToothedDisc,
} from './mechanisms';
import { drawWaveLines, drawWaveMarks, drawWaveTanks } from './waves';
import {
  drawArrow,
  drawHaloText,
  drawSurfaceHatch,
  hatchShape,
  INK,
  INK_SOFT,
  LABEL_FONT,
  mixColors,
  PAPER,
  SIGNAL,
  strokePath,
} from './sketch';

export { getViewRotation, screenToWorld, worldToScreen, type Camera } from './camera';
export { CurrentFlow, getCircuitFrame } from './circuits';
export { getGearShape, getSliderRail } from './mechanisms';

export interface RenderOptions {
  showGrid: boolean;
  showTrails: boolean;
  showVectors: boolean;
  showLabels: boolean;
  showFields: boolean;
  /** 電気力線・磁力線と、等電位線 */
  showFieldLines: boolean;
  showEquipotentials: boolean;
  /** 電流の流れ。表示しないときは null */
  currentFlow: CurrentFlow | null;
  /** シリンダーの気体の分子の動き */
  gasMotion: GasMotion;
  /** 描く力。力を表示しないときは空 */
  forces: readonly ForceReading[];
  pixelsPerNewton: number;
  selectedParticleId: string | null;
  selectedBodyId: string | null;
  selectedWallId: string | null;
  selectedCurveId: string | null;
  selectedPulleyId?: string | null;
  selectedTorsionId?: string | null;
  selectedHingeId?: string | null;
  selectedSliderId?: string | null;
  selectedGearId?: string | null;
  selectedThrusterId?: string | null;
  selectedGasBoxId?: string | null;
  selectedCylinderId?: string | null;
  selectedPipeId?: string | null;
  selectedHeatLinkId?: string | null;
  selectedCircuitId?: string | null;
  selectedPartId?: string | null;
  selectedRegionId?: string | null;
  /** 弦・気柱・水面と、水面の上のもの */
  selectedWaveId?: string | null;
  /** 速度ツールでねらっている物体。速さの数値を添える */
  aimedId?: string | null;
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
    | 'joint'
    | 'thruster'
    | 'area'
    | null;
}

/** 速度の矢印。黒い棒や紐と見分けられる色にする */
const VELOCITY_COLOR = INKS.green;
/** 速度の矢印の長さ。1 m/s を何 m で描くか */
export const VELOCITY_ARROW_SCALE = 0.25;

/** 方眼の線の色: 細かい目・5 目ごと・太い目・座標軸 */
const GRID_COLORS = { minor: '#e6f0f0', middle: '#d3e4e4', major: '#b3d0d0', axis: '#6fa3a3' };

/** 方眼紙のような 3 段階の目と、左と下の目盛り (m) */
function drawGrid(
  ctx: CanvasRenderingContext2D,
  worldCam: Camera,
  width: number,
  height: number
): void {
  // 方眼は画面に固定した座標系（視点が慣性系なら慣性系）のもの
  const cam = { ...worldCam, rotation: 0 };
  const ppm = cam.pixelsPerMeter;
  const major = ppm >= 320 ? 0.5 : ppm >= 60 ? 1 : ppm >= 30 ? 2 : 5;
  const minor = major / 10;
  const topLeft = screenToWorld(0, 0, cam, width, height);
  const bottomRight = screenToWorld(width, height, cam, width, height);

  const lines = { minor: new Path2D(), middle: new Path2D(), major: new Path2D(), axis: new Path2D() };
  const levelOf = (i: number) =>
    i === 0 ? 'axis' : i % 10 === 0 ? 'major' : i % 5 === 0 ? 'middle' : 'minor';
  const xLabels: { at: number; value: number }[] = [];
  const yLabels: { at: number; value: number }[] = [];

  for (let i = Math.ceil(topLeft.x / minor); i * minor <= bottomRight.x; i++) {
    const at = Math.round(worldToScreen(i * minor, 0, cam, width, height).x) + 0.5;
    lines[levelOf(i)].moveTo(at, 0);
    lines[levelOf(i)].lineTo(at, height);
    if (i % 10 === 0) xLabels.push({ at, value: i * minor });
  }
  for (let i = Math.ceil(bottomRight.y / minor); i * minor <= topLeft.y; i++) {
    const at = Math.round(worldToScreen(0, i * minor, cam, width, height).y) + 0.5;
    lines[levelOf(i)].moveTo(0, at);
    lines[levelOf(i)].lineTo(width, at);
    if (i % 10 === 0) yLabels.push({ at, value: i * minor });
  }

  ctx.save();
  ctx.lineWidth = 1;
  for (const level of ['minor', 'middle', 'major', 'axis'] as const) {
    ctx.strokeStyle = GRID_COLORS[level];
    ctx.stroke(lines[level]);
  }

  const format = (v: number) =>
    (major < 1 ? v.toFixed(1) : String(Math.round(v))).replace('-', '−');
  ctx.font = LABEL_FONT;
  ctx.fillStyle = INK_SOFT;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 3;
  ctx.textAlign = 'left';
  const label = (text: string, x: number, y: number) => {
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  };
  ctx.textBaseline = 'bottom';
  for (const { at, value } of xLabels) {
    if (at > 30) label(`${format(value)}${value === 0 ? ' m' : ''}`, at + 3, height - 3);
  }
  for (const { at, value } of yLabels) {
    if (at < height - 24) label(format(value), 4, at - 2);
  }
  ctx.restore();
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
  // 慣性系から見るときは、各点を記録した時点の回転角で戻す
  const isRotated = (cam.rotation ?? 0) !== 0;
  const toScreen = (pt: TrailPoint) =>
    worldToScreen(pt.x, pt.y, isRotated ? { ...cam, rotation: pt.a ?? 0 } : cam, width, height);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const n = trail.length;
  let prev = toScreen(trail[0]);
  for (let i = 1; i < n; i++) {
    const next = toScreen(trail[i]);
    ctx.globalAlpha = 0.08 + 0.72 * (i / n);
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    prev = next;
  }
  ctx.restore();
}

/** 接続の線の色と太さ。壊れる設定なら、限界に近いほど赤く太くする */
function linkStyle(link: Breakable, color: string, lineWidth: number) {
  const ratio = loadRatio(link);
  return { color: ratio > 0 ? mixColors(color, SIGNAL, ratio) : color, width: lineWidth + 1.5 * ratio };
}

function drawSpringLine(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  style: { color: string; width: number }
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
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width;
  ctx.lineJoin = 'round';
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
  style: { color: string; width: number }
): void {
  const slack = Math.max(0, maxLength - worldDist);
  ctx.save();
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width;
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
  ctx.fillStyle = charge > 0 ? INKS.positive : INKS.negative;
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
  ctx.strokeStyle = PAPER;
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

interface LegendRow {
  text: string;
  color: string;
}

/** 一様な電場（矢印）・磁場（⊙⊗）・回転軸を描き、その値の一覧を返す */
function drawFields(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cam: Camera,
  width: number,
  height: number
): LegendRow[] {
  const { electricFieldX, electricFieldY, magneticField, frame } = world.settings;
  const strength = Math.hypot(electricFieldX, electricFieldY);
  const legend: LegendRow[] = [];

  ctx.save();
  if (strength > 0) {
    const e = rotate(electricFieldX, electricFieldY, cam.rotation ?? 0);
    const len = Math.min(44, 16 + strength * 3.5);
    const ux = (e.x / strength) * len;
    const uy = (-e.y / strength) * len;
    ctx.globalAlpha = 0.45;
    for (let x = FIELD_SPACING_PX / 2; x < width; x += FIELD_SPACING_PX) {
      for (let y = FIELD_SPACING_PX / 2; y < height; y += FIELD_SPACING_PX) {
        drawArrow(ctx, x - ux / 2, y - uy / 2, x + ux / 2, y + uy / 2, FIELD_COLORS.electric, 1.3);
      }
    }
    legend.push({ text: `電場 E = ${strength.toFixed(1)} V/m`, color: FIELD_COLORS.electric });
  }

  if (magneticField !== 0) {
    ctx.globalAlpha = Math.min(0.6, 0.25 + Math.abs(magneticField) * 0.06);
    for (let x = 0; x < width + FIELD_SPACING_PX; x += FIELD_SPACING_PX) {
      for (let y = 0; y < height + FIELD_SPACING_PX; y += FIELD_SPACING_PX) {
        drawFieldMark(ctx, x, y, magneticField > 0, FIELD_COLORS.magnetic);
      }
    }
    legend.push({
      text: `磁場 B = ${Math.abs(magneticField).toFixed(1)} T ${magneticField > 0 ? '⊙ 手前向き' : '⊗ 奥向き'}`,
      color: FIELD_COLORS.magnetic,
    });
  }

  if (frame.kind === 'rotating') {
    const o = worldToScreen(0, 0, cam, width, height);
    const ccw = frame.omega >= 0;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = FIELD_COLORS.frame;
    ctx.fillStyle = FIELD_COLORS.frame;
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
      color: FIELD_COLORS.frame,
    });
  } else if (frame.kind === 'accelerating') {
    legend.push({
      text: `加速系 A = (${frame.accelX.toFixed(1)}, ${frame.accelY.toFixed(1)}) m/s²`,
      color: FIELD_COLORS.frame,
    });
  }

  ctx.restore();
  return legend;
}

function drawLegend(ctx: CanvasRenderingContext2D, legend: readonly LegendRow[]): void {
  ctx.save();
  ctx.font = '11.5px "B612", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  legend.forEach(({ text, color }, i) => {
    const y = 20 + i * 20;
    ctx.fillStyle = PAPER;
    ctx.fillRect(28, y - 9, ctx.measureText(text).width + 12, 18);
    ctx.fillStyle = color;
    ctx.fillText(text, 34, y);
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
  showLabels: boolean,
  gear: ToothedDisc | undefined
): void {
  const center = worldToScreen(body.x, body.y, cam, width, height);
  const isStatic = body.motionType === 'static';
  const outline = isSelected ? INK : isStatic ? INK_SOFT : body.color;

  ctx.save();
  ctx.lineJoin = 'round';
  const shape = new Path2D();
  let bounds: { minX: number; minY: number; maxX: number; maxY: number };
  if (body.shape.kind === 'circle' && !gear) {
    const r = body.shape.radius * cam.pixelsPerMeter;
    shape.arc(center.x, center.y, r, 0, Math.PI * 2);
    bounds = { minX: center.x - r, minY: center.y - r, maxX: center.x + r, maxY: center.y + r };
  } else {
    const outlinePoints = gear ? getGearOutline(body, gear) : getWorldVertices(body);
    const verts = outlinePoints.map((v) => worldToScreen(v.x, v.y, cam, width, height));
    verts.forEach((v, i) => (i === 0 ? shape.moveTo(v.x, v.y) : shape.lineTo(v.x, v.y)));
    shape.closePath();
    const xs = verts.map((v) => v.x);
    const ys = verts.map((v) => v.y);
    bounds = {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    };
  }

  // 塗り: 動かないものは斜線、動くものは薄い色
  ctx.fillStyle = PAPER;
  ctx.globalAlpha = isStatic ? 1 : 0.8;
  ctx.fill(shape);
  if (isStatic) {
    ctx.globalAlpha = 0.45;
    hatchShape(ctx, shape, bounds, body.color);
  }
  if (!isStatic || body.heat) {
    const { color, alpha } = bodyFill(body);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fill(shape);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = outline;
  ctx.lineWidth = isSelected ? 3 : isHovered ? 2.4 : 1.6;
  if (body.motionType === 'kinematic') ctx.setLineDash([7, 4]);
  ctx.stroke(shape);
  ctx.setLineDash([]);

  if (body.shape.kind === 'circle') {
    const angle = body.angle + (cam.rotation ?? 0);
    const r = body.shape.radius * cam.pixelsPerMeter * (gear ? 0.86 : 1);
    strokePath(
      ctx,
      [center, { x: center.x + Math.cos(angle) * r, y: center.y - Math.sin(angle) * r }],
      outline,
      1.6
    );
  }

  if (body.motionType === 'kinematic') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(center.x, center.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 温度を考える物体の名前は、温度と一緒に書く (drawBodyTemperatures)
  if (showLabels && !body.heat) {
    ctx.fillStyle = INK;
    ctx.font = LABEL_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 3;
    const text = `B${body.label}`;
    if (isStatic) ctx.strokeText(text, center.x, center.y - 10);
    ctx.fillText(text, center.x, center.y - 10);
  }

  if (body.charge) drawChargeBadge(ctx, center.x, center.y + 7, body.charge);

  ctx.restore();
}

/** スライダーの溝: 2 本の線と、可動範囲の端の止め */
function drawSliderRail(
  ctx: CanvasRenderingContext2D,
  from: Vec2,
  to: Vec2,
  hasStops: boolean,
  isSelected: boolean
): void {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  if (len < 1) return;
  const nx = (-(to.y - from.y) / len) * 3.5;
  const ny = ((to.x - from.x) / len) * 3.5;
  ctx.save();
  const lineWidth = isSelected ? 2.2 : 1.1;
  for (const side of [-1, 1]) {
    strokePath(
      ctx,
      [from, to].map((p) => ({ x: p.x + side * nx, y: p.y + side * ny })),
      INK,
      lineWidth
    );
  }
  if (hasStops) {
    for (const p of [from, to]) {
      strokePath(
        ctx,
        [-2.2, 2.2].map((k) => ({ x: p.x + k * nx, y: p.y + k * ny })),
        INK,
        lineWidth + 1.2
      );
    }
  }
  ctx.restore();
}

/** 気体の箱。動かない 3 辺は斜線、ピストンは破線の輪郭で描く */
function drawGasBox(
  ctx: CanvasRenderingContext2D,
  box: GasBox,
  selected: boolean,
  cam: Camera,
  width: number,
  height: number
): void {
  const at = (x: number, y: number) => worldToScreen(x, y, cam, width, height);
  const right = box.x + box.width;
  const top = box.y + box.height;
  const color = box.wallTemperature === undefined ? INKS.charcoal : INKS.ochre;
  const walls = [at(right, top), at(box.x, top), at(box.x, box.y), at(right, box.y)];

  ctx.save();
  drawSurfaceHatch(ctx, walls, color, width / 2);
  strokePath(ctx, walls, selected ? INK : color, selected ? 4 : 2.2);

  const thickness = 10 / cam.pixelsPerMeter;
  const pistonAt = (x: number) => [
    at(x, box.y),
    at(x, top),
    at(x + thickness, top),
    at(x + thickness, box.y),
    at(x, box.y),
  ];
  ctx.setLineDash([5, 3]);
  strokePath(ctx, pistonAt(right), selected ? INK : color, selected ? 2.5 : 1.5);
  // 動いているあいだは、行き先も示す
  if (Math.abs(box.targetWidth - box.width) > 0.01) {
    ctx.setLineDash([2, 4]);
    const goal = box.x + box.targetWidth;
    strokePath(ctx, [at(goal, box.y), at(goal, top)], INK_SOFT, 1.5);
  }
  ctx.setLineDash([]);
  strokePath(ctx, [at(right, box.y), at(right, top)], selected ? INK : color, selected ? 4 : 2.2);

  if (box.wallTemperature !== undefined) {
    const label = at((box.x + right) / 2, top);
    ctx.fillStyle = INK;
    ctx.font = LABEL_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`壁の温度 kT = ${box.wallTemperature.toFixed(2)} J`, label.x, label.y - 12);
  }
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
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  if (options.showGrid) {
    drawGrid(ctx, cam, width, height);
  }

  const view = { cam, width, height };
  drawWaveTanks(ctx, world, options.selectedWaveId, options.showLabels, view);

  const legend = options.showFields ? drawFields(ctx, world, cam, width, height) : [];
  if (options.showFields) {
    drawFieldRegions(ctx, world, options.selectedRegionId, cam, width, height);
  }
  const spacing = options.showEquipotentials ? drawEquipotentials(ctx, world, view) : null;
  const hasElectric = options.showFieldLines && drawElectricLines(ctx, world, view);
  const hasMagnetic = options.showFieldLines && drawWireLines(ctx, world, view);
  drawLegend(ctx, [...legend, ...fieldLineLegend(hasElectric, hasMagnetic, spacing)]);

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

  // 1. 軌跡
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
    const ends = [
      worldToScreen(w.x1, w.y1, cam, width, height),
      worldToScreen(w.x2, w.y2, cam, width, height),
    ];
    const selected = w.id === options.selectedWallId;
    ctx.save();
    drawSurfaceHatch(ctx, ends, w.color, width / 2);
    strokePath(ctx, ends, selected ? INK : w.color, selected ? 4 : 2.2);
    ctx.restore();
  }

  for (const box of world.gasBoxes) {
    drawGasBox(ctx, box, box.id === options.selectedGasBoxId, cam, width, height);
  }

  drawCylinders(
    ctx,
    world,
    options.selectedCylinderId,
    options.gasMotion,
    options.showLabels,
    cam,
    width,
    height
  );

  drawPipes(ctx, world, options.selectedPipeId, options.showLabels, view);
  drawHeatLinks(ctx, world, options.selectedHeatLinkId, options.showLabels, view);

  drawWaveLines(ctx, world, options.selectedWaveId, options.showLabels, view);

  // 3. 曲線台（ramp） & レール拘束（rail）
  for (const c of world.curves) {
    if (c.points.length < 2) continue;
    const selected = c.id === options.selectedCurveId;
    const strokeColor = selected ? INK : c.color;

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
      const points = c.points.map((p) => worldToScreen(p.x, p.y, cam, width, height));
      drawSurfaceHatch(ctx, points, c.color, width / 2);
      strokePath(ctx, points, strokeColor, selected ? 4 : 2.2);
    }

    ctx.restore();
  }

  drawWaveMarks(ctx, world, options.selectedWaveId, options.showLabels, view);

  // 4. スライダーの溝・ベルト・剛体（歯車）
  for (const sl of world.sliders) {
    const rail = getSliderRail(sl, entities);
    if (!rail) continue;
    const [from, to] = rail.map((p) => worldToScreen(p.x, p.y, cam, width, height));
    drawSliderRail(ctx, from, to, sl.limitEnabled, sl.id === options.selectedSliderId);
  }
  const gearShapes = world.gears.map((g) => ({
    kind: g.kind,
    shape: getGearShape(g, entities),
    selected: g.id === options.selectedGearId,
  }));
  for (const { kind, shape, selected } of gearShapes) {
    // 離れた歯車は、組になっていることだけを破線で示す
    if (kind === 'mesh') ctx.setLineDash([3, 5]);
    for (const line of shape?.lines ?? []) {
      const ends = line.map((p) => worldToScreen(p.x, p.y, cam, width, height));
      strokePath(ctx, ends, INK, (selected ? 3.4 : 1.8) * (kind === 'mesh' ? 0.6 : 1));
    }
    ctx.setLineDash([]);
  }
  const toothedDiscs = getToothedDiscs(world);
  for (const b of world.bodies) {
    drawRigidBody(
      ctx,
      b,
      cam,
      width,
      height,
      b.id === options.selectedBodyId,
      b.id === options.hoveredBodyId,
      options.showLabels,
      toothedDiscs.get(b.id)
    );
  }
  if (options.showLabels) drawBodyTemperatures(ctx, world, view);
  for (const sl of world.sliders) {
    // 溝に乗っている点
    const anchor = entities.anchor(sl.targetId, sl.targetLocal);
    if (!anchor) continue;
    const p = worldToScreen(anchor.x, anchor.y, cam, width, height);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const { shape, selected } of gearShapes) {
    if (!shape?.contact || !selected) continue;
    const c = worldToScreen(shape.contact.x, shape.contact.y, cam, width, height);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. バネ
  for (const s of world.springs) {
    const a = entities.anchor(s.aId, s.aLocal);
    const b = entities.anchor(s.bId, s.bLocal);
    if (!a || !b) continue;
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    drawSpringLine(ctx, sa.x, sa.y, sb.x, sb.y, linkStyle(s, INK_SOFT, 1.4));
  }

  // 6. 剛体棒
  for (const r of world.rods) {
    const a = entities.anchor(r.aId, r.aLocal);
    const b = entities.anchor(r.bId, r.bLocal);
    if (!a || !b) continue;
    const sa = worldToScreen(a.x, a.y, cam, width, height);
    const sb = worldToScreen(b.x, b.y, cam, width, height);
    ctx.save();
    const style = linkStyle(r, INK, 2.4);
    ctx.lineCap = 'round';
    strokePath(ctx, [sa, sb], style.color, style.width);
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
    drawSaggingRope(
      ctx,
      sa.x,
      sa.y,
      sb.x,
      sb.y,
      dist,
      rp.length,
      cam.pixelsPerMeter,
      linkStyle(rp, INKS.brown, 1.8)
    );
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
    const path = pl.radius ? pulleyPath(a, b, p, pl.radius) : null;
    const isTaut = (path?.length ?? dA + dB) >= pl.length - 0.015;
    const wheelRadius = pl.radius ? pl.radius * cam.pixelsPerMeter : 13;

    ctx.save();
    // たるんでいるときは破線
    if (!isTaut) ctx.setLineDash([5, 4]);
    if (!path) strokePath(ctx, [sa, sp, sb], selected ? INK : INKS.brown, selected ? 3 : 1.8);
    ctx.setLineDash([]);

    ctx.strokeStyle = INK;
    ctx.fillStyle = PAPER;
    ctx.lineWidth = selected ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, wheelRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (path) {
      // 輪に掛かった部分は、弧に沿って描く
      const start = Math.atan2(path.touchA.y - p.y, path.touchA.x - p.x);
      const steps = Math.max(1, Math.ceil(Math.abs(path.wrap) * 12));
      const isTouching = path.wrap !== 0 && pl.radius;
      const arc = Array.from({ length: isTouching ? steps + 1 : 0 }, (_, i) => {
        const angle = start - (path.wrap * i) / steps;
        return worldToScreen(
          p.x + pl.radius! * Math.cos(angle),
          p.y + pl.radius! * Math.sin(angle),
          cam,
          width,
          height
        );
      });
      if (!isTaut) ctx.setLineDash([5, 4]);
      strokePath(ctx, [sa, ...arc, sb], selected ? INK : INKS.brown, selected ? 3 : 1.8);
      ctx.setLineDash([]);
    }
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
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawCircuits(
    ctx,
    world,
    entities,
    options.selectedCircuitId,
    options.currentFlow,
    cam,
    width,
    height
  );
  drawNetworks(
    ctx,
    world,
    entities,
    options.selectedPartId,
    options.currentFlow,
    cam,
    width,
    height
  );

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
    ctx.strokeStyle = selected ? INK : INKS.purple;
    ctx.fillStyle = 'rgba(106, 76, 147, 0.12)';
    ctx.lineWidth = selected ? 2.6 : 1.4;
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
    if (h.springEnabled && h.springK > 0) {
      ctx.strokeStyle = INKS.purple;
      ctx.lineWidth = 1.4;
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
      // 回す向きの矢印。上側はラベルのために空けておく
      const turn = h.motorSpeed >= 0 ? -1 : 1;
      const start = -Math.PI / 2 + turn * 1.14;
      const end = start + turn * 4;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 14, start, end, turn < 0);
      ctx.stroke();
      const tip = { x: sp.x + 14 * Math.cos(end), y: sp.y + 14 * Math.sin(end) };
      const heading = end + (turn * Math.PI) / 2;
      drawArrow(
        ctx,
        tip.x - 4 * Math.cos(heading),
        tip.y - 4 * Math.sin(heading),
        tip.x + 5 * Math.cos(heading),
        tip.y + 5 * Math.sin(heading),
        INK,
        1.4
      );
    }

    if (h.limitEnabled && selected) {
      // 曲がる範囲。相手の剛体（なければ A 自身）の向きが、扇形の中を動く
      const bB = h.bodyBId ? bodyMap.get(h.bodyBId) : null;
      const zero = (bB ? bA.angle : 0) + h.restAngle + viewRotation;
      const pointer = (bB ?? bA).angle + viewRotation;
      ctx.fillStyle = 'rgba(20, 24, 27, 0.1)';
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.arc(sp.x, sp.y, 34, -(zero + (h.limitLower ?? 0)), -(zero + (h.limitUpper ?? 0)), true);
      ctx.closePath();
      ctx.fill();
      strokePath(
        ctx,
        [sp, { x: sp.x + 34 * Math.cos(pointer), y: sp.y - 34 * Math.sin(pointer) }],
        INK,
        1.4
      );
    }

    const ratio = loadRatio(h);
    ctx.fillStyle = selected ? INK : ratio > 0 ? mixColors(PAPER, SIGNAL, ratio) : PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, selected ? 6 : 4.5, 0, Math.PI * 2);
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

      ctx.fillStyle = 'rgba(208, 49, 30, 0.75)';
      ctx.beginPath();
      ctx.moveTo(sp.x + perpX * 6, sp.y + perpY * 6);
      ctx.lineTo(fx, fy);
      ctx.lineTo(sp.x - perpX * 6, sp.y - perpY * 6);
      ctx.closePath();
      ctx.fill();
    }

    ctx.translate(sp.x, sp.y);
    ctx.rotate(-worldDirAngle);
    ctx.fillStyle = selected ? INK : PAPER;
    ctx.strokeStyle = INK;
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
    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (p.isFixed) {
      ctx.rect(sp.x - drawRadius, sp.y - drawRadius, drawRadius * 2, drawRadius * 2);
    } else {
      ctx.arc(sp.x, sp.y, drawRadius, 0, Math.PI * 2);
    }
    ctx.fill();
    if (p.charge) drawChargeSign(ctx, sp.x, sp.y, drawRadius, p.charge);
    if (p.wireCurrent) drawWireMark(ctx, sp.x, sp.y, drawRadius, p.wireCurrent, p.color);

    if (isSelected || isHovered || isConnectStart) {
      ctx.strokeStyle = INK;
      ctx.globalAlpha = isSelected || isConnectStart ? 1 : 0.4;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, drawRadius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (options.showVectors && !p.isFixed) {
      const vScale = VELOCITY_ARROW_SCALE * cam.pixelsPerMeter;
      const v = toViewVelocity(p);
      drawArrow(ctx, sp.x, sp.y, sp.x + v.x * vScale, sp.y - v.y * vScale, VELOCITY_COLOR, 1.6);
    }

    if (options.showLabels && (!p.gasBoxId || isSelected)) {
      ctx.fillStyle = INK;
      ctx.font = LABEL_FONT;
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
      const vScale = VELOCITY_ARROW_SCALE * cam.pixelsPerMeter;
      const v = toViewVelocity(b);
      drawArrow(ctx, sb.x, sb.y, sb.x + v.x * vScale, sb.y - v.y * vScale, VELOCITY_COLOR, 1.6);
    }
  }

  const aimed =
    options.aimedId && (particleMap.get(options.aimedId) ?? bodyMap.get(options.aimedId));
  if (aimed) {
    const s = worldToScreen(aimed.x, aimed.y, cam, width, height);
    const vScale = VELOCITY_ARROW_SCALE * cam.pixelsPerMeter;
    const v = toViewVelocity(aimed);
    const isUp = v.y >= 0;
    ctx.save();
    ctx.font = LABEL_FONT;
    ctx.fillStyle = VELOCITY_COLOR;
    ctx.textAlign = 'center';
    ctx.textBaseline = isUp ? 'bottom' : 'top';
    drawHaloText(
      ctx,
      `${Math.hypot(v.x, v.y).toFixed(1)} m/s`,
      s.x + v.x * vScale,
      s.y - v.y * vScale + (isUp ? -12 : 12)
    );
    ctx.restore();
  }

  // 14. 力の矢印
  if (options.forces.length > 0) {
    const selectedId = options.selectedParticleId ?? options.selectedBodyId;
    drawForces(ctx, world, options.forces, selectedId, options.pixelsPerNewton, cam, width, height);
  }

  // 15. プレビュー線・有名曲線ゴーストプレビュー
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
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
    } else if (
      options.previewType === 'area' &&
      options.previewStartWorld &&
      options.previewEndWorld
    ) {
      const { previewStartWorld: from, previewEndWorld: to } = options;
      strokePath(
        ctx,
        [
          worldToScreen(from.x, from.y, cam, width, height),
          worldToScreen(to.x, from.y, cam, width, height),
          worldToScreen(to.x, to.y, cam, width, height),
          worldToScreen(from.x, to.y, cam, width, height),
          worldToScreen(from.x, from.y, cam, width, height),
        ],
        INK,
        2
      );
    } else if (
      (options.previewType === 'wall' ||
        options.previewType === 'hinge' ||
        options.previewType === 'joint') &&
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
      ctx.strokeStyle = INK;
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
      drawArrow(ctx, s1.x, s1.y, s2.x, s2.y, SIGNAL, 2.5);
    } else if (
      (options.previewType === 'pulley' || options.previewType === 'torsion') &&
      options.previewChainPoints &&
      options.previewChainPoints.length > 0 &&
      options.previewEndWorld
    ) {
      ctx.strokeStyle = INK;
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
      ctx.strokeStyle = isRail ? INKS.magenta : INKS.blue;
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