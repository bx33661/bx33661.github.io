export type Mode = "tanh" | "ReLU" | "Sigmoid" | "Linear";
export type CurveMode = Mode | "LeakyReLU" | "GELU" | "SiLU";
export type Net = number[][][]; // layer, neuron, incoming weights followed by bias
export type Sample = [number, number, number];

export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

function erfApprox(x: number): number {
  // Abramowitz & Stegun 7.1.26 (max error 1.5e-7)
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function activate(x: number, mode: CurveMode): number {
  switch (mode) {
    case "tanh":
      return Math.tanh(x);
    case "ReLU":
      return Math.max(0, x);
    case "LeakyReLU":
      return x > 0 ? x : 0.1 * x;
    case "Sigmoid":
      return sigmoid(x);
    case "GELU":
      return 0.5 * x * (1 + erfApprox(x / Math.SQRT2));
    case "SiLU":
      return x * sigmoid(x);
    case "Linear":
      return x;
  }
}

export function activateDeriv(z: number, mode: CurveMode): number {
  switch (mode) {
    case "tanh": {
      const t = Math.tanh(z);
      return 1 - t * t;
    }
    case "ReLU":
      return z > 0 ? 1 : 0;
    case "LeakyReLU":
      return z > 0 ? 1 : 0.1;
    case "Sigmoid": {
      const s = sigmoid(z);
      return s * (1 - s);
    }
    case "GELU": {
      const cdf = 0.5 * (1 + erfApprox(z / Math.SQRT2));
      const pdf = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
      return cdf + z * pdf;
    }
    case "SiLU": {
      const s = sigmoid(z);
      return s * (1 + z * (1 - s));
    }
    case "Linear":
      return 1;
  }
}

function slopeFromActivation(a: number, mode: Mode): number {
  if (mode === "tanh") return 1 - a * a;
  if (mode === "ReLU") return Number(a > 0);
  if (mode === "Linear") return 1;
  return a * (1 - a);
}

export function stableBceLoss(logit: number, target: number): number {
  return Math.max(0, logit) - target * logit + Math.log1p(Math.exp(-Math.abs(logit)));
}

/** Nine-parameter reference network used across Chapters 2–6. */
export const NINE_PARAM_LABELS = ["w₁₁", "w₁₂", "b₁", "w₂₁", "w₂₂", "b₂", "v₁", "v₂", "c"] as const;
export const NINE_PARAM_INPUT: readonly [number, number] = [1, -1];
export const NINE_PARAM_TARGET = 1;

export interface NineParamPass {
  // Inputs & weights
  readonly x1: number;
  readonly x2: number;
  readonly y: number;
  readonly w11: number;
  readonly w12: number;
  readonly b1: number;
  readonly w21: number;
  readonly w22: number;
  readonly b2: number;
  readonly v1: number;
  readonly v2: number;
  readonly c: number;
  // Forward cache
  readonly z1: number;
  readonly z2: number;
  readonly h1: number;
  readonly h2: number;
  readonly s: number;
  readonly p: number;
  readonly loss: number;
  // Backward intermediates
  readonly dL_ds: number;
  readonly dL_dv1: number;
  readonly dL_dv2: number;
  readonly dL_dc: number;
  readonly dL_dh1: number;
  readonly dL_dh2: number;
  readonly dtanh1: number;
  readonly dtanh2: number;
  readonly dL_dz1: number;
  readonly dL_dz2: number;
  readonly dL_dw11: number;
  readonly dL_dw12: number;
  readonly dL_db1: number;
  readonly dL_dw21: number;
  readonly dL_dw22: number;
  readonly dL_db2: number;
  // Flat ordered vectors matching NINE_PARAM_LABELS
  readonly paramValues: readonly number[];
  readonly gradValues: readonly number[];
  // Update preview at lr
  readonly lr: number;
  readonly w11Next: number;
  readonly w21Next: number;
  readonly lossOnlyTop: number;
  readonly lossOnlyBottom: number;
  readonly lossAll: number;
}

function evalNineLoss(params: readonly number[]): number {
  const [w11, w12, b1, w21, w22, b2, v1, v2, c] = params;
  const [x1, x2] = NINE_PARAM_INPUT;
  const h1 = Math.tanh(w11 * x1 + w12 * x2 + b1);
  const h2 = Math.tanh(w21 * x1 + w22 * x2 + b2);
  const s = v1 * h1 + v2 * h2 + c;
  return stableBceLoss(s, NINE_PARAM_TARGET);
}

export function computeNineParamPass(w11 = 0.5, w21 = 0.5, lr = 0.2): NineParamPass {
  const [x1, x2] = NINE_PARAM_INPUT;
  const y = NINE_PARAM_TARGET;
  const w12 = -0.5;
  const b1 = 0;
  const w22 = 0.5;
  const b2 = 0;
  const v1 = 1;
  const v2 = -1;
  const c = 0;

  // Forward pass (cached intermediates)
  const z1 = w11 * x1 + w12 * x2 + b1;
  const z2 = w21 * x1 + w22 * x2 + b2;
  const h1 = Math.tanh(z1);
  const h2 = Math.tanh(z2);
  const s = v1 * h1 + v2 * h2 + c;
  const p = sigmoid(s);
  const loss = stableBceLoss(s, y);

  // Backward pass (reverse-mode autodiff)
  const dL_ds = p - y;
  const dL_dv1 = dL_ds * h1;
  const dL_dv2 = dL_ds * h2;
  const dL_dc = dL_ds;
  const dL_dh1 = dL_ds * v1;
  const dL_dh2 = dL_ds * v2;
  const dtanh1 = 1 - h1 * h1;
  const dtanh2 = 1 - h2 * h2;
  const dL_dz1 = dL_dh1 * dtanh1;
  const dL_dz2 = dL_dh2 * dtanh2;
  const dL_dw11 = dL_dz1 * x1;
  const dL_dw12 = dL_dz1 * x2;
  const dL_db1 = dL_dz1;
  const dL_dw21 = dL_dz2 * x1;
  const dL_dw22 = dL_dz2 * x2;
  const dL_db2 = dL_dz2;

  const paramValues = [w11, w12, b1, w21, w22, b2, v1, v2, c];
  const gradValues = [dL_dw11, dL_dw12, dL_db1, dL_dw21, dL_dw22, dL_db2, dL_dv1, dL_dv2, dL_dc];

  const onlyTop = [...paramValues];
  onlyTop[0] -= lr * dL_dw11;
  const onlyBottom = [...paramValues];
  onlyBottom[3] -= lr * dL_dw21;
  const allParams = paramValues.map((v, idx) => v - lr * gradValues[idx]);

  return {
    x1,
    x2,
    y,
    w11,
    w12,
    b1,
    w21,
    w22,
    b2,
    v1,
    v2,
    c,
    z1,
    z2,
    h1,
    h2,
    s,
    p,
    loss,
    dL_ds,
    dL_dv1,
    dL_dv2,
    dL_dc,
    dL_dh1,
    dL_dh2,
    dtanh1,
    dtanh2,
    dL_dz1,
    dL_dz2,
    dL_dw11,
    dL_dw12,
    dL_db1,
    dL_dw21,
    dL_dw22,
    dL_db2,
    paramValues,
    gradValues,
    lr,
    w11Next: onlyTop[0],
    w21Next: onlyBottom[3],
    lossOnlyTop: evalNineLoss(onlyTop),
    lossOnlyBottom: evalNineLoss(onlyBottom),
    lossAll: evalNineLoss(allParams),
  };
}

export function probeNineParam(w11: number, w21: number, paramIndex: number, offset: number): number {
  const pass = computeNineParamPass(w11, w21);
  const copy = [...pass.paramValues];
  copy[paramIndex] += offset;
  return evalNineLoss(copy);
}

/** Four atomic local gate rules for Chapter 3. */
export const evalGate = {
  mul(a: number, b: number, upGrad: number) {
    return { out: a * b, gradA: upGrad * b, gradB: upGrad * a };
  },
  add(a: number, b: number, upGrad: number) {
    return { out: a + b, gradA: upGrad, gradB: upGrad };
  },
  tanhGate(z: number, upGrad: number) {
    const out = Math.tanh(z);
    const localSlope = 1 - out * out;
    return { out, localSlope, gradZ: upGrad * localSlope };
  },
  branch(h: number, w1: number, w2: number, d1: number, d2: number) {
    const z1 = w1 * h;
    const z2 = w2 * h;
    const grad1 = d1 * w1;
    const grad2 = d2 * w2;
    return { z1, z2, grad1, grad2, gradH: grad1 + grad2 };
  },
};

/** Full-screen Neural Playground engine (exact deterministic parity with legacy model). */
function lcg(seed = 126) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function initNet(depth: number, width: number): Net {
  const rand = lcg();
  return Array.from({ length: depth + 1 }, (_, l) => {
    const n = l ? width : 2;
    return Array.from({ length: l === depth ? 1 : width }, () =>
      Array.from({ length: n + 1 }, (_, k) => (rand() * 2 - 1) * (k === n ? 0.12 : Math.sqrt(6 / n))),
    );
  });
}

export function dataset(kind: string, validation = false): Sample[] {
  const rand = lcg(validation ? 9181 : 126);
  return Array.from({ length: 96 }, (_, i) => {
    const c = i % 2;
    const t = (Math.floor(i / 2) + (validation ? 0.5 : 1)) / 48;
    if (kind === "异或") {
      const x = rand() * 1.8 - 0.9;
      const y = rand() * 1.8 - 0.9;
      return [x, y, Number(x * y < 0)];
    }
    if (kind === "月牙") {
      const angle = t * Math.PI;
      const jitterX = (rand() - 0.5) * 0.14;
      const jitterY = (rand() - 0.5) * 0.14;
      const mx = c === 0 ? Math.cos(angle) * 0.58 - 0.24 : 0.24 - Math.cos(angle) * 0.58;
      const my = c === 0 ? Math.sin(angle) * 0.58 - 0.12 : 0.12 - Math.sin(angle) * 0.58;
      return [mx + jitterX, my + jitterY, c];
    }
    const r = kind === "双螺旋" ? 0.08 + 0.8 * t : 0.34 + 0.45 * c + 0.12 * (rand() - 0.5);
    const a = t * Math.PI * (kind === "双螺旋" ? 2.6 : 2) + c * Math.PI;
    return [r * Math.cos(a), r * Math.sin(a), c];
  });
}

export function forwardNet(net: Net, x: number[], mode: CurveMode) {
  const a = [x];
  const zs: number[][] = [];
  let z = 0;
  net.forEach((layer, l) => {
    const layerZ: number[] = [];
    a.push(
      layer.map((w) => {
        z = w[w.length - 1];
        for (let j = 0; j < a[l].length; j += 1) z += w[j] * a[l][j];
        layerZ.push(z);
        return l === net.length - 1 ? sigmoid(z) : activate(z, mode);
      }),
    );
    zs.push(layerZ);
  });
  return { a, zs, z, p: a[net.length][0] };
}

export function gradientNet(net: Net, data: Sample[], mode: CurveMode, lambda = 0) {
  const grad = net.map((layer) => layer.map((w) => w.map(() => 0)));
  let loss = 0;
  for (const [x, y, t] of data) {
    const { a, zs, p, z } = forwardNet(net, [x, y], mode);
    loss += stableBceLoss(z, t) / data.length;
    let delta = [(p - t) / data.length];
    for (let l = net.length - 1; l >= 0; l -= 1) {
      const prev = a[l].map(() => 0);
      net[l].forEach((w, i) => {
        for (let j = 0; j < prev.length; j += 1) {
          grad[l][i][j] += delta[i] * a[l][j];
          prev[j] += delta[i] * w[j];
        }
        grad[l][i][prev.length] += delta[i];
      });
      if (l) {
        const useLegacy = mode === "tanh" || mode === "ReLU" || mode === "Sigmoid" || mode === "Linear";
        delta = prev.map((v, j) => v * (useLegacy ? slopeFromActivation(a[l][j], mode) : activateDeriv(zs[l - 1][j], mode)));
      }
    }
  }
  net.forEach((layer, l) =>
    layer.forEach((w, i) =>
      w.slice(0, -1).forEach((v, j) => {
        loss += (lambda * v * v) / 2;
        grad[l][i][j] += lambda * v;
      }),
    ),
  );
  return { grad, loss };
}

export function updateNet(net: Net, grad: Net, rate: number): Net {
  return net.map((layer, l) => layer.map((w, i) => w.map((v, j) => v - rate * grad[l][i][j])));
}

export type OptimizerKind = "SGD" | "Momentum" | "Adam" | "AdamW";

export interface OptimizerState {
  readonly m: Net;
  readonly v: Net;
  readonly step: number;
}

export function createOptimizerState(net: Net): OptimizerState {
  const zeros = (): Net => net.map((layer) => layer.map((row) => row.map(() => 0)));
  return { m: zeros(), v: zeros(), step: 0 };
}

export function stepOptimizer(
  net: Net,
  grad: Net,
  state: OptimizerState,
  opts: {
    optimizer: OptimizerKind;
    lr: number;
    beta1?: number;
    beta2?: number;
    weightDecay?: number;
  },
): { net: Net; state: OptimizerState; gradNorm: number } {
  const b1 = opts.beta1 ?? 0.9;
  const b2 = opts.beta2 ?? 0.999;
  const wd = opts.weightDecay ?? 0;
  const eps = 1e-8;
  const t = state.step + 1;

  let gSqSum = 0;
  const nextM: Net = [];
  const nextV: Net = [];
  const nextNet: Net = [];

  for (let l = 0; l < net.length; l += 1) {
    const mLayer: number[][] = [];
    const vLayer: number[][] = [];
    const wLayer: number[][] = [];
    for (let i = 0; i < net[l].length; i += 1) {
      const mRow: number[] = [];
      const vRow: number[] = [];
      const wRow: number[] = [];
      const rowLen = net[l][i].length;
      for (let j = 0; j < rowLen; j += 1) {
        const w = net[l][i][j];
        const g = grad[l][i][j];
        const isBias = j === rowLen - 1;
        gSqSum += g * g;

        if (opts.optimizer === "SGD") {
          mRow.push(0);
          vRow.push(0);
          wRow.push(w - opts.lr * g);
        } else if (opts.optimizer === "Momentum") {
          const mv = b1 * state.m[l][i][j] + g;
          mRow.push(mv);
          vRow.push(0);
          wRow.push(w - opts.lr * mv);
        } else {
          const mv = b1 * state.m[l][i][j] + (1 - b1) * g;
          const vv = b2 * state.v[l][i][j] + (1 - b2) * g * g;
          mRow.push(mv);
          vRow.push(vv);
          const mHat = mv / (1 - b1 ** t);
          const vHat = vv / (1 - b2 ** t);
          const stepDelta = (opts.lr * mHat) / (Math.sqrt(vHat) + eps);
          if (opts.optimizer === "AdamW" && !isBias && wd > 0) {
            wRow.push(w * (1 - opts.lr * wd) - stepDelta);
          } else {
            wRow.push(w - stepDelta);
          }
        }
      }
      mLayer.push(mRow);
      vLayer.push(vRow);
      wLayer.push(wRow);
    }
    nextM.push(mLayer);
    nextV.push(vLayer);
    nextNet.push(wLayer);
  }

  return {
    net: nextNet,
    state: { m: nextM, v: nextV, step: t },
    gradNorm: Math.sqrt(gSqSum),
  };
}

/** Evaluate a single hidden neuron's 2D receptive field over [-1, 1]^2. */
export function evalNeuronField(
  net: Net,
  layerIdx: number,
  neuronIdx: number,
  mode: CurveMode,
  gridSize = 12,
): Float32Array {
  const out = new Float32Array(gridSize * gridSize);
  for (let iy = 0; iy < gridSize; iy += 1) {
    const gy = 1 - ((iy + 0.5) / gridSize) * 2;
    for (let ix = 0; ix < gridSize; ix += 1) {
      const gx = ((ix + 0.5) / gridSize) * 2 - 1;
      const { a } = forwardNet(net, [gx, gy], mode);
      const val = a[layerIdx + 1]?.[neuronIdx] ?? 0;
      out[iy * gridSize + ix] = val;
    }
  }
  return out;
}

export type LabConfig = {
  kind: string;
  depth: number;
  width: number;
  rate: number;
  mode: CurveMode;
  reg: number;
  optimizer?: OptimizerKind;
  extra: Sample[];
};

export function parseLabConfig(raw: string | null): LabConfig | null {
  if (!raw || raw.length > 5000) return null;
  try {
    const c = JSON.parse(raw);
    const validKinds = ["同心圆", "异或", "双螺旋", "月牙"];
    const validModes = ["tanh", "Sigmoid", "ReLU", "LeakyReLU", "GELU", "SiLU", "Linear"];
    const validOpts = ["SGD", "Momentum", "Adam", "AdamW"];
    if (!validKinds.includes(c.kind) || !validModes.includes(c.mode)) {
      return null;
    }
    if (c.optimizer !== undefined && !validOpts.includes(c.optimizer)) {
      return null;
    }
    if (!Number.isInteger(c.depth) || c.depth < 1 || c.depth > 3 || !Number.isInteger(c.width) || c.width < 2 || c.width > 10) {
      return null;
    }
    if (!Number.isFinite(c.rate) || c.rate < 0.01 || c.rate > 0.5 || ![0, 0.0001, 0.001, 0.01].includes(c.reg)) {
      return null;
    }
    if (
      !Array.isArray(c.extra) ||
      c.extra.length > 64 ||
      !c.extra.every(
        (r: unknown) =>
          Array.isArray(r) &&
          r.length === 3 &&
          r.slice(0, 2).every((x) => Number.isFinite(x) && Math.abs(x) <= 1) &&
          [0, 1].includes(r[2]),
      )
    ) {
      return null;
    }
    return c;
  } catch {
    return null;
  }
}

/** Organic 5-layer synaptic weave network (2 -> 10 -> 12 -> 10 -> 1) for HeroBackprop. */
const HERO_LAYER_SIZES = [2, 10, 12, 10, 1] as const;

export const HERO_WEAVE_NET: Net = (() => {
  const rand = lcg(2026);
  return HERO_LAYER_SIZES.slice(1).map((outDim, l) => {
    const inDim = HERO_LAYER_SIZES[l];
    const scale = Math.sqrt(4.2 / inDim);
    return Array.from({ length: outDim }, () =>
      Array.from({ length: inDim + 1 }, (_, k) => (rand() * 2 - 1) * (k === inDim ? 0.14 : scale)),
    );
  });
})();

export interface HeroWeaveState {
  readonly a: readonly (readonly number[])[];
  readonly grad: Net;
  readonly p: number;
  readonly loss: number;
  readonly forwardPath: readonly number[];
  readonly backwardPath: readonly number[];
  readonly secondaryForwardPath: readonly number[];
  readonly secondaryBackwardPath: readonly number[];
  readonly dominantForwardValue: number;
  readonly dominantBackwardGrad: number;
}

function pickGreedyPath(
  net: Net,
  a: readonly (readonly number[])[],
  grad: Net,
  backward: boolean,
  avoidSecondLayerNode = -1,
): number[] {
  const pick = [0, 0, 0, 0, 0];
  for (let l = net.length - 1; l >= 0; l -= 1) {
    const weights = net[l][pick[l + 1]];
    let bestIdx = 0;
    let bestScore = -1;
    for (let j = 0; j < a[l].length; j += 1) {
      if (l === 2 && j === avoidSecondLayerNode) continue;
      const sc = Math.abs(backward ? grad[l][pick[l + 1]][j] : a[l][j] * weights[j]);
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = j;
      }
    }
    pick[l] = bestIdx;
  }
  return pick;
}

export function computeHeroWeave(x1: number, x2 = -0.6): HeroWeaveState {
  const { a, p } = forwardNet(HERO_WEAVE_NET, [x1, x2], "tanh");
  const { grad, loss } = gradientNet(HERO_WEAVE_NET, [[x1, x2, 1]], "tanh");
  const forwardPath = pickGreedyPath(HERO_WEAVE_NET, a, grad, false);
  const backwardPath = pickGreedyPath(HERO_WEAVE_NET, a, grad, true);
  const secondaryForwardPath = pickGreedyPath(HERO_WEAVE_NET, a, grad, false, forwardPath[2]);
  const secondaryBackwardPath = pickGreedyPath(HERO_WEAVE_NET, a, grad, true, backwardPath[2]);

  const dominantForwardValue = a[3][forwardPath[3]] * HERO_WEAVE_NET[3][0][forwardPath[3]];
  const dominantBackwardGrad = grad[3][0][backwardPath[3]];

  return {
    a,
    grad,
    p,
    loss,
    forwardPath,
    backwardPath,
    secondaryForwardPath,
    secondaryBackwardPath,
    dominantForwardValue,
    dominantBackwardGrad,
  };
}

/** Deep-network vanishing/exploding gradient simulator for Chapter 6. */
export type DepthMode = "Sigmoid" | "tanh" | "ReLU";
export type InitKind = "small" | "xavier" | "he" | "large";

export interface DepthSimResult {
  readonly depth: number;
  readonly norms: readonly number[];
  readonly logNorms: readonly number[]; // clamped to [-12, 12] for safe plotting
  readonly ratio: number; // layer1 / layerLast
  readonly status: "vanishing" | "healthy" | "exploding";
}

function gaussianRng(seed: number) {
  const u = lcg(seed);
  return () => {
    const u1 = Math.max(1e-7, u());
    const u2 = u();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
}

export function simulateDepthGradients(opts: {
  depth: number;
  mode: DepthMode;
  initKind: InitKind;
  residual: boolean;
}): DepthSimResult {
  const depth = Math.max(2, Math.min(24, Math.round(opts.depth)));
  const width = 16;
  const gauss = gaussianRng(4242);

  let std = 1 / Math.sqrt(width); // xavier
  if (opts.initKind === "small") std = 0.25 / Math.sqrt(width);
  else if (opts.initKind === "he") std = Math.sqrt(2 / width);
  else if (opts.initKind === "large") std = 2.2 / Math.sqrt(width);

  // Build deterministic weight matrices W[l] of shape width x width
  const weights: number[][][] = Array.from({ length: depth }, () =>
    Array.from({ length: width }, () => Array.from({ length: width }, () => gauss() * std)),
  );

  // Deterministic input vector of unit RMS
  const x0 = Array.from({ length: width }, (_, i) => Math.sin(i * 0.7 + 0.5) * 1.15);

  // Forward pass
  const acts: number[][] = [x0];
  const preActs: number[][] = [];
  for (let l = 0; l < depth; l += 1) {
    const prev = acts[l];
    const z = new Array<number>(width).fill(0);
    const a = new Array<number>(width).fill(0);
    for (let i = 0; i < width; i += 1) {
      let sum = 0;
      const row = weights[l][i];
      for (let j = 0; j < width; j += 1) sum += row[j] * prev[j];
      // Prevent NaN overflow while preserving exploding trend
      const clampedSum = Math.max(-1e6, Math.min(1e6, sum));
      z[i] = clampedSum;
      const fx = activate(clampedSum, opts.mode);
      a[i] = opts.residual ? prev[i] + 0.35 * fx : fx;
    }
    preActs.push(z);
    acts.push(a);
  }

  // Backward pass from unit upstream gradient at final layer
  let delta = Array.from({ length: width }, (_, i) => (i % 2 === 0 ? 1 : -1) / Math.sqrt(width));
  const rawNorms = new Array<number>(depth).fill(0);

  for (let l = depth - 1; l >= 0; l -= 1) {
    const z = preActs[l];
    const dZ = new Array<number>(width).fill(0);
    const branchScale = opts.residual ? 0.35 : 1;

    for (let i = 0; i < width; i += 1) {
      dZ[i] = delta[i] * branchScale * activateDeriv(z[i], opts.mode);
    }

    // Track backward error signal norm ||delta^l|| (the exact Jacobian product from exit to layer l)
    let dzSq = 0;
    for (let i = 0; i < width; i += 1) {
      dzSq += dZ[i] * dZ[i];
    }
    const gNorm = Math.sqrt(dzSq);
    rawNorms[l] = Number.isFinite(gNorm) ? gNorm : 1e12;

    // Backprop delta to layer l-1
    const nextDelta = new Array<number>(width).fill(0);
    for (let j = 0; j < width; j += 1) {
      let acc = opts.residual ? delta[j] : 0;
      for (let i = 0; i < width; i += 1) {
        acc += weights[l][i][j] * dZ[i];
      }
      nextDelta[j] = Math.max(-1e12, Math.min(1e12, acc));
    }
    delta = nextDelta;
  }

  const last = Math.max(1e-12, rawNorms[depth - 1]);
  const ratio = rawNorms[0] / last;
  const logNorms = rawNorms.map((v) => {
    const rel = Math.max(1e-12, v / last);
    return Math.max(-12, Math.min(12, Math.log10(rel)));
  });

  const status: DepthSimResult["status"] = ratio < 0.01 ? "vanishing" : ratio > 25 ? "exploding" : "healthy";
  return { depth, norms: rawNorms, logNorms, ratio, status };
}

