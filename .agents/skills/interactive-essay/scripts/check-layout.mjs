// Run from the blog root against a local Kit draft or published article route.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { launchBrowser, assertNoOverflow, blockExternalRequests } from "../../../../scripts/lib/browser-harness.mjs";

const url = new URL(process.argv[2] || "about:blank");
const slug = url.pathname.match(/^\/(?:interactive\/kit\/preview|blog)\/(visual-[a-z0-9-]+)\/?$/)?.[1];
assert(
  slug && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) && /^https?:$/.test(url.protocol),
  "Pass a local /interactive/kit/preview/visual-…/ or /blog/visual-…/ URL.",
);
url.hash = "";
const out = ".task-artifacts/interactive-essay/" + slug;
await mkdir(out, { recursive: true });

async function align(locator, y) {
  await locator.evaluate((el, y) => {
    window.scrollBy({ top: el.getBoundingClientRect().top - y, behavior: "instant" });
  }, y);
}

async function checkGroup(page, group, index, width, height) {
  const label = width + "px / group " + (index + 1);
  const chart = group.locator("[data-reading-chart]");
  const steps = group.locator("[data-reading-step]");
  const last = steps.last();
  const active = (i) => steps.nth(i).and(group.locator('[aria-current="step"]')).waitFor({ state: "attached" });
  assert.equal(await chart.count(), 1, label + ": expected one chart");
  assert((await steps.count()) >= 2, label + ": at least two reading steps required");
  await align(group, 96);
  await active(0);
  const box = await chart.boundingBox();
  const copy = await steps.first().boundingBox();
  assert(box && copy && box.width && box.height, label + ": hidden chart or step");
  const mobile = width < 841;
  if (mobile) {
    assert(copy.y >= box.y + box.height - 2, label + ": expected text below figure");
  } else if (index % 2 === 0) {
    assert(copy.x + copy.width <= box.x + 2, label + ": expected figure on right");
  } else {
    assert(box.x + box.width <= copy.x + 2, label + ": expected figure on left");
  }
  const { pin, top, overflow } = await chart.evaluate((el) => ({
    pin: getComputedStyle(el).position,
    top: parseFloat(getComputedStyle(el).top),
    overflow: el.scrollWidth - el.clientWidth,
  }));
  assert.equal(pin, "sticky", label + ": figure is not sticky");
  assert(overflow <= 2 && box.height + top < height - (mobile ? 100 : 10), label + ": oversized figure");
  if (index < 2) await page.screenshot({ path: out + "/" + width + "-group-" + (index + 1) + ".png" });
  // Move the final step across the reading line, then cross back. Observe DOM state,
  // not the component's private state or a fixed sleep.
  const focus = mobile ? Math.min(height * 0.76, top + box.height + height * 0.1) : height * 0.44;
  await align(last, focus);
  await active(-1);
  const pinned = await chart.boundingBox();
  assert(
    pinned && Math.abs(pinned.y - top) < 5,
    label + ": figure did not stay pinned, check ancestor overflow and story height",
  );
  await align(group, 96);
  await active(0);
}

const browser = await launchBrowser();
try {
  for (const [width, height] of [
    [1440, 900],
    [930, 900],
    [390, 844],
    [320, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 841,
      colorScheme: width === 930 ? "dark" : "light",
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error" && /hydrat/i.test(msg.text())) errors.push(msg.text().slice(0, 260));
    });
    await blockExternalRequests(page.context(), url.origin);
    const response = await page.goto(url.href, { waitUntil: "networkidle", timeout: 30000 });
    assert.equal(response?.status(), 200, "Check the preview URL; drafts require npm run kit:dev.");
    await page.evaluate(async () => {
      document.querySelector("astro-dev-toolbar")?.remove();
      await document.fonts.ready;
    });
    await page.screenshot({ path: out + "/" + width + "-hero.png" });
    const groups = page.locator('.ik-scrolly[data-pace="story"]');
    const count = await groups.count();
    assert(count > 0, "No ScrollyStage stories found. Check legacy/custom layouts manually.");
    assert.equal(await page.locator(".katex-error").count(), 0, "KaTeX render error");
    await assertNoOverflow(page, slug);
    for (let i = 0; i < count; i++) await checkGroup(page, groups.nth(i), i, width, height);
    await assertNoOverflow(page, slug);
    assert.deepEqual(errors, []);
    console.log(
      width +
        "px: " +
        count +
        " stories, " +
        (width < 841 ? "stacked" : "alternating") +
        ", sticky + scroll/return PASS",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
