export type RGB = [number, number, number];
export const N = 96;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const clip = (n: number, hi = 1) => Math.max(0, Math.min(hi, n));
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * clip(t))) as RGB;
const wave = (x: number) => Math.sin(x) * 0.5 + 0.5;
const grain = (x: number, y: number) => {
  const n = Math.sin(x * 482 + y * 713) * 9632;
  return n - Math.floor(n);
};
// A procedural RGB test signal. All experiments sample the same array.
function dawn(x: number, y: number): RGB {
  const noise = grain(x, y);
  const dx = x - 0.44,
    d = Math.abs(dx);
  let c = mix([241, 133, 92], [255, 230, 171], y * 2);
  if (Math.hypot(x - 0.726, y - 0.247) < 0.139) c = [231, 58, 32];
  if (
    (y < 0.32 && wave(y * 94 + x * 1.8) > 0.93 && wave(x * 12 + y * 18) > 0.55) ||
    (y > 0.33 && y < 0.4 && noise > 0.92)
  )
    c = mix(c, [255, 235, 196], 0.47);
  if (y > 0.51 + 0.05 * Math.sin(14 * x) + 0.035 * Math.cos(28 * x) + noise * 0.023) c = [176, 118, 123];
  const ridge = 0.205 + Math.pow(d, 0.82) * 0.83 + noise * 0.014;
  if (y > ridge) {
    const t = dx / (y - 0.16),
      cut = 0.36 + 0.035 * Math.cos(17 * t) + 0.05 * Math.sin(t * 36) + 0.052 * noise;
    const light = t < -0.18 || Math.sin(t * 43 + y * 6) + noise < 0.44;
    c =
      y < cut
        ? light
          ? [255, 240, 201]
          : [144, 185, 196]
        : mix(light ? [43, 99, 131] : [16, 50, 90], [78, 140, 160], (y - 0.4) * 3);
  }
  if (y > 0.611 + 0.047 * Math.sin(x * 9) + 0.015 * Math.sin(31 * x) - noise * 0.019) c = [14, 79, 98];
  if (y > 0.676) c = mix([78, 179, 172], [14, 73, 106], (y - 0.676) * 3);
  if (y > 0.676 && wave(y * 340 + Math.sin(x * 17) * 0.92) > 0.62) c = mix(c, [236, 240, 197], noise * 0.54);
  if (y > 0.676 && Math.abs(x - 0.726) < 0.055 + wave(y * 736) * 0.08 && noise > 0.25)
    c = mix([254, 145, 63], [255, 225, 156], noise);
  const shore = Math.min(x, 1 - x);
  const tree = wave(Math.floor(48 * x) * 31);
  if (y > 0.62 + shore * 0.67 - 0.125 * tree ** 3 && shore < 0.35 && (wave(x * 301) > 0.42 || y > 0.64 + shore * 0.67))
    c = [9, 43, 66];
  if (y > 0.802 + shore * 0.61 + 0.025 * Math.sin(x * 17) - noise * 0.039) c = [6, 40, 60];
  return c.map((v) => Math.round(clip(v + (noise - 0.5) * 9, 255))) as RGB;
}
export const mountain = range(N * N).map((i) => dawn((i % N) / N, Math.floor(i / N) / N));
export const gray = (p: RGB) => (p[0] + p[1] + p[2]) / 3;
export const mono = (v: number): RGB => [v, v, v];
export const light = mountain.map(gray);
export const kernels = [
  [1, 2, 1, 0, 0, 0, -1, -2, -1].map((x) => x / 4),
  [1, 0, -1, 2, 0, -2, 1, 0, -1].map((x) => x / 4),
  [1, 2, 1, 2, 4, 2, 1, 2, 1].map((x) => x / 16),
  [0, -1, 0, -1, 5, -1, 0, -1, 0],
];
export const size = (n: number, k: number, s: number, p = 0) => Math.floor((n + 2 * p - k) / s) + 1;
export function convolve(a: number[], k: number[], stride = 1, pad = 0) {
  const n = Math.sqrt(a.length),
    m = size(n, 3, stride, pad);
  return range(m * m).map((i) => {
    const x = (i % m) * stride - pad,
      y = Math.floor(i / m) * stride - pad;
    let sum = 0;
    for (let v = 0; v < 3; v++)
      for (let u = 0; u < 3; u++) {
        const col = x + u,
          row = y + v;
        if (col >= 0 && col < n && row >= 0 && row < n) sum += a[row * n + col] * k[3 * v + u];
      }
    return sum;
  });
}
export function pool(a: number[], mode: number) {
  if (mode === 2) return a;
  const n = Math.sqrt(a.length),
    m = Math.floor(n / 2);
  return range(m * m).map((i) => {
    const o = (i % m) * 2 + Math.floor(i / m) * 2 * n;
    const p = [a[o], a[o + 1], a[o + n], a[o + n + 1]];
    return mode === 0 ? Math.max(...p) : p.reduce((s, v) => s + v, 0) / 4;
  });
}
export const pigment = (v: number, warm = false): RGB => {
  const t = Math.sqrt(clip(Math.abs(v) / 255));
  return t < 0.57
    ? mix([9, 32, 64], warm ? [255, 102, 37] : [0, 180, 186], t / 0.57)
    : mix(warm ? [255, 102, 37] : [0, 180, 186], [255, 249, 187], (t - 0.57) / 0.43);
};
export function run(sample = 0, method = 0, mode = 0, stride = 1, flip = false) {
  const rgb =
    sample === 0
      ? mountain
      : range(N * N).map((i) =>
          mono(
            ((sample === 1
              ? Math.floor(i / N / 8)
              : sample === 2
                ? Math.floor((i % N) / 8)
                : (i % N) + Math.floor(i / N)) %
              2) *
              255,
          ),
        );
  const input = flip ? rgb.slice().reverse() : rgb;
  const image = input.map(gray);
  const paths = kernels.slice(0, 2).map((kernel) => {
    const k = method === 0 ? kernel : kernel.map((v) => Math.sign(v) / 3);
    const feature = convolve(image, k, stride).map(Math.abs);
    const pooled = pool(feature, mode);
    const score = pooled.reduce((a, b) => a + b, 0) / pooled.length;
    return { feature, pooled, score };
  });
  const total = paths[0].score + paths[1].score;
  return { input, paths, share: total > 1e-9 ? paths[0].score / total : null };
}
export function field(layers: number, down: boolean) {
  let jump = 1,
    r = 1;
  return range(layers).map((i) => {
    const poolHere = down && i === 2;
    r += (poolHere ? 1 : 2) * jump;
    if (poolHere) jump *= 2;
    return { r, jump, poolHere };
  });
}
export function train(w: number, eta: number) {
  const a = 2 * w - 2,
    b = w - 1;
  const loss = (a * a + b * b) / 2,
    grad = 2 * a + b,
    next = w - eta * grad;
  return { a, b, loss, grad, next, after: 2.5 * (next - 1) ** 2 };
}

// Fixed Sobel extractor; the two classifier weights alone receive gradients.
export function orientation(split: boolean, steps = 60) {
  const samples = [false, true].map((flip) =>
    run(0, 0, 0, 1, flip).paths.map(({ score, pooled }) => {
      if (!split) return score / 16;
      const n = Math.sqrt(pooled.length),
        count = n * Math.floor(n / 2);
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      return (mean(pooled.slice(0, count)) - mean(pooled.slice(-count))) / 16;
    }),
  );
  const w = [0, 0];
  return range(steps + 1).map(() => {
    const [up, down] = samples.map(([a, b]) => 1 / (1 + Math.exp(-w[0] * a - w[1] * b)));
    const loss = -(Math.log(up) + Math.log1p(-down)) / 2;
    for (let i = 0; i < 2; i++) w[i] -= ((up - 1) * samples[0][i] + down * samples[1][i]) / 2;
    return { up, down, loss };
  });
}
