export interface Params {
  weight: number;
  bias: number;
}

export const defaultParams: Params = {
  weight: 1.2,
  bias: 0.0,
};

export function evaluate(x: number, params: Params = defaultParams): number {
  return params.weight * x + params.bias;
}

export function sampleCurve(params: Params = defaultParams, count = 25): Array<{ x: number; y: number }> {
  if (!Number.isInteger(count) || count < 2) throw new RangeError("count must be at least two");
  return Array.from({ length: count }, (_, i) => {
    const x = -2 + (4 * i) / (count - 1);
    return { x, y: evaluate(x, params) };
  });
}
