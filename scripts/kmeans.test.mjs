import { test } from "node:test";
import assert from "node:assert/strict";
import { d2, solve, samples, start, initialize, silhouettes, trialSeries } from "../src/components/kmeans/model.ts";

const points = samples(),
  frames = solve(points, start);
test("K-means: recompute each change of assignment and the cost of moving centroids", () => {
  const swaps = [];
  for (let i = 1; i < frames.length; i += 2) {
    const prev = frames[i - 1],
      moved = frames[i],
      next = frames[i + 1];
    assert.deepEqual(moved.labels, prev.labels);
    const gain = moved.centers.reduce((sum, c, j) => sum + (prev.count[j] * d2(prev.centers[j], c)) / 3600, 0);
    assert.ok(Math.abs(prev.cost - moved.cost - gain) < 1e-8);
    swaps.push(next.labels.filter((v, j) => v !== prev.labels[j]).length);
    points.forEach((p, j) => assert.ok(d2(p, next.centers[next.labels[j]]) <= d2(p, moved.centers[moved.labels[j]])));
  }
  assert.deepEqual(swaps, [25, 11, 22, 20, 0]);
  assert.deepEqual(
    frames.slice(0, 3).map((f) => (d2(points[6], f.centers[f.labels[6]]) / 3600).toFixed(3)),
    ["4.019", "5.467", "1.732"],
  );
});
test("K-means: initialization experiment reproduces both the misses and the successes", () => {
  const misses = (plus) => trialSeries(points, plus).flatMap((v, i) => (v > 131.787 ? [i + 1] : []));
  assert.deepEqual(misses(false), [31, 33, 39, 42, 44, 46, 47, 48]);
  assert.deepEqual(misses(true), [2, 13]);
});
test("K-means: silhouette excludes self, handles a singleton, and is undefined at K=1", () => {
  const simple = [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 10, y: 0 },
  ];
  assert.deepEqual(silhouettes(simple, solve(simple, [simple[0], simple[2]])[0]).scores, [0.8, 0.75, 0]);
  assert.equal(silhouettes(simple, solve(simple, [simple[0]])[0]), null);
  for (const [i, k] of [2, 3, 4].entries()) {
    const best = Array.from({ length: 12 }, (_, j) => solve(points, initialize(points, k, j + 1, true)).at(-1)).sort(
      (a, b) => a.cost - b.cost,
    )[0];
    assert.equal(silhouettes(points, best).mean.toFixed(3), ["0.540", "0.654", "0.580"][i]);
  }
});
