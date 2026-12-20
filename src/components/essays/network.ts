// Positions are authored in a 720 × 420 diagram. The catalog itself is not limited to these stations.
export const stations = [
  {
    key: "linear",
    label: "线性回归",
    x: 90,
    y: 210,
    icon: "M4 27L28 5M6 14h1M13 23h1M19 6h1M25 16h1",
    question: "改动一天的销量，为什么两支温度计的权重会一起变？",
  },
  {
    key: "logistic",
    label: "逻辑回归",
    x: 360,
    y: 210,
    icon: "M3 26C24 26 8 6 29 6M16 3v26",
    question: "看见星团的概率仍是 57.4%，为什么值班员改变了开顶决定？",
  },
  {
    key: "trees",
    label: "树模型",
    x: 630,
    y: 210,
    icon: "M16 4v7M8 18v-7h16v7M4 27v-7h8v7M20 27v-7h8v7",
    question: "一条直线分不开的样本，几次切分能分开吗？",
  },
  {
    key: "descent",
    label: "梯度下降",
    x: 90,
    y: 74,
    icon: "M2 5Q16 44 30 5M6 5l4 8m-6-1 6 1 1-6",
    question: "从不同的位置出发，两个优化器会走进同一个谷底吗？",
  },
  {
    key: "neural",
    label: "神经网络",
    x: 360,
    y: 74,
    icon: "M6 8l10-4 10 12-10 12-10-4 10-8-10-8M6 24 16 4M6 8l10 20M16 16h10",
    question: "输出端的错误，是怎样沿连接传回第一层的？",
  },
  {
    key: "attention",
    label: "自注意力",
    x: 630,
    y: 74,
    icon: "M4 6C4 17 26 15 26 26M16 6C16 17 26 15 26 26M28 6C28 17 26 15 26 26M4 6h.1M16 6h.1M28 6h.1",
    question: "把白猫和黑猫互换位置，为什么「它」读到的向量有时完全不变？",
  },
  {
    key: "pca",
    label: "PCA",
    x: 90,
    y: 346,
    icon: "M3 25L29 7M9 6l7 10M18 15l7 11M7 6h3M24 26h3",
    question: "如果每个点只能留下一个数，该把投影轴转向哪里？",
  },
  {
    key: "kmeans",
    label: "K-means",
    x: 360,
    y: 346,
    icon: "M2 9l13 7 15-8M15 16v13M11 7h1M6 19h1M23 18h1M21 24h1M17 9h1",
    question: "同样的 144 户人家，为什么换一组起点就换了一张分区图？",
  },
  {
    key: "gmm",
    label: "GMM & EM",
    x: 630,
    y: 346,
    icon: "M6 21c3-9 13-13 18-7 5 6-1 14-10 13-5-.6-9-2-8-6ZM12 11c5-5 14-5 15 1s-5 11-11 10",
    question: "同一批倾斜重叠的点，为什么 K-means 一刀切错，而 GMM 画出了软边界？",
  },
] as const;
export type StationKey = (typeof stations)[number]["key"];
export type Link = { a: StationKey; b: StationKey; via?: string; reason: string; cross?: boolean };
// Solid connections follow the reading routes. Dashed ones compare ideas, not prerequisites.
export const connections: Link[] = [
  { a: "linear", b: "logistic", reason: "保留线性打分，把预测数值换成估计概率。" },
  { a: "logistic", b: "trees", reason: "从一条直线的分类边界，走到树的分段切分。" },
  { a: "descent", b: "neural", reason: "反向传播算出梯度，优化器用梯度更新权重。" },
  { a: "neural", b: "attention", reason: "从一个节点接收固定权重的输入，到根据上下文动态分配权重。" },
  { a: "pca", b: "kmeans", reason: "先压缩坐标，再看投影是否改变了最近的质心。" },
  { a: "kmeans", b: "gmm", reason: "从圆形硬划分，走到带协方差椭圆的概率软聚类。" },
  { a: "descent", b: "linear", cross: true, reason: "最小二乘有解析解，也能沿损失曲面的坡度走到它。" },
  { a: "descent", b: "logistic", cross: true, reason: "把四行交叉熵的梯度平均，就能走出训练的第一步。" },
  { a: "logistic", b: "neural", cross: true, reason: "二分类输出层也能用同一个概率函数和交叉熵。" },
  {
    a: "linear",
    b: "pca",
    cross: true,
    reason: "对比回归的竖直残差与主成分投影的垂直距离。",
  },
  {
    a: "trees",
    b: "kmeans",
    cross: true,
    reason: "两者都划分空间，但树根据标签切分，聚类只看距离。",
  },
  {
    a: "logistic",
    b: "gmm",
    cross: true,
    reason: "逻辑回归直接建模条件概率，GMM 建模联合生成分布再用贝叶斯反推后验。",
  },
];
export const stationFor = (key: string) => stations.find((s) => s.key === key);
export function neighbors(key: StationKey, available: ReadonlySet<string>) {
  return connections
    .flatMap(({ a, b, reason, cross }) => {
      const target = a === key ? b : b === key ? a : null;
      return target && available.has(target)
        ? [{ key: target, reason, relation: cross ? "关联" : a === key ? "下一站" : "上一站" }]
        : [];
    })
    .sort(
      (a, b) => ["下一站", "上一站", "关联"].indexOf(a.relation) - ["下一站", "上一站", "关联"].indexOf(b.relation),
    );
}
