import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toy,
  trace,
  probe,
  dataset,
  init,
  forward,
  gradient,
  update,
  example,
} from "../src/components/neural/model.ts";
const close = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) < e, a + " != " + b);

test("signal: both branches share the output error but not its sign; zero activation is not a zero derivative", () => {
  const net = toy();
  const loss = (n) => gradient(n, example, "tanh").loss;
  const a = trace(net, 0),
    b = trace(net, 1);
  close(a.loss, 0.38316598);
  for (const [i, r] of [a, b].entries())
    close(
      r.factors.reduce((x, y) => x * y),
      r.grad[0][i][0],
    );
  close(a.grad[0][0][0], -0.13367794);
  close(b.grad[0][1][0], 0.31830026);
  close(b.grad[1][0][1], 0);
  close(loss(a.single), 0.37967727);
  close(loss(b.single), 0.36336537);
  close(loss(a.all), 0.29133299);
  assert.deepEqual(a.all, b.all);
  assert.deepEqual(net, toy());
});
test("signal: independently difference every weight and bias at several inputs to the sliders", () => {
  for (const net of [toy(), toy(2, 0.55), toy(-1, 1.5), toy(-2, 2)]) {
    const { grad } = gradient(net, example, "tanh");
    grad.forEach((layer, l) =>
      layer.forEach((row, i) =>
        row.forEach((v, j) => {
          const eps = 1e-5;
          close(v, (probe(net, l, i, j, eps) - probe(net, l, i, j, -eps)) / (2 * eps));
        }),
      ),
    );
  }
});
test("signal: held-out coordinates are distinct and the training comparison reproduces the article", () => {
  for (const kind of ["同心圆", "异或", "双螺旋"]) {
    const points = [...dataset(kind), ...dataset(kind, true)];
    assert.equal(new Set(points.map(([x, y]) => x + ":" + y)).size, 192);
  }
  const data = dataset("同心圆");
  for (const mode of ["Linear", "tanh"]) {
    let n = init(2, 6);
    const rows =
      mode === "Linear"
        ? [[200, 0.6931, 48, 48]]
        : [
            [0, 0.7751, 47, 48],
            [50, 0.5408, 78, 78],
            [100, 0.4044, 86, 88],
            [200, 0.1721, 96, 96],
            [500, 0.0368, 96, 96],
          ];
    const count = (points) => points.filter(([x, y, c]) => Number(forward(n, [x, y], mode).p >= 0.5) === c).length;
    let step = 0;
    for (const [t, l, a, b] of rows) {
      while (step < t) {
        n = update(n, gradient(n, data, mode).grad, 0.2);
        step++;
      }
      close(gradient(n, data, mode).loss, l, 5e-5);
      assert.equal(count(data), a);
      assert.equal(count(dataset("同心圆", true)), b);
    }
  }
});
