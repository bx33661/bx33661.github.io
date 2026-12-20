// The input is a five-dimensional one-hot row, so each projection is a row lookup.
// Store Q / sqrt(2) here; query() returns the unscaled Q used by the article.
export type Vec = [number, number];
export const words = ["白猫", "追", "黑猫", "它", "跑"];
export const hues = ["#067f83", "#5075cf", "#8c51ba", "#cb5b36", "#bd8628"];
export const keys: Vec[] = [
  [2, 0],
  [-1, -1],
  [0, 2],
  [0, 0],
  [1, 1],
];
const values: Vec[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, 0],
  [0, 2],
];
export const sequence = [0, 1, 2, 3, 4];
export type Settings = {
  mix?: number;
  temperature?: number;
  causal?: boolean;
  swap?: boolean;
  distance?: number;
  second?: boolean;
  speed?: number;
  raw?: boolean;
  omit?: number;
};
export function query(id: number, mix = 0, second = false): Vec {
  const table: Vec[] = [
    [0, 1],
    [1, 1],
    [1, 0],
    [1 - mix, mix],
    [0.5, 0.5],
  ];
  const [a, b] = table[id];
  return second ? [-Math.SQRT2, -Math.SQRT2] : [Math.SQRT2 * a, Math.SQRT2 * b];
}
export function softmax(logits: number[]) {
  const peak = Math.max(...logits);
  if (!Number.isFinite(peak)) throw new RangeError("At least one finite score is required");
  const e = logits.map((v) => Math.exp(v - peak));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}
export function blend(weights: number[], v: Vec[]): Vec {
  return v.reduce<Vec>((out, p, j) => [out[0] + weights[j] * p[0], out[1] + weights[j] * p[1]], [0, 0]);
}
export function attend(
  row = 3,
  {
    mix = 0,
    temperature = 1,
    causal = false,
    swap = false,
    distance = 0,
    second = false,
    speed = 2,
    raw = false,
    omit = -1,
  }: Settings = {},
) {
  const ids = swap ? [2, 1, 0, 3, 4] : sequence;
  const q = query(ids[row], mix, second);
  const v: Vec[] = ids.map((id) => (id === 4 ? [0, speed] : values[id]));
  const dots = ids.map((id) => q[0] * keys[id][0] + q[1] * keys[id][1]);
  const scores = dots.map((x, j) => x / (raw ? 1 : Math.SQRT2) - distance * Math.abs(j - row));
  const logits = scores.map((s, j) => (j === omit || (causal && j > row) ? -Infinity : s / temperature));
  const weights = softmax(logits);
  const out = blend(weights, v);
  return { q, ids, v, dots, scores, logits, weights, out };
}
export function sensitivity(j: number, bump: number) {
  const { logits, weights, v, out } = attend();
  const derivative = weights[j] * (v[j][0] - out[0]);
  const actual = blend(softmax(logits.map((s, k) => (k === j ? s + bump : s))), v)[0];
  return { derivative, actual, estimate: out[0] + derivative * bump };
}
export const lane = (i: number) => 70 + 125 * i;
export function ribbon(from: number, to: number, span: number) {
  const x = lane(from),
    y = lane(to);
  return `M${x - span} 99 C${x - span} 208 ${y - span} 193 ${y - span} 304 H${y + span} C${y + span} 193 ${x + span} 208 ${x + span} 99 Z`;
}
