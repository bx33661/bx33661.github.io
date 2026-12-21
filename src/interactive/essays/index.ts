import type { EssayManifest } from "@/interactive/catalog/registry";

interface EssayModule {
  default?: EssayManifest;
  manifest?: EssayManifest;
}

// Vite must see a literal import.meta.glob call. Node's model tests have no
// bundler, so they exercise the same validation with explicit modules instead.
export function collectManifests(modules: Record<string, EssayModule>): EssayManifest[] {
  const seen = new Set<string>();
  return Object.entries(modules).map(([path, mod]) => {
    const item = mod.manifest ?? mod.default;
    if (!item || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) || item.id === "auto")
      throw new Error("Invalid essay id: " + path);
    if (seen.has(item.id)) throw new Error("Duplicate essay id: " + item.id);
    seen.add(item.id);
    const dial = item.dial;
    if (
      dial &&
      (![dial.min, dial.max, dial.start, dial.step].every(Number.isFinite) ||
        dial.min >= dial.max ||
        dial.start < dial.min ||
        dial.start > dial.max ||
        dial.step <= 0)
    )
      throw new Error("Invalid dial: " + path);
    return item;
  });
}

export const essayManifests = collectManifests(
  import.meta.env ? import.meta.glob<EssayModule>("./*/manifest.ts", { eager: true }) : {},
);
