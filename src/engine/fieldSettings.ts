import type { FieldSettings } from './types';

/** 場と座標系の初期値（場はなし、慣性系）。呼ぶたびに新しいオブジェクトを返す */
export function createFieldSettings(): FieldSettings {
  return {
    quadraticDrag: 0,
    electricFieldX: 0,
    electricFieldY: 0,
    magneticField: 0,
    coulombEnabled: true,
    coulombK: 5,
    wireK: 0.5,
    frame: {
      kind: 'inertial',
      omega: 1,
      accelX: 3,
      accelY: 0,
      viewFromInertial: false,
    },
  };
}
