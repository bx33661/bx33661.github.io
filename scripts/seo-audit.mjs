import fs from "node:fs";
import path from "node:path";
import { SITE } from "../src/config.ts";
import { localizedPath } from "../src/i18n/index.ts";
import { withBase } from "../src/utils/url.ts";
import { walkMarkdownFiles, parseFrontmatter } from "./lib/content-utils.mjs";
import { audit, readPage } from "./lib/seo-audit.mjs";

const origin = new URL(process.env.SITE || SITE.website).origin;
const home = new URL(withBase("/"), origin).href;
const xml = fs.readFileSync("dist/sitemap.xml", "utf8");
const urls = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => new URL(m[1].replaceAll("&amp;", "&")).href);
const pages = new Map();
for (const file of fs.readdirSync("dist", { recursive: true })) {
  if (path.basename(file) !== "index.html") continue;
  const dir = path.dirname(file).split(path.sep).join("/");
  const href = new URL(dir === "." ? "./" : dir + "/", home).href;
  pages.set(href, readPage(fs.readFileSync(path.join("dist", file), "utf8"), href));
}
// Use the note manifest rather than trusting the destination of the redirect being tested.
const moves = new Map();
for (const file of walkMarkdownFiles("src/data/notes")) {
  const data = parseFrontmatter(fs.readFileSync(file, "utf8"))?.data;
  if (!data?.formerBlogSlug || data.draft) continue;
  const route = (path) => new URL(localizedPath(path, data.lang), origin).href;
  const from = route("/blog/" + data.formerBlogSlug + "/");
  if (moves.has(from)) throw Error("Duplicate migration: " + from);
  moves.set(from, route("/notes/" + data.slug + "/"));
}
const result = audit({ home, urls, pages, moves });
const output = process.argv.indexOf("--report");
if (output !== -1) fs.writeFileSync(process.argv[output + 1], JSON.stringify(result, null, 2) + "\n");
const linked = result.rows.filter((x) => x.depth !== null);
console.log(
  `[seo] ${urls.length} sitemap URLs; ${linked.length} reachable via HTML links; ${moves.size} migrations; ${result.rows.filter((x) => x.type === "BlogPosting").length} articles/notes`,
);
for (const msg of result.warnings) console.warn("[WARN]", msg);
for (const msg of result.errors) console.error("[FAIL]", msg);
console.log(`[seo] ${result.errors.length} errors; ${result.warnings.length} warnings`);
if (result.errors.length) process.exitCode = 1;
