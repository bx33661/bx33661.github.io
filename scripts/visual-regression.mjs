import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { SITE } from "../src/config.ts";
import { articleSeries } from "../src/data/article-series.ts";
import { checkDeniedStorageResilience, checkDesktopFlows, checkMobileFlows } from "./browser-flows.mjs";
import {
  THEMES,
  VIEWPORTS,
  blockExternalRequests,
  launchBrowser,
  measureHorizontalOverflow,
  withPreviewServer,
} from "./lib/browser-harness.mjs";
import { mapConcurrent } from "./lib/concurrency.mjs";
import { checkMarkdownReading } from "./markdown-reading-browser.mjs";

const root = process.cwd();
const distDir = path.join(root, "dist");
const output = path.join(root, ".visual-artifacts");
const port = Number(process.env.HARNESS_PORT ?? 4339);

/** Dynamically discover real built routes so tests never break when individual posts change. */
function discoverTargets() {
  const blogDir = path.join(distDir, "blog");
  const blogSlugs = fs.existsSync(blogDir)
    ? fs
        .readdirSync(blogDir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name !== "tags" && !/^\d+$/.test(e.name))
        .map((e) => e.name)
        .sort()
    : [];

  let sampleArticle = null;
  let fallbackArticle = null;
  let bilingualArticle = null;

  for (const slug of blogSlugs) {
    const htmlPath = path.join(blogDir, slug, "index.html");
    if (!fs.existsSync(htmlPath)) continue;
    const html = fs.readFileSync(htmlPath, "utf8");
    if (/http-equiv=["']refresh["']/i.test(html)) continue;

    if (!fallbackArticle) fallbackArticle = `/blog/${slug}/`;
    if (
      !sampleArticle &&
      html.includes("astro-code") &&
      /<img\b[^>]*\bsrc="\/(?:blog|_astro)\//.test(html) &&
      /<h2\b[^>]*id="/.test(html)
    ) {
      sampleArticle = `/blog/${slug}/`;
    }
    if (!bilingualArticle && SITE.i18n?.bilingual) {
      const enMatch = html.match(/<link\b[^>]*hreflang="en"[^>]*href="([^"]+)"/i);
      if (enMatch) {
        const enPath = new URL(enMatch[1]).pathname;
        if (fs.existsSync(path.join(distDir, enPath.replace(/^\//, ""), "index.html"))) {
          bilingualArticle = { zhPath: `/blog/${slug}/`, enPath };
        }
      }
    }
    if (sampleArticle && (!SITE.i18n?.bilingual || bilingualArticle)) break;
  }

  sampleArticle ??= fallbackArticle;
  if (!sampleArticle) throw new Error("No built blog article found under dist/blog/");

  const galleriesDir = path.join(distDir, "galleries");
  const firstGallery = fs.existsSync(galleriesDir)
    ? fs
        .readdirSync(galleriesDir, { withFileTypes: true })
        .find((e) => e.isDirectory() && fs.existsSync(path.join(galleriesDir, e.name, "index.html")))?.name
    : null;

  const firstSeriesSlug = articleSeries?.[0]?.slugs?.[0];
  const seriesArticle =
    firstSeriesSlug && fs.existsSync(path.join(blogDir, firstSeriesSlug, "index.html"))
      ? `/blog/${firstSeriesSlug}/`
      : null;

  return {
    sampleArticle,
    bilingualArticle,
    sampleGallery: firstGallery ? `/galleries/${firstGallery}/` : null,
    seriesArticle,
    zhSearchQuery: SITE.searchSuggestions?.zh?.[0] || "CodeQL",
    enSearchQuery: SITE.searchSuggestions?.en?.[0] || "CodeQL",
  };
}

function buildRoutes(targets) {
  return [
    ["home", "/"],
    ["blog", "/blog/"],
    ["article", targets.sampleArticle],
    ["notes", "/notes/"],
    ["friends", "/friends/"],
    ["projects", "/projects/"],
    ["archive", "/archives/"],
    ["gallery", "/galleries/"],
    ["search", "/search/"],
    ...(SITE.i18n?.bilingual
      ? [
          ["en-home", "/en/"],
          ["en-blog", "/en/blog/"],
        ]
      : []),
  ];
}

async function checkHomeContrast(page, labelPrefix, targetFailures) {
  const contrast = await page.evaluate(() => {
    const element = document.querySelector(".intro-prose") ?? document.querySelector("main p");
    if (!element) return 0;
    const rgb = (text) =>
      text
        .match(/[\d.]+/g)
        ?.slice(0, 3)
        .map(Number) ?? [0, 0, 0];
    const luminance = (values) =>
      values
        .map((value) => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const foreground = luminance(rgb(getComputedStyle(element).color));
    const background = luminance(rgb(getComputedStyle(document.body).backgroundColor));
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
  if (contrast < 4.5) targetFailures.push(`${labelPrefix}: body text contrast ${contrast.toFixed(2)}:1 (< 4.5:1)`);
}

async function checkLocalArticleImages(page, base, labelPrefix, targetFailures) {
  const broken = await page.locator("#article img").evaluateAll(async (images, origin) => {
    const failed = [];
    for (const img of images) {
      if (!img.src || !img.src.startsWith(origin)) continue;
      img.loading = "eager";
      try {
        await img.decode();
        if (!img.naturalWidth) failed.push(img.src);
      } catch {
        failed.push(img.src);
      }
    }
    return failed;
  }, new URL(base).origin);
  if (broken.length) targetFailures.push(`${labelPrefix}: broken local article images: ${broken.join(", ")}`);
}

const failures = [];
const passedFlows = [];
const combinations = VIEWPORTS.flatMap(([viewportName, viewport]) =>
  THEMES.map((theme) => ({ viewportName, viewport, theme })),
);
const requestedConcurrency = Number(process.env.HARNESS_CONCURRENCY ?? Math.min(combinations.length, os.cpus().length));
const concurrency = Number.isFinite(requestedConcurrency)
  ? Math.max(1, Math.min(combinations.length, Math.floor(requestedConcurrency)))
  : combinations.length;
const traceEnabled = process.env.HARNESS_TRACE === "1";

// Clean stale diagnostics so artifacts always reflect the current run
await fsp.rm(output, { recursive: true, force: true });
await fsp.mkdir(output, { recursive: true });

const targets = discoverTargets();
const routes = buildRoutes(targets);

function attachErrorListeners(page, base, bucket) {
  page.on("pageerror", (error) => bucket.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      message.location().url.startsWith(base) &&
      !/^Transition was skipped\. skipTransition\(\) called$/i.test(message.text().trim())
    ) {
      bucket.push(message.text());
    }
  });
}

try {
  await withPreviewServer({ port, timeoutAttempts: 60 }, async ({ base }) => {
    const browser = await launchBrowser();
    try {
      // Phase 1: Layout, contrast, overflow, headings & diagnostic screenshots across all 4 viewport × theme combos
      const matrixResults = await mapConcurrent(
        combinations,
        concurrency,
        async ({ viewportName, viewport, theme }) => {
          const comboFailures = [];
          const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: theme });
          await blockExternalRequests(context, base);
          const page = await context.newPage();
          const errors = [];
          if (traceEnabled) await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
          attachErrorListeners(page, base, errors);

          try {
            await page.goto(base, { waitUntil: "domcontentloaded" });
            await page.evaluate((value) => localStorage.setItem("theme", value), theme);

            for (const [name, route] of routes) {
              const labelPrefix = `${viewportName}/${theme}/${name}`;
              const response = await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
              if (!response?.ok()) comboFailures.push(`${labelPrefix}: HTTP ${response?.status() ?? "none"}`);

              await page.evaluate(async (value) => {
                document.documentElement.dataset.theme = value;
                localStorage.setItem("theme", value);
                await document.fonts.ready;
              }, theme);

              const overflow = await measureHorizontalOverflow(page);
              if (overflow.content > overflow.viewport + 2) {
                comboFailures.push(`${labelPrefix}: horizontal overflow ${overflow.content}>${overflow.viewport}`);
              }

              const clippedHeadings = await page.evaluate(() =>
                [...document.querySelectorAll("h1, h2, h3")]
                  .filter((heading) => {
                    const box = heading.getBoundingClientRect();
                    const style = getComputedStyle(heading);
                    return (
                      box.width > 10 &&
                      box.height > 10 &&
                      style.visibility !== "hidden" &&
                      !heading.classList.contains("sr-only") &&
                      heading.scrollWidth > heading.clientWidth + 2
                    );
                  })
                  .map((heading) => heading.textContent?.trim().slice(0, 80)),
              );
              if (clippedHeadings.length) {
                comboFailures.push(`${labelPrefix}: clipped headings ${clippedHeadings.join(" | ")}`);
              }

              if (name === "home") await checkHomeContrast(page, labelPrefix, comboFailures);
              if (name === "friends" && (await page.locator("a.fc").count()) === 0) {
                comboFailures.push(`${labelPrefix}: no friend cards rendered`);
              }
              if (name === "article" && viewportName === "desktop" && theme === "light") {
                await checkLocalArticleImages(page, base, labelPrefix, comboFailures);
              }

              await page.screenshot({ path: path.join(output, `${name}-${theme}-${viewportName}.png`) });
            }

            if (errors.length) comboFailures.push(`${viewportName}/${theme}: browser errors: ${errors.join(" | ")}`);
          } finally {
            if (traceEnabled) {
              if (comboFailures.length) {
                await context.tracing.stop({ path: path.join(output, `trace-${viewportName}-${theme}.zip`) });
              } else {
                await context.tracing.stop();
              }
            }
            await context.close();
          }
          return comboFailures;
        },
      );

      for (const comboFailures of matrixResults) failures.push(...comboFailures);

      // Phase 2: Functional E2E flows (desktop + mobile + denied-storage resilience — no 4× duplication)
      const functionalTasks = [
        [
          "desktop/core-flows",
          async () => {
            const context = await browser.newContext({ viewport: VIEWPORTS[0][1], deviceScaleFactor: 1 });
            await blockExternalRequests(context, base);
            const page = await context.newPage();
            const errors = [];
            attachErrorListeners(page, base, errors);
            try {
              await checkDesktopFlows(page, { base, targets });
              if (errors.length) throw new Error(`browser errors: ${errors.join(" | ")}`);
            } catch (err) {
              await page.screenshot({ path: path.join(output, "failure-desktop-core-flows.png"), fullPage: true });
              throw err;
            } finally {
              await context.close();
            }
          },
        ],
        [
          "mobile/ux-and-markdown",
          async () => {
            const context = await browser.newContext({ viewport: VIEWPORTS[1][1], deviceScaleFactor: 1 });
            await blockExternalRequests(context, base);
            const page = await context.newPage();
            const errors = [];
            attachErrorListeners(page, base, errors);
            try {
              await checkMobileFlows(page, { base, targets });
              await checkMarkdownReading(page, { base, sampleArticle: targets.sampleArticle });
              if (errors.length) throw new Error(`browser errors: ${errors.join(" | ")}`);
            } catch (err) {
              await page.screenshot({ path: path.join(output, "failure-mobile-ux-and-markdown.png"), fullPage: true });
              throw err;
            } finally {
              await context.close();
            }
          },
        ],
        [
          "resilience/denied-storage",
          () => checkDeniedStorageResilience(browser, { base, sampleArticle: targets.sampleArticle }),
        ],
      ];

      const flowResults = await mapConcurrent(functionalTasks, Math.min(3, concurrency), async ([label, run]) => {
        try {
          await run();
          console.log(`[OK] browser flow: ${label}`);
          return { label, error: null };
        } catch (error) {
          return { label, error: error instanceof Error ? error.message : String(error) };
        }
      });

      for (const { label, error } of flowResults) {
        if (error) failures.push(`${label}: ${error}`);
        else passedFlows.push(label);
      }
    } finally {
      await browser.close();
    }
  });
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error));
}

const summary = `PASS: ${routes.length * VIEWPORTS.length * THEMES.length} route/theme/viewport checks (${routes.length} routes); ${passedFlows.length} functional flows; sample=${targets.sampleArticle}`;
await fsp.writeFile(
  path.join(output, "report.txt"),
  `${failures.length ? failures.join("\n") : summary}\n${passedFlows.map((flow) => `[OK] ${flow}`).join("\n")}\n`,
);
console.log(await fsp.readFile(path.join(output, "report.txt"), "utf8"));
process.exitCode = failures.length ? 1 : 0;
