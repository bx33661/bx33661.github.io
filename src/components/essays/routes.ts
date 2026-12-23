// Optional guided paths. The full catalog is always generated from content metadata.
export const paths = [
  { name: "预测与分类", keys: ["linear", "logistic", "trees"], tips: ["预测一个数", "决定做不做", "让边界转弯"] },
  {
    name: "模型怎样学习",
    keys: ["descent", "neural", "attention"],
    tips: ["沿梯度下降", "把误差传回去", "在词之间传递信息"],
  },
  { name: "探索无标签数据", keys: ["pca", "kmeans", "gmm"], tips: ["寻找主方向", "划分相似的点", "用椭圆做软聚类"] },
];
export const labs: Record<string, string> = {
  logistic: "lo-lab",
  linear: "lr-lab",
  pca: "pc-lab",
  kmeans: "km-lab",
  gmm: "gmm-lab",
  attention: "at-lab",
  neural: "signal-8",
  descent: "descent-9",
  trees: "tree-8",
};

// A cover is reusable artwork, not a unique chapter ID (several posts use "auto").
// Rank candidates from the published locale only; never manufacture a URL here.
const related: Record<string, readonly string[]> = {
  "visual-perceptron": ["visual-neural-networks", "visual-logistic-regression"],
  "visual-neural-networks": ["visual-self-attention", "visual-optimizers"],
  "visual-gradient-descent": ["visual-neural-networks", "visual-optimizers"],
  "visual-optimizers": ["visual-gradient-descent", "visual-resnet"],
  "visual-resnet": ["visual-cnn", "visual-neural-networks"],
  "visual-cnn": ["visual-resnet", "visual-neural-networks"],
  "visual-self-attention": ["visual-neural-networks", "visual-cnn"],
  "visual-linear-regression": ["visual-logistic-regression", "visual-gradient-descent"],
  "visual-logistic-regression": ["visual-tree-models", "visual-perceptron"],
  "visual-tree-models": ["visual-logistic-regression", "visual-linear-regression"],
  "visual-gmm-em": ["visual-k-means", "visual-pca"],
  "visual-k-means": ["visual-gmm-em", "visual-pca"],
  "visual-pca": ["visual-k-means", "visual-linear-regression"],
};

export function readingPriority(current: string, candidate: string) {
  const order = related[current];
  const index = order?.indexOf(candidate) ?? -1;
  return index < 0 ? 0 : order.length - index;
}
