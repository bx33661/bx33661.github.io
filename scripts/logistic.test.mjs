import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  score,
  reference,
  sigmoid,
  logit,
  loss,
  fit,
  update,
  predict,
  tiny,
  metrics,
  quality,
  bins,
  sweep,
  train,
  valid,
  test as heldOut,
} from "../src/components/logistic/model.ts";
const close = (a, b, e = 1e-7) => assert.ok(Math.abs(a - b) < e, a + " != " + b);
test("observatory: the threshold translates a linear level set without changing probability", () => {
  close(sigmoid(score(reference, 6, 4)), 0.57444252);
  for (const t of [0.05, 0.25, 0.5, 0.75, 0.95])
    for (let y = 0; y <= 10; y++) {
      const x = 5 + (logit(t) - 0.5 * (y - 5)) / 0.8;
      close(sigmoid(score(reference, x, y)), t);
    }
  for (const z of [-1000, -1, 0, 1, 1000])
    for (const h of [0, 1]) {
      close(loss(z, h), loss(-z, 1 - h));
      close((loss(z + 0.0001, h) - loss(z - 0.0001, h)) / 0.0002, sigmoid(z) - h);
    }
});
test("L2 gradients agree with finite differences and leave the intercept unpenalized", () => {
  const rows = sample(30, 9),
    w = [0.7, -1.2, 1.4],
    lambda = 0.2;
  const objective = (v) => quality(predict(rows, v)).ce + (lambda * (v[1] ** 2 + v[2] ** 2)) / 2;
  const grad = update(rows, w, lambda, 1).grad;
  grad.forEach((g, i) => {
    const f = (dx) => objective(w.map((a, j) => (i === j ? a + dx : a)));
    close((f(0.00001) - f(-0.00001)) / 0.00002, g);
  });
  close(fit(tiny(), 0, 1, 1)[1], 0.25);
  close(fit(tiny(), 0, 200, 1)[1], 0.419617625);
  assert.ok(fit(tiny(true), 0, 200, 1)[1] > 4.66);
  assert.ok(fit(tiny(true), 0.2, 200, 1)[1] < 2);
});
test("reference probabilities: calibration, error costs, undefined precision, ties", () => {
  const a = predict(valid, reference),
    b = predict(valid, reference, 2);
  const m = metrics(a, 0.5, 3),
    n = metrics(a, 0.75, 3);
  assert.deepEqual([m.tp, m.fp, m.fn, m.tn, m.total, n.tp, n.fp, n.fn, n.total], [30, 6, 6, 38, 24, 26, 1, 10, 13]);
  assert.equal(metrics(a, 1, 3).precision, null);
  assert.equal(metrics(a, 0, 3).recall, 1);
  assert.deepEqual(
    bins(a).map((x) => x.n),
    [27, 13, 8, 8, 24],
  );
  assert.equal(quality(a).auc, quality(b).auc);
  assert.ok(quality(a).brier < quality(b).brier);
  assert.equal(quality(predict(valid, [0, 0, 0])).auc, 0.5);
  assert.equal(metrics(predict(valid, [0, 0, 0]), 0.5, 1).recall, 1);
});
test("lab: ROC area, cost sweep and locked test-set example", () => {
  for (const l of [0, 0.02, 0.2, 2]) {
    const w = fit(train, l),
      rows = predict(valid, w);
    const { curve, best, roc } = sweep(rows, 3);
    close(
      quality(rows).auc,
      roc.slice(1).reduce((sum, r, i) => sum + ((r.fpr - roc[i].fpr) * (r.recall + roc[i].recall)) / 2, 0),
    );
    assert.ok(
      curve.every((r, i) => r.total >= best.total && (!i || (r.fp <= curve[i - 1].fp && r.fn >= curve[i - 1].fn))),
    );
    if (!l) {
      assert.deepEqual([curve[50].total, curve[75].total, best.i, best.total], [33, 15, 67, 12]);
      assert.equal(metrics(predict(heldOut, w), best.i / 100, 3).total, 48);
    }
  }
});
