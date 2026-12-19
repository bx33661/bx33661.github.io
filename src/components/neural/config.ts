import type { Mode, Sample } from "./model";
export type Config = {
  kind: string;
  depth: number;
  width: number;
  rate: number;
  mode: Mode;
  reg: number;
  extra: Sample[];
};
export function parseConfig(raw: string | null): Config | null {
  if (!raw || raw.length > 5000) return null;
  try {
    const c = JSON.parse(raw);
    if (!["同心圆", "异或", "双螺旋"].includes(c.kind) || !["tanh", "Sigmoid", "ReLU", "Linear"].includes(c.mode))
      return null;
    if (
      !Number.isInteger(c.depth) ||
      c.depth < 1 ||
      c.depth > 3 ||
      !Number.isInteger(c.width) ||
      c.width < 2 ||
      c.width > 10
    )
      return null;
    if (!Number.isFinite(c.rate) || c.rate < 0.01 || c.rate > 0.5 || ![0, 0.0001, 0.001, 0.01].includes(c.reg))
      return null;
    if (
      !Array.isArray(c.extra) ||
      c.extra.length > 64 ||
      !c.extra.every(
        (r: unknown) =>
          Array.isArray(r) &&
          r.length === 3 &&
          r.slice(0, 2).every((x) => Number.isFinite(x) && Math.abs(x) <= 1) &&
          [0, 1].includes(r[2]),
      )
    )
      return null;
    return c;
  } catch {
    return null;
  }
}
