import assert from "node:assert/strict";
import { test } from "node:test";
import { fields, methods, regression, simulate } from "../src/components/descent/math.ts";

test("all displayed gradients agree with central differences", () => {
  for (const f of Object.values(fields))
    for (const [x, y] of [[0.4, -0.68], f.start, [0, 0]]) {
      const h = 1e-5,
        [dx, dy] = f.gradient(x, y);
      assert.ok(Math.abs(dx - (f.value(x + h, y) - f.value(x - h, y)) / (2 * h)) < 1e-6, f.title);
      assert.ok(Math.abs(dy - (f.value(x, y + h) - f.value(x, y - h)) / (2 * h)) < 1e-6, f.title);
    }
});
test("GD uses simultaneous updates and the article's valley example", () => {
  const f = fields.valley,
    run = simulate(f, f.start, 0.18, "GD", 60);
  assert.equal(run.points.length, 61);
  assert.ok(Math.abs(run.points[1][1] + 0.976) < 1e-10);
  assert.ok(run.losses.every((n, i) => i === 0 || n < run.losses[i - 1]));
  const fit = fields.fit,
    sol = simulate(fit, fit.start, fit.rate, "GD", 100);
  assert.ok(regression(...sol.points.at(-1)).grad.every((x) => Math.abs(x) < 1e-7));
});
test("saddle, minimum and off-map states stay distinct", () => {
  assert.equal(simulate(fields.saddle, [0, 0], 0.17, "GD", 60).losses.at(-1), 0.25);
  assert.ok(simulate(fields.saddle, [0, 0.04], 0.17, "GD", 60).losses.at(-1) < 0.001);
  assert.equal(fields.banana.value(1, 1), 0);
  assert.equal(fields.four.value(3, 2), 0);
  const r = simulate(fields.valley, fields.valley.start, 0.6, "GD", 120);
  assert.ok(r.escaped);
  assert.equal(r.points.length, 1);
});
test("optimizer runs are deterministic, finite and keep their own history", () => {
  for (const method of methods) {
    for (const f of Object.values(fields)) {
      const run = simulate(f, f.start, f.rate, method, 120);
      assert.deepEqual(run, simulate(f, f.start, f.rate, method, 120));
      assert.ok(run.losses.every(Number.isFinite));
      assert.equal(run.losses.length, run.points.length);
    }
  }
  const f = fields.fit;
  assert.notDeepEqual(simulate(f, f.start, 0.18, "SGD", 15, 4), simulate(f, f.start, 0.18, "SGD", 15));
});
