import { essayManifests } from "../essays/index.ts";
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

for (const manifest of essayManifests) {
  registry.set(manifest.id, { ...registry.get(manifest.id), ...manifest });
}

// "auto" describes the artwork, not the identity of the article. Keep the
// scaffold's manifest usable without adding its slug to a central enum.
export function resolveCover(cover: string, slug: string): string {
  const id = slug.replace(/^visual-/, "");
  return cover === "auto" && registry.has(id) ? id : cover;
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
