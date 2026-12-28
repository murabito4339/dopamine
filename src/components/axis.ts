/** 1・2・5 × 10^n の、きりのよい目盛りの間隔 */
export function niceStep(span: number, count: number): number {
  const raw = span / count;
  const base = 10 ** Math.floor(Math.log10(raw));
  return base * ([1, 2, 5].find((m) => m * base >= raw) ?? 10);
}
