import assert from "node:assert/strict";
import test from "node:test";
import { shrinkLeaf } from "../src/scripts/leaf-penalty.ts";
import {
  GROUP_FULL,
  GROUP_SHOWN,
  WINE_FULL_COUNT,
  bagStd,
  boostPred,
  bottles,
  deepPred,
  growth,
  heldOutPred,
  histPred,
} from "../src/data/wine-sample.ts";

test("the figure is a counted sample of the red-wine table", () => {
  assert.equal(WINE_FULL_COUNT, 1599);
  assert.equal(bottles.length, 74);
  assert.equal(bottles.filter((b) => b.group === 1).length, GROUP_SHOWN.highAlcoholLowScore);
  assert.equal(bottles.filter((b) => b.group === 2).length, GROUP_SHOWN.lowAlcoholHighScore);
  assert.equal(bottles.filter((b) => b.group === 3).length, GROUP_SHOWN.highAcidityHighScore);
  assert.equal(GROUP_FULL.highAlcoholLowScore, 14);
  assert.equal(GROUP_FULL.lowAlcoholHighScore, 4);
  assert.equal(GROUP_FULL.highAcidityHighScore, 6);
  assert.equal(new Set(bottles.map((b) => b.id)).size, bottles.length);
});

test("holding out the high-alcohol low-score bottles moves their prediction", () => {
  const ids = bottles.map((b, i) => (b.group === 1 ? i : -1)).filter((i) => i >= 0);
  const before = ids.reduce((s, i) => s + deepPred[i], 0) / ids.length;
  const after = ids.reduce((s, i) => s + heldOutPred[i], 0) / ids.length;
  assert.ok(after - before > 1);
});

test("the averaged vote gets narrower as more experts join", () => {
  const mean = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
  const band = (k) => mean(bagStd[k]) / Math.sqrt(k);
  assert.ok(band(200) < band(40));
  assert.ok(band(40) < band(8));
});

test("later boosting rounds sit closer to the scores", () => {
  const mae = (pred) => bottles.reduce((s, b, i) => s + Math.abs(b.quality - pred[i]), 0) / bottles.length;
  assert.ok(mae(boostPred[5]) < mae(boostPred[2]));
  assert.ok(mae(boostPred[2]) < mae(boostPred[0]));
});

test("8 acid bins change the next tree and 32 bins match the raw column", () => {
  const maxDiff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  assert.equal(maxDiff(histPred.raw, histPred.bins32), 0);
  assert.ok(maxDiff(histPred.raw, histPred.bins8) > 0.5);
  assert.ok(maxDiff(histPred.bins8, histPred.bins32) > 0.5);
});

test("leaf-wise, depth-wise and oblivious cuts are not the same picture", () => {
  const span = (cut) => Math.abs(cut.x1 - cut.x0) + Math.abs(cut.y1 - cut.y0);
  const leafCut = growth.leaf[2].cuts[1];
  const oblivCut = growth.oblivious[2].cuts[1];
  assert.ok(span(oblivCut) > span(leafCut) + 1);
  assert.ok(growth.depth[2].cuts.length > growth.leaf[2].cuts.length);
});

test("L1 zeros a tiny leaf before a large one", () => {
  const small = shrinkLeaf(1.5, 2, 3, 0);
  const large = shrinkLeaf(1.5, 30, 3, 0);
  assert.equal(small, 0);
  assert.ok(Math.abs(large) > 1);
  assert.equal(shrinkLeaf(1.5, 10, 0, 0), 1.5);
});
