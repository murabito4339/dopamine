import type { ForceBuffer, ForceContext, ForceLaw } from './core';
import { ELECTROMAGNETIC_LAWS } from './electromagnetism';
import { MECHANICS_LAWS } from './mechanics';
import { FRAME_LAWS } from './referenceFrame';
import { THERMODYNAMIC_LAWS } from './thermodynamics';

/**
 * 力の法則 (ForceLaw) の一覧。分野ごとのファイルに分かれている。
 *
 * 新しい力を足すときは、該当する分野のファイルに ForceLaw を 1 つ書いて一覧に加える。
 * 時間発展 (solver)・エネルギー・運動方程式の表示 (equations) はすべてこの一覧から作られる。
 */
export const FORCE_LAWS: readonly ForceLaw[] = [
  ...MECHANICS_LAWS,
  ...ELECTROMAGNETIC_LAWS,
  ...THERMODYNAMIC_LAWS,
  ...FRAME_LAWS,
];

export * from './core';
export { getEffectiveThrusterForce } from './mechanics';

/** isCoupled 以外の力を合計する。out は呼び出し前の値を捨てて上書きされる */
export function accumulateForces(ctx: ForceContext, out: ForceBuffer): void {
  out.clear();
  for (const law of FORCE_LAWS) {
    if (!law.isCoupled && law.isActive(ctx)) law.apply(ctx, out);
  }
}

/** ほかの力の合計から大きさを決めた力を、out に足し込む */
export function accumulateCoupledForces(ctx: ForceContext, out: ForceBuffer): void {
  for (const law of FORCE_LAWS) {
    if (law.isCoupled && law.isActive(ctx)) law.apply(ctx, out);
  }
}

/** 系のエネルギーが力によって失われたり供給されたりするか */
export function hasNonConservativeForce(ctx: ForceContext): boolean {
  return FORCE_LAWS.some(
    (law) =>
      law.isActive(ctx) &&
      ((!law.potential && !law.isWorkless && !law.isAccountedElsewhere) || law.isDissipative?.(ctx) === true)
  );
}
