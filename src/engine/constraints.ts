import { refreshAnchor, type Anchor, type EntityIndex } from './links';
import { computeBodyInertia } from './rigidBodyUtils';
import type { Breakable, RigidBody, Slider, WorldState } from './types';

/**
 * 接続点どうしの位置拘束 C(q) = 0（または C(q) <= 0）。
 *
 * 新しい拘束を足すときは、C の値と各接続点での勾配を返す evaluate を書いて
 * buildPointConstraints に加える。質点・剛体の区別は solvePointConstraint が吸収する。
 */
export interface PointConstraint {
  anchors: Anchor[];
  /** true なら C > 0 のときだけ働く（紐のように引っ張る向きにしか効かない拘束） */
  unilateral: boolean;
  /**
   * C を返し、各接続点の勾配 (∂C/∂x, ∂C/∂y) を grad に並べて書き込む。
   * 向きが定まらず計算できないときは NaN を返す。
   */
  evaluate(anchors: Anchor[], grad: Float64Array): number;
  grad: Float64Array;
  /**
   * サブステップの始めの勾配と、重心から接続点へのベクトル。力はこの向きに加える。
   * 動いた後の向きに加えると、張力がわずかに後ろ向きになり、エネルギーが減り続ける（SHAKE 法）。
   */
  startGrad: Float64Array;
  startArm: Float64Array;
  /** 力がかかりすぎると壊れる接続。破断の判定に使う */
  link?: Breakable;
  /** 棒・紐・滑車か、スライダーの溝か */
  source: 'link' | 'slider';
  /** 接続点ごとに加えた補正 (x, y, 回転) の合計。力を測る probe.ts が読んで 0 に戻す */
  impulse: Float64Array;
  /** このフレームで加えた補正量 λ の合計（拘束力の大きさを求めるために使う） */
  lambdaSum: number;
  /** 接続点ごとの質量の逆数と慣性モーメントの逆数（動かない要素は 0） */
  invMass: number[];
  invInertia: number[];
  /**
   * 同じ要素に付く接続点のうち先頭の添字。
   * 1 つの剛体に複数の点が付くとき、寄与を合算しないと補正が過大になる。
   */
  owner: number[];
}

function createConstraint(
  anchors: Anchor[],
  unilateral: boolean,
  evaluate: PointConstraint['evaluate'],
  source: PointConstraint['source'],
  link?: Breakable
): PointConstraint {
  return {
    link,
    source,
    impulse: new Float64Array(anchors.length * 3),
    lambdaSum: 0,
    anchors,
    unilateral,
    evaluate,
    grad: new Float64Array(anchors.length * 2),
    startGrad: new Float64Array(anchors.length * 2),
    startArm: new Float64Array(anchors.length * 2),
    invMass: anchors.map(({ kind, target }) => {
      const movable =
        kind === 'particle'
          ? !(target as { isFixed?: boolean }).isFixed
          : (target as RigidBody).motionType === 'dynamic';
      return movable && target.mass > 0 ? 1 / target.mass : 0;
    }),
    invInertia: anchors.map(({ kind, target }) => {
      if (kind === 'particle') return 0;
      const b = target as RigidBody;
      return b.motionType === 'dynamic' && b.mass > 0
        ? 1 / computeBodyInertia(b.shape, b.mass)
        : 0;
    }),
    owner: anchors.map((a) => anchors.findIndex((other) => other.target === a.target)),
  };
}

/** |AB| - L */
function distanceMinus(length: number): PointConstraint['evaluate'] {
  return ([a, b], grad) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-9) return NaN;
    grad[0] = -dx / dist;
    grad[1] = -dy / dist;
    grad[2] = dx / dist;
    grad[3] = dy / dist;
    return dist - length;
  };
}

/** 直線からのずれ n・(A - O) */
function lineOffset(slider: Slider): PointConstraint['evaluate'] {
  const nx = -Math.sin(slider.angle);
  const ny = Math.cos(slider.angle);
  return ([a], grad) => {
    grad[0] = nx;
    grad[1] = ny;
    return nx * (a.x - slider.x) + ny * (a.y - slider.y);
  };
}

/** 可動範囲の端を超えた長さ。side は +1 が上端、-1 が下端 */
function lineOvershoot(slider: Slider, side: 1 | -1): PointConstraint['evaluate'] {
  const ux = side * Math.cos(slider.angle);
  const uy = side * Math.sin(slider.angle);
  const end = side === 1 ? slider.maxOffset : -slider.minOffset;
  return ([a], grad) => {
    grad[0] = ux;
    grad[1] = uy;
    return ux * (a.x - slider.x) + uy * (a.y - slider.y) - end;
  };
}

/** |PA| + |PB| - L（接続点は A, B, P の順） */
function pulleyLengthMinus(length: number): PointConstraint['evaluate'] {
  return ([a, b, p], grad) => {
    const ax = a.x - p.x;
    const ay = a.y - p.y;
    const bx = b.x - p.x;
    const by = b.y - p.y;
    const distA = Math.hypot(ax, ay);
    const distB = Math.hypot(bx, by);
    if (distA < 1e-9 || distB < 1e-9) return NaN;
    grad[0] = ax / distA;
    grad[1] = ay / distA;
    grad[2] = bx / distB;
    grad[3] = by / distB;
    grad[4] = -(grad[0] + grad[2]);
    grad[5] = -(grad[1] + grad[3]);
    return distA + distB - length;
  };
}

/** ワールドにある棒・紐・滑車・スライダーを拘束に変換する */
export function buildPointConstraints(
  world: WorldState,
  entities: EntityIndex
): PointConstraint[] {
  const out: PointConstraint[] = [];

  for (const rod of world.rods) {
    const a = entities.anchor(rod.aId, rod.aLocal);
    const b = entities.anchor(rod.bId, rod.bLocal);
    if (a && b) out.push(createConstraint([a, b], false, distanceMinus(rod.length), 'link', rod));
  }
  for (const rope of world.ropes) {
    const a = entities.anchor(rope.aId, rope.aLocal);
    const b = entities.anchor(rope.bId, rope.bLocal);
    if (a && b) out.push(createConstraint([a, b], true, distanceMinus(rope.length), 'link', rope));
  }
  for (const pl of world.pulleys) {
    const a = entities.anchor(pl.aId, pl.aLocal);
    const b = entities.anchor(pl.bId, pl.bLocal);
    const p = entities.anchor(pl.pulleyId, pl.pulleyLocal);
    if (a && b && p) {
      out.push(createConstraint([a, b, p], true, pulleyLengthMinus(pl.length), 'link'));
    }
  }

  for (const slider of world.sliders) {
    const a = entities.anchor(slider.targetId, slider.targetLocal);
    if (!a) continue;
    out.push(createConstraint([a], false, lineOffset(slider), 'slider'));
    if (slider.limitEnabled) {
      out.push(createConstraint([a], true, lineOvershoot(slider, 1), 'slider'));
      out.push(createConstraint([a], true, lineOvershoot(slider, -1), 'slider'));
    }
  }

  return out;
}

/** サブステップの始め（位置を動かす前）に呼び、力を加える向きを決める */
export function preparePointConstraint(c: PointConstraint): void {
  c.anchors.forEach((a, i) => {
    refreshAnchor(a);
    c.startArm[i * 2] = a.rx;
    c.startArm[i * 2 + 1] = a.ry;
  });
  if (Number.isNaN(c.evaluate(c.anchors, c.startGrad))) c.startGrad.fill(0);
}

/** 拘束のずれ C を、質量と慣性モーメントの比に応じて各要素の位置・角度へ配分する。直す前のずれの大きさ (m) を返す */
export function solvePointConstraint(c: PointConstraint): number {
  const { anchors, grad, startGrad, startArm, invMass, invInertia, owner } = c;
  for (const a of anchors) refreshAnchor(a);

  const value = c.evaluate(anchors, grad);
  if (Number.isNaN(value) || (c.unilateral && value <= 0)) return 0;

  // 分母 J M^-1 J₀^T（J₀ は始めの勾配）。同じ要素に付く点の J は先に合算する
  let denom = 0;
  for (let i = 0; i < anchors.length; i++) {
    if (owner[i] !== i || invMass[i] === 0) continue;
    let jx = 0;
    let jy = 0;
    let jTheta = 0;
    let sx = 0;
    let sy = 0;
    let sTheta = 0;
    for (let k = i; k < anchors.length; k++) {
      if (owner[k] !== i) continue;
      const gx = grad[k * 2];
      const gy = grad[k * 2 + 1];
      jx += gx;
      jy += gy;
      jTheta += anchors[k].rx * gy - anchors[k].ry * gx;
      const fx = startGrad[k * 2];
      const fy = startGrad[k * 2 + 1];
      sx += fx;
      sy += fy;
      sTheta += startArm[k * 2] * fy - startArm[k * 2 + 1] * fx;
    }
    denom += invMass[i] * (jx * sx + jy * sy) + invInertia[i] * jTheta * sTheta;
  }
  if (denom < 1e-12) return 0;

  const lambda = -value / denom;
  c.lambdaSum += lambda;
  for (let i = 0; i < anchors.length; i++) {
    if (invMass[i] === 0) continue;
    const { target } = anchors[i];
    const rx = startArm[i * 2];
    const ry = startArm[i * 2 + 1];
    const px = lambda * startGrad[i * 2];
    const py = lambda * startGrad[i * 2 + 1];
    target.x += px * invMass[i];
    target.y += py * invMass[i];
    c.impulse[i * 3] += px;
    c.impulse[i * 3 + 1] += py;
    c.impulse[i * 3 + 2] += rx * py - ry * px;
    if (invInertia[i] > 0) {
      (target as RigidBody).angle += (rx * py - ry * px) * invInertia[i];
    }
  }
  return Math.abs(value);
}
