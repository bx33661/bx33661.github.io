export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
export const soft = (x: number, t: number) => Math.sign(x) * Math.max(0, Math.abs(x) - t);
export type Row = { x: number[]; y: number };
export const four = [40, 56, 52, 72].map((y, i) => ({ x: 20 + i * 2, y }));
export function line(w: number, c: number) {
  const rows = four.map(({ x, y }) => {
    const prediction = c + (x - 23) * w;
    return { x, y, prediction, error: y - prediction };
  });
  return { rows, rss: rows.reduce((s, r) => s + r.error ** 2, 0) };
}
export const twins = [-3, -2, -1, 0, 0, 1, 2, 3].map((u, i) => {
  const v = [1, -1, -1, 1, 1, -1, -1, 1][i],
    w = [1, 1, -1, -1, -1, -1, 1, 1][i];
  return { x: [24 + u + 0.1 * v, 24 + u - 0.1 * v], y: 56 + 4 * u + 2 * v + 2 * w };
});
// Centering removes the intercept from the penalized optimization.
// Gram matrix and cross products use 1/n, matching the essay's objective.
export function prepare(rows: Row[], standard = true) {
  const n = rows.length,
    cols = range(rows[0].x.length);
  const center = cols.map((j) => mean(rows.map((r) => r.x[j])));
  const average = mean(rows.map((r) => r.y));
  const scale = cols.map((j) => (standard ? Math.sqrt(mean(rows.map((r) => (r.x[j] - center[j]) ** 2))) || 1 : 1));
  const z = cols.map((j) => rows.map((r) => (r.x[j] - center[j]) / scale[j]));
  const gram = z.map((col) => z.map((v) => dot(col, v) / n));
  const target = z.map(
    (col) =>
      dot(
        col,
        rows.map((r) => r.y - average),
      ) / n,
  );
  function solve(lambda: number, mix: number) {
    const l1 = lambda * mix,
      l2 = lambda * (1 - mix);
    const weights = cols.map(() => 0);
    let converged = false;
    for (let iter = 0; iter < 200000; iter++) {
      let maxChange = 0;
      for (const j of cols) {
        const old = weights[j],
          diag = gram[j][j];
        const partial = target[j] - dot(gram[j], weights) + diag * old;
        weights[j] = diag ? soft(partial, l1) / (diag + l2) : 0;
        maxChange = Math.max(maxChange, Math.abs(old - weights[j]));
      }
      if (maxChange < 1e-10) {
        converged = true;
        break;
      }
    }
    if (!converged) throw new Error("Coordinate descent did not converge");
    const coef = weights.map((v, j) => v / scale[j]);
    const intercept = average - dot(center, coef);
    const predict = (x: number[]) => intercept + dot(x, coef);
    const mse = (data: Row[]) => mean(data.map((r) => (r.y - predict(r.x)) ** 2));
    return { weights, coef, intercept, predict, mse };
  }
  return { center, scale, average, gram, target, solve };
}
export function twinFit(change = 0, lambda = 0) {
  // For these eight rows X'X/n has eigenvalues 7 and .02.
  const common = (2 * 7) / (7 + lambda),
    contrast = ((10 + change * 0.625) * 0.02) / (0.02 + lambda);
  const coef = [common + contrast, common - contrast];
  const prediction = (a: number, b: number) => 56 + change / 8 + (a - 24) * coef[0] + (b - 24) * coef[1];
  const rmse = Math.sqrt(mean(twins.map((r, i) => (r.y + (i === 3 ? change : 0) - prediction(r.x[0], r.x[1])) ** 2)));
  return { common, contrast, coef, prediction, rmse };
}
export function orthogonal(lambda: number, mix: number) {
  return [4, 1.5].map((v) => soft(v, lambda * mix) / (1 + lambda * (1 - mix)));
}
export const featureNames = ["温度 A", "温度 B", "周末", "风速", "计数器", "照度"];
export const lambdas = [0, 0.01, 0.03, 0.06, 0.1, 0.18, 0.32, 0.56, 1, 1.8, 3.2, 5.6, 10, 18, 32];
export function simulate(seed: number, n: number) {
  let s = seed;
  const random = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  const noise = () => random() + random() + random() + random() - 2;
  return range(n).map(() => {
    const t = 24 + 6 * noise(),
      weekend = Number(random() < 2 / 7);
    const x = [t + 1.5 * noise(), t + 1.5 * noise(), weekend, 6 + 3 * noise(), 100 * random(), 300 + 120 * noise()];
    return { x, y: Math.max(0, Math.round(56 + 3 * (t - 24) + 7 * weekend + 10 * noise())) };
  });
}
export const train = simulate(1729, 30);
export function validate(rows: Row[], mix: number, standard: boolean) {
  const full = prepare(rows, standard);
  const folds = range(5).map((i) => ({
    model: prepare(
      rows.filter((_, j) => j % 5 !== i),
      standard,
    ),
    valid: rows.filter((_, j) => j % 5 === i),
  }));
  return lambdas.map((lambda) => {
    const model = full.solve(lambda, mix);
    const predictions = folds.map((f) => {
      const fit = f.model.solve(lambda, mix);
      return f.valid.map((r) => fit.predict(r.x));
    });
    const errors = predictions.map((est, i) => mean(est.map((y, j) => (y - folds[i].valid[j].y) ** 2)));
    return {
      lambda,
      weights: model.weights,
      model,
      train: Math.sqrt(model.mse(rows)),
      cv: Math.sqrt(mean(errors)),
      errors,
      predictions,
    };
  });
}
