import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NINE_PARAM_LABELS,
  activate,
  activateDeriv,
  computeHeroWeave,
  computeNineParamPass,
  createOptimizerState,
  dataset,
  evalGate,
  evalNeuronField,
  forwardNet,
  gradientNet,
  initNet,
  probeNineParam,
  simulateDepthGradients,
  stepOptimizer,
  updateNet,
} from "../src/interactive/essays/neural/model.ts";
import {
  example as legacyExample,
  gradient as legacyGradient,
  toy as legacyToy,
  trace as legacyTrace,
} from "../src/components/neural/model.ts";

const close = (a, b, eps = 1e-7) =>
  assert.ok(Math.abs(a - b) < eps, `expected ${a} ≈ ${b} (diff=${Math.abs(a - b)})`);

test("neural-v2: 9-parameter forward & backward pass matches every prose value and legacy model", () => {
  const pass = computeNineParamPass(0.5, 0.5, 0.2);
  const legacy = legacyTrace(legacyToy(0.5, 0.5), 1);

  close(pass.z1, 1.0);
  close(pass.z2, 0.0);
  close(pass.h1, Math.tanh(1.0));
  close(pass.h2, 0.0);
  close(pass.loss, 0.38316598, 1e-6);
  close(pass.loss, legacy.loss, 1e-12);

  close(pass.dL_ds, -0.31830026, 1e-6);
  close(pass.dL_dv2, 0.0, 1e-12);
  close(pass.dL_dw11, -0.13367794, 1e-6);
  close(pass.dL_dw21, 0.31830026, 1e-6);
  close(pass.dtanh2, 1.0, 1e-12);

  close(pass.lossOnlyTop, 0.37967727, 1e-6);
  close(pass.lossOnlyBottom, 0.36336537, 1e-6);
  close(pass.lossAll, 0.29133299, 1e-6);

  // Confirm saturation challenge works cleanly at w11 = 2.0
  const sat = computeNineParamPass(2.0, 0.5, 0.2);
  assert.ok(Math.abs(sat.dL_dw11) < 0.01);
});

test("neural-v2: all 9 parameters pass central-difference gradient check", () => {
  const eps = 1e-5;
  for (const [w11, w21] of [
    [0.5, 0.5],
    [2.0, 0.55],
    [-1.0, 1.4],
  ]) {
    const pass = computeNineParamPass(w11, w21, 0.2);
    assert.equal(pass.gradValues.length, NINE_PARAM_LABELS.length);
    for (let i = 0; i < NINE_PARAM_LABELS.length; i += 1) {
      const num = (probeNineParam(w11, w21, i, eps) - probeNineParam(w11, w21, i, -eps)) / (2 * eps);
      close(pass.gradValues[i], num, 1e-7);
    }
    const legGrad = legacyGradient(legacyToy(w11, w21), legacyExample, "tanh").grad;
    close(pass.dL_dw11, legGrad[0][0][0], 1e-12);
    close(pass.dL_dw21, legGrad[0][1][0], 1e-12);
  }
});

test("neural-v2: activation derivatives and 4 atomic gate rules agree with central differences", () => {
  const eps = 1e-5;
  for (const mode of ["tanh", "Sigmoid", "GELU", "SiLU", "Linear"]) {
    for (const z of [-2.3, -0.4, 0, 1.1, 2.7]) {
      const num = (activate(z + eps, mode) - activate(z - eps, mode)) / (2 * eps);
      close(activateDeriv(z, mode), num, 1e-5);
    }
  }
  assert.equal(activateDeriv(-0.5, "ReLU"), 0);
  assert.equal(activateDeriv(0.5, "ReLU"), 1);
  close(activateDeriv(-0.5, "LeakyReLU"), 0.1);
  close(activateDeriv(0.5, "LeakyReLU"), 1);

  const mul = evalGate.mul(0, -1, -0.3183);
  close(mul.out, 0);
  close(mul.gradA, 0.3183);
  close(mul.gradB, 0);

  const add = evalGate.add(0.76, 0, -0.32);
  close(add.gradA, -0.32);
  close(add.gradB, -0.32);

  const br = evalGate.branch(1, 0.5, -0.5, 0.6, 0.6);
  close(br.gradH, 0);
});

test("neural-v2: playground training engine reproduces concentric-circle table exactly", () => {
  const train = dataset("同心圆");
  const valid = dataset("同心圆", true);
  let net = initNet(2, 6);
  const checkpoints = [
    [0, 0.7751, 47, 48],
    [50, 0.5408, 78, 78],
    [100, 0.4044, 86, 88],
    [200, 0.1721, 96, 96],
    [500, 0.0368, 96, 96],
  ];
  const acc = (pts) => pts.filter(([x, y, c]) => Number(forwardNet(net, [x, y], "tanh").p >= 0.5) === c).length;
  let step = 0;
  for (const [targetStep, expectedLoss, expectedTrain, expectedVal] of checkpoints) {
    while (step < targetStep) {
      net = updateNet(net, gradientNet(net, train, "tanh").grad, 0.2);
      step += 1;
    }
    close(gradientNet(net, train, "tanh").loss, expectedLoss, 5e-5);
    assert.equal(acc(train), expectedTrain);
    assert.equal(acc(valid), expectedVal);
  }
});

test("neural-v2: hero synaptic weave produces finite activations, valid paths and probabilities", () => {
  for (const x1 of [-1.2, 0, 0.65, 1.3]) {
    const w = computeHeroWeave(x1);
    assert.equal(w.a.length, 5);
    assert.equal(w.forwardPath.length, 5);
    assert.equal(w.backwardPath.length, 5);
    assert.ok(w.p > 0 && w.p < 1);
    assert.ok(Number.isFinite(w.loss) && w.loss >= 0);
    assert.ok(Number.isFinite(w.dominantBackwardGrad));
  }
});

test("neural-v2: deep gradient simulator demonstrates vanishing, exploding, He and residual rescue", () => {
  const vanish = simulateDepthGradients({ depth: 16, mode: "Sigmoid", initKind: "xavier", residual: false });
  assert.equal(vanish.status, "vanishing");
  assert.ok(vanish.ratio < 1e-4, `expected severe vanishing, got ratio=${vanish.ratio}`);

  const explode = simulateDepthGradients({ depth: 16, mode: "ReLU", initKind: "large", residual: false });
  assert.equal(explode.status, "exploding");
  assert.ok(explode.ratio > 25, `expected exploding gradients, got ratio=${explode.ratio}`);

  const heRelu = simulateDepthGradients({ depth: 16, mode: "ReLU", initKind: "he", residual: false });
  assert.equal(heRelu.status, "healthy");
  assert.ok(heRelu.ratio > 0.01 && heRelu.ratio < 25);

  const resnet = simulateDepthGradients({ depth: 24, mode: "tanh", initKind: "xavier", residual: true });
  assert.equal(resnet.status, "healthy");
  assert.ok(resnet.ratio > 0.05, `expected residual rescue, got ratio=${resnet.ratio}`);
});

test("neural-v5: modern optimizers (SGD/Momentum/Adam/AdamW) converge and AdamW cracks double spiral", () => {
  const circle = dataset("同心圆");
  for (const optimizer of ["SGD", "Momentum", "Adam", "AdamW"]) {
    let net = initNet(2, 6);
    let state = createOptimizerState(net);
    const startLoss = gradientNet(net, circle, "tanh").loss;
    const lr = optimizer === "SGD" ? 0.2 : 0.06;
    for (let t = 0; t < 80; t += 1) {
      const { grad } = gradientNet(net, circle, "tanh");
      const out = stepOptimizer(net, grad, state, {
        optimizer,
        lr,
        weightDecay: optimizer === "AdamW" ? 0.002 : 0,
      });
      net = out.net;
      state = out.state;
      assert.ok(Number.isFinite(out.gradNorm));
    }
    const endLoss = gradientNet(net, circle, "tanh").loss;
    assert.ok(endLoss < startLoss * 0.65, `${optimizer} should reduce loss: ${endLoss} < ${startLoss}`);
  }

  // Double spiral: AdamW with 3x8 tanh converges strongly within 200 steps and beats vanilla SGD
  const spiral = dataset("双螺旋");
  let adamNet = initNet(3, 8);
  let adamState = createOptimizerState(adamNet);
  let sgdNet = initNet(3, 8);
  let sgdState = createOptimizerState(sgdNet);
  for (let t = 0; t < 200; t += 1) {
    const aGrad = gradientNet(adamNet, spiral, "tanh").grad;
    const aOut = stepOptimizer(adamNet, aGrad, adamState, { optimizer: "AdamW", lr: 0.05, weightDecay: 0.002 });
    adamNet = aOut.net;
    adamState = aOut.state;

    const sGrad = gradientNet(sgdNet, spiral, "tanh").grad;
    const sOut = stepOptimizer(sgdNet, sGrad, sgdState, { optimizer: "SGD", lr: 0.15 });
    sgdNet = sOut.net;
    sgdState = sOut.state;
  }
  const adamLoss = gradientNet(adamNet, spiral, "tanh").loss;
  const sgdLoss = gradientNet(sgdNet, spiral, "tanh").loss;
  assert.ok(adamLoss < 0.35, `AdamW should crack double spiral (< 0.35), got ${adamLoss}`);
  assert.ok(adamLoss < sgdLoss, `AdamW (${adamLoss}) should outperform vanilla SGD (${sgdLoss}) on double spiral`);
});

test("neural-v5: moons dataset, neuron receptive fields, and dual-input hero weave", () => {
  const moonsTrain = dataset("月牙");
  const moonsVal = dataset("月牙", true);
  assert.equal(moonsTrain.length, 96);
  assert.equal(moonsVal.length, 96);
  assert.equal(moonsTrain.filter((p) => p[2] === 1).length, 48);

  const net = initNet(2, 6);
  const tile = evalNeuronField(net, 0, 0, "tanh", 10);
  assert.equal(tile.length, 100);
  for (const v of tile) {
    assert.ok(Number.isFinite(v) && v >= -1 && v <= 1);
  }

  const w1 = computeHeroWeave(0.65);
  const w2 = computeHeroWeave(0.65, -0.6);
  close(w1.p, w2.p, 1e-12);
  close(w1.loss, w2.loss, 1e-12);
});
