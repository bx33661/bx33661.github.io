// Optional guided paths. The full catalog is always generated from content metadata.
export const paths = [
  { name: "预测与分类", keys: ["linear", "logistic", "trees"], tips: ["预测一个数", "决定做不做", "让边界转弯"] },
  { name: "模型怎样学习", keys: ["descent", "neural", "attention"], tips: ["沿梯度下降", "把误差传回去", "在词之间传递信息"] },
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
