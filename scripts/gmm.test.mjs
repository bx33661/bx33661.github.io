import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BAY_POINTS,
  FITTED_GMM_3,
  INITIAL_PRESETS,
  WORKED_COMPONENTS,
  WORKED_POINT,
  covFromAxes,
  covFromCorr,
  detCov,
  eigenEllipse,
  evaluateModelSelection,
  gaussianPdf2d,
  logLikelihood,
  mahalanobisSq,
  responsibilities,
  runEm,
  runKMeans,
} from "../src/interactive/essays/gmm/model.ts";

test("gmm: BAY_POINTS is deterministic with 120 points across 3 clusters", () => {
  assert.equal(BAY_POINTS.length, 120);
  const counts = [0, 0, 0];
  for (const pt of BAY_POINTS) counts[pt.trueCluster] += 1;
  assert.deepEqual(counts, [50, 44, 26]);
});

test("gmm: covFromAxes and eigenEllipse round-trip accurately", () => {
  const cov = covFromAxes(1.65, 0.42, 32);
  assert.ok(detCov(cov) > 0);
  const eig = eigenEllipse(cov);
  assert.ok(Math.abs(eig.rx - 1.65) < 1e-9);
  assert.ok(Math.abs(eig.ry - 0.42) < 1e-9);
  assert.ok(Math.abs(eig.angleDeg - 32) < 1e-9);

  const corrCov = covFromCorr(1.5, 0.8, -0.6);
  assert.ok(Math.abs(corrCov.xy - -0.72) < 1e-12);
  assert.equal(mahalanobisSq(0, 0, 0, 0, corrCov), 0);
});

test("gmm: worked example responsibilities are normalized and reproducible", () => {
  const pdfs = WORKED_COMPONENTS.map((c) => gaussianPdf2d(WORKED_POINT.x, WORKED_POINT.y, c));
  const gammas = responsibilities(WORKED_POINT.x, WORKED_POINT.y, WORKED_COMPONENTS);
  assert.equal(gammas.length, 3);
  const sum = gammas.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-12);
  for (let i = 0; i < 3; i += 1) {
    assert.ok(pdfs[i] > 0 && gammas[i] >= 0 && gammas[i] <= 1);
  }
  // Warm and cold currents dominate the overlap point; harbor eddy is negligible
  assert.ok(gammas[0] > 0.25 && gammas[1] > 0.25);
  assert.ok(gammas[2] < 0.05);
});

test("gmm: EM log-likelihood rises monotonically for all 3 initialization presets", () => {
  for (const [name, init] of Object.entries(INITIAL_PRESETS)) {
    const history = runEm(BAY_POINTS, init, 18, 0.03);
    const mSteps = history.filter((s) => s.phase === "init" || s.phase === "M");
    for (let i = 1; i < mSteps.length; i += 1) {
      assert.ok(
        mSteps[i].logLikelihood >= mSteps[i - 1].logLikelihood - 1e-6,
        `preset ${name} decreased LL at step ${i}: ${mSteps[i - 1].logLikelihood} -> ${mSteps[i].logLikelihood}`,
      );
    }
    assert.ok(
      mSteps[mSteps.length - 1].logLikelihood > mSteps[0].logLikelihood + 30,
      `preset ${name} should substantially improve log-likelihood`,
    );
  }

  // Fitted GMM beats isotropic K-means circles in log-likelihood
  const km = runKMeans(BAY_POINTS, 3, 20);
  const isotropicFromKm = km.centers.map((c, idx) => ({
    weight: km.labels.filter((l) => l === idx).length / BAY_POINTS.length,
    mx: c.x,
    my: c.y,
    cov: { xx: 1.0, xy: 0, yy: 1.0 },
  }));
  assert.ok(logLikelihood(BAY_POINTS, FITTED_GMM_3) > logLikelihood(BAY_POINTS, isotropicFromKm) + 20);
});

test("gmm: BIC model selection identifies K = 3 as optimal on BAY_POINTS", () => {
  const rows = evaluateModelSelection(BAY_POINTS, [1, 2, 3, 4, 5]);
  assert.equal(rows.length, 5);
  for (const r of rows) {
    assert.equal(r.params, 6 * r.k - 1);
    assert.ok(Number.isFinite(r.bic) && Number.isFinite(r.ll));
  }
  const best = rows.reduce((min, row) => (row.bic < min.bic ? row : min), rows[0]);
  assert.equal(best.k, 3, `expected BIC minimum at K=3, got K=${best.k} (${rows.map((r) => `K${r.k}:${r.bic.toFixed(1)}`).join(", ")})`);
});
