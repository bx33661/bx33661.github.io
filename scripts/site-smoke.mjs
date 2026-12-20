import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { SITE } from "../src/config.ts";
import { FRIEND_GROUPS } from "../src/config/friends.ts";
import { banner, c, formatDuration, section, statusLine, table } from "./lib/cli-ui.mjs";

const startedAt = performance.now();
const repoRoot = process.cwd();
const distDir = path.join(repoRoot, "dist");
const failures = [];
const fileCache = new Map();

if (!fs.existsSync(distDir)) {
  console.error(statusLine("error", "Missing build directory", "dist/ not found. Run npm run build first."));
  process.exit(1);
}

function requireBuiltFile(relativePath) {
  const normalized = relativePath.replace(/^\/+/, "");
  const fullPath = path.join(distDir, normalized);
  if (!fs.existsSync(fullPath)) failures.push(`missing built file: dist/${normalized}`);
  return fullPath;
}

function readDistText(relativePath) {
  const normalized = relativePath.replace(/^\/+/, "");
  if (fileCache.has(normalized)) return fileCache.get(normalized);
  const fullPath = requireBuiltFile(normalized);
  if (!fs.existsSync(fullPath)) {
    fileCache.set(normalized, null);
    return null;
  }
  const content = fs.readFileSync(fullPath, "utf8");
  fileCache.set(normalized, content);
  return content;
}

function listEntryDirs(relDir, { ignore = new Set() } = {}) {
  const fullDir = path.join(distDir, relDir);
  if (!fs.existsSync(fullDir)) return [];
  return fs
    .readdirSync(fullDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !/^\d+$/.test(entry.name) &&
        !ignore.has(entry.name) &&
        fs.existsSync(path.join(fullDir, entry.name, "index.html")),
    )
    .map((entry) => entry.name)
    .sort();
}

const bilingual = Boolean(SITE.i18n?.bilingual);
const secondaryPrefix = SITE.i18n?.defaultLocale === "en" ? "zh" : "en";

// 1. Core routes, SEO artifacts, feeds, headers & configured brand assets
const requiredFiles = [
  "index.html",
  "404.html",
  "offline/index.html",
  "about/index.html",
  "blog/index.html",
  "notes/index.html",
  "notes/list/index.html",
  "friends/index.html",
  "projects/index.html",
  "galleries/index.html",
  "archives/index.html",
  "search/index.html",
  "search.json",
  "pagefind/pagefind.js",
  "album/index.html",
  "tags/index.html",
  "blog/tags/index.html",
  "rss.xml",
  "sitemap.xml",
  "sitemap-index.xml",
  "image-sitemap.xml",
  "robots.txt",
  "site.webmanifest",
  "_headers",
  "_redirects",
  "og.png",
  SITE.brandLogo,
  SITE.faviconSvg,
  SITE.faviconPng,
  SITE.appleTouchIcon,
  SITE.ogImage,
];

if (bilingual) {
  requiredFiles.push(
    `${secondaryPrefix}/index.html`,
    `${secondaryPrefix}/blog/index.html`,
    `${secondaryPrefix}/notes/index.html`,
    `${secondaryPrefix}/notes/list/index.html`,
    `${secondaryPrefix}/archives/index.html`,
    `${secondaryPrefix}/search/index.html`,
    `${secondaryPrefix}/search.json`,
    `${secondaryPrefix}/rss.xml`,
  );
}

for (const file of requiredFiles.filter(Boolean)) {
  requireBuiltFile(file);
}

// 2. Homepage core assets & primary entry links
const home = readDistText("index.html");
if (home !== null) {
  if (!home.includes("--font-sans-native:") || !home.includes("--font-mono-native:")) {
    failures.push("homepage missing locally served Astro Fonts API families");
  }
  if (!/rel="preload" href="\/_astro\/fonts\/[^"]+\.woff2" as="font"/.test(home)) {
    failures.push("homepage missing local first-screen font preload");
  }
  for (const href of ["/blog/", "/notes/"]) {
    if (!home.includes(`href="${href}"`)) {
      failures.push(`homepage missing primary navigation entry: ${href}`);
    }
  }
}

// 3. Built articles & notes contract (discovered dynamically, skipping redirect stubs)
const zhBlogDirs = listEntryDirs("blog", { ignore: new Set(["tags"]) });
const realZhPost = zhBlogDirs.find((slug) => {
  const html = readDistText(`blog/${slug}/index.html`);
  return html !== null && !/http-equiv=["']refresh["']/i.test(html);
});
if (!realZhPost) {
  failures.push("no built article pages found under dist/blog/*/index.html");
} else {
  const sampleHtml = readDistText(`blog/${realZhPost}/index.html`);
  if (sampleHtml !== null) {
    if (!/<meta\b[^>]*name="description"\s+content="[^"]+"/i.test(sampleHtml)) {
      failures.push(`built post missing meta description: blog/${realZhPost}`);
    }
    if (!/<meta\b[^>]*property="og:description"\s+content="[^"]+"/i.test(sampleHtml)) {
      failures.push(`built post missing og:description: blog/${realZhPost}`);
    }
    if (!sampleHtml.includes('"@type":"BlogPosting"')) {
      failures.push(`built post missing BlogPosting JSON-LD: blog/${realZhPost}`);
    }
    if (!sampleHtml.includes("data-pagefind-body")) {
      failures.push(`built post missing data-pagefind-body: blog/${realZhPost}`);
    }
  }
}

const zhNotes = listEntryDirs("notes", { ignore: new Set(["list"]) });
if (zhNotes.length === 0) {
  failures.push("no built note pages found under dist/notes/*/index.html");
} else {
  const sampleNote = readDistText(`notes/${zhNotes[0]}/index.html`);
  if (sampleNote !== null && !sampleNote.includes("data-note-summary")) {
    failures.push(`built note missing visible summary (data-note-summary): notes/${zhNotes[0]}`);
  }
}

// 4. Bilingual output & search index isolation
if (bilingual) {
  const enBlogDirs = listEntryDirs(`${secondaryPrefix}/blog`);
  const realEnPost = enBlogDirs.find((slug) => {
    const html = readDistText(`${secondaryPrefix}/blog/${slug}/index.html`);
    return html !== null && !/http-equiv=["']refresh["']/i.test(html);
  });
  if (realEnPost) {
    const sampleEn = readDistText(`${secondaryPrefix}/blog/${realEnPost}/index.html`);
    if (sampleEn !== null) {
      if (!/<html\b[^>]*lang="en"/i.test(sampleEn)) {
        failures.push(`English post missing lang="en": ${secondaryPrefix}/blog/${realEnPost}`);
      }
      if (/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(sampleEn)) {
        failures.push(`published English post marked noindex: ${secondaryPrefix}/blog/${realEnPost}`);
      }
    }
  }

  for (const [label, relPath, expectPrefix] of [
    ["default search.json", "search.json", false],
    [`${secondaryPrefix}/search.json`, `${secondaryPrefix}/search.json`, true],
  ]) {
    const raw = readDistText(relPath);
    if (raw !== null) {
      try {
        const items = JSON.parse(raw);
        if (!Array.isArray(items) || items.length === 0) {
          failures.push(`${label} is empty or not an array`);
        } else {
          const prefix = `/${secondaryPrefix}/`;
          const bad = items.find((item) =>
            expectPrefix ? !String(item.href || "").startsWith(prefix) : String(item.href || "").startsWith(prefix),
          );
          if (bad) failures.push(`${label} leaked cross-locale entry: ${bad.href}`);
        }
      } catch (err) {
        failures.push(`${label} is invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  const enRss = readDistText(`${secondaryPrefix}/rss.xml`);
  if (enRss !== null) {
    if (!/<language>en<\/language>/.test(enRss))
      failures.push(`${secondaryPrefix}/rss.xml missing <language>en</language>`);
    if (enRss.includes(`/${secondaryPrefix}/notes/`)) failures.push(`${secondaryPrefix}/rss.xml leaked notes entries`);
  }
}

const rss = readDistText("rss.xml");
if (rss !== null && !rss.includes("<item>")) {
  failures.push("rss.xml has no <item> entries");
}

// 5. Friends count matches FRIEND_GROUPS dynamically
const friends = readDistText("friends/index.html");
if (friends !== null) {
  const expectedFriends = FRIEND_GROUPS.reduce((sum, group) => sum + group.items.length, 0);
  const friendLinks = friends.match(/class="fc(?:\s|")/g) ?? [];
  if (friendLinks.length !== expectedFriends) {
    failures.push(`friends page rendered ${friendLinks.length} links, expected ${expectedFriends} from FRIEND_GROUPS`);
  }
}

// 6. Galleries detail pages & optimized images
const galleriesIndex = readDistText("galleries/index.html");
if (galleriesIndex !== null && !/href="\/galleries\/[^"/]+\//.test(galleriesIndex)) {
  failures.push("galleries index does not contain any gallery detail links");
}
const galleryDirs = listEntryDirs("galleries");
if (galleryDirs.length === 0) {
  failures.push("no gallery detail pages generated under dist/galleries");
} else {
  const sampleGallery = readDistText(`galleries/${galleryDirs[0]}/index.html`);
  if (sampleGallery !== null) {
    if (!sampleGallery.includes("data-lightbox-trigger")) {
      failures.push(`gallery detail page missing lightbox triggers: galleries/${galleryDirs[0]}`);
    }
    if (!sampleGallery.includes("/_astro/")) {
      failures.push(`gallery detail page does not reference optimized Astro images: galleries/${galleryDirs[0]}`);
    }
  }
}

// 7. URL compatibility & legacy redirects
const notesDir = path.join(repoRoot, "src/data/notes");
if (fs.existsSync(notesDir)) {
  for (const name of fs.readdirSync(notesDir)) {
    if (!/\.mdx?$/.test(name)) continue;
    const source = fs.readFileSync(path.join(notesDir, name), "utf8");
    const oldSlug = source.match(/^formerBlogSlug:\s*["']?([^\s"']+)["']?/m)?.[1];
    if (!oldSlug) continue;
    const newSlug = source.match(/^slug:\s*["']?([^\s"']+)["']?/m)?.[1];
    if (!newSlug) {
      failures.push(`moved note missing slug: ${name}`);
      continue;
    }
    const isEn = /^lang:\s*["']?en["']?/m.test(source);
    const localePrefix = isEn ? `${secondaryPrefix}/` : "";
    const noteTarget = `/${localePrefix}notes/${newSlug}/`;
    requireBuiltFile(`${localePrefix}notes/${newSlug}/index.html`);
    const redirectHtml = readDistText(`${localePrefix}blog/${oldSlug}/index.html`);
    if (
      redirectHtml !== null &&
      (!/http-equiv=["']refresh["']/i.test(redirectHtml) || !redirectHtml.includes(noteTarget))
    ) {
      failures.push(`moved blog URL does not redirect to note: ${localePrefix}blog/${oldSlug}`);
    }
  }
}

const albumIndex = readDistText("album/index.html");
if (albumIndex !== null && !/\/galleries\/?/.test(albumIndex)) {
  failures.push("album index does not redirect to /galleries");
}
for (const tagRedirect of ["tags/index.html", "blog/tags/index.html"]) {
  const html = readDistText(tagRedirect);
  if (html !== null && !html.includes("/blog/#topics")) {
    failures.push(`${tagRedirect} does not redirect to /blog/#topics`);
  }
}
const legacyTagDirs = listEntryDirs("tags");
if (legacyTagDirs.length === 0) {
  failures.push("no legacy tag redirect pages under dist/tags");
} else {
  const sampleTag = readDistText(`tags/${legacyTagDirs[0]}/index.html`);
  if (sampleTag !== null && (!/http-equiv=["']refresh["']/i.test(sampleTag) || !sampleTag.includes("/blog/tags/"))) {
    failures.push(`legacy tag redirect missing refresh to /blog/tags: tags/${legacyTagDirs[0]}`);
  }
}

const projectsDist = path.join(distDir, "projects");
if (fs.existsSync(projectsDist)) {
  const extra = fs.readdirSync(projectsDist).filter((name) => name !== "index.html");
  if (extra.length) {
    failures.push(`unexpected sub-routes under dist/projects: ${extra.join(", ")}`);
  }
}

// 8. Sitemap, robots, noindex & CSP headers
const sitemap = readDistText("sitemap.xml");
if (sitemap !== null) {
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (locs.length === 0) failures.push("sitemap.xml contains no <loc> entries");
  if (locs.some((url) => /\/(about|search|offline)\/$/.test(url))) {
    failures.push("sitemap.xml includes noncanonical/excluded URL (/about/, /search/, or /offline/)");
  }
  if (locs.some((url) => /\/projects\/[^/]+\/?$/.test(url))) {
    failures.push("sitemap.xml includes retired /projects/<slug>/ route");
  }
  if (bilingual && !locs.some((url) => url.endsWith(`/${secondaryPrefix}/`))) {
    failures.push(`sitemap.xml missing /${secondaryPrefix}/ locale entry`);
  }
}

const robots = readDistText("robots.txt");
if (robots !== null) {
  if (/Disallow:\s*\/search\/?/i.test(robots))
    failures.push("robots.txt blocks /search/ (should rely on meta noindex)");
  if (!/Disallow:\s*\/offline\/?/i.test(robots)) failures.push("robots.txt missing Disallow: /offline/");
  if (!/^Sitemap:/m.test(robots)) failures.push("robots.txt missing Sitemap directive");
}

for (const searchPath of ["search/index.html", ...(bilingual ? [`${secondaryPrefix}/search/index.html`] : [])]) {
  const searchHtml = readDistText(searchPath);
  if (searchHtml !== null && !/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(searchHtml)) {
    failures.push(`${searchPath} missing meta robots noindex`);
  }
}

const headers = readDistText("_headers");
if (headers !== null && (!/giscus\.app/.test(headers) || !/frame-src/.test(headers))) {
  failures.push("dist/_headers CSP missing giscus.app / frame-src allowlist");
}

// 9. Exact case-sensitive /_astro/ asset check (prevents macOS APFS case-collision 404s)
const astroAssetsDir = path.join(distDir, "_astro");
if (fs.existsSync(astroAssetsDir)) {
  const actualAstroAssets = new Set(fs.readdirSync(astroAssetsDir));
  const walkHtml = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name !== "_astro" && ent.name !== "pagefind") walkHtml(full);
      } else if (ent.name.endsWith(".html")) {
        const html = fs.readFileSync(full, "utf8");
        const refs = new Set([...html.matchAll(/\/_astro\/([^"'\s)]+\.(?:css|m?js))/g)].map((m) => m[1]));
        for (const assetName of refs) {
          if (!actualAstroAssets.has(assetName)) {
            failures.push(`case-sensitive missing asset in ${path.relative(distDir, full)}: /_astro/${assetName}`);
          }
        }
      }
    }
  };
  walkHtml(distDir);
}

const elapsed = formatDuration(performance.now() - startedAt);
console.log(banner("Dist Smoke Check", "Verifying built routes, redirects, i18n, SEO, Pagefind & headers"));
console.log(section("Summary"));
console.log(
  table([
    [c.cyan("Blog / Notes"), `${zhBlogDirs.length} blog dirs · ${zhNotes.length} notes`],
    [c.cyan("Files Checked"), String(fileCache.size)],
    [c.cyan("Failures"), failures.length === 0 ? c.green("0") : c.red(String(failures.length))],
    [c.cyan("Elapsed"), elapsed],
  ]),
);

if (failures.length > 0) {
  console.log(section("Failures"));
  for (const failure of failures) console.error(statusLine("error", "Fail", failure));
  console.log("");
  process.exit(1);
}
console.log(statusLine("ok", "Dist smoke checks passed", elapsed));
