import assert from "node:assert/strict";
import { test } from "node:test";
import {
  batchStats,
  decayTrace,
  evaluate,
  gradients,
  heroAdam,
  heroSGD,
  methods,
  replay,
  reversal,
  rotate,
  train,
} from "../src/interactive/essays/optimizers/model.ts";

function near(a, b, tolerance = 1e-10) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} ≠ ${b}`);
}

test("optimizers: same gradient tape, SGD reverses at 9, Adam at 13", () => {
  const turns = (xs) => xs.findIndex((v, i) => i && v > xs[i - 1]);
  assert.equal(turns(heroSGD), 9);
  assert.equal(turns(heroAdam), 13);
  near(heroSGD[9], -0.7);
  near(heroAdam[9], -0.86735116837);
  const m = replay(reversal, "Momentum", { lr: 0.1 });
  near(m[7].m, 1 - 0.9 ** 8);
  near(m[8].m, 0.412579511);
  for (let i = 8; i < 16; i++) near(m[i].m + 1, 0.9 ** (i - 7) * (1 + m[7].m));
  near(
    replay(
      reversal.map((g, i) => (i === 7 ? -1 : g)),
      "Momentum",
      { lr: 0.1 },
    )[8].m,
    0.232579511,
  );
});

test("optimizers: all subsets, finite population correction and direction counts", () => {
  let total = 0;
  for (let b = 1; b <= gradients.length; b++) {
    const { count, bins, sd } = batchStats(b);
    total += count;
    near(bins.reduce((sum, [v, n]) => sum + v * n, 0) / count, 0.5);
    near(sd ** 2, ((5.25 / b) * (8 - b)) / 7);
  }
  assert.equal(total, 255);
  const { bins, count } = batchStats(2);
  assert.equal(count, 28);
  assert.equal(
    bins.filter(([x]) => x < 0).reduce((s, [, n]) => s + n, 0),
    9,
  );
  assert.equal(new Map(bins).get(0), 3);
});

test("optimizers: RMSProp forgets the pulse geometrically; AdaGrad retains it", () => {
  const gs = Array(32).fill(1);
  for (const method of ["AdaGrad", "RMSProp"]) {
    const ref = replay(gs, method, { lr: 0.1 });
    const shock = replay(
      gs.map((g, i) => (i === 4 ? 8 : g)),
      method,
      { lr: 0.1 },
    );
    for (let i = 4; i < 32; i++) near(shock[i].v - ref[i].v, method === "AdaGrad" ? 63 : 6.3 * 0.9 ** (i - 4));
    near(shock[31].delta, method === "AdaGrad" ? -0.01026 : -0.08665, 0.000005);
  }
});

test("optimizers: Adam raw, corrected, threshold, residual motion and zero input", () => {
  const [one, two, three] = replay([2, -1, 0], "Adam", { lr: 0.1 });
  near(one.m, 0.2);
  near(one.v, 0.004);
  near(one.numerator, 2);
  near(one.square, 4);
  near(two.m, 0.08);
  near(two.v, 0.004996);
  near(two.delta, -0.0266337038);
  near(three.delta, -0.0205879302);
  near(replay([2], "Adam", { lr: 0.1, correct: false })[0].delta, -0.31623, 0.000005);
  near(replay([2, -1.8], "Adam", { lr: 0.1 })[1].delta, 0);
  for (const method of methods) near(replay([0, 0], method, { lr: 0.1 })[1].w, 0);
});

test("optimizers: L2 affects moments, decoupled decay is geometric", () => {
  for (const w of [0.2, 1, 2]) {
    for (const lambda of [0, 0.01, 0.1, 0.5]) {
      const dec = decayTrace(w, lambda, "decay");
      dec.forEach((v, t) => near(v, w * (1 - 0.1 * lambda) ** t));
      near(decayTrace(w, lambda, "l2")[1], w - (0.1 * lambda * w) / (lambda * w + 1e-8));
    }
  }
});

test("optimizers: analytic gradient matches finite differences under rotation", () => {
  const h = 1e-5;
  const p = { x: -0.8, y: 1.7 };
  for (const degrees of [0, 13, 45, 89, 90]) {
    const field = { k: 16, degrees };
    for (const axis of ["x", "y"]) {
      const loss = (d) => evaluate({ ...p, [axis]: p[axis] + d }, field).loss;
      near((loss(h) - loss(-h)) / (2 * h), evaluate(p, field).gradient[axis], 1e-8);
    }
  }
});

test("optimizers: SGD rotates equivariantly, Adam does not; published checkpoint values", () => {
  const run = (method, degrees) => train({ k: 16, degrees }, method, 0.1, 40);
  const sgd = run("SGD", 0),
    rot = run("SGD", 45);
  sgd.forEach((p, t) => {
    const q = rotate(p, 45);
    near(rot[t].x, q.x);
    near(rot[t].y, q.y);
    near(rot[t].loss, p.loss);
  });
  near(sgd[0].loss, 14.4);
  near(sgd[40].loss, 0.000629, 0.0000005);
  near(run("Adam", 0)[40].loss, 0.062207, 0.0000005);
  near(run("Adam", 45)[40].loss, 0.903199, 0.0000005);
});

test("optimizers: stable, periodic and runaway modes and finite end states", () => {
  const run = (lr) => train({ k: 20, degrees: 0 }, "SGD", lr, 80);
  near(run(0.09)[8].y, 1.2 * (-0.8) ** 8);
  near(run(0.1)[79].y, -1.2);
  assert.equal(run(0.11).at(-1).t, 31);
  for (const method of methods)
    for (const k of [1, 16, 32])
      for (const degrees of [0, 45, 90])
        for (const lr of [0.01, 0.3]) {
          const trace = train({ k, degrees }, method, lr, 80);
          const end = trace.at(-1);
          assert.ok(end.t === 80 || end.loss > 1e6);
          assert.ok(trace.every((s) => Number.isFinite(s.loss)));
        }
});
