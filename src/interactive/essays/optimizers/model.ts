// A scalar state belongs to one coordinate. Keep gradient playback and actual
// training on the same transition; t counts updates, not sampled examples.
export const EPS = 1e-8;
export const methods = ["SGD", "Momentum", "AdaGrad", "RMSProp", "Adam"] as const;
export type Method = (typeof methods)[number];
export type State = { t: number; w: number; m: number; v: number };
export type Options = {
  lr: number;
  b1?: number;
  b2?: number;
  correct?: boolean;
  l2?: number;
  decay?: number;
};
export const initial = (w = 0): State => ({ t: 0, w, m: 0, v: 0 });

export function update(prev: State, gradient: number, method: Method, options: Options) {
  const { lr, b1 = 0.9, b2 = method === "RMSProp" ? 0.9 : 0.999, correct = true, l2 = 0, decay = 0 } = options;
  const t = prev.t + 1;
  const g = gradient + l2 * prev.w;
  const m = method === "Adam" || method === "Momentum" ? b1 * prev.m + (1 - b1) * g : g;
  const v =
    method === "AdaGrad"
      ? prev.v + g * g
      : method === "Adam" || method === "RMSProp"
        ? b2 * prev.v + (1 - b2) * g * g
        : 0;
  const debias = method === "Adam" && correct;
  const numerator = debias ? m / (1 - b1 ** t) : m;
  const square = debias ? v / (1 - b2 ** t) : v;
  const denominator = method === "SGD" || method === "Momentum" ? 1 : Math.sqrt(square) + EPS;
  const delta = -lr * (numerator / denominator + decay * prev.w);
  return { t, g, m, v, numerator, square, denominator, delta, w: prev.w + delta };
}

export function replay(gradients: number[], method: Method, options: Options, w = 0) {
  let state = initial(w);
  return gradients.map((g) => {
    const next = update(state, g, method, options);
    state = next;
    return next;
  });
}

export const reversal = Array.from({ length: 16 }, (_, i) => (i < 8 ? 1 : -1));
export const heroSGD = [0, ...replay(reversal, "SGD", { lr: 0.1 }).map((s) => s.w)];
export const heroAdam = [0, ...replay(reversal, "Adam", { lr: 0.1 }).map((s) => s.w)];
export const gradients = [-3, -2, -1, 0, 1, 2, 3, 4];

export function batchStats(size: number) {
  const bins = new Map<number, number>();
  let count = 0,
    variance = 0;
  for (let mask = 1; mask < 1 << gradients.length; mask++) {
    const chosen = gradients.filter((_, i) => mask & (1 << i));
    if (chosen.length !== size) continue;
    const mean = chosen.reduce((a, b) => a + b, 0) / size;
    bins.set(mean, (bins.get(mean) ?? 0) + 1);
    count++;
    variance += (mean - 0.5) ** 2;
  }
  return { bins: [...bins].sort(([a], [b]) => a - b), count, sd: Math.sqrt(variance / count) };
}

export function decayTrace(w: number, lambda: number, method: "l2" | "decay") {
  return [w, ...replay(Array<number>(20).fill(0), "Adam", { lr: 0.1, [method]: lambda }, w).map((s) => s.w)];
}

export type Point = { x: number; y: number };
export type Field = { k: number; degrees: number };

export function rotate({ x, y }: Point, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}
export function evaluate(p: Point, field: Field) {
  const { x, y } = rotate(p, -field.degrees);
  return {
    loss: (x * x + field.k * y * y) / 2,
    gradient: rotate({ x, y: field.k * y }, field.degrees),
  };
}

// Fix the start in the principal basis, so rotations describe exactly the
// same task in another coordinate system, including the initial loss.
export function train(field: Field, method: Method, lr: number, steps: number) {
  const p = rotate({ x: 2.4, y: 1.2 }, field.degrees);
  let x = initial(p.x),
    y = initial(p.y);
  const trace = [];
  for (let t = 0; t <= steps; t++) {
    const pos = { x: x.w, y: y.w };
    const { loss, gradient } = evaluate(pos, field);
    trace.push({ ...pos, loss, t });
    if (loss > 1e6 || t === steps) break;
    x = update(x, gradient.x, method, { lr });
    y = update(y, gradient.y, method, { lr });
  }
  return trace;
}
