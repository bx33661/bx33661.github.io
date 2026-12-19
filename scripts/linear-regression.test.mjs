import assert from "node:assert/strict";
import { test } from "node:test";
import {
  line,
  twins,
  twinFit,
  prepare,
  orthogonal,
  train,
  validate,
  simulate,
  lambdas,
} from "../src/components/linear/model.ts";
function close(a, b, eps = 1e-7) {
  assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
}
test("centered line: the RSS identity includes the intercept and slope penalties", () => {
  for (const w of [0, 2, 4.6, 6, 8])
    for (const c of [45, 55, 60, 65]) close(line(w, c).rss, 100.8 + 20 * (w - 4.6) ** 2 + 4 * (c - 55) ** 2);
  close(line(4.6, 55).rows[2].error ** 2, 57.76);
});
test("two sensors: spectral solution matches independently fitted Ridge for every day-4 edit", () => {
  for (let delta = -16; delta <= 8; delta++) {
    const rows = twins.map((r, i) => ({ ...r, y: r.y + (i === 3 ? delta : 0) }));
    const stats = prepare(rows, false);
    for (const lambda of [0, 0.02, 0.18, 7, 100]) {
      const direct = twinFit(delta, lambda),
        iterative = stats.solve(lambda, 0);
      direct.coef.forEach((v, i) => close(v, iterative.coef[i]));
      close(direct.prediction(25, 23), iterative.predict([25, 23]));
      close(direct.rmse, Math.sqrt(iterative.mse(rows)));
    }
  }
});
test("soft threshold is exact, including both signs and the corner", () => {
  const data = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map((x) => ({ x, y: 9 + 4 * x[0] - 1.5 * x[1] }));
  const stats = prepare(data);
  for (const mix of [0, 0.5, 1])
    for (const l of [0, 1.45, 1.5, 1.55, 4, 4.5]) {
      const [a, b] = orthogonal(l, mix),
        fit = stats.solve(l, mix);
      close(a, fit.coef[0]);
      close(-b, fit.coef[1]);
      close(fit.intercept, 9);
    }
  assert.equal(orthogonal(1.5, 1)[1], 0);
});
test("standardizing eliminates unit dependence and ignores constant columns", () => {
  for (const mix of [0, 0.5, 1]) {
    const a = prepare(twins).solve(0.18, mix);
    const b = prepare(twins.map((r) => ({ x: [r.x[0], 10 * r.x[1], 4], y: r.y }))).solve(0.18, mix);
    close(a.predict([25, 23]), b.predict([25, 230, 4]));
    close(b.weights[2], 0);
  }
});
test("all six regularization paths meet first order conditions; validation predictions never use held-out targets", () => {
  for (const std of [true, false])
    for (const mix of [0, 0.5, 1]) {
      const { gram, target } = prepare(train, std);
      for (const row of validate(train, mix, std)) {
        const { weights: w, lambda: l } = row;
        w.forEach((v, j) => {
          const grad = gram[j].reduce((s, g, i) => s + g * w[i], 0) - target[j] + l * (1 - mix) * v;
          if (v === 0) assert.ok(Math.abs(grad) <= l * mix + 1e-6);
          else close(grad, -l * mix * Math.sign(v), 1e-6);
        });
      }
    }
  const path = validate(train, 0, true);
  const altered = validate(
    train.map((r, i) => (i % 5 === 0 ? { x: r.x.map((v) => v + 100), y: r.y + 100 } : r)),
    0,
    true,
  );
  const targetOnly = validate(
    train.map((r, i) => (i % 5 === 0 ? { ...r, y: r.y + 100 } : r)),
    0,
    true,
  );
  for (let i = 0; i < lambdas.length; i++) {
    assert.deepEqual(path[i].predictions[0], targetOnly[i].predictions[0]);
    const diff = altered[i].predictions[0][0] - path[i].predictions[0][0];
    path[i].predictions[0].forEach((v, k) => close(altered[i].predictions[0][k] - v, diff));
  }
  const best = path.reduce((a, b) => (a.cv < b.cv ? a : b));
  assert.equal(best.lambda, 0.18);
  assert.equal(best.cv.toFixed(3), "8.351");
  assert.equal(Math.sqrt(best.model.mse(simulate(91, 120))).toFixed(3), "6.850");
});
