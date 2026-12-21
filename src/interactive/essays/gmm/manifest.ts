import type { EssayManifest } from "@/interactive/catalog/registry";

export const manifest: EssayManifest = {
  id: "gmm",
  loadDriver: async () => (await import("./cover")).drawCover,
  labAnchor: "gmm-lab",
};

export default manifest;
