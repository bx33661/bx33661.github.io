export type Night = { x: number; y: number; hit: number };
export type Forecast = Night & { z: number; p: number };
export type Weights = [number, number, number];
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
export const logit = (p: number) => Math.log(p / (1 - p));
export const loss = (z: number, hit: number) => Math.max(z, 0) - z * hit + Math.log1p(Math.exp(-Math.abs(z)));
export const reference: Weights = [0, 0.8, 0.5];
export const score = ([b, w, v]: Weights, x: number, y: number) => b + w * (x - 5) + v * (y - 5);
export function sample(n: number, seed: number) {
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  return seq(n).map(() => {
    const x = Math.round(rng() * 100) / 10,
      y = Math.round(rng() * 100) / 10;
    return { x, y, hit: Number(rng() < sigmoid(score(reference, x, y))) };
  });
}
export const train = sample(48, 188);
export const valid = sample(80, 321);
export const test = sample(200, 702);
export function predict(rows: Night[], weights: Weights, scale = 1): Forecast[] {
  return rows.map((r) => {
    const z = scale * score(weights, r.x, r.y);
    return { ...r, z, p: sigmoid(z) };
  });
}
export function update(rows: Night[], weights: Weights, lambda: number, rate: number) {
  const [b, w, v] = weights;
  let db = 0,
    dw = lambda * w,
    dv = lambda * v;
  for (const { x, y, p, hit } of predict(rows, weights)) {
    const d = (p - hit) / rows.length;
    db += d;
    dw += d * (x - 5);
    dv += d * (y - 5);
  }
  return { grad: [db, dw, dv], next: [b - rate * db, w - rate * dw, v - rate * dv] as Weights };
}
export function fit(rows: Night[], lambda: number, steps = 400, rate = 0.18) {
  let weights: Weights = [0, 0, 0];
  for (let i = 0; i < steps; i++) weights = update(rows, weights, lambda, rate).next;
  return weights;
}
export function metrics(rows: Forecast[], t: number, cost: number) {
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (const { hit, p } of rows) {
    if (p >= t) {
      if (hit) tp++;
      else fp++;
    } else if (hit) fn++;
    else tn++;
  }
  return {
    tp,
    fp,
    tn,
    fn,
    total: cost * fp + fn,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp / (tp + fn),
    fpr: fp / (tn + fp),
  };
}
export const average = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
export function quality(rows: Forecast[]) {
  let wins = 0,
    pairs = 0;
  for (const a of rows)
    if (a.hit)
      for (const b of rows)
        if (!b.hit) {
          pairs++;
          wins += a.z > b.z ? 1 : a.z === b.z ? 0.5 : 0;
        }
  return {
    auc: wins / pairs,
    brier: average(rows.map((r) => (r.p - r.hit) ** 2)),
    ce: average(rows.map((r) => loss(r.z, r.hit))),
  };
}
export function bins(rows: Forecast[]) {
  return seq(5).map((i) => {
    const group = rows.filter((r) => Math.min(4, Math.floor(r.p * 5)) === i);
    return {
      n: group.length,
      p: group.length ? average(group.map((r) => r.p)) : 0,
      obs: group.length ? average(group.map((r) => r.hit)) : 0,
    };
  });
}
export function sweep(rows: Forecast[], cost: number) {
  const curve = seq(101).map((i) => ({ ...metrics(rows, i / 100, cost), i }));
  const best = curve.reduce((a, b) => (b.total < a.total ? b : a));
  const roc = [1, ...Array.from(new Set(rows.map((r) => r.p))).sort((a, b) => b - a)].map((t) =>
    metrics(rows, t, cost),
  );
  return { curve, best, roc };
}
export function tiny(separated = false) {
  return [-2, -1, 1, 2].map((x, i) => ({ x: x + 5, y: 5, hit: (separated ? [0, 0, 1, 1] : [0, 1, 0, 1])[i] }));
}
export const names = ["概率", "训练", "代价", "错判", "校准", "实验室"];
