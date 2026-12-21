import assert from "node:assert/strict";
import { test } from "node:test";
import { trajectory, trace } from "./model.ts";

test("__SLUG__: a half step quarters the loss; an excessive step overshoots", () => {
  assert.deepEqual(
    trace.map((p) => p.x),
    [4, 2, 1, 0.5],
  );
  trace.slice(1).forEach((p, i) => assert.equal(p.y, trace[i].y / 4));
  assert.equal(trajectory(-4, 1, 1)[1].y, 0);
  assert.ok(trajectory(4, 2.1, 1)[1].y > trace[0].y);
});
