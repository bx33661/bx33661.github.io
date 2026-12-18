// Small deterministic CART models. Features are always numeric, targets use squared loss.
export type Row = { x: number[]; y: number };
export type Tree = {
  value: number;
  size: number;
  candidates: number[];
  split?: { feature: number; cut: number; left: Tree; right: Tree };
};
export type Settings = {
  depth: number;
  min?: number;
  features?: number;
  rng?: () => number;
  alpha?: number;
  lambda?: number;
};
export const avg = (xs: number[]) => xs.reduce((s, n) => s + n, 0) / xs.length;
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function weight(sum: number, n: number, alpha = 0, lambda = 0) {
  return (Math.sign(sum) * Math.max(0, Math.abs(sum) - alpha)) / (n + lambda);
}
export function fit(rows: Row[], options: Settings): Tree {
  const { depth, min = 1, rng = Math.random, alpha = 0, lambda = 0 } = options;
  const sum = rows.reduce((s, row) => s + row.y, 0);
  const n = rows.length;
  const node: Tree = { value: weight(sum, n, alpha, lambda), size: n, candidates: [] };
  if (depth <= 0 || n < 2 * min || rows.every((r) => r.y === rows[0].y)) return node;
  const pool = rows[0].x.map((_, i) => i);
  while (pool.length > (options.features ?? pool.length)) pool.splice(Math.floor(rng() * pool.length), 1);
  node.candidates = pool;
  // Twice the decrease from zero prediction in the penalized quadratic objective.
  const score = (s: number, count: number) => weight(s, count, alpha, lambda) ** 2 * (count + lambda);
  let best = score(sum, n),
    feature = -1,
    cut = 0;
  for (const f of pool) {
    const sorted = [...rows].sort((a, b) => a.x[f] - b.x[f]);
    let left = 0;
    for (let i = 1; i <= n - min; i++) {
      const a = sorted[i - 1],
        b = sorted[i];
      left += a.y;
      if (i < min || a.x[f] === b.x[f]) continue;
      const gain = score(left, i) + score(sum - left, n - i);
      if (gain > best + 1e-9) {
        best = gain;
        feature = f;
        cut = (a.x[f] + b.x[f]) / 2;
      }
    }
  }
  if (feature >= 0) {
    const child = { ...options, depth: depth - 1 };
    node.split = {
      feature,
      cut,
      left: fit(
        rows.filter((r) => r.x[feature] <= cut),
        child,
      ),
      right: fit(
        rows.filter((r) => r.x[feature] > cut),
        child,
      ),
    };
  }
  return node;
}
export function predict(t: Tree, x: number[]): number {
  while (t.split) {
    const s = t.split;
    t = x[s.feature] <= s.cut ? s.left : s.right;
  }
  return t.value;
}
export const leaves = (t: Tree): number => (t.split ? leaves(t.split.left) + leaves(t.split.right) : 1);
export type Model = (x: number[]) => number;
export const mse = (data: Row[], fn: Model) => avg(data.map((p) => (fn(p.x) - p.y) ** 2));
export const accuracy = (data: Row[], fn: Model) => 100 * avg(data.map((p) => Number(Number(fn(p.x) >= 0.5) === p.y)));
export function forest(data: Row[], count: number, opts: Settings, seed = 42) {
  const rng = random(seed);
  return Array.from({ length: count }, () => {
    const ids = data.map(() => Math.floor(rng() * data.length));
    return {
      ids,
      tree: fit(
        ids.map((i) => data[i]),
        { ...opts, rng },
      ),
    };
  });
}
export function boost(data: Row[], count: number, opts: Settings, rate: number, subsample = 1) {
  const rng = random(902);
  const base = avg(data.map((p) => p.y));
  const residual = data.map((p) => ({ x: p.x, y: p.y - base }));
  const trees = Array.from({ length: count }, () => {
    const sampled = subsample < 1 ? residual.filter(() => rng() < subsample) : residual;
    const tree = fit(sampled.length ? sampled : residual, opts);
    for (const p of residual) p.y -= rate * predict(tree, p.x);
    return tree;
  });
  const at =
    (k: number): Model =>
    (x) => {
      let y = base;
      for (let i = 0; i < k; i++) y += rate * predict(trees[i], x);
      return y;
    };
  return { base, trees, at };
}
function houses(seed: number): Row[] {
  const rng = random(seed);
  return Array.from({ length: 48 }, (_, i) => {
    const area = 42 + 2 * i,
      age = Math.floor(rng() * 21),
      metro = 100 + 100 * Math.floor(rng() * 10);
    return {
      x: [area, age, metro],
      y: Math.round(
        2 * area + 48 + (area > 87 ? 46 : 0) - (age > 10 ? 36 : 0) - (metro > 500 ? 19 : 0) + 32 * (rng() - 0.5),
      ),
    };
  });
}
export const homes = houses(42),
  holdout = houses(943);
export const areaOnly = (rows: Row[]) => rows.map(({ x, y }) => ({ x: [x[0]], y }));
export const train = areaOnly(homes),
  valid = areaOnly(holdout);
export const shapes = ["双月牙", "同心圆", "异或", "双簇", "螺旋"];
export function points(shape: number, noise: number, seed: number, n = 100): Row[] {
  const rng = random(seed);
  const clamp = (x: number) => Math.max(0.01, Math.min(0.99, x + noise * (rng() - 0.5)));
  return Array.from({ length: n }, (_, i) => {
    const y = i % 2,
      u = rng(),
      a = Math.PI * u;
    let x: number, z: number;
    if (shape === 0) {
      x = 0.34 + 0.32 * y + 0.29 * Math.cos(a);
      z = 0.43 + 0.14 * y + (y ? 1 : -1) * 0.29 * Math.sin(a);
    } else if (shape === 1) {
      const r = 0.11 + 0.24 * y + 0.06 * rng();
      x = 0.5 + r * Math.cos(2 * a);
      z = 0.5 + r * Math.sin(2 * a);
    } else if (shape === 2) {
      x = u;
      z = rng();
      return { x: [clamp(x), clamp(z)], y: Number(x > 0.5 !== z > 0.5) };
    } else if (shape === 3) {
      x = 0.29 + 0.42 * y + 0.32 * (u - 0.5);
      z = 0.28 + 0.44 * y + 0.32 * (rng() - 0.5);
    } else {
      const r = 0.04 + 0.39 * u,
        t = 2.5 * a + y * Math.PI;
      x = 0.5 + r * Math.cos(t);
      z = 0.5 + r * Math.sin(t);
    }
    return { x: [clamp(x), clamp(z)], y };
  });
}
// Deliberately corrupted training labels; validation and final evaluation are clean.
export function challenge(seed: number, corrupt = false): Row[] {
  const rng = random(seed);
  return Array.from({ length: 180 }, (_, i) => {
    const x = rng(),
      z = rng(),
      y = Number(x > (z < 0.5 ? 0.3 : 0.7));
    return { x: [x, z], y: corrupt && i % 5 === 0 ? 1 - y : y };
  });
}
