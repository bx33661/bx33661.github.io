import { dials, readout, type Dial } from "../../components/essays/dials.ts";
import { labs } from "../../components/essays/routes.ts";
import { builtinDrivers } from "./builtinDrivers.ts";

export interface DialConfig {
  name: string;
  min: number;
  max: number;
  start: number;
  step: number;
  readout?: (value: number) => string;
}

export type PlateDriver = (card: HTMLElement) => (value: number) => string | void;

export interface EssayManifest {
  id: string;
  dial?: DialConfig;
  labAnchor?: string;
  loadDriver?: () => Promise<PlateDriver>;
}

const registry = new Map<string, EssayManifest>();

for (const key of Object.keys(dials) as Dial[]) {
  const spec = dials[key];
  registry.set(key, {
    id: key,
    dial: {
      ...spec,
      readout: (value) => readout(key, value),
    },
    labAnchor: labs[key],
    loadDriver: builtinDrivers[key],
  });
}

// Auto-discover essay manifests under src/interactive/essays/*/manifest.ts in Vite/Astro builds.
const metaWithGlob = import.meta as ImportMeta & {
  glob?: <T>(pattern: string, opts: { eager: true }) => Record<string, T>;
};
if (typeof metaWithGlob.glob === "function") {
  const discovered = metaWithGlob.glob<{ default?: EssayManifest; manifest?: EssayManifest }>(
    "../essays/*/manifest.ts",
    { eager: true },
  );
  for (const mod of Object.values(discovered)) {
    const manifest = mod.manifest ?? mod.default;
    if (manifest?.id) {
      const existing = registry.get(manifest.id);
      registry.set(manifest.id, existing ? { ...existing, ...manifest } : manifest);
    }
  }
}

export function registerEssay(manifest: EssayManifest): void {
  registry.set(manifest.id, manifest);
}

export function getEssayManifest(id: string): EssayManifest | undefined {
  return registry.get(id);
}

export function getDial(id: string): DialConfig | null {
  if (!id || id === "auto") return null;
  return registry.get(id)?.dial ?? null;
}

export function formatDialReadout(id: string, value: number): string {
  const custom = registry.get(id)?.dial?.readout;
  if (custom) return custom(value);
  return `${value}%`;
}

export function getLabAnchor(id: string, frontmatterLab?: string): string | undefined {
  return frontmatterLab || registry.get(id)?.labAnchor || labs[id];
}

export function listRegisteredCovers(): string[] {
  return Array.from(registry.keys());
}
