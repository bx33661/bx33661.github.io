import type { EssayManifest } from "@/interactive/catalog/registry";

export const manifest: EssayManifest = {
  id: "perceptron",
  labAnchor: "perc-lab",
  dial: {
    name: "更新步数",
    min: 0,
    max: 9,
    start: 9,
    step: 1,
    readout: (value) => (value === 0 ? "初始态" : `第 ${value} 步`),
  },
  loadDriver: async () => (await import("./cover")).drawCover,
};

export default manifest;
