export interface LabeledPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly label: 1 | -1;
}

export interface Hyperplane {
  readonly w1: number;
  readonly w2: number;
  readonly b: number;
}

export interface PerceptronStep {
  readonly step: number;
  readonly w: Hyperplane;
  readonly prevW: Hyperplane;
  readonly activeIndex: number | null;
  readonly zBefore: number | null;
  readonly zAfter: number | null;
  readonly mistakes: number;
  readonly accuracy: number;
  readonly bestW: Hyperplane;
  readonly bestAccuracy: number;
  readonly avgW: Hyperplane;
  readonly avgAccuracy: number;
  readonly converged: boolean;
}

export interface PerceptronTrace {
  readonly steps: readonly PerceptronStep[];
  readonly converged: boolean;
  readonly convergeStep: number;
  readonly totalMistakes: number;
}

export interface NovikoffTracePoint {
  readonly k: number;
  readonly alignment: number;
  readonly norm: number;
  readonly linearBound: number;
  readonly sqrtBound: number;
}

export interface NovikoffStats {
  readonly radius: number;
  readonly gamma: number;
  readonly oracle: Hyperplane; // unit-norm in augmented space (w1, w2, b)
  readonly bound: number;
  readonly actualMistakes: number;
  readonly converged: boolean;
  readonly finalW: Hyperplane;
  readonly trace: readonly NovikoffTracePoint[];
}

export interface DualStepResult {
  readonly gram: readonly (readonly number[])[];
  readonly counts: readonly number[];
  readonly alphas: readonly number[];
  readonly b: number;
  readonly equivalentW: Hyperplane;
  readonly totalMistakes: number;
  readonly converged: boolean;
}

export function score(h: Hyperplane, x: number, y: number): number {
  return h.w1 * x + h.w2 * y + h.b;
}

export function predict(h: Hyperplane, x: number, y: number): 1 | -1 {
  return score(h, x, y) >= 0 ? 1 : -1;
}

export function isMisclassified(h: Hyperplane, pt: LabeledPoint): boolean {
  return pt.label * score(h, pt.x, pt.y) <= 0;
}

export function weightNorm(h: Hyperplane): number {
  return Math.hypot(h.w1, h.w2);
}

export function signedDistance(h: Hyperplane, x: number, y: number): number {
  const n = weightNorm(h);
  if (n < 1e-12) return 0;
  return score(h, x, y) / n;
}

export function projectToHyperplane(h: Hyperplane, x: number, y: number): { x: number; y: number } {
  const n2 = h.w1 * h.w1 + h.w2 * h.w2;
  if (n2 < 1e-12) return { x, y };
  const t = score(h, x, y) / n2;
  return { x: x - t * h.w1, y: y - t * h.w2 };
}

export function countMistakes(h: Hyperplane, points: readonly LabeledPoint[]): number {
  let m = 0;
  for (let i = 0; i < points.length; i += 1) {
    if (isMisclassified(h, points[i])) m += 1;
  }
  return m;
}

export function evaluateAccuracy(h: Hyperplane, points: readonly LabeledPoint[]): number {
  if (points.length === 0) return 1;
  return (points.length - countMistakes(h, points)) / points.length;
}

export interface ClippedBoundary {
  readonly line: readonly [{ x: number; y: number }, { x: number; y: number }] | null;
  readonly positivePoly: readonly { x: number; y: number }[];
  readonly negativePoly: readonly { x: number; y: number }[];
}

/** Clip w1*x + w2*y + b = 0 and both half-spaces against [xMin, xMax] x [yMin, yMax]. */
export function clipHyperplaneToBox(
  h: Hyperplane,
  xDomain: readonly [number, number],
  yDomain: readonly [number, number],
): ClippedBoundary {
  const [x0, x1] = xDomain;
  const [y0, y1] = yDomain;
  const box = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];

  const clipHalf = (sign: 1 | -1) => {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < box.length; i += 1) {
      const a = box[i];
      const b = box[(i + 1) % box.length];
      const va = sign * score(h, a.x, a.y);
      const vb = sign * score(h, b.x, b.y);
      const insideA = va >= -1e-12;
      const insideB = vb >= -1e-12;
      if (insideA) out.push(a);
      if (insideA !== insideB) {
        const denom = va - vb;
        if (Math.abs(denom) > 1e-12) {
          const t = va / denom;
          out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
        }
      }
    }
    return out;
  };

  if (weightNorm(h) < 1e-10) {
    return {
      line: null,
      positivePoly: h.b >= 0 ? box : [],
      negativePoly: h.b < 0 ? box : [],
    };
  }

  const hits: { x: number; y: number }[] = [];
  const addHit = (x: number, y: number) => {
    if (x < x0 - 1e-7 || x > x1 + 1e-7 || y < y0 - 1e-7 || y > y1 + 1e-7) return;
    const cx = Math.max(x0, Math.min(x1, x));
    const cy = Math.max(y0, Math.min(y1, y));
    if (!hits.some((p) => Math.hypot(p.x - cx, p.y - cy) < 1e-5)) {
      hits.push({ x: cx, y: cy });
    }
  };

  if (Math.abs(h.w2) > 1e-10) {
    addHit(x0, (-h.w1 * x0 - h.b) / h.w2);
    addHit(x1, (-h.w1 * x1 - h.b) / h.w2);
  }
  if (Math.abs(h.w1) > 1e-10) {
    addHit((-h.w2 * y0 - h.b) / h.w1, y0);
    addHit((-h.w2 * y1 - h.b) / h.w1, y1);
  }

  return {
    line: hits.length >= 2 ? [hits[0], hits[1]] : null,
    positivePoly: clipHalf(1),
    negativePoly: clipHalf(-1),
  };
}

/** Deterministic curated dataset for the Hero stage and Gallery Cover. */
export const HERO_POINTS: readonly LabeledPoint[] = [
  { id: "p1", x: 1.8, y: 1.5, label: 1 },
  { id: "p2", x: 2.5, y: 0.6, label: 1 },
  { id: "p3", x: 0.9, y: 2.1, label: 1 },
  { id: "p4", x: 2.9, y: 1.9, label: 1 },
  { id: "p5", x: 1.3, y: 0.7, label: 1 },
  { id: "p6", x: 0.3, y: 1.4, label: 1 },
  { id: "p7", x: 2.1, y: -0.2, label: 1 },
  { id: "p8", x: 3.1, y: 0.9, label: 1 },
  { id: "n1", x: -1.6, y: -1.4, label: -1 },
  { id: "n2", x: -2.4, y: -0.3, label: -1 },
  { id: "n3", x: -0.8, y: -2.0, label: -1 },
  { id: "n4", x: -2.9, y: -1.7, label: -1 },
  { id: "n5", x: -1.1, y: -0.4, label: -1 },
  { id: "n6", x: -0.2, y: -1.3, label: -1 },
  { id: "n7", x: -2.1, y: 0.6, label: -1 },
  { id: "n8", x: -3.0, y: -0.8, label: -1 },
];

export const HERO_INIT: Hyperplane = { w1: -0.75, w2: -0.95, b: 0.95 };
export const HERO_LR = 0.12;

export interface RunPerceptronOptions {
  readonly lr?: number;
  readonly maxSteps?: number;
  readonly init?: Hyperplane;
}

export function runPerceptronTrace(
  points: readonly LabeledPoint[],
  options: RunPerceptronOptions = {},
): PerceptronTrace {
  const lr = options.lr ?? 0.3;
  const maxSteps = options.maxSteps ?? 80;
  const init: Hyperplane = options.init ?? { w1: 0, w2: 0, b: 0 };

  let w: Hyperplane = { ...init };
  let bestW: Hyperplane = { ...init };
  let bestAcc = evaluateAccuracy(w, points);

  let sumW1 = w.w1;
  let sumW2 = w.w2;
  let sumB = w.b;
  let countAvg = 1;

  const initMistakes = countMistakes(w, points);
  const steps: PerceptronStep[] = [
    {
      step: 0,
      w: { ...w },
      prevW: { ...w },
      activeIndex: null,
      zBefore: null,
      zAfter: null,
      mistakes: initMistakes,
      accuracy: bestAcc,
      bestW: { ...bestW },
      bestAccuracy: bestAcc,
      avgW: { ...w },
      avgAccuracy: bestAcc,
      converged: initMistakes === 0,
    },
  ];

  if (initMistakes === 0 || points.length === 0) {
    return { steps, converged: true, convergeStep: 0, totalMistakes: 0 };
  }

  let cursor = 0;
  let totalMistakes = 0;

  for (let s = 1; s <= maxSteps; s += 1) {
    let foundIdx = -1;
    for (let offset = 0; offset < points.length; offset += 1) {
      const idx = (cursor + offset) % points.length;
      if (isMisclassified(w, points[idx])) {
        foundIdx = idx;
        break;
      }
    }

    if (foundIdx === -1) {
      break;
    }

    const pt = points[foundIdx];
    const prevW = { ...w };
    const zBefore = score(w, pt.x, pt.y);

    w = {
      w1: w.w1 + lr * pt.label * pt.x,
      w2: w.w2 + lr * pt.label * pt.y,
      b: w.b + lr * pt.label,
    };
    totalMistakes += 1;
    cursor = (foundIdx + 1) % points.length;

    const zAfter = score(w, pt.x, pt.y);
    const mistakes = countMistakes(w, points);
    const accuracy = (points.length - mistakes) / points.length;

    if (accuracy > bestAcc) {
      bestAcc = accuracy;
      bestW = { ...w };
    }

    sumW1 += w.w1;
    sumW2 += w.w2;
    sumB += w.b;
    countAvg += 1;
    const avgW: Hyperplane = {
      w1: sumW1 / countAvg,
      w2: sumW2 / countAvg,
      b: sumB / countAvg,
    };
    const avgAccuracy = evaluateAccuracy(avgW, points);
    const converged = mistakes === 0;

    steps.push({
      step: s,
      w: { ...w },
      prevW,
      activeIndex: foundIdx,
      zBefore,
      zAfter,
      mistakes,
      accuracy,
      bestW: { ...bestW },
      bestAccuracy: bestAcc,
      avgW,
      avgAccuracy,
      converged,
    });

    if (converged) {
      return { steps, converged: true, convergeStep: s, totalMistakes };
    }
  }

  return {
    steps,
    converged: false,
    convergeStep: steps.length - 1,
    totalMistakes,
  };
}

export const HERO_TRACE = runPerceptronTrace(HERO_POINTS, {
  lr: HERO_LR,
  init: HERO_INIT,
  maxSteps: 40,
});

/** Worked single-step update example for Section 02. */
export const WORKED_UPDATE = {
  wInit: { w1: 0.2, w2: -1.0, b: 0 } as Hyperplane,
  point: { id: "x*", x: 1.0, y: 1.0, label: 1 as const },
  contextPoints: [
    { id: "c1", x: 1.8, y: 0.4, label: 1 as const },
    { id: "c2", x: 1.4, y: -0.4, label: 1 as const },
    { id: "c3", x: 0.5, y: 1.5, label: 1 as const },
    { id: "c4", x: -1.2, y: 1.1, label: -1 as const },
    { id: "c5", x: -1.6, y: -0.2, label: -1 as const },
    { id: "c6", x: -0.7, y: -1.3, label: -1 as const },
  ] as readonly LabeledPoint[],
  defaultLr: 0.2,
  flipExampleLr: 0.5,
};

export function singleStepUpdate(
  w: Hyperplane,
  pt: LabeledPoint,
  lr: number,
): {
  zBefore: number;
  wAfter: Hyperplane;
  zAfter: number;
  deltaW1: number;
  deltaW2: number;
  deltaB: number;
  augNormSq: number;
  flipped: boolean;
} {
  const zBefore = score(w, pt.x, pt.y);
  const deltaW1 = lr * pt.label * pt.x;
  const deltaW2 = lr * pt.label * pt.y;
  const deltaB = lr * pt.label;
  const wAfter: Hyperplane = {
    w1: w.w1 + deltaW1,
    w2: w.w2 + deltaW2,
    b: w.b + deltaB,
  };
  const zAfter = score(wAfter, pt.x, pt.y);
  const augNormSq = pt.x * pt.x + pt.y * pt.y + 1;
  return {
    zBefore,
    wAfter,
    zAfter,
    deltaW1,
    deltaW2,
    deltaB,
    augNormSq,
    flipped: pt.label * zAfter > 0,
  };
}

export function criticalLearningRate(w: Hyperplane, pt: LabeledPoint): number {
  const margin = pt.label * score(w, pt.x, pt.y);
  if (margin > 0) return 0;
  return -margin / (pt.x * pt.x + pt.y * pt.y + 1);
}

/** Deterministic Novikoff dataset parameterized by half-margin gap and optional far outlier. */
const NOVIKOFF_BASE_OFFSETS: readonly { along: number; perp: number; label: 1 | -1 }[] = [
  { along: -1.5, perp: 0.15, label: 1 },
  { along: -0.9, perp: 0.72, label: 1 },
  { along: -0.4, perp: 0.05, label: 1 },
  { along: 0.1, perp: 0.55, label: 1 },
  { along: 0.6, perp: 0.0, label: 1 },
  { along: 1.1, perp: 0.85, label: 1 },
  { along: 1.5, perp: 0.3, label: 1 },
  { along: -1.1, perp: 1.1, label: 1 },
  { along: 0.3, perp: 1.25, label: 1 },
  { along: -1.4, perp: 0.05, label: -1 },
  { along: -0.8, perp: 0.6, label: -1 },
  { along: -0.3, perp: 0.0, label: -1 },
  { along: 0.2, perp: 0.45, label: -1 },
  { along: 0.7, perp: 0.12, label: -1 },
  { along: 1.2, perp: 0.78, label: -1 },
  { along: 1.6, perp: 0.25, label: -1 },
  { along: -1.0, perp: 1.05, label: -1 },
  { along: 0.4, perp: 1.18, label: -1 },
];

export function buildNovikoffDataset(gap: number, includeOutlier = false): LabeledPoint[] {
  // Normal direction of true separating corridor: u = (cos a, sin a)
  const angle = Math.PI / 5; // 36 deg
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const tx = -uy;
  const ty = ux;

  const pts: LabeledPoint[] = NOVIKOFF_BASE_OFFSETS.map((item, idx) => {
    const dist = item.label * (gap + item.perp);
    const x = dist * ux + item.along * tx;
    const y = dist * uy + item.along * ty;
    return {
      id: `nv-${idx + 1}`,
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      label: item.label,
    };
  });

  if (includeOutlier) {
    // Push one positive sample far along the positive side so gamma stays unchanged while R jumps.
    pts.push({
      id: "nv-out",
      x: Number((3.6 * ux + 2.4 * tx).toFixed(4)),
      y: Number((3.6 * uy + 2.4 * ty).toFixed(4)),
      label: 1,
    });
  }
  return pts;
}

/**
 * Find the exact maximum-margin unit augmented vector w* (||w*|| = 1) for linearly separable points
 * by solving the convex-hull minimum-norm dual via Frank-Wolfe: min_{lambda in Delta} 0.5 ||sum lambda_i y_i x~_i||^2.
 */
function findMaxMarginOracle(points: readonly LabeledPoint[]): { oracle: Hyperplane; gamma: number } {
  const n = points.length;
  const z = points.map((p) => [p.label * p.x, p.label * p.y, p.label] as const);
  const lambda = new Array<number>(n).fill(1 / n);

  let vx = 0;
  let vy = 0;
  let vb = 0;
  for (let i = 0; i < n; i += 1) {
    vx += lambda[i] * z[i][0];
    vy += lambda[i] * z[i][1];
    vb += lambda[i] * z[i][2];
  }

  for (let iter = 0; iter < 400; iter += 1) {
    let bestIdx = 0;
    let bestDot = Infinity;
    for (let i = 0; i < n; i += 1) {
      const dot = vx * z[i][0] + vy * z[i][1] + vb * z[i][2];
      if (dot < bestDot) {
        bestDot = dot;
        bestIdx = i;
      }
    }
    const dx = z[bestIdx][0] - vx;
    const dy = z[bestIdx][1] - vy;
    const db = z[bestIdx][2] - vb;
    const denom = dx * dx + dy * dy + db * db;
    if (denom < 1e-14) break;
    const numer = -(vx * dx + vy * dy + vb * db);
    const step = Math.max(0, Math.min(1, numer / denom));
    if (step < 1e-12) break;

    for (let i = 0; i < n; i += 1) {
      lambda[i] *= 1 - step;
    }
    lambda[bestIdx] += step;
    vx += step * dx;
    vy += step * dy;
    vb += step * db;
  }

  const norm = Math.hypot(vx, vy, vb);
  const oracle: Hyperplane = norm > 1e-12 ? { w1: vx / norm, w2: vy / norm, b: vb / norm } : { w1: 1, w2: 0, b: 0 };

  let gamma = Infinity;
  for (let i = 0; i < n; i += 1) {
    const m = oracle.w1 * z[i][0] + oracle.w2 * z[i][1] + oracle.b * z[i][2];
    if (m < gamma) gamma = m;
  }
  return { oracle, gamma: Math.max(0, gamma) };
}

export function computeNovikoffStats(points: readonly LabeledPoint[], maxSteps = 500): NovikoffStats {
  let radius = 0;
  for (let i = 0; i < points.length; i += 1) {
    const r = Math.hypot(points[i].x, points[i].y, 1);
    if (r > radius) radius = r;
  }

  const { oracle, gamma } = findMaxMarginOracle(points);
  const bound = gamma > 1e-9 ? Math.floor((radius / gamma) ** 2) : Infinity;

  // Standard zero-initialized perceptron with lr = 1 (lr scales w uniformly and does not change mistakes)
  const run = runPerceptronTrace(points, { lr: 1, init: { w1: 0, w2: 0, b: 0 }, maxSteps });
  const trace: NovikoffTracePoint[] = run.steps.map((st, idx) => {
    const alignment = st.w.w1 * oracle.w1 + st.w.w2 * oracle.w2 + st.w.b * oracle.b;
    const norm = Math.hypot(st.w.w1, st.w.w2, st.w.b);
    return {
      k: idx,
      alignment,
      norm,
      linearBound: idx * gamma,
      sqrtBound: Math.sqrt(idx) * radius,
    };
  });

  const last = run.steps[run.steps.length - 1];
  return {
    radius,
    gamma,
    oracle,
    bound,
    actualMistakes: run.totalMistakes,
    converged: run.converged,
    finalW: last.w,
    trace,
  };
}

/** 8-point clean dataset for Section 04 Dual Form & Gram Matrix. */
export const DUAL_POINTS: readonly LabeledPoint[] = [
  { id: "x₁", x: 1.6, y: 1.8, label: 1 },
  { id: "x₂", x: 2.2, y: 0.2, label: 1 },
  { id: "x₃", x: 0.2, y: 1.4, label: 1 },
  { id: "x₄", x: 1.2, y: 0.6, label: 1 },
  { id: "x₅", x: 0.8, y: -0.4, label: -1 },
  { id: "x₆", x: -0.6, y: 0.8, label: -1 },
  { id: "x₇", x: -1.8, y: -1.4, label: -1 },
  { id: "x₈", x: -0.4, y: -1.6, label: -1 },
];

export function computeGramMatrix(points: readonly LabeledPoint[]): number[][] {
  return points.map((a) => points.map((b) => Number((a.x * b.x + a.y * b.y).toFixed(4))));
}

export function runDualPerceptron(
  points: readonly LabeledPoint[],
  options: { readonly lr?: number; readonly maxSteps?: number } = {},
): DualStepResult {
  const lr = options.lr ?? 1;
  const maxSteps = options.maxSteps ?? 200;
  const gram = computeGramMatrix(points);
  const counts = new Array<number>(points.length).fill(0);
  let b = 0;
  let totalMistakes = 0;
  let cursor = 0;
  let converged = false;

  for (let step = 0; step < maxSteps; step += 1) {
    let foundIdx = -1;
    for (let offset = 0; offset < points.length; offset += 1) {
      const i = (cursor + offset) % points.length;
      let sum = b;
      for (let j = 0; j < points.length; j += 1) {
        if (counts[j] > 0) {
          sum += counts[j] * lr * points[j].label * gram[j][i];
        }
      }
      if (points[i].label * sum <= 0) {
        foundIdx = i;
        break;
      }
    }

    if (foundIdx === -1) {
      converged = true;
      break;
    }

    counts[foundIdx] += 1;
    b += lr * points[foundIdx].label;
    totalMistakes += 1;
    cursor = (foundIdx + 1) % points.length;
  }

  // Final check if last step made it converge
  if (!converged) {
    let allGood = true;
    for (let i = 0; i < points.length; i += 1) {
      let sum = b;
      for (let j = 0; j < points.length; j += 1) {
        sum += counts[j] * lr * points[j].label * gram[j][i];
      }
      if (points[i].label * sum <= 0) {
        allGood = false;
        break;
      }
    }
    converged = allGood;
  }

  const alphas = counts.map((c) => c * lr);
  let w1 = 0;
  let w2 = 0;
  for (let i = 0; i < points.length; i += 1) {
    w1 += alphas[i] * points[i].label * points[i].x;
    w2 += alphas[i] * points[i].label * points[i].y;
  }

  return {
    gram,
    counts,
    alphas,
    b,
    equivalentW: { w1, w2, b },
    totalMistakes,
    converged,
  };
}

/** Logic gates & XOR space-folding helpers for Section 05. */
export const GATE_POINTS: Record<"and" | "or" | "xor", readonly LabeledPoint[]> = {
  and: [
    { id: "(0,0)", x: 0, y: 0, label: -1 },
    { id: "(0,1)", x: 0, y: 1, label: -1 },
    { id: "(1,0)", x: 1, y: 0, label: -1 },
    { id: "(1,1)", x: 1, y: 1, label: 1 },
  ],
  or: [
    { id: "(0,0)", x: 0, y: 0, label: -1 },
    { id: "(0,1)", x: 0, y: 1, label: 1 },
    { id: "(1,0)", x: 1, y: 0, label: 1 },
    { id: "(1,1)", x: 1, y: 1, label: 1 },
  ],
  xor: [
    { id: "(0,0)", x: 0, y: 0, label: -1 },
    { id: "(0,1)", x: 0, y: 1, label: 1 },
    { id: "(1,0)", x: 1, y: 0, label: 1 },
    { id: "(1,1)", x: 1, y: 1, label: -1 },
  ],
};

/**
 * Two-layer MLP hidden representation for XOR:
 *   h1 = OR(x1, x2)   = step(x1 + x2 - 0.5)
 *   h2 = NAND(x1, x2) = step(-x1 - x2 + 1.5)
 * Then output AND(h1, h2) = step(h1 + h2 - 1.5) separates XOR cleanly with a straight line!
 */
export function xorHiddenCoords(x1: number, x2: number): { h1: number; h2: number } {
  const h1 = x1 + x2 - 0.5 >= 0 ? 1 : 0;
  const h2 = -x1 - x2 + 1.5 >= 0 ? 1 : 0;
  return { h1, h2 };
}

export function xorHiddenTransform(x1: number, x2: number, morphT: number): { x: number; y: number } {
  const t = Math.max(0, Math.min(1, morphT));
  const { h1, h2 } = xorHiddenCoords(x1, x2);
  return {
    x: x1 + (h1 - x1) * t,
    y: x2 + (h2 - x2) * t,
  };
}

/** Deterministic playground presets for Section 06 Workspace. */
export const PLAYGROUND_PRESETS: Record<
  "separable" | "narrow" | "noisy" | "xor" | "moons",
  { readonly label: string; readonly note: string; readonly points: readonly LabeledPoint[] }
> = {
  separable: {
    label: "经典可分",
    note: "宽间隔两团样本，经典感知机几步内干净收敛。",
    points: HERO_POINTS,
  },
  narrow: {
    label: "窄间隔挑战",
    note: "两类贴得很近，Novikoff 上限飙升，需要更多次旋转微调。",
    points: buildNovikoffDataset(0.22, false),
  },
  noisy: {
    label: "带噪声不可分",
    note: "混入 2 个反标签噪点：经典感知机剧烈抖动，口袋算法稳稳锁住最优解。",
    points: [
      ...HERO_POINTS,
      { id: "noise-1", x: 1.7, y: 1.0, label: -1 },
      { id: "noise-2", x: -1.5, y: -0.9, label: 1 },
    ],
  },
  xor: {
    label: "XOR 死循环",
    note: "四象限异或分布，线性不可分，分界线永无止境地来回翻滚。",
    points: [
      { id: "x1", x: -1.6, y: -1.5, label: -1 },
      { id: "x2", x: -1.2, y: -1.8, label: -1 },
      { id: "x3", x: 1.5, y: 1.6, label: -1 },
      { id: "x4", x: 1.8, y: 1.2, label: -1 },
      { id: "x5", x: -1.5, y: 1.6, label: 1 },
      { id: "x6", x: -1.8, y: 1.1, label: 1 },
      { id: "x7", x: 1.6, y: -1.5, label: 1 },
      { id: "x8", x: 1.1, y: -1.8, label: 1 },
    ],
  },
  moons: {
    label: "非凸双月",
    note: "弯曲交错的两弯月牙，直尺无法切分，需要非线性特征或隐藏层。",
    points: [
      { id: "m1", x: -2.4, y: -0.2, label: 1 },
      { id: "m2", x: -1.8, y: 1.1, label: 1 },
      { id: "m3", x: -0.8, y: 1.7, label: 1 },
      { id: "m4", x: 0.3, y: 1.5, label: 1 },
      { id: "m5", x: 1.1, y: 0.6, label: 1 },
      { id: "m6", x: 1.5, y: -0.4, label: 1 },
      { id: "m7", x: -1.2, y: 0.3, label: -1 },
      { id: "m8", x: -0.6, y: -0.8, label: -1 },
      { id: "m9", x: 0.3, y: -1.5, label: -1 },
      { id: "m10", x: 1.4, y: -1.6, label: -1 },
      { id: "m11", x: 2.3, y: -0.9, label: -1 },
      { id: "m12", x: 2.6, y: 0.2, label: -1 },
    ],
  },
};
