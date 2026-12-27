import type { BodyShape, RigidBody, Vec2 } from './types';

/**
 * 形状の重心を (0, 0) としたローカル頂点配列（反時計回り）を返す。円の場合は空配列。
 */
export function getLocalVertices(shape: BodyShape): Vec2[] {
  switch (shape.kind) {
    case 'circle':
      return [];

    case 'rect': {
      const hw = shape.width / 2;
      const hh = shape.height / 2;
      return [
        { x: -hw, y: -hh },
        { x: hw, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ];
    }

    case 'right-triangle': {
      // 直角が左下の三角形の重心を原点に配置
      const w = shape.width;
      const h = shape.height;
      return [
        { x: -w / 3, y: -h / 3 },
        { x: (2 * w) / 3, y: -h / 3 },
        { x: -w / 3, y: (2 * h) / 3 },
      ];
    }

    case 'equilateral-triangle': {
      const s = shape.size;
      const h = (Math.sqrt(3) / 2) * s;
      return [
        { x: -s / 2, y: -h / 3 },
        { x: s / 2, y: -h / 3 },
        { x: 0, y: (2 * h) / 3 },
      ];
    }
  }
}

/**
 * 剛体の重心周りの慣性モーメント I (kg·m^2) を計算する
 */
export function computeBodyInertia(shape: BodyShape, mass: number): number {
  const m = Math.max(0.01, mass);
  switch (shape.kind) {
    case 'circle':
      return 0.5 * m * shape.radius * shape.radius;
    case 'rect':
      return (m * (shape.width * shape.width + shape.height * shape.height)) / 12;
    case 'right-triangle':
      return (m * (shape.width * shape.width + shape.height * shape.height)) / 18;
    case 'equilateral-triangle':
      return (m * shape.size * shape.size) / 12;
  }
}

/**
 * 剛体のワールド座標系での頂点配列を返す
 */
export function getWorldVertices(body: RigidBody): Vec2[] {
  const local = getLocalVertices(body.shape);
  if (local.length === 0) return [];
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return local.map((v) => ({
    x: body.x + v.x * cos - v.y * sin,
    y: body.y + v.x * sin + v.y * cos,
  }));
}

/**
 * 広域判定（バウンディングサークル）用の最大半径
 */
export function getBoundingRadius(shape: BodyShape): number {
  switch (shape.kind) {
    case 'circle':
      return shape.radius;
    case 'rect':
      return Math.hypot(shape.width / 2, shape.height / 2);
    case 'right-triangle':
      return Math.hypot((2 * shape.width) / 3, (2 * shape.height) / 3);
    case 'equilateral-triangle':
      return (shape.size * Math.sqrt(3)) / 3;
  }
}