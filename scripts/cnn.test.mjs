import assert from "node:assert/strict";
import { test } from "node:test";
import {
  run,
  mountain,
  gray,
  range,
  size,
  convolve,
  pool,
  field,
  train,
  kernels,
  orientation,
} from "../src/interactive/essays/cnn/model.ts";
function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-9, a + " ≠ " + b);
}
test("cnn: sample and worked window", () => {
  const point = mountain[24 * 96 + 69];
  assert.deepEqual(point, [228, 55, 29]);
  assert.equal(gray(point), 104);
  const image = range(49).map((i) => (i % 7 < 3 ? 1 : 4));
  assert.deepEqual(convolve(image, [-1, 0, 1, -1, 0, 1, -1, 0, 1]).slice(0, 5), [0, 9, 9, 0, 0]);
  const patch = range(9).map((i) => (i === 4 ? 110 : 100));
  assert.deepEqual(
    kernels.map((k) => convolve(patch, k)[0]),
    [0, 0, 102.5, 150],
  );
});
test("cnn: padding, stride and pooling preserve stated shapes", () => {
  for (let p = 0; p < 2; p++)
    for (let s = 1; s <= 4; s++) assert.equal(convolve(range(49), kernels[0], s, p).length, size(7, 3, s, p) ** 2);
  assert.deepEqual(convolve([1, 2, 3, 4], [0, 0, 0, 0, 0, 1, 0, 0, 0], 1, 1), [2, 0, 4, 0]);
  assert.deepEqual(pool(range(25), 0), [6, 8, 16, 18]);
  assert.deepEqual(pool(range(25), 1), [3, 5, 13, 15]);
});
test("cnn: aligned rotation preserves energies, odd sampling breaks it", () => {
  const x = run();
  close(x.share, 0.5444612390634984);
  close(x.paths[0].score, 23.82095971027612);
  close(x.paths[1].score, 19.93047381922436);
  for (const k of [0, 1]) {
    const a = run(0, k),
      b = run(0, k, 0, 1, true);
    a.paths.forEach((path, i) => path.pooled.forEach((v, j) => close(v, b.paths[i].pooled.at(-1 - j))));
    close(a.share, b.share);
    close(run(0, k, 1).share, run(0, k, 2).share);
  }
  close(run(0, 0, 0, 2).share, 0.5384277028744209);
  close(run(0, 0, 0, 2, true).share, 0.5243721890804132);
});
test("cnn: pure directions and checkerboard cancellation", () => {
  for (const k of [0, 1])
    assert.deepEqual(
      [1, 2, 3].map((i) => run(i, k).share),
      [1, 0, null],
    );
});
test("cnn: receptive field uses previous jump", () => {
  assert.deepEqual(
    field(5, false).map((a) => a.r),
    [3, 5, 7, 9, 11],
  );
  assert.deepEqual(
    field(5, true).map((a) => a.r),
    [3, 5, 6, 10, 14],
  );
});
test("cnn: shared gradient is a sum of both windows", () => {
  assert.equal(train(0, 0.2).grad, -5);
  assert.equal(train(0, 0.2).after, 0);
  assert.equal(train(0, 0.5).after, 5.625);
  for (const w of [-0.4, 0, 0.55, 1, 2]) {
    const h = 1e-5;
    close(train(w, 0.2).grad, (train(w + h, 0.2).loss - train(w - h, 0.2).loss) / (2 * h));
  }
});
test("cnn: a learned head separates the pair only with spatial features", () => {
  const flat = orientation(false),
    split = orientation(true);
  for (const p of flat) {
    close(p.up, 0.5);
    close(p.down, 0.5);
    close(p.loss, Math.log(2));
  }
  for (let t = 1; t <= 60; t++) assert.ok(split[t].loss < split[t - 1].loss);
  assert.ok(split[60].up > 0.89 && split[60].down < 0.11);
});
