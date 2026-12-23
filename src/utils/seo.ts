import { SITE, type SiteLocale } from "../config.ts";
import { localizedPath, stripLocalePrefix } from "../i18n/index.ts";
import { withBase } from "./url.ts";

export type ArticleIdentity = { headline: string; section: string; sectionHref: string };
type PageMetadata = {
  title: string;
  description: string;
  locale: SiteLocale;
  canonicalURL: string;
  image: string;
  author: string;
  profile?: string;
  article?: ArticleIdentity;
  published?: Date;
  modified?: Date | null;
  schemaType?: "CollectionPage";
};

const collections = new Set(["/blog", "/notes", "/notes/list", "/interactive", "/archives", "/galleries", "/projects"]);
const context = "https://schema.org";

export function structuredPage(input: PageMetadata) {
  const { canonicalURL, locale, article, description, title, image, published, modified } = input;
  const url = new URL(canonicalURL);
  const root = new URL(withBase("/"), url).href;
  const common = { "@context": context, url: url.href, inLanguage: locale, description };

  // One site identity, not a different WebSite definition on every archive page.
  if (url.href === root) {
    return { page: { ...common, "@type": "WebSite", "@id": root + "#website", name: SITE.title } };
  }
  const isPartOf = { "@id": root + "#website" };
  if (!article) {
    const collection = collections.has(stripLocalePrefix(url.pathname));
    const type = input.schemaType ?? (collection ? "CollectionPage" : "WebPage");
    return {
      page: { ...common, "@type": type, name: title, isPartOf, image, datePublished: published?.toISOString() },
    };
  }

  const trail = [
    [locale === "en" ? "Home" : "首页", localizedPath("/", locale)],
    [article.section, article.sectionHref],
    [article.headline, url.href],
  ];
  return {
    page: {
      ...common,
      "@type": "BlogPosting",
      "@id": url.href + "#article",
      mainEntityOfPage: url.href,
      isPartOf,
      headline: article.headline,
      articleSection: article.section,
      image,
      datePublished: published?.toISOString(),
      dateModified: modified?.toISOString(),
      author: [
        {
          "@type": "Person",
          name: input.author,
          ...(input.profile && input.author === SITE.author && { url: input.profile }),
        },
      ],
    },
    breadcrumbs: {
      "@context": context,
      "@type": "BreadcrumbList",
      itemListElement: trail.map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: new URL(item, url).href,
      })),
    },
  };
}
