// All positions and updates use parameter units. The renderer alone normalises height.
export type XY = [number, number];
export type Field = {
  title: string;
  domain: number;
  start: XY;
  rate: number;
  value: (x: number, y: number) => number;
  gradient: (x: number, y: number) => XY;
  // log gain for wide dynamic range relief maps
  log?: number;
};
export const samples: XY[] = [
  [-1.5, -0.93],
  [-1.2, -0.5],
  [-0.9, -0.6],
  [-0.7, -0.12],
  [-0.42, -0.28],
  [-0.16, 0.23],
  [0.08, 0.35],
  [0.33, 0.37],
  [0.58, 0.9],
  [0.84, 0.72],
  [1.12, 1.28],
  [1.47, 1.29],
];
export function regression(w: number, b: number, rows = samples) {
  let loss = 0,
    dw = 0,
    db = 0;
  for (const [x, y] of rows) {
    const e = w * x + b - y;
    loss += (e * e) / 2;
    dw += x * e;
    db += e;
  }
  return { loss: loss / rows.length, grad: [dw / rows.length, db / rows.length] as XY };
}
const hills = [
  [-1.38, -1.34, 2.85, 1.4],
  [0.7, -1.35, 2.1, 1.18],
  [1.68, 0.7, 1.76, 1.9],
  [-1.5, 0.94, 1.08, 2],
  [0.45, 0.45, -0.8, 2.2],
  [-0.75, -0.14, 0.61, 2.7],
];
export const fields: Record<string, Field> = {
  peaks: {
    title: "多峰山地",
    domain: 2.3,
    start: [-1.16, -1.18],
    rate: 0.103,
    value: (x, y) =>
      1 +
      0.125 * (x * x + y * y) +
      hills.reduce((s, [a, b, h, c]) => s + h * Math.exp(-c * ((x - a) ** 2 + (y - b) ** 2)), 0),
    gradient: (x, y) => {
      let dx = 0.25 * x,
        dy = 0.25 * y;
      for (const [a, b, h, c] of hills) {
        const f = -2 * c * h * Math.exp(-c * ((x - a) ** 2 + (y - b) ** 2));
        dx += f * (x - a);
        dy += f * (y - b);
      }
      return [dx, dy];
    },
  },
  fit: {
    title: "回归损失",
    domain: 2,
    start: [-1.25, 1.4],
    rate: 0.25,
    value: (x, y) => regression(x, y).loss,
    gradient: (x, y) => regression(x, y).grad,
  },
  bowl: {
    title: "碗形曲面",
    domain: 2,
    start: [-1.6, 1.3],
    rate: 0.17,
    value: (x, y) => (x * x + y * y) / 2,
    gradient: (x, y) => [x, y],
  },
  valley: {
    title: "狭长山谷",
    domain: 2,
    start: [-1.55, 1.22],
    rate: 0.18,
    value: (x, y) => 0.21 * x * x + 5 * y * y,
    gradient: (x, y) => [0.42 * x, 10 * y],
  },
  banana: {
    title: "Rosenbrock",
    domain: 2,
    start: [-1.2, 1],
    rate: 0.1,
    log: 30,
    value: (x, y) => (1 - x) ** 2 / 100 + (y - x * x) ** 2,
    gradient: (x, y) => [0.02 * (x - 1) - 4 * x * (y - x * x), 2 * (y - x * x)],
  },
  four: {
    title: "Himmelblau",
    domain: 5,
    start: [-0.75, 1.1],
    rate: 0.22,
    log: 1,
    value: (x, y) => ((x * x + y - 11) ** 2 + (x + y * y - 7) ** 2) / 100,
    gradient: (x, y) => [
      (4 * x * (x * x + y - 11) + 2 * (x + y * y - 7)) / 100,
      (2 * (x * x + y - 11) + 4 * y * (x + y * y - 7)) / 100,
    ],
  },
  saddle: {
    title: "鞍点",
    domain: 2,
    start: [0, 0],
    rate: 0.17,
    value: (x, y) => 0.5 * x * x + 0.25 * (y * y - 1) ** 2,
    gradient: (x, y) => [x, y * (y * y - 1)],
  },
};
export const methods = ["GD", "SGD", "Momentum", "AdaGrad", "RMSProp", "Adam"] as const;
export type Method = (typeof methods)[number];
export type Run = { points: XY[]; losses: number[]; escaped: boolean };
export function simulate(field: Field, start: XY, rate: number, method: Method, steps: number, batch = 1): Run {
  const points: XY[] = [start],
    losses = [field.value(...start)];
  const v = [0, 0],
    s = [0, 0];
  let seed = 614;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let t = 1; t <= steps; t++) {
    const [x, y] = points[t - 1];
    let g = field.gradient(x, y);
    if (method === "SGD") {
      if (field === fields.fit) {
        const rows = Array.from({ length: batch }, () => samples[Math.floor(rand() * samples.length)]);
        g = regression(x, y, rows).grad;
      } else {
        // Uniform draws from four components L ± 0.25 x ± 0.25 y.
        for (let i = 0; i < 2; i++) g[i] += rand() < 0.5 ? -0.25 : 0.25;
      }
    }
    function direction(j: number) {
      const a = g[j],
        eps = 1e-8;
      if (method === "Momentum") return (v[j] = 0.85 * v[j] + a);
      if (method === "AdaGrad") {
        s[j] += a * a;
        return a / (Math.sqrt(s[j]) + eps);
      }
      if (method === "RMSProp") {
        s[j] = 0.9 * s[j] + 0.1 * a * a;
        return a / (Math.sqrt(s[j]) + eps);
      }
      if (method === "Adam") {
        v[j] = 0.9 * v[j] + 0.1 * a;
        s[j] = 0.999 * s[j] + 0.001 * a * a;
        return v[j] / (1 - 0.9 ** t) / (Math.sqrt(s[j] / (1 - 0.999 ** t)) + eps);
      }
      return a;
    }
    const next: XY = [x - rate * direction(0), y - rate * direction(1)];
    if (next.some((a) => !Number.isFinite(a) || Math.abs(a) > field.domain)) return { points, losses, escaped: true };
    points.push(next);
    losses.push(field.value(...next));
  }
  return { points, losses, escaped: false };
}
export const heightValue = (f: Field, z: number) => (f.log ? Math.log1p(z * f.log) : z);
