import assert from "node:assert/strict";
import { test } from "node:test";
import { structuredPage } from "../src/utils/seo.ts";
import { localizedPath, defaultDescriptionForLocale } from "../src/i18n/index.ts";
import { readPage, audit } from "./lib/seo-audit.mjs";
import { readingPriority } from "../src/components/essays/routes.ts";

const site = "https://example.com";
const home = site + localizedPath("/");
const section = site + localizedPath("/notes/");
const post = section + "example/";
const old = site + localizedPath("/blog/example/");

function fixture() {
  const pages = new Map();
  for (const url of [home, section, post]) {
    const meta = structuredPage({
      title: "Search title | Site",
      locale: "zh-CN",
      description: url,
      author: "Test author",
      profile: "https://other.example/",
      canonicalURL: url,
      image: site + "/cover.png",
      ...(url === post && {
        published: new Date("2025-05-03"),
        article: { headline: "Editorial heading", section: "Notes", sectionHref: section },
      }),
    });
    const links =
      url === home ? '<a href="' + section + '">list</a>' : url === section ? '<a href="example/#test">note</a>' : "";
    const json = Object.values(meta)
      .map((x) => '<script type="application/ld+json">' + JSON.stringify(x) + "</script>")
      .join("");
    pages.set(
      url,
      readPage(
        `<html lang="zh-CN"><head><title>${url}</title><meta name="description" content="${url}"><link href="${url}" rel="canonical">${json}</head><body><h1>Editorial heading</h1>${links}</body></html>`,
        url,
      ),
    );
  }
  pages.set(
    old,
    readPage(
      `<meta name="robots" content="noindex, follow"><link rel="canonical" href="${post}"><meta http-equiv="refresh" content="0;url=${post}"><a href="${post}">new</a>`,
      old,
    ),
  );
  return { home, pages, urls: [home, section, post], moves: new Map([[old, post]]) };
}
test("seo: one site identity, article uses H1, not browser title or a different author's URL", () => {
  const data = fixture();
  const result = audit(data);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(
    result.rows.map((r) => [r.type, r.depth]),
    [
      ["WebSite", 0],
      ["CollectionPage", 1],
      ["BlogPosting", 2],
    ],
  );
  const [doc, crumbs] = data.pages.get(post).schema;
  assert.equal(doc.headline, "Editorial heading");
  assert.equal(doc.author[0].url, undefined);
  assert.deepEqual(
    crumbs.itemListElement.map((x) => x.item),
    data.urls,
  );
  assert.notEqual(defaultDescriptionForLocale("zh-CN"), defaultDescriptionForLocale("en"));
});
test("seo: detect noindex, missing and duplicate canonical, duplicate sitemap entry", () => {
  const data = fixture();
  data.pages.get(post).canonical.push(post);
  data.pages.get(section).noindex = true;
  data.pages.get(home).canonical = [];
  data.urls.push(post);
  const errors = audit(data).errors;
  assert.equal(errors.filter((msg) => msg.includes("canonical")).length, 2);
  assert.ok(errors.some((msg) => msg.includes("Excluded")));
  assert.ok(errors.some((msg) => msg.includes("Duplicate sitemap")));
});
test("seo: a delayed refresh or wrong target fails even if canonical matches", () => {
  const data = fixture();
  const wrong = readPage('<meta http-equiv="refresh" content="5;url=/wrong/">', old);
  data.pages.get(old).refresh = wrong.refresh;
  assert.match(audit(data).errors[0], /Broken migration/);
});
test("seo: reciprocal translations and orphan detection use real HTML links", () => {
  const data = fixture();
  data.pages.get(home).alternates.push(["en", post]);
  data.pages.get(section).links.clear();
  const result = audit(data);
  assert.match(result.errors[0], /hreflang/);
  assert.match(result.warnings[0], /Not linked/);
  const parsed = readPage('<script>{"example":"<a href=/test/>"}</script><a href="/other/" rel="nofollow">X</a>', home);
  assert.equal(parsed.links.size, 0);
});
test("seo: English article trail stays in its own locale and uses the editorial destination", () => {
  const page = structuredPage({
    locale: "en",
    title: "A",
    description: "B",
    image: "",
    author: "C",
    canonicalURL: site + localizedPath("/blog/demo/", "en"),
    article: { section: "Interactive Essays", sectionHref: localizedPath("/interactive/", "en"), headline: "Demo" },
  });
  assert.equal(page.breadcrumbs.itemListElement[0].item, site + localizedPath("/", "en"));
  assert.equal(page.breadcrumbs.itemListElement[1].item, site + localizedPath("/interactive/", "en"));
});
test("seo: unique slugs, not shared cover art, guide related reading", () => {
  assert.ok(readingPriority("visual-cnn", "visual-resnet") > readingPriority("visual-cnn", "visual-gmm-em"));
  assert.equal(readingPriority("auto", "auto"), 0);
});
