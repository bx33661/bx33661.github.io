import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { articleMarkdown } from "../src/utils/articleMarkdown.ts";
import { assertNoOverflow } from "./lib/browser-harness.mjs";

let cachedRender = null;
async function renderMarkdownFixture() {
  if (cachedRender) return cachedRender;
  const renderer = await articleMarkdown.processor.createRenderer({
    shikiConfig: articleMarkdown.shikiConfig,
    syntaxHighlight: "shiki",
  });
  const source = await fs.readFile(new URL("./fixtures/markdown-reading.md", import.meta.url), "utf8");
  cachedRender = await renderer.render(source);
  return cachedRender;
}

/**
 * Verifies rich Markdown rendering (KaTeX math, wide tables, details, footnotes, component isolation)
 * on a mobile viewport (390px + 320px narrow check) using the synthetic fixture and production parser.
 */
export async function checkMarkdownReading(page, { base, sampleArticle }) {
  const { code, metadata } = await renderMarkdownFixture();
  await page.goto(`${base}${sampleArticle}`, { waitUntil: "domcontentloaded" });
  await page.locator("#article").waitFor();

  await page.evaluate(
    ({ code, headings }) => {
      document.querySelector("#article").innerHTML = code;
      for (const nav of document.querySelectorAll("[data-post-toc]")) {
        nav.replaceChildren();
        const list = document.createElement("ol");
        for (const heading of headings.filter((h) => h.depth <= 3 && h.slug !== "footnote-label")) {
          const item = document.createElement("li");
          if (heading.depth >= 3) item.className = "nested";
          const anchor = document.createElement("a");
          anchor.href = `#${heading.slug}`;
          anchor.textContent = heading.text;
          item.append(anchor);
          list.append(item);
        }
        nav.append(list);
      }
      document.dispatchEvent(new Event("astro:page-load"));
    },
    { code, headings: metadata.headings },
  );

  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.fonts.check("16px KaTeX_Main")), true, "local KaTeX fonts loaded");
  assert.equal(await page.locator("#article .katex-error").count(), 0, "no KaTeX render errors");
  assert((await page.locator("#article math").count()) >= 6, "accessible MathML retained");
  assert.equal(
    await page.locator("[data-format-island] .copy-code, [data-format-island] .article-table-scroll").count(),
    0,
    "component-owned island remains untouched",
  );

  await assertNoOverflow(page, "markdown/mobile-390");

  // Long formula & wide table scroll locally without overflowing the viewport
  const math = page.locator("#article .article-math-block").last();
  await math.scrollIntoViewIfNeeded();
  const mathGeometry = await math.evaluate((node) => ({
    width: node.clientWidth,
    scroll: node.scrollWidth,
    tab: node.tabIndex,
  }));
  assert(mathGeometry.scroll > mathGeometry.width, "long formula has local scroll region");
  assert.equal(mathGeometry.tab, 0, "math block is keyboard focusable");

  const table = page.locator(".article-table-scroll").first();
  await table.scrollIntoViewIfNeeded();
  assert.equal(
    await table.evaluate((node) => node.scrollWidth > node.clientWidth),
    true,
    "wide table scrolls locally on mobile",
  );

  // 320px narrow mobile check
  const original = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 844 });
  try {
    await assertNoOverflow(page, "markdown/mobile-320");
  } finally {
    await page.setViewportSize(original);
  }

  // Disclosure & footnote navigation
  const details = page.locator("#article details");
  await details.locator("summary").click();
  assert.equal(await details.evaluate((node) => node.open), true);
  assert.equal(await details.locator("p").first().isVisible(), true, "disclosure paragraph visible");

  const ref = page.locator("[data-footnote-ref]").first();
  await ref.click();
  await page.waitForFunction(() => location.hash === "#user-content-fn-note");
  await page.locator("[data-footnote-backref]").click();
  await page.waitForFunction(
    () =>
      location.hash === "#user-content-fnref-note" &&
      document.getElementById("user-content-fnref-note").getBoundingClientRect().top >= 60,
  );
  await assertNoOverflow(page, "markdown/post-footnote");
}
