export const modes = ["BN", "LN", "IN", "GN"] as const;
export type Mode = (typeof modes)[number];
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export const eps = 1e-5;
export function stats(xs: number[], epsilon = eps, rms = false) {
  const mu = rms ? 0 : avg(xs),
    variance = avg(xs.map((x) => (x - mu) ** 2)),
    scale = Math.sqrt(variance + epsilon);
  const z = xs.map((x) => (x - mu) / scale);
  return { mu, variance, scale, z };
}
// Batch, channel, flattened spatial index. The first entry is the probe.
export function tensor(shift = 0, n = 4) {
  return seq(n * 24).map((i) => {
    const b = Math.floor(i / 24),
      c = Math.floor(i / 6) % 4,
      s = i % 6;
    const x = [6, 2, 4, 8][b] + (b ? shift : 0) + [0, 4, -4, 8][c] + [0, -1, 1, -2, 2, 0][s];
    return { b, c, s, x };
  });
}
export function experiment(mode: Mode, shift = 0, n = 4, groups = 2) {
  const cells = tensor(shift, n).map((p) => {
    const active = mode === "BN" ? p.c === 0 : p.b === 0 && (mode === "LN" || p.c < (mode === "GN" ? 4 / groups : 1));
    return { ...p, active };
  });
  const values = cells.filter((p) => p.active).map((p) => p.x);
  return { cells, values, ...stats(values) };
}
export const batch = (shift = 0) => [6, 2 + shift, 4 + shift, 8 + shift];
export function moving(steps: number, rate: number) {
  const xs = batch(),
    { mu, variance } = stats(xs);
  const history = [{ mean: 0, v: 1 }];
  for (let i = 0; i < steps; i++) {
    const last = history[i];
    history.push({
      mean: (1 - rate) * last.mean + rate * mu,
      v: (1 - rate) * last.v + (rate * variance * xs.length) / (xs.length - 1),
    });
  }
  return history.map(({ mean, v }) => ({ mean, v, out: (6 - mean) / Math.sqrt(v + eps) }));
}
// Gradient with respect to the inputs, given dL/dz, before any affine map.
export function backward(xs: number[], g: number[]) {
  const { z, scale } = stats(xs);
  const a = avg(g),
    b = avg(g.map((v, i) => v * z[i]));
  return g.map((v, i) => (v - a - z[i] * b) / scale);
}
