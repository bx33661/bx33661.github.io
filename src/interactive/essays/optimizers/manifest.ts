import type { EssayManifest } from "@/interactive/catalog/registry";

export const manifest: EssayManifest = {
  id: "optimizers",
  labAnchor: "opt-lab",
  dial: { name: "更新步数", min: 0, max: 16, step: 1, start: 16, readout: (t) => `第 ${t} 步` },
  loadDriver: async () => (await import("./cover")).drawCover,
};
