export const TOKENS = ["A", "B", "C", "D"] as const;
export const BASE_WEIGHTS: ReadonlyArray<ReadonlyArray<number>> = [
  [0.52, 0.22, 0.16, 0.1],
  [0.24, 0.44, 0.2, 0.12],
  [0.18, 0.2, 0.42, 0.2],
  [0.32, 0.14, 0.18, 0.36],
];

// Null means inaccessible, not zero attention on a visible item.
export function attentionMatrix(causal: boolean): (number | null)[][] {
  return BASE_WEIGHTS.map((row, r) => {
    const count = causal ? r + 1 : row.length;
    const sum = row.slice(0, count).reduce((a, b) => a + b, 0);
    return row.map((v, c) => (c < count ? v / sum : null));
  });
}
