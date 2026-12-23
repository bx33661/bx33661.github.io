import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fit,
  ce,
  coastline,
  steps,
  validation,
  holdout,
  metrics,
  buoy,
  chance,
  sigmoid,
  decompose,
  transects,
} from "../src/interactive/essays/overfitting/model.ts";
const run = fit();
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " != " + b);
test("overfitting: fixed survey, clean evaluation and intentional label errors", () => {
  assert.equal(run.train.filter((p) => p.land !== coastline(p)).length, 7);
  assert.equal(coastline(buoy), false);
  assert.ok(validation.concat(holdout).every((p) => p.land === coastline(p)));
  assert.equal(new Set([...run.train, ...validation, ...holdout].map((p) => p.x + "," + p.y)).size, 704);
});
test("overfitting: full-batch updates, minimum and threshold crossings", () => {
  assert.equal(run.best, 23);
  const f = run.frames;
  near(f[0].train.loss, Math.log(2));
  near(f[1].w[0], 1.6 * (21 / 64 - 0.5));
  assert.ok(f.slice(1).every((r, i) => r.train.loss < f[i].train.loss));
  assert.equal(
    f.findIndex((r, i) => i > 0 && r.prob >= 0.5),
    95,
  );
  assert.equal(
    f.findIndex((r) => r.train.wrong === 0),
    132,
  );
  assert.equal(f[23].valid.wrong, 24);
  assert.equal(f[400].valid.wrong, 37);
  near(f[23].valid.loss, 0.3723395634);
  near(f[400].valid.loss, 0.53239897);
  assert.equal(
    f.findIndex((r) => r.valid.wrong === Math.min(...f.map((x) => x.valid.wrong))),
    6,
  );
});
test("overfitting: correcting only A changes its predicted class", () => {
  const corrected = fit({ fix: true });
  assert.deepEqual(corrected.train.slice(1), run.train.slice(1));
  near(sigmoid(run.score(buoy, steps)), 0.79531474685);
  assert.ok(corrected.frames[400].prob < 0.002);
  assert.ok(fit({ noise: 0, fix: true }).train.every((p) => p.land === coastline(p)));
});
test("overfitting: check alternate activations, penalties, held-out evaluation", () => {
  const narrow = fit({ local: 0 }),
    small = fit({ lambda: 0.01 });
  assert.equal(narrow.frames[400].valid.loss.toFixed(3), "0.287");
  assert.equal(small.frames[400].train.wrong, 2);
  assert.equal(
    metrics(
      holdout.map((p) => run.score(p, 400)),
      holdout,
    ).wrong,
    112,
  );
  assert.equal(
    metrics(
      holdout.map((p) => run.score(p, 23)),
      holdout,
    ).wrong,
    78,
  );
});
test("overfitting: bias and variance decompose the pointwise squared error", () => {
  const a = transects();
  for (let j = 0; j < 81; j++)
    for (let i = 0; i <= 1; i++) {
      const r = decompose(
        a.map((s) => s[i][j]),
        Number(coastline({ x: j / 40 - 1, y: 0 })),
      );
      near(r.mse, r.bias2 + r.variance);
    }
});
test("overfitting: extreme logits and repeated selection", () => {
  near(ce(1000, false), 1000);
  near(ce(-1000, true), 1000);
  near(ce(1000, true), 0);
  near(chance(1), 56 / 1024);
  near(chance(50), 0.939914451);
});
