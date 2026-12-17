import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeXml, getSitemapLastmod } from "../src/utils/sitemap.ts";

test("sitemap lastmod respects editorial updates without build-time churn", () => {
  const published = new Date("2025-01-01T00:00:00Z");
  const updated = new Date("2026-10-07T00:00:00Z");
  assert.equal(getSitemapLastmod(published, updated), updated.toISOString());
  for (const date of [undefined, null, published, new Date("2024-01-01")])
    assert.equal(getSitemapLastmod(published, date), published.toISOString());
});

test("sitemap XML escapes URL and text delimiters", () => {
  assert.equal(escapeXml(`https://example.com/?a=1&b=<"'>`), "https://example.com/?a=1&amp;b=&lt;&quot;&apos;&gt;");
});
