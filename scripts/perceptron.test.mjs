import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DUAL_POINTS,
  GATE_POINTS,
  HERO_POINTS,
  HERO_TRACE,
  PLAYGROUND_PRESETS,
  WORKED_UPDATE,
  buildNovikoffDataset,
  computeGramMatrix,
  computeNovikoffStats,
  criticalLearningRate,
  evaluateAccuracy,
  runDualPerceptron,
  runPerceptronTrace,
  score,
  signedDistance,
  singleStepUpdate,
  xorHiddenCoords,
} from "../src/interactive/essays/perceptron/model.ts";
import { manifest } from "../src/interactive/essays/perceptron/manifest.ts";

test("perceptron: HERO_TRACE converges deterministically and matches manifest dial", () => {
  assert.equal(HERO_POINTS.length, 16);
  assert.equal(HERO_TRACE.converged, true);
  assert.equal(HERO_TRACE.convergeStep, 9);
  assert.equal(HERO_TRACE.steps[0].mistakes, 16);
  assert.equal(HERO_TRACE.steps[HERO_TRACE.steps.length - 1].mistakes, 0);

  assert.equal(manifest.id, "perceptron");
  assert.equal(manifest.labAnchor, "perc-lab");
  assert.ok(manifest.dial);
  assert.equal(manifest.dial.min, 0);
  assert.equal(manifest.dial.max, HERO_TRACE.convergeStep);
  assert.equal(manifest.dial.start, HERO_TRACE.convergeStep);
  assert.equal(manifest.dial.readout?.(0), "初始态");
  assert.equal(manifest.dial.readout?.(9), "第 9 步");
});

test("perceptron: geometry scale invariance leaves signed distance unchanged", () => {
  const h1 = { w1: 1.2, w2: 0.9, b: -0.6 };
  const h2 = { w1: 2.4, w2: 1.8, b: -1.2 };
  const z1 = score(h1, 1.5, 1.2);
  const z2 = score(h2, 1.5, 1.2);
  assert.ok(Math.abs(z2 - 2 * z1) < 1e-12);
  assert.ok(Math.abs(signedDistance(h1, 1.5, 1.2) - signedDistance(h2, 1.5, 1.2)) < 1e-12);
});

test("perceptron: worked single-step update matches every number in prose", () => {
  const { wInit, point } = WORKED_UPDATE;
  const crit = criticalLearningRate(wInit, point);
  assert.ok(Math.abs(crit - 0.8 / 3) < 1e-12);

  const r20 = singleStepUpdate(wInit, point, 0.2);
  assert.ok(Math.abs(r20.zBefore - -0.8) < 1e-12);
  assert.ok(Math.abs(r20.zAfter - -0.2) < 1e-12);
  assert.equal(r20.flipped, false);

  const r27 = singleStepUpdate(wInit, point, 0.27);
  assert.ok(r27.zAfter > 0);
  assert.equal(r27.flipped, true);

  const r50 = singleStepUpdate(wInit, point, 0.5);
  assert.ok(Math.abs(r50.zAfter - 0.7) < 1e-12);
  assert.ok(Math.abs(r50.wAfter.w1 - 0.7) < 1e-12);
  assert.ok(Math.abs(r50.wAfter.w2 - -0.5) < 1e-12);
  assert.ok(Math.abs(r50.wAfter.b - 0.5) < 1e-12);
  assert.equal(r50.flipped, true);
});

test("perceptron: Novikoff inequalities hold across gap widths and outlier toggle", () => {
  for (const gap of [0.3, 0.7, 1.1]) {
    const pts = buildNovikoffDataset(gap, false);
    const stats = computeNovikoffStats(pts);
    assert.equal(stats.converged, true);
    assert.ok(stats.gamma > 0);
    assert.ok(stats.actualMistakes <= stats.bound, `k=${stats.actualMistakes} should be <= bound=${stats.bound}`);

    for (const row of stats.trace) {
      assert.ok(
        row.alignment + 1e-6 >= row.linearBound,
        `alignment ${row.alignment} < k*gamma ${row.linearBound} at k=${row.k}`,
      );
      assert.ok(
        row.norm <= row.sqrtBound + 1e-6,
        `norm ${row.norm} > sqrt(k)*R ${row.sqrtBound} at k=${row.k}`,
      );
      assert.ok(
        row.alignment <= row.norm + 1e-6,
        `Cauchy-Schwarz violated: ${row.alignment} > ${row.norm} at k=${row.k}`,
      );
    }
  }

  const base = computeNovikoffStats(buildNovikoffDataset(0.7, false));
  const withOutlier = computeNovikoffStats(buildNovikoffDataset(0.7, true));
  assert.ok(withOutlier.radius > base.radius + 1.5);
  assert.ok(Math.abs(withOutlier.gamma - base.gamma) < 1e-3);
  assert.ok(withOutlier.bound > base.bound * 2);
});

test("perceptron: dual Gram-matrix form is numerically identical to primal form", () => {
  const gram = computeGramMatrix(DUAL_POINTS);
  assert.equal(gram.length, 8);
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      assert.ok(Math.abs(gram[i][j] - gram[j][i]) < 1e-12);
    }
  }

  const dual = runDualPerceptron(DUAL_POINTS, { lr: 1 });
  const primal = runPerceptronTrace(DUAL_POINTS, { lr: 1, init: { w1: 0, w2: 0, b: 0 } });
  const primalW = primal.steps[primal.steps.length - 1].w;

  assert.equal(dual.converged, true);
  assert.equal(primal.converged, true);
  assert.equal(dual.totalMistakes, primal.totalMistakes);
  assert.equal(dual.totalMistakes, 3);
  assert.deepEqual(dual.counts, [1, 0, 0, 0, 1, 1, 0, 0]);
  assert.ok(Math.abs(dual.equivalentW.w1 - primalW.w1) < 1e-9);
  assert.ok(Math.abs(dual.equivalentW.w2 - primalW.w2) < 1e-9);
  assert.ok(Math.abs(dual.equivalentW.b - primalW.b) < 1e-9);
  assert.ok(Math.abs(dual.equivalentW.w1 - 1.4) < 1e-9);
  assert.ok(Math.abs(dual.equivalentW.w2 - 1.4) < 1e-9);
  assert.ok(Math.abs(dual.equivalentW.b - -1.0) < 1e-9);

  for (let i = 0; i < DUAL_POINTS.length; i += 1) {
    const pt = DUAL_POINTS[i];
    const primalScore = score(primalW, pt.x, pt.y);
    let dualScore = dual.b;
    for (let j = 0; j < DUAL_POINTS.length; j += 1) {
      dualScore += dual.alphas[j] * DUAL_POINTS[j].label * dual.gram[j][i];
    }
    assert.ok(Math.abs(primalScore - dualScore) < 1e-9);
  }
});

test("perceptron: XOR never converges in 1 layer, 2-layer hidden fold separates 100%, Pocket stays monotonic on noisy data", () => {
  const xorRun = runPerceptronTrace(GATE_POINTS.xor, {
    lr: 0.5,
    init: { w1: 0.2, w2: -0.3, b: 0.1 },
    maxSteps: 60,
  });
  assert.equal(xorRun.converged, false);

  // Two-layer hidden fold maps XOR points so AND(h1, h2) = h1 + h2 - 1.5 separates all 4 points
  const hiddenPts = GATE_POINTS.xor.map((pt) => {
    const { h1, h2 } = xorHiddenCoords(pt.x, pt.y);
    return { ...pt, x: h1, y: h2 };
  });
  assert.equal(evaluateAccuracy({ w1: 1, w2: 1, b: -1.5 }, hiddenPts), 1);

  // Pocket bestAccuracy is monotonically non-decreasing on non-separable noisy data
  const noisyRun = runPerceptronTrace(PLAYGROUND_PRESETS.noisy.points, {
    lr: 0.25,
    init: { w1: -0.35, w2: -0.75, b: 0.25 },
    maxSteps: 60,
  });
  assert.equal(noisyRun.converged, false);
  for (let i = 1; i < noisyRun.steps.length; i += 1) {
    assert.ok(noisyRun.steps[i].bestAccuracy >= noisyRun.steps[i - 1].bestAccuracy - 1e-12);
  }
  const lastNoisy = noisyRun.steps[noisyRun.steps.length - 1];
  assert.ok(lastNoisy.bestAccuracy >= 0.88);
});
