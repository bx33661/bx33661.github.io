import { getCollection } from "astro:content";
import { resolveLegacyPostSlug } from "@/utils/legacySlug";

/** Drafts must never enter the published collection, search, or static routes. */
export async function localKitDrafts() {
  if (!import.meta.env.DEV || process.env.KIT_PREVIEW !== "1") return [];
  const drafts = await getCollection("blog", ({ data }) => !!data.interactive && !!data.draft);
  return drafts
    .map((post) => ({ slug: resolveLegacyPostSlug(post), post }))
    .filter(({ slug }) => /^visual-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug));
}
