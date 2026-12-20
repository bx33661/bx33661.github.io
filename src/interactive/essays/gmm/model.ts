export interface Point2D {
  x: number;
  y: number;
  trueCluster: number;
}

export interface Cov2D {
  xx: number;
  xy: number;
  yy: number;
}

export interface GaussianComponent {
  weight: number;
  mx: number;
  my: number;
  cov: Cov2D;
}

export interface EmSnapshot {
  iter: number;
  phase: "init" | "E" | "M";
  components: GaussianComponent[];
  gamma: number[][];
  logLikelihood: number;
}

export interface KMeansResult {
  centers: Array<{ x: number; y: number }>;
  labels: number[];
  inertia: number;
}

export interface ModelSelectionRow {
  k: number;
  ll: number;
  params: number;
  aic: number;
  bic: number;
  components: GaussianComponent[];
}

export const CLUSTER_LABELS = ["暖流带", "寒流带", "港湾漩涡"] as const;

export const CLUSTER_RGB_LIGHT: ReadonlyArray<readonly [number, number, number]> = [
  [26, 102, 120], // --ik-data-1 Deep Teal
  [196, 79, 39],  // --ik-data-2 Warm Terracotta
  [67, 83, 168],  // --ik-data-3 Editorial Indigo
  [31, 115, 84],  // --ik-data-4 Pine
  [168, 108, 20], // --ik-data-5 Ochre
];

export const CLUSTER_RGB_DARK: ReadonlyArray<readonly [number, number, number]> = [
  [99, 197, 217],
  [240, 137, 98],
  [143, 160, 245],
  [94, 208, 164],
  [234, 180, 88],
];

export function covFromAxes(rx: number, ry: number, angleDeg: number): Cov2D {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const vx = rx * rx;
  const vy = ry * ry;
  return {
    xx: vx * c * c + vy * s * s,
    xy: (vx - vy) * c * s,
    yy: vx * s * s + vy * c * c,
  };
}

export function covFromCorr(sx: number, sy: number, rho: number): Cov2D {
  const r = Math.max(-0.96, Math.min(0.96, rho));
  return {
    xx: sx * sx,
    xy: r * sx * sy,
    yy: sy * sy,
  };
}

export function detCov(cov: Cov2D): number {
  return cov.xx * cov.yy - cov.xy * cov.xy;
}

export function mahalanobisSq(x: number, y: number, mx: number, my: number, cov: Cov2D): number {
  const dx = x - mx;
  const dy = y - my;
  const det = Math.max(1e-12, detCov(cov));
  return (cov.yy * dx * dx - 2 * cov.xy * dx * dy + cov.xx * dy * dy) / det;
}

export function gaussianPdf2d(x: number, y: number, comp: GaussianComponent): number {
  const det = Math.max(1e-12, detCov(comp.cov));
  const d2 = mahalanobisSq(x, y, comp.mx, comp.my, comp.cov);
  return Math.exp(-0.5 * d2) / (2 * Math.PI * Math.sqrt(det));
}

export function eigenEllipse(cov: Cov2D): { rx: number; ry: number; angleDeg: number } {
  const trace = cov.xx + cov.yy;
  const diff = cov.xx - cov.yy;
  const disc = Math.sqrt(diff * diff + 4 * cov.xy * cov.xy);
  const l1 = Math.max(1e-8, 0.5 * (trace + disc));
  const l2 = Math.max(1e-8, 0.5 * (trace - disc));
  const angleRad = 0.5 * Math.atan2(2 * cov.xy, diff);
  return {
    rx: Math.sqrt(l1),
    ry: Math.sqrt(l2),
    angleDeg: (angleRad * 180) / Math.PI,
  };
}

export function responsibilities(x: number, y: number, components: readonly GaussianComponent[]): number[] {
  const weighted = components.map((c) => Math.max(1e-300, c.weight * gaussianPdf2d(x, y, c)));
  const total = weighted.reduce((a, b) => a + b, 0);
  if (total <= 0) return components.map(() => 1 / Math.max(1, components.length));
  return weighted.map((w) => w / total);
}

export function mixtureDensity(x: number, y: number, components: readonly GaussianComponent[]): number {
  let sum = 0;
  for (const c of components) {
    sum += c.weight * gaussianPdf2d(x, y, c);
  }
  return sum;
}

export function logLikelihood(points: readonly Point2D[], components: readonly GaussianComponent[]): number {
  let ll = 0;
  for (const pt of points) {
    ll += Math.log(Math.max(1e-300, mixtureDensity(pt.x, pt.y, components)));
  }
  return ll;
}

export function eStep(points: readonly Point2D[], components: readonly GaussianComponent[]): number[][] {
  return points.map((pt) => responsibilities(pt.x, pt.y, components));
}

export function mStep(
  points: readonly Point2D[],
  gamma: readonly (readonly number[])[],
  reg = 0.03,
): GaussianComponent[] {
  const n = points.length;
  const k = gamma[0]?.length ?? 0;
  const out: GaussianComponent[] = [];

  for (let c = 0; c < k; c += 1) {
    let nk = 0;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < n; i += 1) {
      const g = gamma[i][c];
      nk += g;
      mx += g * points[i].x;
      my += g * points[i].y;
    }
    const safeNk = Math.max(1e-8, nk);
    mx /= safeNk;
    my /= safeNk;

    let xx = 0;
    let xy = 0;
    let yy = 0;
    for (let i = 0; i < n; i += 1) {
      const g = gamma[i][c];
      const dx = points[i].x - mx;
      const dy = points[i].y - my;
      xx += g * dx * dx;
      xy += g * dx * dy;
      yy += g * dy * dy;
    }

    out.push({
      weight: Math.max(1e-4, nk / n),
      mx,
      my,
      cov: {
        xx: xx / safeNk + reg,
        xy: xy / safeNk,
        yy: yy / safeNk + reg,
      },
    });
  }

  const totalW = out.reduce((acc, c) => acc + c.weight, 0);
  return out.map((c) => ({ ...c, weight: c.weight / totalW }));
}

export function runEm(
  points: readonly Point2D[],
  init: readonly GaussianComponent[],
  maxIters = 18,
  reg = 0.03,
): EmSnapshot[] {
  let comps = init.map((c) => ({ ...c, cov: { ...c.cov } }));
  let gamma = eStep(points, comps);
  const history: EmSnapshot[] = [
    {
      iter: 0,
      phase: "init",
      components: comps,
      gamma,
      logLikelihood: logLikelihood(points, comps),
    },
  ];

  for (let iter = 1; iter <= maxIters; iter += 1) {
    gamma = eStep(points, comps);
    history.push({
      iter,
      phase: "E",
      components: comps,
      gamma,
      logLikelihood: logLikelihood(points, comps),
    });

    comps = mStep(points, gamma, reg);
    history.push({
      iter,
      phase: "M",
      components: comps,
      gamma,
      logLikelihood: logLikelihood(points, comps),
    });
  }

  return history;
}

// Deterministic PRNG (mulberry32) + Box-Muller Gaussian sampler
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateBayDataset(): Point2D[] {
  const rand = mulberry32(20261220);
  const normal = () => {
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const specs = [
    { count: 50, mx: -1.45, my: -0.45, rx: 1.72, ry: 0.36, angleDeg: 34, trueCluster: 0 },
    { count: 44, mx: 1.55, my: 0.45, rx: 1.58, ry: 0.38, angleDeg: -30, trueCluster: 1 },
    { count: 26, mx: -0.15, my: 2.35, rx: 0.56, ry: 0.44, angleDeg: 10, trueCluster: 2 },
  ];

  const pts: Point2D[] = [];
  for (const s of specs) {
    const rad = (s.angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (let i = 0; i < s.count; i += 1) {
      const lx = normal() * s.rx;
      const ly = normal() * s.ry;
      const x = Math.max(-5.2, Math.min(5.2, s.mx + lx * cos - ly * sin));
      const y = Math.max(-3.6, Math.min(3.6, s.my + lx * sin + ly * cos));
      pts.push({
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        trueCluster: s.trueCluster,
      });
    }
  }
  return pts;
}

export const BAY_POINTS: readonly Point2D[] = generateBayDataset();

export function runKMeans(points: readonly Point2D[], k = 3, steps = 20): KMeansResult {
  const defaultSeeds = [
    { x: -2.2, y: -1.2 },
    { x: 2.2, y: -0.4 },
    { x: -0.2, y: 2.2 },
    { x: 0.0, y: 0.0 },
    { x: -3.0, y: 1.2 },
  ];
  const centers = defaultSeeds.slice(0, k).map((c) => ({ ...c }));
  let labels = new Array<number>(points.length).fill(0);

  for (let step = 0; step < steps; step += 1) {
    labels = points.map((pt) => {
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c += 1) {
        const dx = pt.x - centers[c].x;
        const dy = pt.y - centers[c].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          best = c;
        }
      }
      return best;
    });

    for (let c = 0; c < k; c += 1) {
      let sx = 0;
      let sy = 0;
      let count = 0;
      for (let i = 0; i < points.length; i += 1) {
        if (labels[i] === c) {
          sx += points[i].x;
          sy += points[i].y;
          count += 1;
        }
      }
      if (count > 0) {
        centers[c] = { x: sx / count, y: sy / count };
      }
    }
  }

  let inertia = 0;
  for (let i = 0; i < points.length; i += 1) {
    const c = centers[labels[i]];
    const dx = points[i].x - c.x;
    const dy = points[i].y - c.y;
    inertia += dx * dx + dy * dy;
  }

  return { centers, labels, inertia };
}

export const INITIAL_PRESETS: Record<"balanced" | "skewed" | "kmeansWarm", GaussianComponent[]> = {
  balanced: [
    { weight: 1 / 3, mx: -2.0, my: -1.1, cov: { xx: 1.4, xy: 0, yy: 1.4 } },
    { weight: 1 / 3, mx: 2.0, my: -0.6, cov: { xx: 1.4, xy: 0, yy: 1.4 } },
    { weight: 1 / 3, mx: 0.0, my: 1.8, cov: { xx: 1.2, xy: 0, yy: 1.2 } },
  ],
  skewed: [
    { weight: 0.4, mx: -0.6, my: -1.4, cov: { xx: 1.8, xy: -0.3, yy: 1.2 } },
    { weight: 0.35, mx: 0.8, my: -0.8, cov: { xx: 1.8, xy: 0.3, yy: 1.2 } },
    { weight: 0.25, mx: 2.2, my: 2.0, cov: { xx: 1.3, xy: 0, yy: 1.3 } },
  ],
  kmeansWarm: (() => {
    const km = runKMeans(BAY_POINTS, 3, 12);
    return km.centers.map((c) => ({
      weight: 1 / 3,
      mx: c.x,
      my: c.y,
      cov: { xx: 1.1, xy: 0, yy: 1.1 },
    }));
  })(),
};

export const FITTED_GMM_3: GaussianComponent[] = (() => {
  const hist = runEm(BAY_POINTS, INITIAL_PRESETS.balanced, 24, 0.03);
  return hist[hist.length - 1].components;
})();

export function evaluateModelSelection(
  points: readonly Point2D[],
  ks: readonly number[] = [1, 2, 3, 4, 5],
): ModelSelectionRow[] {
  const seedMap: Record<number, Array<{ x: number; y: number }>> = {
    1: [{ x: 0, y: 0.3 }],
    2: [
      { x: -1.4, y: -0.2 },
      { x: 1.4, y: 0.8 },
    ],
    3: [
      { x: -2.0, y: -1.1 },
      { x: 2.0, y: -0.6 },
      { x: 0.0, y: 1.8 },
    ],
    4: [
      { x: -2.6, y: -1.3 },
      { x: -0.5, y: 0.2 },
      { x: 1.8, y: 0.3 },
      { x: -0.2, y: 2.3 },
    ],
    5: [
      { x: -2.8, y: -1.4 },
      { x: -0.7, y: 0.1 },
      { x: 1.1, y: 0.8 },
      { x: 2.5, y: -0.3 },
      { x: -0.2, y: 2.4 },
    ],
  };

  return ks.map((k) => {
    const seeds = seedMap[k] ?? seedMap[3].slice(0, k);
    const init: GaussianComponent[] = seeds.map((s) => ({
      weight: 1 / k,
      mx: s.x,
      my: s.y,
      cov: { xx: 1.2, xy: 0, yy: 1.2 },
    }));
    const hist = runEm(points, init, 28, 0.03);
    const final = hist[hist.length - 1];
    const params = 6 * k - 1;
    const ll = final.logLikelihood;
    const bic = -2 * ll + params * Math.log(points.length);
    const aic = -2 * ll + 2 * params;
    return {
      k,
      ll,
      params,
      aic,
      bic,
      components: final.components,
    };
  });
}

// Hand-verifiable worked example cited verbatim in Chapter 02 of visual-gmm-em.mdx
export const WORKED_POINT = { x: 0.2, y: 0.2 } as const;
export const WORKED_COMPONENTS: readonly GaussianComponent[] = [
  { weight: 0.5, mx: -1.2, my: -0.4, cov: covFromAxes(1.6, 0.45, 30) },
  { weight: 0.35, mx: 1.2, my: 0.5, cov: covFromAxes(1.4, 0.5, -25) },
  { weight: 0.15, mx: -0.1, my: 2.1, cov: covFromAxes(0.55, 0.45, 0) },
];
