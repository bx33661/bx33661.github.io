/** Shrink a leaf's deviation from the mean. The split stays where it is. */
export function shrinkLeaf(mu: number, n: number, alpha: number, lambda: number): number {
  const denom = n + lambda;
  const mu2 = (mu * n) / denom;
  const mag = Math.abs(mu2) - alpha / denom;
  return Math.sign(mu2) * Math.max(0, mag);
}
