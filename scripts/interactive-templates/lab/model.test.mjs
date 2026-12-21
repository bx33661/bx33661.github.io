import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultParams, evaluate, sampleCurve } from "./model.ts";

test("__SLUG__: evaluate and sampleCurve stay consistent", () => {
  assert.equal(evaluate(0, defaultParams), defaultParams.bias);
  assert.equal(evaluate(1, { weight: 2, bias: -0.5 }), 1.5);
  const curve = sampleCurve(defaultParams, 11);
  assert.equal(curve.length, 11);
  assert.equal(curve[0].x, -2);
  assert.equal(curve[curve.length - 1].x, 2);
});
