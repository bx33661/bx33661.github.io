import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { banner, c, panel, statusLine, table } from "./lib/cli-ui.mjs";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_TEMPLATES = new Set(["lab", "scrolly", "matrix"]);

function escapeDoubleQuotes(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function toTitleCase(slug) {
  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function resolveDate(inputDate) {
  if (!inputDate) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(inputDate);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== inputDate) {
    throw new Error(`Invalid date "${inputDate}". Expected YYYY-MM-DD.`);
  }
  return parsed.toISOString().slice(0, 10);
}

export function parseArgs(argv) {
  const args = {
    slug: "",
    title: "",
    subtitle: "",
    category: "machine-learning",
    accent: "#2a6f97",
    template: "lab",
    date: "",
    outDir: "",
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const part = argv[i];
    if (part === "--dry-run") {
      args.dryRun = true;
      continue;
    }
    if (part === "--help" || part === "-h") {
      args.help = true;
      continue;
    }
    if (!part.startsWith("--")) {
      if (!args.slug) args.slug = part;
      continue;
    }
    const eqIndex = part.indexOf("=");
    const rawKey = eqIndex === -1 ? part.slice(2) : part.slice(2, eqIndex);
    const val = eqIndex === -1 ? (argv[i + 1] ?? "") : part.slice(eqIndex + 1);
    if (!val || val.startsWith("--")) throw new Error("Expected a value for --" + rawKey);
    if (eqIndex === -1) i += 1;

    switch (rawKey) {
      case "slug":
        args.slug = val;
        break;
      case "title":
        args.title = val;
        break;
      case "subtitle":
        args.subtitle = val;
        break;
      case "category":
        args.category = val || args.category;
        break;
      case "accent":
        args.accent = val || args.accent;
        break;
      case "template":
        args.template = val || args.template;
        break;
      case "date":
        args.date = val;
        break;
      case "out-dir":
        args.outDir = val;
        break;
      default:
        throw new Error("Unknown option: --" + rawKey);
    }
  }

  return args;
}

export function planInteractiveScaffold(rawOptions) {
  const slug = String(rawOptions.slug || "")
    .trim()
    .toLowerCase();
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid slug "${rawOptions.slug}". Use lowercase kebab-case (e.g. "bayes-theorem").`);
  }

  const title = String(rawOptions.title || "").trim() || toTitleCase(slug);
  const subtitle = String(rawOptions.subtitle || "").trim() || toTitleCase(slug);
  const category = String(rawOptions.category || "machine-learning").trim() || "machine-learning";
  const accent = String(rawOptions.accent || "#2a6f97").trim() || "#2a6f97";
  const template = String(rawOptions.template || "lab")
    .trim()
    .toLowerCase();
  if (!VALID_TEMPLATES.has(template)) {
    throw new Error(`Invalid template "${rawOptions.template}". Expected one of: lab, scrolly, matrix.`);
  }
  const date = resolveDate(rawOptions.date);
  const labAnchor = `${slug}-lab`;
  const essayDir = `src/interactive/essays/${slug}`;
  const mdxPath = `src/content/blog/visual-${slug}.mdx`;

  if (slug === "auto") throw new Error("Reserved slug: auto");
  if (!/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(accent)) throw new Error("Expected a hex accent color");
  if ([title, subtitle, category].some((str) => /[\r\n]/.test(str))) throw new Error("Expected single-line metadata");
  const read = (name) =>
    fs
      .readFileSync(new URL(`./interactive-templates/${template}/${name}`, import.meta.url), "utf8")
      .replaceAll("__SLUG__", slug)
      .replaceAll("__TITLE__", () => escapeDoubleQuotes(title));
  const modelSource = read("model.ts");
  const selectedLabSource = read("Lab.tsx");
  const testSource = read("model.test.mjs").replace('from "./model.ts"', `from "../${essayDir}/model.ts"`);
  const intro = {
    lab: "把截距提高 1 个单位，横坐标不变时，探测点会向上移动多少？先猜，再拖动滑块验证。",
    scrolly: "学习率不变，为什么梯度下降会越走越慢？沿着抛物线走三步，比较每一步的坐标和损失。",
    matrix: "选中第三行，再开关因果遮罩。第四列被屏蔽后，其余三列的权重比例变了吗？",
  }[template];

  const manifestSource = `import type { EssayManifest } from "@/interactive/catalog/registry";

export const manifest: EssayManifest = {
  id: "${slug}",
  labAnchor: "${labAnchor}",
};

export default manifest;
`;

  const cssSource = `.essay-${slug} {
  --ik-accent: ${accent};
}

:root[data-theme="dark"] .essay-${slug} {
  --ik-accent: color-mix(in srgb, ${accent} 55%, white);
}
`;

  const mdxSource = `---
interactive:
  category: "${escapeDoubleQuotes(category)}"
  cover: auto
  lab: "${labAnchor}"
  subtitle: "${escapeDoubleQuotes(subtitle)}"
  label: "${escapeDoubleQuotes(title)}"
  caption: "用可交互实验探索 ${escapeDoubleQuotes(title)}。"
title: "${escapeDoubleQuotes(title)}"
description: "通过交互实验理解${escapeDoubleQuotes(title)}：${intro}"
date: ${date}
slug: visual-${slug}
tags:
  - "交互视界"
authors:
  - "bx"
draft: true
evergreen: true
---

import Lab from "@/interactive/essays/${slug}/Lab";

${intro}

## 01　动手实验

<Lab client:visible />
`;

  return {
    slug,
    title,
    subtitle,
    category,
    accent,
    template,
    date,
    labAnchor,
    files: [
      { relPath: `${essayDir}/model.ts`, content: modelSource },
      { relPath: `${essayDir}/manifest.ts`, content: manifestSource },
      { relPath: `${essayDir}/${slug}.css`, content: cssSource },
      { relPath: `${essayDir}/Lab.tsx`, content: selectedLabSource },
      { relPath: `scripts/${slug}.test.mjs`, content: testSource },
      { relPath: mdxPath, content: mdxSource },
    ],
  };
}

export function writeInteractiveScaffold(plan, rootDir = process.cwd()) {
  const conflicts = plan.files
    .map((file) => path.resolve(rootDir, file.relPath))
    .filter((absPath) => fs.existsSync(absPath));

  if (conflicts.length > 0) {
    const relConflicts = conflicts.map((p) => path.relative(rootDir, p)).join(", ");
    throw new Error(`Refusing to overwrite existing file(s): ${relConflicts}`);
  }

  for (const file of plan.files) {
    const absPath = path.resolve(rootDir, file.relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, file.content, { encoding: "utf8", flag: "wx" });
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.slug) {
    console.log(banner("Interactive Essay Scaffold", "Generate a @kit-powered interactive essay slice"));
    console.log(
      panel("Usage", [
        'npm run interactive:new -- --slug <kebab-case> --title "<标题>" [options]',
        "",
        "Options:",
        "  --slug       Required lowercase kebab-case identifier (e.g. bayes-theorem)",
        "  --title      Article title (defaults to Title Case from slug)",
        "  --subtitle   English subtitle for the catalog card",
        "  --category   Interactive category (default: machine-learning)",
        "  --accent     CSS accent color (default: #2a6f97)",
        "  --template   Scaffold template: lab | scrolly | matrix (default: lab)",
        "  --date       Publish date YYYY-MM-DD (default: today)",
        "  --out-dir    Optional target root directory (default: cwd)",
        "  --dry-run    Preview planned files without writing",
      ]),
    );
    process.exit(args.help ? 0 : 1);
  }

  const rootDir = args.outDir ? path.resolve(args.outDir) : process.cwd();
  const plan = planInteractiveScaffold(args);

  console.log(banner("Interactive Essay Scaffold", `Slug: ${plan.slug} · Template: ${plan.template}`));

  if (args.dryRun) {
    console.log(statusLine("info", "Dry run", "No files were written to disk."));
  } else {
    writeInteractiveScaffold(plan, rootDir);
    console.log(statusLine("ok", "Scaffold created", `${plan.files.length} files generated`));
  }

  console.log(
    table([["Role", "Path"], ...plan.files.map((file) => [path.basename(file.relPath), c.cyan(file.relPath)])]),
  );

  console.log(
    panel("Next steps", [
      `1. Run unit test:  node --test scripts/${plan.slug}.test.mjs`,
      `2. Local draft:    npm run kit:dev  ->  /interactive/kit/preview/visual-${plan.slug}/`,
      `3. Before review:  npm run verify:quick (keep draft: true until approved)`,
    ]),
  );
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  try {
    main();
  } catch (err) {
    console.error(statusLine("error", "Scaffold failed", err instanceof Error ? err.message : String(err)));
    process.exit(1);
  }
}
