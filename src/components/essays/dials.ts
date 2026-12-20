// The static plate, keyboard range, and optional pointer preview use the same scale.
export const dials = {
  attention: { name: "查询偏移", min: 0, max: 100, start: 0, step: 1 },
  logistic: { name: "开顶阈值", min: 5, max: 95, start: 50, step: 1 },
  linear: { name: "温差", min: -20, max: 20, start: 14, step: 1 },
  pca: { name: "投影轴", min: -90, max: 90, start: 0, step: 1 },
  kmeans: { name: "一号站位置", min: 48, max: 390, start: 148, step: 1 },
  gmm: { name: "椭圆拟合", min: 0, max: 100, start: 100, step: 1 },
  trees: { name: "叶节点", min: 1, max: 16, start: 11, step: 1 },
  neural: { name: "信号路径", min: 1, max: 5, start: 3, step: 1 },
  descent: { name: "下降路径", min: 0, max: 100, start: 100, step: 1 },
  browser: { name: "图层间距", min: 0, max: 100, start: 40, step: 1 },
} as const;
export type Dial = keyof typeof dials;
export function readout(kind: Dial, v: number) {
  switch (kind) {
    case "linear":
      return (v / 10).toFixed(1) + " °C";
    case "pca":
      return v + "°";
    case "kmeans":
      return "x = " + v;
    case "neural":
      return v + " / 5";
    case "trees":
      return v + " / " + dials.trees.max;
    default:
      return v + "%";
  }
}
// Map log odds = .8 (x-5) + .5 (y-5) into the cover's SVG coordinates.
export function cutoff(percent: number) {
  const middle = 316 + (54 * Math.log(percent / (100 - percent))) / 0.8;
  const slope = (0.5 * 54) / (32 * 0.8);
  return "M" + (middle + 196 * slope) + " 400L" + (middle - 204 * slope) + " 0";
}
export function probe(v: number) {
  const t = v / 20;
  return { x: 320 + 280 * t, upper: 200 - 148 * t, lower: 200 - 14.8 * t };
}
