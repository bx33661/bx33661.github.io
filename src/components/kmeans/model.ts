export type Point = { x: number; y: number };
export const colors = ["#008878", "#da592c", "#505ac8", "#b27e0c", "#ad438a", "#237eb2", "#658816", "#82462a"];
export const hubs = [
  { x: 148, y: 124 },
  { x: 443, y: 107 },
  { x: 326, y: 265 },
];
export const start = [
  { x: 100, y: 185 },
  { x: 284, y: 74 },
  { x: 490, y: 230 },
];
export const patterns = ["三片街区", "双月", "同心圆", "离群点"];
function rng(seed: number) {
  let n = seed;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
export function samples(kind = 0): Point[] {
  const rand = rng(161);
  const noise = () => rand() + rand() + rand() - 1.5;
  return Array.from({ length: 144 }, (_, i) => {
    const t = (Math.PI * i) / 72,
      side = i % 2;
    if (kind === 1)
      return {
        x: 230 + 137 * (side - Math.cos(t / 2)) + noise() * 23,
        y: 147 + side * 66 + (side ? -1 : 1) * 112 * Math.sin(t / 2) + noise() * 21,
      };
    if (kind === 2) {
      const r = 56 + side * 88 + noise() * 18;
      return { x: 300 + r * Math.cos(t), y: 180 + r * Math.sin(t) };
    }
    if (kind === 3 && i > 140) return { x: 530 + 14 * (i - 141), y: 309 + noise() * 20 };
    const h = hubs[i % 3],
      a = noise(),
      b = noise();
    return { x: h.x + 99 * a, y: h.y + 56 * b + a * (i % 3 === 0 ? -24 : 22) };
  });
}
export const d2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function nearest(p: Point, c: Point[]) {
  let best = 0;
  for (let i = 1; i < c.length; i++) if (d2(p, c[i]) < d2(p, c[best])) best = i;
  return best;
}
export function initialize(points: Point[], k: number, seed: number, plus: boolean) {
  const rand = rng(seed),
    left = points.slice(),
    c: Point[] = [];
  while (c.length < k && left.length) {
    const weights = left.map((p) => (plus && c.length ? d2(p, c[nearest(p, c)]) : 1));
    let u = rand() * weights.reduce((a, b) => a + b, 0);
    const i = weights.findIndex((v) => (u -= v) < 0);
    c.push(...left.splice(i < 0 ? 0 : i, 1));
  }
  return c;
}
export function frame(points: Point[], centers: Point[], labels = points.map((p) => nearest(p, centers))) {
  const count = centers.map(() => 0);
  const cost =
    points.reduce((sum, p, i) => {
      count[labels[i]]++;
      return sum + d2(p, centers[labels[i]]);
    }, 0) / 3600;
  return { centers, labels, count, cost };
}
export type Frame = ReturnType<typeof frame>;
export function means(points: Point[], state: Frame) {
  const totals = state.centers.map(() => ({ x: 0, y: 0 }));
  points.forEach((p, i) => {
    const a = totals[state.labels[i]];
    a.x += p.x;
    a.y += p.y;
  });
  return totals.map(({ x, y }, i) =>
    state.count[i] ? { x: x / state.count[i], y: y / state.count[i] } : state.centers[i],
  );
}
// Even frames are nearest-centre assignments; odd frames keep the labels fixed.
export function solve(points: Point[], initial: Point[]) {
  let current = frame(points, initial);
  const frames = [current];
  for (let i = 0; i < 100; i++) {
    const moved = means(points, current);
    const assigned = frame(points, moved);
    frames.push(frame(points, moved, current.labels), assigned);
    if (assigned.labels.every((v, j) => v === current.labels[j])) break;
    current = assigned;
  }
  return frames;
}
// Clip the map by the perpendicular bisector of each pair of sites.
export function cell(c: Point[], i: number) {
  let poly = [
    { x: 0, y: 0 },
    { x: 600, y: 0 },
    { x: 600, y: 360 },
    { x: 0, y: 360 },
  ];
  c.forEach((b, j) => {
    if (i === j) return;
    const a = c[i];
    if (!d2(a, b)) {
      if (j < i) poly = [];
      return;
    }
    const delta = (p: Point) => d2(p, a) - d2(p, b);
    const next: Point[] = [];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length],
        u = delta(p),
        v = delta(q);
      if (u <= 0) next.push(p);
      if (u <= 0 !== v <= 0) {
        const t = u / (u - v);
        next.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });
      }
    });
    poly = next;
  });
  return poly.map((p) => p.x + "," + p.y).join(" ");
}

// Compare samples with other samples, not with centroids. Distances here are unsquared.
export function silhouettes(points: Point[], f: Frame) {
  const occupied = f.count.filter(Boolean).length;
  if (occupied < 2 || occupied >= points.length) return null;
  const scores = points.map((p, i) => {
    const own = f.labels[i];
    if (f.count[own] === 1) return 0;
    const sums = f.count.map(() => 0);
    points.forEach((q, j) => {
      sums[f.labels[j]] += Math.sqrt(d2(p, q));
    });
    const a = sums[own] / (f.count[own] - 1);
    const b = Math.min(...sums.map((t, j) => (j === own || !f.count[j] ? Infinity : t / f.count[j])));
    return Math.max(a, b) > 0 ? (b - a) / Math.max(a, b) : 0;
  });
  return { scores, mean: scores.reduce((s, v) => s + v, 0) / points.length };
}

export function trialSeries(points: Point[], plus: boolean, n = 48) {
  return Array.from({ length: n }, (_, i) => {
    const frames = solve(points, initialize(points, 3, i + 1, plus));
    return frames[frames.length - 1].cost;
  });
}
