// Scalar thought experiment. The addition is not followed by an activation.
export function block(x: number, a: number, skip = true) {
  const direct = skip ? x : 0;
  const residual = a * x;
  return { direct, residual, output: direct + residual };
}

export function trace(a: number, depth: number, skip: boolean) {
  const factor = block(1, a, skip).output;
  return Array.from({ length: depth + 1 }, (_, i) => factor ** i);
}

// Top-1 validation error (%), ImageNet 10-crop, He et al., Table 2.
export const validation = [
  { depth: 18, plain: 27.94, skip: 27.88 },
  { depth: 34, plain: 28.54, skip: 25.03 },
];

export function axes(n: number, degrees: number) {
  const t = (degrees * Math.PI) / 180;
  const u = 1.12 ** n,
    v = 0.88 ** n;
  const x = u * Math.cos(t),
    y = v * Math.sin(t);
  return { u, v, x, y, length: Math.hypot(x, y) };
}

export function projection(channels: number) {
  return { weights: 64 * channels, macs: 28 * 28 * 64 * channels };
}

// Each block has its own weight. Prefix activations and a backward sweep avoid
// dividing by a factor that may be zero. Update only after all derivatives exist.
export function evaluate(weights: number[], skip: boolean) {
  const f = weights.map((w) => w + Number(skip));
  const inputs = [1];
  for (const factor of f) inputs.push(inputs[inputs.length - 1] * factor);
  const prediction = inputs[weights.length];
  const error = prediction - 0.8;
  let upstream = error;
  const gradient = Array<number>(f.length);
  for (let i = f.length - 1; i >= 0; i--) {
    gradient[i] = upstream * inputs[i];
    upstream *= f[i];
  }
  return { prediction, loss: error ** 2 / 2, gradient };
}

export function train(depth: number, skip: boolean, matched: boolean, rate: number, steps = 80) {
  // Binary fractions make the matched initial factors exactly equal.
  let weights = Array<number>(depth).fill(matched ? 0.9375 - Number(skip) : 0.0625);
  return Array.from({ length: steps + 1 }, () => {
    const state = evaluate(weights, skip);
    weights = weights.map((w, i) => w - rate * state.gradient[i]);
    return state;
  });
}
