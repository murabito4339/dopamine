import { INKS } from '../engine/palette';
import { FORCE_CAUSES, type ForceReading } from '../engine/probe';
import type { WorldState } from '../engine/types';
import { rotate, worldToScreen, type Camera } from './camera';
import { drawArrow, INK, LABEL_FONT, PAPER } from './sketch';

/** 力の矢印。色は、どのように伝わる力かで 3 つに分ける */
export const FORCE_GROUPS = [
  { id: 'field', label: '重力・場・分子間力・抵抗・推進', color: INKS.magenta },
  { id: 'link', label: 'ばね・張力・軸', color: INKS.blue },
  { id: 'contact', label: '接触・摩擦・気体の圧力', color: INKS.ochre },
] as const;
export const NET_FORCE_COLOR = INK;

const LINK_CAUSES = new Set(['spring', 'torsion-spring', 'hinge-spring', 'tension', 'joint']);
const CONTACT_CAUSES = new Set(['contact', 'gas-wall']);
/** 面を押す力。衝突のように一瞬だけ大きくはならないので、矢印の長さの基準に入れる */
const PRESSURE_CAUSES = new Set(['gas-pressure', 'atmosphere']);

export function forceColor(cause: number): string {
  const { id } = FORCE_CAUSES[cause];
  if (CONTACT_CAUSES.has(id) || PRESSURE_CAUSES.has(id)) return FORCE_GROUPS[2].color;
  return LINK_CAUSES.has(id) ? FORCE_GROUPS[1].color : FORCE_GROUPS[0].color;
}

/** 基準の大きさの力を描く長さと、いちばん長い矢印 (px) */
const REFERENCE_LENGTH = 70;
const MAX_LENGTH = 130;
/** 基準の大きさが追いつく割合（1 フレームあたり） */
const FOLLOW_RATE = 0.05;

/**
 * 力の大きさと矢印の長さの対応。働いている力に合わせてゆっくり変える。
 * 衝突の一瞬の大きな力には合わせない（ほかの矢印が消えてしまうため）。
 */
export class ForceScale {
  private reference = 0;

  reset(): void {
    this.reference = 0;
  }

  /** 1 N あたりの長さ (px)。物体を選んでいるときは、その物体の力に合わせる */
  update(readings: readonly ForceReading[], selectedId: string | null): number {
    const selected = readings.filter((f) => f.id === selectedId);
    const forces = selected.length > 0 ? selected : readings;
    let steady = 0;
    let contact = 0;
    for (const { arrows } of forces) {
      for (const a of arrows) {
        const size = Math.hypot(a.fx, a.fy);
        if (CONTACT_CAUSES.has(FORCE_CAUSES[a.cause].id)) contact = Math.max(contact, size);
        else steady = Math.max(steady, size);
      }
    }
    const target = steady || contact;
    if (target === 0) return this.reference > 0 ? REFERENCE_LENGTH / this.reference : 0;
    this.reference += (target - this.reference) * (this.reference === 0 ? 1 : FOLLOW_RATE);
    return REFERENCE_LENGTH / this.reference;
  }
}

export function formatForce(newtons: number): string {
  const digits = newtons >= 100 ? 0 : newtons >= 10 ? 1 : 2;
  return newtons >= 0.01 || newtons === 0 ? newtons.toFixed(digits) : newtons.toExponential(1);
}

export function drawForces(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  forces: readonly ForceReading[],
  selectedId: string | null,
  pixelsPerNewton: number,
  cam: Camera,
  width: number,
  height: number
): void {
  // 慣性系から見ているときは、見かけの力は現れない
  const isInertialView =
    world.settings.frame.kind === 'rotating' && world.settings.frame.viewFromInertial === true;
  const selected = forces.find((f) => f.id === selectedId);
  const labels: { x: number; y: number; text: string; toLeft: boolean }[] = [];

  /** 矢印を描き、選択中の物体なら名前と大きさを添える */
  const draw = (
    x: number,
    y: number,
    fx: number,
    fy: number,
    color: string,
    label: string | null,
    lineWidth: number
  ) => {
    const v = rotate(fx, fy, cam.rotation ?? 0);
    const size = Math.hypot(v.x, v.y);
    const length = Math.min(size * pixelsPerNewton, MAX_LENGTH);
    if (length < 3) return;
    const s = worldToScreen(x, y, cam, width, height);
    const tx = s.x + (v.x / size) * length;
    const ty = s.y - (v.y / size) * length;
    // 物体や棒の上でも見えるように、白で縁を取る
    drawArrow(ctx, s.x, s.y, tx, ty, PAPER, lineWidth + 3);
    drawArrow(ctx, s.x, s.y, tx, ty, color, lineWidth);
    if (!label) return;
    const toLeft = v.x < -0.3 * size;
    labels.push({
      x: tx + (toLeft ? -6 : 6),
      y: ty - (v.y / size) * 8,
      text: `${label} ${formatForce(size)} N`,
      toLeft,
    });
  };

  const items = new Map([...world.particles, ...world.bodies].map((o) => [o.id, o]));
  for (const reading of selected ? [selected] : forces) {
    const item = items.get(reading.id);
    if (!item) continue;
    let { netX, netY } = reading;
    for (const a of reading.arrows) {
      const cause = FORCE_CAUSES[a.cause];
      if (isInertialView && cause.id === 'rotating-frame') {
        netX -= a.fx;
        netY -= a.fy;
        continue;
      }
      const label = selected ? cause.label.replace(/（.*）/, '') : null;
      draw(item.x + a.offsetX, item.y + a.offsetY, a.fx, a.fy, forceColor(a.cause), label, 2);
    }
    if (selected && reading.arrows.length > 1) {
      draw(item.x, item.y, netX, netY, NET_FORCE_COLOR, '合力', 3);
    }
  }

  // 名前どうしが重ならないよう、下へずらして描く
  ctx.save();
  ctx.font = LABEL_FONT;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = INK;
  labels.sort((a, b) => a.y - b.y);
  labels.forEach((l, i) => {
    for (const above of labels.slice(0, i)) {
      if (Math.abs(above.x - l.x) < 120 && l.y - above.y < 14) l.y = above.y + 14;
    }
    ctx.textAlign = l.toLeft ? 'right' : 'left';
    ctx.strokeText(l.text, l.x, l.y);
    ctx.fillText(l.text, l.x, l.y);
  });
  ctx.restore();
}
