import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accuracy,
  boost,
  challenge,
  fit,
  forest,
  homes,
  leaves,
  mse,
  predict,
  train,
  weight,
} from "../src/components/tree-models/model.ts";

test("CART reproduces the article's hand calculation and sends ties left", () => {
  const data = [45, 60, 90, 115].map((a, i) => ({ x: [a], y: [100, 120, 260, 280][i] }));
  const tree = fit(data, { depth: 1 });
  assert.equal(tree.split.cut, 75);
  assert.equal(predict(tree, [75]), 110);
  assert.equal(predict(tree, [96]), 270);
  assert.equal(
    mse(data, () => tree.value),
    6500,
  );
  assert.equal(
    mse(data, (x) => predict(tree, x)),
    100,
  );
  assert.equal(leaves(fit(data, { depth: 8, min: 3 })), 1);
  assert.equal(
    leaves(
      fit(
        [
          { x: [1], y: 0 },
          { x: [1], y: 1 },
        ],
        { depth: 8 },
      ),
    ),
    1,
  );
});
test("bootstrap uses a reproducible prefix, replacement, and per-node candidates", () => {
  const opts = { depth: 4, features: 2 };
  const first = forest(homes, 1, opts)[0];
  assert.deepEqual(first, forest(homes, 4, opts)[0]);
  assert.equal(first.ids.length, homes.length);
  assert.ok(new Set(first.ids).size < homes.length);
  function check(tree) {
    if (!tree.split) return;
    assert.equal(tree.candidates.length, 2);
    assert.ok(tree.candidates.includes(tree.split.feature));
    check(tree.split.left);
    check(tree.split.right);
  }
  check(first.tree);
});
test("residual replay fits the previous ensemble's errors, without mutating data", () => {
  const before = structuredClone(train),
    model = boost(train, 6, { depth: 2 }, 0.2);
  for (let i = 1; i <= 6; i++) {
    const residual = train.map(({ x, y }) => ({ x, y: y - model.at(i - 1)(x) }));
    const h = fit(residual, { depth: 2 });
    for (const { x } of train) assert.ok(Math.abs(model.at(i)(x) - model.at(i - 1)(x) - 0.2 * predict(h, x)) < 1e-8);
    assert.ok(mse(train, model.at(i)) <= mse(train, model.at(i - 1)));
  }
  assert.deepEqual(train, before);
});
test("regularized leaf values and the challenge agree with the lesson", () => {
  assert.equal(weight(8, 1, 2, 1), 3);
  assert.equal(Math.abs(weight(-0.5, 1, 1)), 0);
  assert.equal(weight(-8, 1, 2), -6);
  const data = challenge(42, true),
    val = challenge(77);
  const baseline = boost(data, 40, { depth: 12 }, 1).at(40);
  assert.ok(accuracy(val, baseline) < 90);
  const tuned = boost(data, 10, { depth: 2, min: 10 }, 0.15).at(10);
  assert.ok(accuracy(val, tuned) >= 90);
});
