import { gaussianPdf2d, responsibilities, WORKED_COMPONENTS, WORKED_POINT } from "./model.ts";

export type Probe = { x: number; y: number; prior: number };
export const example: Probe = { ...WORKED_POINT, prior: 0.5 };
export const trial: Probe = { ...WORKED_POINT, prior: 0.25 };

export function normalizeProbe({ x, y, prior }: Probe): Probe {
  const tick = (n: number, k: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n * k) / k));
  return {
    x: tick(x, 10, -4.2, 4.2),
    y: tick(y, 10, -2.8, 3.6),
    prior: tick(prior, 200, 0.1, 0.85),
  };
}

// Changing π₁ preserves the original cold : harbor ratio, 7 : 3.
export function probeAt({ x, y, prior }: Probe) {
  const weights = [prior, (1 - prior) * 0.7, (1 - prior) * 0.3];
  const components = WORKED_COMPONENTS.map((c, i) => ({ ...c, weight: weights[i] }));
  const pdf = components.map((c) => gaussianPdf2d(x, y, c));
  const total = pdf.reduce((sum, density, i) => sum + weights[i] * density, 0);
  const gamma = responsibilities(x, y, components);
  const crossover = (0.7 * pdf[1]) / (pdf[0] + 0.7 * pdf[1]);
  return { pdf, total, gamma, crossover, leader: gamma.indexOf(Math.max(...gamma)) };
}

// March a triangulated grid of log density ratios. Only the log prior odds
// change when dragging the slider. This is the pairwise γ₁ = γ₂ contour,
// not necessarily a hard classification boundary (the harbor may win).
export function makeContour(columns = 84, rows = 64) {
  const grid = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: columns + 1 }, (_, i) => {
      const x = -4.2 + (8.4 * i) / columns;
      const y = -2.8 + (6.4 * j) / rows;
      const score = Math.log(gaussianPdf2d(x, y, WORKED_COMPONENTS[0]) / gaussianPdf2d(x, y, WORKED_COMPONENTS[1]));
      return { x, y, score };
    }),
  );
  type Vertex = (typeof grid)[number][number];
  return (prior: number) => {
    const level = Math.log((0.7 * (1 - prior)) / prior);
    const segments: { x: number; y: number }[][] = [];
    function triangle(a: Vertex, b: Vertex, c: Vertex) {
      const points: { x: number; y: number }[] = [];
      function edge(p: Vertex, q: Vertex) {
        if (p.score >= level === q.score >= level) return;
        const f = (level - p.score) / (q.score - p.score);
        points.push({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f });
      }
      edge(a, b);
      edge(b, c);
      edge(c, a);
      if (points.length === 2) segments.push(points);
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        const a = grid[j][i],
          b = grid[j][i + 1],
          c = grid[j + 1][i + 1],
          d = grid[j + 1][i];
        if ([a, b, c, d].every((v) => v.score >= level) || [a, b, c, d].every((v) => v.score < level)) continue;
        triangle(a, b, c);
        triangle(a, c, d);
      }
    return segments;
  };
}
