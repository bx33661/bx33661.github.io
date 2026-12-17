import assert from "node:assert/strict";
import { assertNoOverflow, blockExternalRequests } from "./lib/browser-harness.mjs";

async function waitTransitionDone(page) {
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-astro-transition"));
}

/**
 * Core desktop user journeys: blog listing, article reading (lightbox, code copy, TOC, series, cleanup),
 * search modal + Pagefind query/navigation, gallery lightbox, bilingual switching, and theme persistence.
 */
export async function checkDesktopFlows(page, { base, targets }) {
  // 1. Blog listing: descending date ordering & ClientRouter navigation
  await page.goto(`${base}/blog/`, { waitUntil: "domcontentloaded" });
  await page.locator(".entry-row--blog").first().waitFor();
  const timestamps = await page
    .locator(".entry-dates > time")
    .evaluateAll((nodes) => nodes.map((node) => Date.parse(node.getAttribute("datetime"))));
  assert(timestamps.length > 0, "blog list renders dated entries");
  assert(
    timestamps.every((date, i) => Number.isFinite(date) && (i === 0 || timestamps[i - 1] >= date)),
    "blog listing dates are valid and sorted latest-first",
  );

  // 2. Article reading: image lightbox, code copy, TOC sync & route cleanup
  await page.goto(`${base}${targets.sampleArticle}`, { waitUntil: "domcontentloaded" });
  await page.locator("#article").waitFor();

  const imageButton = page.locator('#article .article-image-trigger:has(img[src^="/"])').first();
  if ((await imageButton.count()) > 0) {
    await imageButton.click();
    const viewer = page.locator("#article-lightbox");
    await viewer.waitFor({ state: "visible" });
    await viewer.locator("[data-image-full]").evaluate(async (img) => {
      await img.decode();
      await Promise.all(img.getAnimations().map((a) => a.finished.catch(() => {})));
    });
    const rect = await viewer.locator("[data-image-full]").boundingBox();
    const viewport = page.viewportSize();
    assert(
      rect &&
        viewport &&
        rect.x >= 0 &&
        rect.y >= 0 &&
        rect.x + rect.width <= viewport.width + 1 &&
        rect.y + rect.height <= viewport.height + 1,
      "lightbox image stays inside viewport",
    );
    assert.equal(await page.locator("body").evaluate((body) => body.style.overflow), "hidden");
    await page.keyboard.press("Escape");
    await viewer.waitFor({ state: "hidden" });
    assert.equal(
      await imageButton.evaluate((el) => el === document.activeElement),
      true,
      "lightbox restores focus on Escape",
    );
    assert.notEqual(await page.locator("body").evaluate((body) => body.style.overflow), "hidden");
  }

  const firstCode = page.locator("#article pre.astro-code").first();
  if ((await firstCode.count()) > 0) {
    const expected = await firstCode.locator("code").innerText();
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await firstCode.locator(".copy-code").click();
    await page.waitForFunction(() => document.querySelector("#article .copy-code")?.dataset.copyState === "copied");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected, "code copy writes exact text");
  }

  const headingIds = await page.locator("#article > :is(h2,h3)[id]").evaluateAll((nodes) => nodes.map((n) => n.id));
  if (headingIds.length > 0) {
    const targetId = headingIds.at(-1);
    await page.evaluate((id) => {
      const heading = document.getElementById(id);
      window.scrollTo({ top: heading.getBoundingClientRect().top + scrollY - 90, behavior: "instant" });
    }, targetId);
    await page.waitForFunction((id) => {
      const current = [...document.querySelectorAll('[data-post-toc] a[aria-current="location"]')];
      return current.length > 0 && current.every((link) => decodeURIComponent(link.hash.slice(1)) === id);
    }, targetId);
  }

  // Series navigation & single progress bar check (if a series article exists)
  if (targets.seriesArticle) {
    await page.goto(`${base}${targets.seriesArticle}`, { waitUntil: "domcontentloaded" });
    const nextSeriesLink = page.locator(".post-series-nav a").first();
    if ((await nextSeriesLink.count()) > 0) {
      const nextHref = await nextSeriesLink.getAttribute("href");
      await nextSeriesLink.click();
      await page.waitForURL(`${base}${nextHref}`);
      await waitTransitionDone(page);
      assert.equal(await page.locator(".progress-container").count(), 1, "no duplicate progress bar after route swap");
    }
  }

  // Leaving article cleans up reading progress and body scroll lock
  await page.locator('header a[href="/"]').first().click();
  await page.waitForURL(`${base}/`);
  await page.locator("main").waitFor();
  assert.equal(await page.locator(".progress-container").count(), 0, "progress bar removed after leaving article");
  assert.notEqual(await page.locator("body").evaluate((body) => body.style.overflow), "hidden");

  // 3. Search modal (Ctrl+K) + Pagefind /search/ query & navigation
  const dialog = page.locator("#search-modal");
  await page.keyboard.press("Control+k");
  await dialog.locator(".pagefind-ui__search-input").waitFor({ state: "visible" });
  assert.equal(await page.locator("#search-modal:modal").count(), 1, "search opens as native modal");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.notEqual(await page.locator("body").evaluate((body) => body.style.overflow), "hidden");

  await page.goto(`${base}/search/#main-content`, { waitUntil: "domcontentloaded" });
  const searchInput = page.locator("#pagefind-search .pagefind-ui__search-input");
  await searchInput.waitFor({ state: "visible" });
  await searchInput.fill(targets.zhSearchQuery);
  await page.waitForFunction((q) => location.search.includes(`q=${encodeURIComponent(q)}`), targets.zhSearchQuery);
  assert.equal(new URL(page.url()).hash, "#main-content", "search query preserves URL hash");
  const firstHit = page.locator('#pagefind-search a[href^="/"]').first();
  await firstHit.waitFor({ state: "visible" });
  const hitHref = await firstHit.getAttribute("href");
  await firstHit.click();
  await page.waitForURL((url) => url.pathname === new URL(hitHref, base).pathname);
  await page.locator("main").waitFor();

  // 4. Gallery lightbox keyboard navigation & focus restoration
  if (targets.sampleGallery) {
    await page.goto(`${base}${targets.sampleGallery}`, { waitUntil: "domcontentloaded" });
    const triggers = page.locator('[data-gallery-target="gallery-lightbox"]');
    const count = await triggers.count();
    assert(count > 1, "gallery page renders lightbox triggers");
    const gallery = page.locator("#gallery-lightbox");
    await triggers.first().click();
    await gallery.waitFor({ state: "visible" });
    assert.equal(await gallery.locator("[data-gallery-counter]").textContent(), `1 / ${count}`);
    await page.keyboard.press("ArrowRight");
    assert.equal(await gallery.locator("[data-gallery-counter]").textContent(), `2 / ${count}`);
    await page.keyboard.press("ArrowLeft");
    assert.equal(await gallery.locator("[data-gallery-counter]").textContent(), `1 / ${count}`);
    await page.keyboard.press("Escape");
    await gallery.waitFor({ state: "hidden" });
    assert.equal(
      await triggers.first().evaluate((el) => el === document.activeElement),
      true,
      "gallery lightbox restores focus",
    );
    assert.notEqual(await page.locator("body").evaluate((body) => body.style.overflow), "hidden");
  }

  // 5. Bilingual /en/ navigation, language switch round-trip & English search isolation
  if (targets.bilingualArticle) {
    const { zhPath, enPath } = targets.bilingualArticle;
    await page.goto(`${base}${zhPath}`, { waitUntil: "domcontentloaded" });
    assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
    await page.locator("[data-language-switch]").click();
    await page.waitForURL(`${base}${enPath}`);
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    await assertNoOverflow(page, "bilingual/en-article");

    await page.locator("[data-language-switch]").click();
    await page.waitForURL(`${base}${zhPath}`);
    assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");

    await page.goto(`${base}/en/search/`, { waitUntil: "domcontentloaded" });
    const enInput = page.locator("#pagefind-search .pagefind-ui__search-input");
    await enInput.waitFor({ state: "visible" });
    await enInput.fill(targets.enSearchQuery);
    await page.locator('#pagefind-search a[href^="/en/"]').first().waitFor({ state: "visible" });
    assert.equal(
      await page.locator('#pagefind-search a[href^="/blog/"]').count(),
      0,
      "English search stays isolated to /en/ routes",
    );
  }

  // 6. Theme toggle (normal + reduced motion)
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  const initialTheme = await page.locator("html").getAttribute("data-theme");
  await page.locator("#theme-btn").click();
  await page.waitForFunction((prev) => document.documentElement.dataset.theme !== prev, initialTheme);
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-theme-reveal"));
  const toggledTheme = await page.locator("html").getAttribute("data-theme");
  assert.equal(await page.evaluate(() => localStorage.getItem("theme")), toggledTheme);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#theme-btn").click();
  await page.waitForFunction((prev) => document.documentElement.dataset.theme !== prev, toggledTheme);
  assert.equal(await page.locator("html").getAttribute("data-theme"), initialTheme);
  await page.emulateMedia({ reducedMotion: "no-preference" });
}

/** Mobile-specific UX flows: menu drawer, mobile theme toggle, and mobile TOC sheet. */
export async function checkMobileFlows(page, { base, targets }) {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  const menuBtn = page.locator("#menu-btn");
  await menuBtn.click();
  assert.equal(await menuBtn.getAttribute("aria-expanded"), "true");

  const beforeTheme = await page.locator("html").getAttribute("data-theme");
  await page.locator("#theme-btn-mobile").click();
  await page.waitForFunction((prev) => document.documentElement.dataset.theme !== prev, beforeTheme);
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-theme-reveal"));

  await page.locator('#mobile-menu a[href="/blog/"]').click();
  await page.waitForURL(`${base}/blog/`);
  assert.equal(await page.locator("#menu-btn").getAttribute("aria-expanded"), "false");

  // Mobile TOC drawer on a real article
  await page.goto(`${base}${targets.sampleArticle}`, { waitUntil: "domcontentloaded" });
  const tocOpen = page.locator("[data-post-toc-open]");
  if ((await tocOpen.count()) > 0 && (await tocOpen.isVisible())) {
    await tocOpen.click();
    const tocDialog = page.locator("#post-toc-dialog");
    await tocDialog.waitFor({ state: "visible" });
    const anchor = tocDialog.locator("a").first();
    const href = await anchor.getAttribute("href");
    await anchor.click();
    await tocDialog.waitFor({ state: "hidden" });
    assert.equal(decodeURIComponent(new URL(page.url()).hash), href);
    assert.notEqual(await page.locator("body").evaluate((body) => body.style.overflow), "hidden");
  }
}

/** Verifies the site never crashes when browser storage is blocked (e.g., strict privacy mode). */
export async function checkDeniedStorageResilience(browser, { base, sampleArticle }) {
  const context = await browser.newContext({ colorScheme: "light", reducedMotion: "reduce" });
  await blockExternalRequests(context, base);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const deny = () => {
      throw new DOMException("storage denied", "SecurityError");
    };
    Object.defineProperty(window, "localStorage", { get: deny });
    Object.defineProperty(window, "sessionStorage", { get: deny });
  });
  try {
    await page.goto(`${base}${sampleArticle}`, { waitUntil: "domcontentloaded" });
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
    await page.locator("#theme-btn").click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await page.locator('header a[href="/"]').first().click();
    await page.waitForURL(`${base}/`);
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    assert.deepEqual(errors, [], "denied storage produced page errors");
  } finally {
    await context.close();
  }
}
