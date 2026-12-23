# Blog Harness

## Entry points

Use Node from `.nvmrc` and `npm ci` against `package-lock.json`. `npm run harness:doctor` checks Node, local dependencies, Git state and preview port (default 4339; override with `HARNESS_PORT`).

- `npm run verify:quick`: ESLint (`lint`), Astro typecheck (`typecheck`), behavioral Node unit tests (`test:unit`), and repository-wide content validation (`content:check`).
- `npm run verify:full`: runs `verify:quick`, builds the site + Pagefind index (`build`), verifies built output contracts (`smoke:dist` → `scripts/site-smoke.mjs` + `npm run seo:audit`), and runs browser verification (`verify:visual` -> `scripts/visual-regression.mjs`).

- `npm run seo:audit` parses the built HTML without network requests. Optional: `npm run seo:audit -- --report .task-artifacts/seo.json` after creating the output directory. This checks the local sitemap, canonical identity, indexability, alternate languages, structured data, reachability and note migrations. It does not measure Google index coverage.
- `npm run seo:check` samples the live site separately. See [SEO workflow](SEO.md) for rollout and monitoring.

## CI pipeline (`.github/workflows/deploy.yml`)

- Runs one `build` job with `timeout-minutes: 15`: `npm ci` → `verify:quick` → single production `npm run build && npm run smoke:dist`.
- `scripts/should-run-visual.mjs` inspects changed files via the GitHub API (with fail-open defaults) on both `push` and `pull_request`. Pure Markdown content/media/docs/ledger edits skip browser checks; any `.mdx`, UI, route, script, config, or workflow change runs `npm run verify:visual` directly against the built production `dist/`.
- Browser checks prefer preinstalled system Chrome (macOS `/Applications/Google Chrome.app`, Linux `/usr/bin/google-chrome` on `ubuntu-latest`) and only fall back to `playwright install --with-deps --only-shell chromium` when missing.
- All browser test contexts block non-same-origin requests (`blockExternalRequests`), keeping tests offline-deterministic and preventing analytics/comments calls even on production builds.
- `baidu-push` (`baidu-notify.yml`) runs with zero `npm ci` (pure Node builtins) and shallow checkout (`fetch-depth: 20`); `indexnow-push` consumes the uploaded `dist` artifact. Neither runs inside `verify:*`.

## Verification layers

1. **Unit tests (`scripts/*.test.mjs`)**: pure logic, security boundaries, and stateful runtime utilities (`article-discovery`, `code-hardening`, `markdown-reading`, `reading-time`, `reading-motion`, `theme-presets`, `i18n`, `sitemap`, `seo-notification`, `download-published-seo`, `merge-baidu-ledger`, `star-map`, `friends-network`, `cli-ui`, `should-run-visual`). Avoid source-regex or hardcoded prose/count assertions.
2. **Content contract (`scripts/content-check.mjs`)**: `src/content.config.ts` is the runtime schema authority. `content-check.mjs` validates `blog`, `notes`, and `galleries` frontmatter, required fields, date syntax, slug uniqueness, bilingual `translationKey` uniqueness per locale, unfinished translation placeholders, and missing local image paths.
3. **Built output smoke (`scripts/site-smoke.mjs`)**: dynamically validates built routes (including `/en/` bilingual routes, `search.json` locale isolation, RSS, sitemaps, `robots.txt`, Pagefind index, configured brand assets, dynamic `FRIEND_GROUPS` count, galleries, CSP `_headers`, and all `formerBlogSlug` / legacy redirects) with zero hardcoded article slugs.
4. **Browser verification (`scripts/visual-regression.mjs` + `scripts/browser-flows.mjs` + `scripts/markdown-reading-browser.mjs`)**:
   - **Layout matrix** (4 concurrent `desktop/mobile` × `light/dark` contexts via `HARNESS_CONCURRENCY`, opt-in Playwright traces via `HARNESS_TRACE=1`): verifies HTTP 200, zero horizontal overflow, zero clipped visible headings, homepage text contrast (>= 4.5:1), local article image decoding, and zero same-origin JS errors across core routes including `/en/`.
   - **Functional flows** (run once where relevant instead of repeating 4×): desktop reader experience (date ordering, image lightbox, clipboard copy, TOC sync, series & route cleanup), search modal + Pagefind query/navigation, gallery lightbox keyboard navigation, bilingual `/en/` switching & search isolation, theme toggle (normal + reduced motion), mobile menu + mobile TOC, synthetic Markdown/KaTeX/table/footnote check at 390px and 320px, and denied-storage resilience.
   - Stale `.visual-artifacts/` are cleared before each run; failure screenshots and `report.txt` are uploaded by CI on failure.

## Task evidence

At start, record `git status --short` and the relevant baseline. At completion, report actual commands, exit codes, and failures (distinguishing pre-existing ones). Content edits protect claims, citations and images; code edits protect behavior, URLs and styling. Do not weaken checks to make a task pass. Commits, pushes and deployments are distinct actions and require explicit task direction.
