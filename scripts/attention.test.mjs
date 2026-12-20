import assert from "node:assert/strict";
import { test } from "node:test";
import { attend, sensitivity, softmax, sequence } from "../src/components/attention/model.ts";

const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, a + " != " + b);
test("attention: worked example, midpoint tie, value-only edit, second head", () => {
  const a = attend(),
    b = attend(3, { mix: 0.5 }),
    c = attend(3, { speed: 5 });
  assert.deepEqual(a.scores, [2, -1, 0, 0, 1]);
  near(a.weights[0], 0.592298786);
  near(a.out[0], 0.51214, 1e-5);
  near(a.out[1], 0.465278, 1e-5);
  near(b.weights[0], b.weights[2]);
  near(b.weights[2], b.weights[4]);
  assert.deepEqual(c.weights, a.weights);
  near(c.out[1] - a.out[1], 3 * a.weights[4]);
  near(attend(3, { second: true }).out[1], 0.870912, 1e-5);
  near(attend(3, { raw: true }).weights[0], 0.7269, 1e-4);
});
test("attention: row normalization, future mask and temperature ratios", () => {
  for (const i of sequence)
    for (const temperature of [0.25, 1, 3]) {
      const { weights } = attend(i, { temperature, causal: true });
      near(
        weights.reduce((a, b) => a + b),
        1,
      );
      weights.slice(i + 1).forEach((v) => assert.equal(v, 0));
      if (i === 3) near(weights[0] / weights[2], Math.exp(2 / temperature));
    }
  near(attend(3, { causal: true }).weights[0], 0.75731, 1e-5);
  assert.deepEqual(softmax([-1, 0, 1]), softmax([999, 1000, 1001]));
  assert.throws(() => softmax([-Infinity, -Infinity]), RangeError);
});
test("attention: permutation equivariance and the distance counterexample", () => {
  for (const [i, j] of [2, 1, 0, 3, 4].entries())
    for (const coord of [0, 1]) {
      near(attend(i, { swap: true }).out[coord], attend(j).out[coord]);
    }
  near(attend(3, { distance: 1 }).out[0], 0);
  near(attend(3, { distance: 1, swap: true }).out[0], 0.553876, 1e-5);
});
test("attention: central differences, shift invariance and leave-one-out formula", () => {
  const { out, v, weights } = attend();
  let sum = 0;
  for (const j of sequence) {
    const eps = 1e-5;
    const d = sensitivity(j, 0).derivative;
    near(d, (sensitivity(j, eps).actual - sensitivity(j, -eps).actual) / (2 * eps));
    sum += d;
    const other = attend(3, { omit: j });
    assert.equal(other.weights[j], 0);
    for (const k of [0, 1]) near(other.out[k], (out[k] - weights[j] * v[j][k]) / (1 - weights[j]));
  }
  near(sum, 0);
});
