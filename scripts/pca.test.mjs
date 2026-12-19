import assert from "node:assert/strict";
import { test } from "node:test";
import { cloud, model, axis, dot, fit, rescale, sets } from "../src/components/pca/model.ts";
import { train, pixels } from "../src/components/pca/tiles.ts";

function close(x, y) {
  assert.ok(Math.abs(x - y) < 1e-8, x + " ≠ " + y);
}

test("the projection dial and reconstruction obey the same variance identity", () => {
  assert.equal(cloud.length, 96);
  close(model.angle, 32);
  close(model.major / model.total, 0.9);
  const shifted = fit(cloud.map(({ x, y }) => ({ x: x + 115, y: y - 27 })));
  close(shifted.angle, 32);
  for (let a = 0; a <= 180; a++) {
    const u = axis(a);
    const error = shifted.points.reduce((s, p) => {
      const t = dot(p, u);
      return s + (p.x - t * u.x) ** 2 + (p.y - t * u.y) ** 2;
    }, 0);
    close(error / (cloud.length - 1), model.total - model.variance(a));
    close(model.variance(a) + model.variance(a + 90), model.total);
    assert.ok(model.variance(a) <= model.major + 1e-10);
  }
});
test("scale, ties, and class overlap reproduce the counterexamples", () => {
  close(rescale(100, false).xx, model.xx * 10000);
  close(rescale(100, true).angle, 45);
  const ring = fit(sets[1]);
  assert.ok(ring.tied);
  close(ring.variance(73) / ring.total, 0.5);
  assert.ok(!fit([...sets[1], { x: 5, y: 0 }]).tied);
  const labeled = fit(sets[2]);
  close(labeled.angle, 0);
  for (let i = 0; i < 25; i++) {
    close(labeled.points[i].x, labeled.points[i + 25].x);
    assert.ok(labeled.points[i].y < 0 && labeled.points[i + 25].y > 0);
  }
});
test("block PCA retains measured variance, not a preset blur, and reconstructs the source", () => {
  const { rebuild, cost, ratios } = train();
  assert.equal(cost(8), 5184);
  assert.equal(pixels.length, 36864);
  const error = (k) => rebuild(k).reduce((s, v, i) => s + (v - pixels[i]) ** 2, 0);
  const base = error(0);
  assert.ok(base > 0);
  for (const k of [1, 4, 8, 16, 32, 64]) {
    close(
      1 - error(k) / base,
      ratios.slice(0, k).reduce((s, v) => s + v, 0),
    );
  }
  assert.equal((100 * (1 - error(8) / base)).toFixed(1), "95.1");
  close(error(64), 0);
});

test("pixel inspector agrees with the full reconstruction and each discarded score", () => {
  const t = train();
  for (const k of [0, 1, 8, 64]) {
    const block = t.inspect(138, k),
      image = t.rebuild(k);
    close(block.output[27], image[35 * 256 + 83]);
    close(
      block.rmse ** 2 * 64,
      block.weights.slice(k).reduce((s, v) => s + v * v, 0),
    );
  }
  assert.deepEqual(
    [138, 35, 177, 437].map((i) => t.inspect(i, 8).rmse.toFixed(2)),
    ["25.52", "0.84", "16.63", "21.75"],
  );
});
test("the four-point example loses exactly the second component", async () => {
  const { reconstruct, example } = await import("../src/components/pca/model.ts");
  close(example.major, 32 / 3);
  close(example.minor, 8 / 3);
  for (const p of [
    { x: 13, y: 5 },
    { x: 11, y: 7 },
  ]) {
    const one = reconstruct(p, 1);
    close(one.point.x, 12);
    close(one.point.y, 6);
    close(one.error, 2);
    close(reconstruct(p, 2).error, 0);
  }
});
