import { coastline, features, seq, sigmoid, type Run, type Point } from "./model";

// Each grid node stores its fixed hidden activations; scrubbing only updates the readout.
export function field(run: Run, w = 76) {
  const h = Math.round(w * 0.75);
  const basis = seq((w + 1) * (h + 1)).map((i) =>
    features({ x: ((i % (w + 1)) * 2) / w - 1, y: (Math.floor(i / (w + 1)) * 1.5) / h - 0.75 }, run.centers, run.local),
  );
  return (step: number) => {
    const weights = run.frames[step].w;
    return {
      w,
      h,
      values: basis.map((v) => {
        let s = weights[0];
        for (let j = 1; j < v.length; j++) s += v[j] * weights[j];
        return sigmoid(s);
      }),
    };
  };
}
export type Surface = ReturnType<ReturnType<typeof field>>;
// Trace contours on triangles, including a collapsed outer ring to close paths at the frame.
export function contour({ w, h, values }: Surface, level: number) {
  const links = new Map<number, number[]>(),
    pts = new Map<number, Point>();
  const stride = w + 3;
  function node(i: number) {
    const x = Math.min(w, Math.max(0, (i % stride) - 1)),
      y = Math.min(h, Math.max(0, Math.floor(i / stride) - 1));
    return { x: (2 * x) / w - 1, y: (1.5 * y) / h - 0.75 };
  }
  const grid = Array.from({ length: (h + 3) * stride }, (_, i) => {
    const x = (i % stride) - 1,
      y = Math.floor(i / stride) - 1;
    return x < 0 || x > w || y < 0 || y > h ? -1 : values[y * (w + 1) + x];
  });
  function cross(a: number, b: number) {
    const key = Math.min(a, b) * grid.length + Math.max(a, b);
    if (!pts.has(key)) {
      const t = (level - grid[a]) / (grid[b] - grid[a]);
      const u = node(a),
        v = node(b);
      pts.set(key, { x: u.x + t * (v.x - u.x), y: u.y + t * (v.y - u.y) });
      links.set(key, []);
    }
    return key;
  }
  function triangle(a: number, b: number, c: number) {
    const x = grid[a] >= level,
      y = grid[b] >= level,
      z = grid[c] >= level;
    if (x === y && y === z) return;
    const p = x !== y ? cross(a, b) : cross(a, c),
      q = y !== z ? cross(b, c) : cross(a, c);
    links.get(p)!.push(q);
    links.get(q)!.push(p);
  }
  for (let y = 0; y < h + 2; y++)
    for (let x = 0; x < w + 2; x++) {
      const a = y * stride + x,
        b = a + 1,
        c = b + stride,
        d = c - 1;
      triangle(a, b, c);
      triangle(a, c, d);
    }
  const rings: Point[][] = [];
  for (const start of links.keys()) {
    let id = start;
    const points: Point[] = [];
    while (links.has(id)) {
      points.push(pts.get(id)!);
      const [a, b] = links.get(id)!;
      links.delete(id);
      id = links.has(a) ? a : b;
    }
    if (points.length > 2) rings.push(points);
  }
  return rings;
}
export function shore(w = 108) {
  const h = Math.round(0.75 * w);
  return {
    w,
    h,
    values: seq((w + 1) * (h + 1)).map((i) =>
      Number(coastline({ x: ((i % (w + 1)) * 2) / w - 1, y: (Math.floor(i / (w + 1)) * 1.5) / h - 0.75 })),
    ),
  };
}
