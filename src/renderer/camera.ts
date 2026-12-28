import type { Vec2, WorldState } from '../engine/types';

export interface Camera {
  x: number;
  y: number;
  pixelsPerMeter: number;
  /** ワールドを原点まわりに回して描く角度 (rad)。回転系を慣性系から見るときに使う */
  rotation?: number;
}

/** 「慣性系から見る」が有効な回転系では、座標系の回転角だけ視点を回す */
export function getViewRotation(world: WorldState): number {
  const { frame } = world.settings;
  return frame.kind === 'rotating' && frame.viewFromInertial ? (world.frameAngle ?? 0) : 0;
}

export function rotate(x: number, y: number, angle: number): Vec2 {
  if (angle === 0) return { x, y };
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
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
