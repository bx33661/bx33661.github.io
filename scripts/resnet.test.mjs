import assert from "node:assert/strict";
import { test } from "node:test";
import { block, trace, evaluate, train, axes, projection, validation } from "../src/interactive/essays/resnet/model.ts";

test("resnet: zero branch, cut shortcut and exact cancellation are different experiments", () => {
  assert.deepEqual(block(5, -0.2), { direct: 5, residual: -1, output: 4 });
  assert.equal(block(5, -0.2, false).output, -1);
  assert.equal(block(5, 0).output, 5);
  assert.equal(block(5, 0, false).output, 0);
  assert.equal(block(5, -1).output, 0);
});
test("resnet: trace agrees with perturbing a stack's input", () => {
  for (const a of [-1, -0.2, 0, 0.1])
    for (const skip of [true, false]) {
      const chain = trace(a, 16, skip);
      let lo = 5,
        hi = 5.001;
      for (const gradient of chain) {
        assert.ok(Math.abs((hi - lo) / 0.001 - gradient) < 1e-9);
        lo = block(lo, a, skip).output;
        hi = block(hi, a, skip).output;
      }
    }
  assert.equal(trace(-0.2, 8, true).at(-1).toFixed(4), "0.1678");
  assert.equal(trace(0.1, 16, true).at(-1).toFixed(2), "4.59");
});

test("resnet: ImageNet table, directional gains and projection cost match the text", () => {
  const [a, b] = validation;
  assert.equal((b.plain - a.plain).toFixed(2), "0.60");
  assert.equal((b.plain - b.skip).toFixed(2), "3.51");
  assert.equal((a.skip - b.skip).toFixed(2), "2.85");
  assert.equal((axes(8, 0).length / axes(8, 90).length).toFixed(2), "6.88");
  assert.deepEqual(projection(128), { weights: 8192, macs: 6422528 });
});
test("resnet: finite differences agree with all partials, including a zero factor", () => {
  for (const skip of [true, false]) {
    const weights = [-0.25, 0.45, -Number(skip), 0.3];
    const { gradient } = evaluate(weights, skip);
    gradient.forEach((g, i) => {
      const lossAt = (delta) =>
        evaluate(
          weights.map((w, j) => (i === j ? w + delta : w)),
          skip,
        ).loss;
      assert.ok(Math.abs(g - (lossAt(1e-5) - lossAt(-1e-5)) / 2e-5) < 1e-9);
    });
  }
});
test("resnet: control uses the same initial function at every depth", () => {
  for (let depth = 1; depth <= 16; depth++) {
    const plain = train(depth, false, true, 0.04);
    const skip = train(depth, true, true, 0.04);
    assert.equal(plain.length, 81);
    skip.forEach((s, i) => assert.ok(Math.abs(plain[i].prediction - s.prediction) < 1e-12));
  }
  const plain = train(8, false, false, 0.04),
    res = train(8, true, false, 0.04);
  assert.equal(plain[0].gradient[0].toExponential(2), "-2.98e-9");
  assert.equal(res[0].gradient[0].toFixed(2), "1.26");
  assert.ok(res[0].loss > plain[0].loss && res[80].loss < 1e-12 && plain[80].loss > 0.31);
});
