import assert from "node:assert/strict";
import { test } from "node:test";
import { dials, readout, cutoff, probe } from "../src/components/essays/dials.ts";
import { sigmoid, score, reference } from "../src/components/logistic/model.ts";
import { labs, paths } from "../src/components/essays/routes.ts";

test("cover ranges start on valid ticks and label both endpoints", () => {
  for (const [kind, { min, max, start, step }] of Object.entries(dials)) {
    assert.ok(start >= min && start <= max && step > 0);
    for (const v of [min, start, max]) {
      assert.equal((v - min) % step, 0);
      assert.doesNotMatch(readout(kind, v), /undefined|NaN/);
    }
  }
  assert.equal(readout("linear", 14), "1.4 °C");
  assert.equal(readout("trees", 16), "16 / 16");
});
test("the night cover and the article use the same probability boundary", () => {
  for (const t of [5, 25, 50, 57, 58, 75, 95]) {
    const [x0, y0, x1, y1] = cutoff(t).slice(1).split(/[ L]/).map(Number);
    for (const f of [0, 0.2, 0.5, 0.9, 1]) {
      const x = (x0 * (1 - f) + x1 * f - 46) / 54;
      const y = (364 - y0 * (1 - f) - y1 * f) / 32;
      assert.ok(Math.abs(sigmoid(score(reference, x, y)) - t / 100) < 1e-10);
    }
  }
});
test("thermometer probe meets both lines and never leaves the plot", () => {
  for (let v = -20; v <= 20; v++) {
    const { x, upper, lower } = probe(v);
    assert.ok(x >= 40 && x <= 600);
    assert.ok(Math.abs(upper - 200 + ((x - 320) * 148) / 280) < 1e-8);
    assert.ok(Math.abs(lower - 200 + ((x - 320) * 14.8) / 280) < 1e-8);
  }
});
test("every curated path has a caption, cover and lab per stop", () => {
  for (const route of paths) {
    assert.equal(route.keys.length, route.tips.length);
    assert.equal(new Set(route.keys).size, route.keys.length);
    for (const k of route.keys) assert.ok(dials[k] && labs[k]);
  }
});
