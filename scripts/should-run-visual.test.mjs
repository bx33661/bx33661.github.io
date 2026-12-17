import test from "node:test";
import assert from "node:assert/strict";
import { isContentOnlyFile, resolveDecision, shouldRunVisual } from "./should-run-visual.mjs";

test("skips browser checks when only pure Markdown posts/notes, media, docs, or ledger change", () => {
  assert.equal(
    shouldRunVisual([
      "src/content/blog/new-post.md",
      "src/content/blog/new-post-en.md",
      "src/data/notes/2026-12-03-auto-mode.md",
      "public/blog/new-post/cover.png",
      "public/notes/2026-12-03/chart.png",
      "public/images/diagram.webp",
      "docs/HARNESS.md",
      "README.md",
      "AGENTS.md",
      ".baidu-push-cache.json",
    ]),
    false,
  );
});

test("runs browser checks when MDX content, UI, routes, configs, scripts, or workflows change", () => {
  for (const filePath of [
    "src/content/blog/interactive-post.mdx",
    "src/data/notes/interactive-note.mdx",
    "src/components/Header.astro",
    "src/layouts/PostDetails.astro",
    "src/pages/index.astro",
    "src/styles/global.css",
    "src/data/gallery.ts",
    "src/data/galleries/bx-journey/01.jpg",
    "src/data/projects.ts",
    "src/data/article-series.ts",
    "public/sw.js",
    "public/_headers",
    "public/brand/bx-logo.svg",
    "package.json",
    ".github/workflows/deploy.yml",
    "scripts/visual-regression.mjs",
  ]) {
    assert.equal(isContentOnlyFile(filePath), false, filePath);
    assert.equal(shouldRunVisual([filePath]), true, filePath);
  }
});

test("fails open for mixed changes, empty file lists, or non-push/PR events", async () => {
  assert.equal(shouldRunVisual(["src/content/blog/new-post.md", "src/styles/global.css"]), true);
  assert.equal(shouldRunVisual([]), true);
  assert.equal(shouldRunVisual(null), true);

  const manual = await resolveDecision({ GITHUB_EVENT_NAME: "workflow_dispatch" });
  assert.equal(manual.runVisual, true);

  const missingBase = await resolveDecision({
    GITHUB_EVENT_NAME: "push",
    GITHUB_BEFORE: "0000000000000000000000000000000000000000",
    GITHUB_SHA: "abc123",
  });
  assert.equal(missingBase.runVisual, true);
});
