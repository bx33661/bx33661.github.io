export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export type Point = { x: number; y: number };
export type Sample = Point & { land: boolean };
export const steps = 400;
export const buoy = { x: 0.73, y: -0.28 };
export function coastline({ x, y }: Point) {
  const a = Math.atan2(y, (x + 0.28) * 0.83);
  return (
    Math.hypot((x + 0.28) * 0.83, y) <
    0.49 + 0.09 * Math.sin(3 * a + 0.3) + 0.08 * Math.cos(2 * a - 0.4) + 0.046 * Math.cos(6 * a)
  );
}
function random(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
// Coordinates span [-1,1] × [-.75,.75]. Label noise only affects training.
export function survey(seed: number, n: number, noise = 0, probe = false): Sample[] {
  const rand = random(seed),
    points: Sample[] = [];
  if (probe) points.push({ ...buoy, land: true });
  while (points.length < n) {
    const x = rand() * 2 - 1,
      y = rand() * 1.5 - 0.75;
    if (probe && Math.hypot(x - buoy.x, y - buoy.y) < 0.13) continue;
    const land = coastline({ x, y }) !== rand() < noise;
    points.push({ x, y, land });
  }
  return points;
}
export const validation = survey(850, 160);
export const holdout = survey(1904, 480);
export const sigmoid = (s: number) => 1 / (1 + Math.exp(-s));
export const ce = (s: number, land: boolean) => Math.log1p(Math.exp(-Math.abs(s))) + Math.max(0, land ? -s : s);
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
function dot(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
export function features(p: Point, centers: Point[], local: number) {
  const row = [1];
  for (let i = 0; i < centers.length; i++) {
    const c = centers[i],
      d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
    row.push((i < 20 ? 1 : local) * Math.exp(-d / (2 * (i < 20 ? 0.42 : 0.126) ** 2)));
  }
  return row;
}
export function metrics(scores: number[], samples: Sample[]) {
  let loss = 0,
    wrong = 0;
  for (let i = 0; i < scores.length; i++) {
    loss += ce(scores[i], samples[i].land);
    if (scores[i] >= 0 !== samples[i].land) wrong++;
  }
  return { loss: loss / scores.length, wrong };
}
export type Settings = { seed?: number; noise?: number; lambda?: number; local?: number; fix?: boolean; n?: number };
export function fit({ seed = 2, noise = 0.08, lambda = 0, local = 2, fix = false, n = 64 }: Settings = {}) {
  const train = survey(seed, n, noise, true);
  if (fix) train[0].land = false;
  const centers = [...seq(20).map((i) => ({ x: (i % 5) * 0.5 - 1, y: Math.floor(i / 5) * 0.5 - 0.75 })), ...train];
  const encode = (p: Point) => features(p, centers, local);
  const a = train.map(encode),
    v = validation.map(encode);
  const w = Array(centers.length + 1).fill(0) as number[];
  const frames: {w:number[]; train:ReturnType<typeof metrics>;valid:ReturnType<typeof metrics>;prob:number}[] = [];
  let best = 0;
  for (let t = 0; t <= steps; t++) {
    const scores = a.map((row) => dot(row, w));
    const valid = metrics(
      v.map((row) => dot(row, w)),
      validation,
    );
    frames.push({ w: w.slice(), train: metrics(scores, train), valid, prob: sigmoid(scores[0]) });
    if (valid.loss < frames[best].valid.loss) best = t;
    if (t === steps) break;
    const grad = w.map((value, i) => (i === 0 ? 0 : lambda * value));
    for (let j = 0; j < n; j++) {
      const err = (sigmoid(scores[j]) - Number(train[j].land)) / n;
      for (let k = 0; k < w.length; k++) grad[k] += err * a[j][k];
    }
    for (let k = 0; k < w.length; k++) w[k] -= 1.6 * grad[k];
  }
  const score = (p: Point, t: number) => dot(encode(p), frames[t].w);
  return { train, frames, best, score, local, centers };
}
export type Run = ReturnType<typeof fit>;

// Repeated surveys share a coastline and probe, but not their remaining observations.
export function transects() {
  return seq(12).map((i) => {
    const r = fit({ seed: 2 + i });
    return [23, steps].map((t) => seq(81).map((j) => sigmoid(r.score({ x: j / 40 - 1, y: 0 }, t))));
  });
}
export function decompose(pred: number[], label: number) {
  const center = mean(pred);
  return {
    center,
    bias2: (center - label) ** 2,
    variance: mean(pred.map((v) => (v - center) ** 2)),
    mse: mean(pred.map((v) => (v - label) ** 2)),
  };
}
// At least one of k independent random answer sheets passes eight or more of ten.
export const chance = (k: number) => 1 - (1 - 56 / 1024) ** k;
