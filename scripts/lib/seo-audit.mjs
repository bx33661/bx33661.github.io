import { parse } from "parse5";

// Parse static HTML, not text embedded in MDX source, JSON, or client-only islands.
export function readPage(html, url) {
  const page = {
    url,
    lang: "",
    titles: [],
    descriptions: [],
    canonical: [],
    directives: [],
    alternates: [],
    headings: [],
    links: new Set(),
    schema: [],
    refresh: null,
  };
  const text = (node) => node.value ?? (node.childNodes ?? []).map(text).join("");
  const absolute = (href) => {
    try {
      return href ? new URL(href, url).href : "";
    } catch {
      return "";
    }
  };
  function visit(node, head = false) {
    const tag = node.tagName;
    const attr = Object.fromEntries((node.attrs ?? []).map((a) => [a.name, a.value]));
    if (tag === "html") page.lang = attr.lang;
    if (head) {
      if (tag === "title") page.titles.push(text(node).trim());
      if (tag === "meta") {
        const name = attr.name?.toLowerCase(),
          content = attr.content?.trim() ?? "";
        if (name === "description") page.descriptions.push(content);
        if (name === "robots" || name === "googlebot") page.directives.push(...content.toLowerCase().split(/[\s,]+/));
        if (attr["http-equiv"]?.toLowerCase() === "refresh")
          page.refresh = absolute(content.match(/^0\s*;\s*url\s*=\s*(.*)$/i)?.[1]);
      }
      if (tag === "link") {
        const rel = attr.rel?.toLowerCase().split(/\s+/) ?? [];
        if (rel.includes("canonical")) page.canonical.push(absolute(attr.href));
        if (rel.includes("alternate") && attr.hreflang) page.alternates.push([attr.hreflang, absolute(attr.href)]);
      }
      if (tag === "script" && attr.type === "application/ld+json") {
        try {
          page.schema.push(JSON.parse(text(node)));
        } catch {
          throw Error("Invalid JSON-LD: " + url);
        }
      }
    }
    if (tag === "h1") page.headings.push(text(node).trim());
    if (tag === "a" && attr.href && !/\bnofollow\b/i.test(attr.rel ?? "")) {
      const link = absolute(attr.href).split(/[?#]/)[0];
      if (link && link !== url) page.links.add(link);
    }
    for (const child of node.childNodes ?? []) visit(child, head || tag === "head");
  }
  visit(parse(html));
  page.noindex = page.directives.some((d) => d === "noindex" || d === "none");
  return page;
}

export function audit({ home, urls, pages, moves }) {
  const errors = [],
    warnings = [],
    listed = new Set(urls),
    metadata = new Map(),
    rows = [];
  const origin = new URL(home).origin;
  if (!listed.has(home)) errors.push("Home missing from sitemap");
  if (listed.size !== urls.length) errors.push("Duplicate sitemap URLs");
  for (const [from, to] of moves) {
    const page = pages.get(from);
    if (
      !page?.noindex ||
      page.refresh !== to ||
      page.canonical.length !== 1 ||
      page.canonical[0] !== to ||
      !page.links.has(to) ||
      listed.has(from) ||
      !listed.has(to)
    )
      errors.push("Broken migration: " + from + " -> " + to);
  }
  const distance = new Map([[home, 0]]);
  for (const [url, n] of distance) {
    for (const href of pages.get(url)?.links ?? []) {
      if (listed.has(href) && !distance.has(href)) distance.set(href, n + 1);
      if (moves.has(href)) warnings.push("Stale internal link: " + url + " -> " + href);
    }
  }
  for (const [url, p] of pages) {
    if (!listed.has(url) && !p.noindex && p.canonical.includes(url))
      warnings.push("Self-canonical page outside sitemap: " + url);
  }
  for (const url of listed) {
    const page = pages.get(url);
    const fail = (msg) => errors.push(msg + ": " + url);
    if (!page) {
      fail("Missing HTML");
      continue;
    }
    const parsed = new URL(url);
    if (parsed.origin !== origin || parsed.search || parsed.hash) fail("Unexpected sitemap URL");
    if (page.noindex || page.refresh !== null) fail("Excluded or redirect in sitemap");
    if (page.canonical.length !== 1 || page.canonical[0] !== url) fail("Missing or mismatched canonical");
    if (!page.lang) fail("Missing language");
    if (!distance.has(url)) warnings.push("Not linked from home via sitemap pages: " + url);
    for (const [label, values] of [
      ["title", page.titles],
      ["description", page.descriptions],
      ["h1", page.headings],
    ]) {
      if (values.length !== 1 || !values[0]) fail("Expected one nonempty " + label);
      if (label === "h1") continue;
      const key = [label, page.lang, values[0]].join(":");
      if (metadata.has(key)) warnings.push("Duplicate " + label + ": " + metadata.get(key) + " and " + url);
      else metadata.set(key, url);
    }
    for (const [lang, href] of page.alternates) {
      const other = pages.get(href);
      if (!listed.has(href) || other?.lang !== lang || !other.alternates.some(([l, u]) => l === page.lang && u === url))
        fail("Invalid or nonreciprocal hreflang " + lang + " -> " + href);
    }
    const isArticle = /\/(blog|notes)\/[^/]+\/$/.test(parsed.pathname) && !parsed.pathname.endsWith("/notes/list/");
    const doc = page.schema.find((x) => x?.url === url);
    if (!doc) fail("Missing page JSON-LD");
    if (isArticle) {
      if (doc?.["@type"] !== "BlogPosting" || doc.mainEntityOfPage !== url || !doc.headline || !doc.datePublished)
        fail("Missing article identity");
      const trail = page.schema.find((x) => x?.["@type"] === "BreadcrumbList")?.itemListElement;
      if (
        !Array.isArray(trail) ||
        trail.length !== 3 ||
        trail.at(-1)?.item !== url ||
        trail.some((x, i) => x.position !== i + 1 || !x.name || !listed.has(x.item))
      )
        fail("Invalid breadcrumb trail");
    }
    rows.push({
      url,
      lang: page.lang,
      title: page.titles[0],
      description: page.descriptions[0],
      type: doc?.["@type"],
      depth: distance.get(url) ?? null,
    });
  }
  return { errors, warnings, rows, migrations: Array.from(moves, ([from, to]) => ({ from, to })) };
}
