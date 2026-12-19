export type Point = { x: number; y: number };
export const rad = Math.PI / 180;
export const axis = (a: number) => ({ x: Math.cos(a * rad), y: Math.sin(a * rad) });
export const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
export const along = (u: Point, t: number) => ({ x: u.x * t, y: u.y * t });
export const wrap = (a: number) => ((a % 180) + 180) % 180;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// Four reflections per pair give an exact 9:1 variance ratio without sampling noise.
const u = axis(32);
export const cloud = range(12).flatMap((i) => {
  const a = (i + 0.4) * 2.4,
    r = Math.sqrt((i + 0.6) / 12) * 5.35;
  const x = r * Math.cos(a),
    y = r * Math.sin(a);
  return [
    [x, y],
    [-x, y],
    [y, x],
    [-y, x],
  ].flatMap(([v, w]) => {
    const p = { x: u.x * v - (u.y * w) / 3, y: u.y * v + (u.x * w) / 3 };
    return [p, along(p, -1)];
  });
});
export const sets = [
  cloud,
  range(48).map((i) => along(axis(i * 7.5), 4)),
  range(50).map((i) => ({ x: ((i % 25) - 12) * 0.4, y: (i < 25 ? -1 : 1) * (0.67 + 0.18 * Math.sin(5 * (i % 25))) })),
];
export function fit(data: Point[]) {
  const n = data.length;
  const mean = { x: data.reduce((t, p) => t + p.x, 0) / n, y: data.reduce((t, p) => t + p.y, 0) / n };
  const points = data.map((p) => ({ x: p.x - mean.x, y: p.y - mean.y }));
  const xx = points.reduce((s, p) => s + p.x ** 2, 0) / (n - 1);
  const xy = points.reduce((s, p) => s + p.x * p.y, 0) / (n - 1);
  const yy = points.reduce((s, p) => s + p.y ** 2, 0) / (n - 1);
  const total = xx + yy,
    gap = Math.hypot(xx - yy, 2 * xy),
    tied = gap <= 1e-10 * total;
  const angle = tied ? 0 : wrap(Math.atan2(2 * xy, xx - yy) / rad / 2);
  const variance = (a: number) => {
    const { x, y } = axis(a);
    return xx * x * x + 2 * x * y * xy + yy * y * y;
  };
  return { points, mean, xx, xy, yy, angle, tied, total, variance, major: (total + gap) / 2, minor: (total - gap) / 2 };
}
export const model = fit(cloud);
export type Model = ReturnType<typeof fit>;
export function rescale(multiplier: number, standardize: boolean) {
  const { xx, yy } = model;
  return fit(
    cloud.map(({ x, y }) => ({
      x: standardize ? x / Math.sqrt(xx) : x * multiplier,
      y: standardize ? y / Math.sqrt(yy) : y,
    })),
  );
}

export const example = fit([
  { x: 13, y: 5 },
  { x: 11, y: 7 },
  { x: 7, y: 3 },
  { x: 9, y: 1 },
]);
export function reconstruct(p: Point, k: number) {
  const centered = { x: p.x - example.mean.x, y: p.y - example.mean.y };
  const axes = [axis(example.angle), axis(example.angle - 90)];
  const scores = axes.map((u) => dot(centered, u));
  const point = axes
    .slice(0, k)
    .reduce((q, u, i) => ({ x: q.x + u.x * scores[i], y: q.y + u.y * scores[i] }), example.mean);
  return { centered, scores, point, error: (p.x - point.x) ** 2 + (p.y - point.y) ** 2 };
}
