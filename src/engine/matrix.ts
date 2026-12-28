/** 小さな連立 1 次方程式。matrix と rhs は書き換える */
export function solveLinear(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  for (let k = 0; k < n; k++) {
    let pivot = k;
    for (let i = k + 1; i < n; i++) {
      if (Math.abs(matrix[i][k]) > Math.abs(matrix[pivot][k])) pivot = i;
    }
    if (pivot !== k) {
      [matrix[k], matrix[pivot]] = [matrix[pivot], matrix[k]];
      [rhs[k], rhs[pivot]] = [rhs[pivot], rhs[k]];
    }
    const row = matrix[k];
    if (row[k] === 0) continue;
    for (let i = k + 1; i < n; i++) {
      const factor = matrix[i][k] / row[k];
      if (factor === 0) continue;
      const target = matrix[i];
      for (let j = k; j < n; j++) target[j] -= factor * row[j];
      rhs[i] -= factor * rhs[k];
    }
  }
  for (let k = n - 1; k >= 0; k--) {
    let sum = rhs[k];
    for (let j = k + 1; j < n; j++) sum -= matrix[k][j] * rhs[j];
    rhs[k] = matrix[k][k] === 0 ? 0 : sum / matrix[k][k];
  }
  return rhs;
}

export function invertMatrix(matrix: readonly (readonly number[])[]): number[][] {
  const n = matrix.length;
  if (n === 1) return [[1 / matrix[0][0]]];
  const columns = matrix.map((_, j) =>
    solveLinear(
      matrix.map((row) => [...row]),
      matrix.map((__, i) => (i === j ? 1 : 0))
    )
  );
  return columns.map((_, i) => columns.map((column) => column[i]));
}
