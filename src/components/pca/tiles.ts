// Original single-channel landscape. Each tile is a sample, each pixel offset a feature.
export const width = 256,
  height = 144;
const size = 8,
  d = size * size,
  columns = width / size;
const indices = Array.from({ length: d }, (_, i) => i);
function pixel(x: number, y: number) {
  const ripple = Math.sin(x * 0.37 + 2 * y) * Math.cos(y * 7.1);
  let v = 65 + 1.93 * y;
  const sun = Math.hypot(x - 165, y - 50);
  if (sun < 28) v = 248;
  else v += 42 * Math.exp(-(sun - 28) / 18);
  const ridge = 69 + 9 * Math.sin(x * 0.031) + 4 * Math.sin(x * 0.12) + Math.sin(x * 0.7);
  if (y > ridge) v = 117 + 0.4 * (y - ridge);
  const peak = 29 + Math.abs(x - 86) * 0.67 + Math.sin(0.32 * x) + 1.3 * Math.sin(x * 0.79);
  if (y > peak) {
    v = 67 + 0.24 * y;
    if (x > 86 + 0.45 * (y - 29) + 4 * Math.sin(y * 0.22)) v += 20;
    if (y < 44 + 5 * Math.cos(x * 0.43) + Math.sin(x)) v = 210;
  }
  if (y > 82 + 5 * Math.sin(x / 17) - 0.001 * (x - 120) ** 2 + 2 * Math.sin(x * 0.21)) v = 48;
  if (y > 92) {
    v = 159 - (y - 92) * 0.95 + 11 * ripple;
    if (Math.abs(x - 165) < 14 + 12 * Math.cos(y * 5) + 5 * ripple) v += 75;
    if (y > 110 + 0.32 * x + 3 * ripple || y > 98 + (256 - x) * 0.34 + 2 * ripple) v = 23;
  }
  for (const tree of [9, 18, 34, 43, 218, 235, 247]) {
    const top = 50 + (tree % 31);
    if (
      y > top &&
      y < 107 &&
      (Math.abs(x - tree) < 1 || (y < 97 && Math.abs(x - tree) < (y - top) * (0.17 + 0.054 * Math.cos(1.7 * y))))
    )
      v = 18;
  }
  return Math.round(v);
}
export const pixels = Array.from({ length: width * height }, (_, i) => pixel(i % width, Math.floor(i / width)));
function offset(t: number, j: number) {
  return (Math.floor(t / columns) * size + Math.floor(j / size)) * width + (t % columns) * size + (j % size);
}
const mul = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
// Cyclic Jacobi rotations diagonalize the real symmetric scatter matrix.
function diagonalize(a: number[][]) {
  const vectors = indices.map((i) => indices.map((j) => Number(i === j)));
  for (let sweep = 0; sweep < 50; sweep++) {
    let changed = false;
    for (let p = 0; p < d; p++)
      for (let q = p + 1; q < d; q++) {
        const off = a[p][q];
        if (Math.abs(off) < 1e-7) continue;
        changed = true;
        const tau = (a[q][q] - a[p][p]) / (2 * off);
        const t = (tau >= 0 ? 1 : -1) / (Math.abs(tau) + Math.hypot(1, tau));
        const c = 1 / Math.hypot(1, t),
          s = t * c;
        a[p][p] -= t * off;
        a[q][q] += t * off;
        a[p][q] = a[q][p] = 0;
        for (let k = 0; k < d; k++) {
          if (k !== p && k !== q) {
            const x = a[p][k],
              y = a[q][k];
            a[p][k] = a[k][p] = c * x - s * y;
            a[q][k] = a[k][q] = s * x + c * y;
          }
          const u = vectors[p][k],
            v = vectors[q][k];
          vectors[p][k] = c * u - s * v;
          vectors[q][k] = s * u + c * v;
        }
      }
    if (!changed) break;
  }
  return indices
    .slice()
    .sort((i, j) => a[j][j] - a[i][i])
    .map((i) => ({ weight: a[i][i], vector: vectors[i] }));
}
export function train() {
  const n = pixels.length / d;
  const blocks = Array.from({ length: n }, (_, i) => indices.map((j) => pixels[offset(i, j)]));
  const mean = indices.map((j) => blocks.reduce((s, row) => s + row[j], 0) / n);
  const centered = blocks.map((row) => row.map((x, j) => x - mean[j]));
  const features = indices.map((j) => centered.map((row) => row[j]));
  const pcs = diagonalize(features.map((x) => features.map((y) => mul(x, y))));
  const total = pcs.reduce((s, v) => s + v.weight, 0);
  const scores = centered.map((row) => pcs.map(({ vector }) => mul(row, vector)));
  function rebuild(k: number) {
    const result = new Float64Array(pixels.length);
    for (let i = 0; i < n; i++) {
      for (const j of indices) {
        let v = mean[j];
        for (let l = 0; l < k; l++) v += scores[i][l] * pcs[l].vector[j];
        result[offset(i, j)] = v;
      }
    }
    return result;
  }
  function inspect(tile: number, k: number) {
    const weights = scores[tile];
    const output = mean.map((v, j) => {
      for (let l = 0; l < k; l++) v += weights[l] * pcs[l].vector[j];
      return v;
    });
    const source = blocks[tile];
    const errors = output.map((value, j) => Math.abs(source[j] - value));
    const rmse = Math.sqrt(mul(errors, errors) / d);
    return { source, output, errors, rmse, weights };
  }
  return {
    rebuild,
    inspect,
    mean,
    basis: pcs.map((pc) => pc.vector),
    ratios: pcs.map((p) => p.weight / total),
    cost: (k: number) => d + (n + d) * k,
  };
}
