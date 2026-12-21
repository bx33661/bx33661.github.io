export function clamp(value: number, min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.min(hi, Math.max(lo, value));
}

/** Stabilize only rendered coordinates across JS engines. Never round model inputs or outputs. */
export function svgNumber(value: number): number {
  const rounded = Number(value.toFixed(5));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, value: number): number {
  const span = b - a;
  if (span === 0) return 0;
  return (value - a) / span;
}

export function snap(value: number, step: number): number {
  if (step <= 0) return value;
  const snapped = Math.round(value / step) * step;
  return Number(snapped.toFixed(10));
}

export function niceTicks(min: number, max: number, count = 5): number[] {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  if (lo === hi || count <= 1) return [lo];

  const roughStep = (hi - lo) / Math.max(1, count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  const niceFactor = normalized <= 1.2 ? 1 : normalized <= 2.5 ? 2 : normalized <= 5.5 ? 5 : 10;
  const step = niceFactor * magnitude;

  const start = Math.ceil((lo - 1e-12) / step) * step;
  const result: number[] = [];
  for (let v = start; v <= hi + step * 1e-6; v += step) {
    const clean = Number(v.toFixed(10));
    result.push(Object.is(clean, -0) ? 0 : clean);
    if (result.length > 64) break;
  }
  return result.length > 0 ? result : [lo, hi];
}

export interface LinearScale {
  readonly domain: readonly [number, number];
  readonly range: readonly [number, number];
  to(value: number): number;
  from(coord: number): number;
  clampDomain(value: number): number;
  ticks(count?: number): number[];
}

export function createScale(domain: readonly [number, number], range: readonly [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  return {
    domain,
    range,
    to: (value) => lerp(r0, r1, invLerp(d0, d1, value)),
    from: (coord) => lerp(d0, d1, invLerp(r0, r1, coord)),
    clampDomain: (value) => clamp(value, d0, d1),
    ticks: (count = 5) => niceTicks(d0, d1, count),
  };
}

export interface PlotPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PlotConfig {
  width: number;
  height: number;
  pad?: number | Partial<PlotPadding>;
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
}

export interface PlotSystem {
  readonly width: number;
  readonly height: number;
  readonly pad: PlotPadding;
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly x: LinearScale;
  readonly y: LinearScale;
  toScreen(dx: number, dy: number): { x: number; y: number };
  toData(sx: number, sy: number): { x: number; y: number };
  clampData(dx: number, dy: number): { x: number; y: number };
  pathFromPoints(points: ReadonlyArray<{ x: number; y: number }>): string;
  xTicks(count?: number): number[];
  yTicks(count?: number): number[];
}

function resolvePadding(pad?: number | Partial<PlotPadding>): PlotPadding {
  if (typeof pad === "number") {
    return { top: pad, right: pad, bottom: pad, left: pad };
  }
  return {
    top: pad?.top ?? 24,
    right: pad?.right ?? 24,
    bottom: pad?.bottom ?? 38,
    left: pad?.left ?? 44,
  };
}

export function createPlot(config: PlotConfig): PlotSystem {
  const pad = resolvePadding(config.pad);
  const innerWidth = Math.max(1, config.width - pad.left - pad.right);
  const innerHeight = Math.max(1, config.height - pad.top - pad.bottom);
  const x = createScale(config.xDomain, [pad.left, config.width - pad.right]);
  const y = createScale(config.yDomain, [config.height - pad.bottom, pad.top]);

  return {
    width: config.width,
    height: config.height,
    pad,
    innerWidth,
    innerHeight,
    x,
    y,
    toScreen: (dx, dy) => ({ x: x.to(dx), y: y.to(dy) }),
    toData: (sx, sy) => ({ x: x.from(sx), y: y.from(sy) }),
    clampData: (dx, dy) => ({ x: x.clampDomain(dx), y: y.clampDomain(dy) }),
    pathFromPoints: (points) =>
      points
        .map((pt, i) => `${i === 0 ? "M" : "L"}${x.to(pt.x).toFixed(2)} ${y.to(pt.y).toFixed(2)}`)
        .join(" "),
    xTicks: (count = 5) => x.ticks(count),
    yTicks: (count = 5) => y.ticks(count),
  };
}
