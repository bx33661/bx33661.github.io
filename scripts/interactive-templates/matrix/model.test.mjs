import assert from "node:assert/strict";
import { test } from "node:test";
import { attentionMatrix, BASE_WEIGHTS } from "./model.ts";

test("__SLUG__: masking only removes future inputs; visible ratios are unchanged", () => {
  const original = attentionMatrix(false);
  const masked = attentionMatrix(true);
  assert.deepEqual(masked[0], [1, null, null, null]);
  masked.forEach((row, i) => {
    assert.ok(Math.abs(row.reduce((sum, w) => sum + (w ?? 0), 0) - 1) < 1e-10);
    row.forEach((value, j) => {
      assert.ok(Math.abs(original[i][j] - BASE_WEIGHTS[i][j]) < 1e-10);
      if (j > i) assert.equal(value, null);
      else assert.ok(Math.abs(value / row[0] - original[i][j] / original[i][0]) < 1e-10);
    });
  });
});
