import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avg,
  eps,
  seq,
  experiment,
  batch,
  backward,
  moving,
  stats,
} from "../src/interactive/essays/normalization/model.ts";
function close(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, a + " != " + b);
}
test("normalization: probe and changing peers in the 96-cell tensor", () => {
  const a = experiment("BN"),
    b = experiment("BN", 8);
  assert.equal(a.cells.length, 96);
  assert.deepEqual(a.cells.slice(0, 24), b.cells.slice(0, 24));
  assert.equal(a.mu, 5);
  assert.equal(b.mu, 11);
  close(a.variance, 20 / 3);
  close(b.variance, 44 / 3);
  close(a.z[0], 0.387298044);
  close(b.z[0], -1.305581975);
  close(experiment("BN", 4 / 3).z[0], 0);
});
test("normalization: membership not count determines the result", () => {
  for (const [mode, len, out] of [
    ["LN", 24, -0.429668825],
    ["IN", 6, 0],
    ["GN", 12, -0.840167309],
  ]) {
    const a = experiment(mode);
    assert.equal(a.values.length, len);
    close(a.z[0], out);
    assert.deepEqual(a.z, experiment(mode, 8).z);
  }
  assert.deepEqual(experiment("BN", 2, 1).z, experiment("IN").z);
  assert.deepEqual(experiment("GN", 0, 4, 1).values, experiment("LN").values);
  assert.deepEqual(experiment("GN", 0, 4, 4).values, experiment("IN").values);
});
test("normalization: zero spread, epsilon and centering", () => {
  for (const d of [0, 0.001, 0.01, 0.1, 1]) {
    const { z, variance } = stats([6 - d, 6, 6 + d]);
    close(avg(z), 0);
    close(avg(z.map((v) => v * v)), variance / (variance + eps));
  }
  close(stats([5.999, 6, 6.001]).z[2], Math.sqrt(3 / 32));
  assert.deepEqual(stats([6, 6, 6]).z, [0, 0, 0]);
});
test("normalization: batch forward and running sample variance differ", () => {
  const log = moving(100, 0.1);
  close(log[1].mean, 0.5);
  close(log[1].v, 0.9 + (0.1 * 20) / 3);
  close(log[100].mean, 5 * (1 - 0.9 ** 100));
  close(moving(1, 1)[1].v, 20 / 3);
  close(stats(batch()).variance, 5);
  close(stats(batch(8)).variance, 13);
});
test("normalization: each cross-sample gradient agrees with central differences", () => {
  for (const g of [
    [1, 0, 0, 0],
    [1, 1, 1, 1],
    [-0.2, 3, 0.5, 0.1],
  ]) {
    const dx = backward(batch(), g);
    close(avg(dx), 0);
    for (const i of seq(4)) {
      const loss = (d) => stats(batch().map((v, j) => (j === i ? v + d : v))).z.reduce((s, v, k) => s + v * g[k], 0);
      close(dx[i], (loss(1e-5) - loss(-1e-5)) / 2e-5);
    }
  }
  close(backward(batch(), [1, 0, 0, 0])[3], -0.178885125);
});
test("normalization: LN removes mean shifts while RMS keeps the original zero", () => {
  const a = [1, 2, 3, 4],
    b = a.map((v) => v + 3);
  assert.deepEqual(stats(a).z, stats(b).z);
  close(stats(b, eps, true).z[0], 4 / Math.sqrt(31.5 + eps));
  assert.notDeepEqual(stats(a, eps, true).z, stats(b, eps, true).z);
});
