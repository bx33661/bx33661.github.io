import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { banner, c, panel, statusLine, table } from "./lib/cli-ui.mjs";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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
  if (Number.isNaN(parsed.getTime())) {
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
      case "date":
        args.date = val;
        break;
      case "out-dir":
        args.outDir = val;
        break;
      default:
        break;
    }
  }

  return args;
}

export function planInteractiveScaffold(rawOptions) {
  const slug = String(rawOptions.slug || "").trim().toLowerCase();
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid slug "${rawOptions.slug}". Use lowercase kebab-case (e.g. "bayes-theorem").`);
  }

  const title = String(rawOptions.title || "").trim() || toTitleCase(slug);
  const subtitle = String(rawOptions.subtitle || "").trim() || toTitleCase(slug);
  const category = String(rawOptions.category || "machine-learning").trim() || "machine-learning";
  const accent = String(rawOptions.accent || "#2a6f97").trim() || "#2a6f97";
  const date = resolveDate(rawOptions.date);
  const labAnchor = `${slug}-lab`;
  const essayDir = `src/interactive/essays/${slug}`;
  const mdxPath = `src/content/blog/visual-${slug}.mdx`;

  const modelSource = `export interface Params {
  weight: number;
  bias: number;
}

export const defaultParams: Params = {
  weight: 1.2,
  bias: 0.0,
};

export function evaluate(x: number, params: Params = defaultParams): number {
  return params.weight * x + params.bias;
}

export function sampleCurve(params: Params = defaultParams, count = 25): Array<{ x: number; y: number }> {
  return Array.from({ length: count }, (_, i) => {
    const x = -2 + (4 * i) / (count - 1);
    return { x, y: evaluate(x, params) };
  });
}
`;

  const manifestSource = `import type { EssayManifest } from "@/interactive/catalog/registry";

export const manifest: EssayManifest = {
  id: "${slug}",
  labAnchor: "${labAnchor}",
};

export default manifest;
`;

  const cssSource = `.essay-${slug} {
  --ik-accent: ${accent};
  --ik-accent-soft: color-mix(in srgb, var(--ik-accent) 14%, transparent);
}

.essay-${slug}-svg {
  display: block;
  width: 100%;
  height: auto;
}
`;

  const labSource = `import { useMemo, useState } from "react";
import {
  Callout,
  DragHandle,
  FigureFrame,
  FormulaLine,
  GridAxes,
  MetricStrip,
  Segmented,
  Slider,
  SplitStage,
  SvgStage,
  Toggle,
  Workspace,
  createPlot,
  snap,
} from "@kit";
import { defaultParams, evaluate, sampleCurve, type Params } from "./model";
import "./${slug}.css";

type Preset = "default" | "steep" | "shifted";

const presets: Record<Preset, Params> = {
  default: defaultParams,
  steep: { weight: 2.2, bias: -0.4 },
  shifted: { weight: 0.7, bias: 1.1 },
};

export default function Lab() {
  const [params, setParams] = useState<Params>(defaultParams);
  const [preset, setPreset] = useState<Preset>("default");
  const [probeX, setProbeX] = useState(0.8);
  const [showGrid, setShowGrid] = useState(true);

  const plot = useMemo(
    () => createPlot({ width: 440, height: 280, xDomain: [-2, 2], yDomain: [-3, 3] }),
    [],
  );
  const points = useMemo(() => sampleCurve(params), [params]);
  const pathData = useMemo(() => plot.pathFromPoints(points), [plot, points]);
  const probeY = evaluate(probeX, params);
  const probeScreen = plot.toScreen(probeX, plot.y.clampDomain(probeY));

  function pickPreset(next: Preset) {
    setPreset(next);
    setParams(presets[next]);
  }

  return (
    <div className="essay-${slug}">
      <Workspace id="${labAnchor}" title="${escapeDoubleQuotes(title)} · 交互实验室">
        <FigureFrame
          number="FIG 01"
          title="${escapeDoubleQuotes(title)}"
          subtitle="在画布内拖动圆点或调节右侧滑块，实时观察曲线与读数变化。"
          caption="由 npm run interactive:new 生成的标准 @kit v0.2 模板，按需替换为你的教学模型与图形。"
        >
          <SplitStage
            media={
              <SvgStage
                width={plot.width}
                height={plot.height}
                label="${escapeDoubleQuotes(title)}交互示意图"
                onDrag={(pt) => {
                  const data = plot.toData(pt.x, pt.y);
                  setProbeX(plot.x.clampDomain(snap(data.x, 0.1)));
                }}
              >
                <GridAxes plot={plot} xLabel="x" yLabel="f(x)" showGrid={showGrid} />
                <path d={pathData} fill="none" stroke="var(--ik-accent)" strokeWidth="3" strokeLinecap="round" />
                <DragHandle
                  x={probeScreen.x}
                  y={probeScreen.y}
                  label="探测点 x"
                  stepX={0.1}
                  stepY={0}
                  valueText={\`x=\${probeX.toFixed(1)}, f(x)=\${probeY.toFixed(2)}\`}
                  onNudge={(dx) => setProbeX((prev) => plot.x.clampDomain(snap(prev + dx, 0.1)))}
                />
              </SvgStage>
            }
            controls={
              <>
                <Segmented<Preset>
                  label="预设场景"
                  value={preset}
                  onChange={pickPreset}
                  options={[
                    { value: "default", label: "默认" },
                    { value: "steep", label: "陡峭" },
                    { value: "shifted", label: "上移" },
                  ]}
                />
                <Slider
                  label="斜率 w"
                  value={params.weight}
                  defaultValue={defaultParams.weight}
                  min={-3}
                  max={3}
                  step={0.1}
                  format={(v) => v.toFixed(1)}
                  onChange={(weight) => setParams((p) => ({ ...p, weight }))}
                />
                <Slider
                  label="截距 b"
                  value={params.bias}
                  defaultValue={defaultParams.bias}
                  min={-2}
                  max={2}
                  step={0.1}
                  format={(v) => v.toFixed(1)}
                  onChange={(bias) => setParams((p) => ({ ...p, bias }))}
                />
                <Toggle label="显示坐标网格" checked={showGrid} onChange={setShowGrid} />
                <FormulaLine
                  label="当前代入"
                  parts={[
                    "f(",
                    { value: probeX.toFixed(1), tone: "accent" },
                    ") = ",
                    { value: params.weight.toFixed(1) },
                    "·x + ",
                    { value: params.bias.toFixed(1) },
                    " = ",
                    { value: probeY.toFixed(2), tone: "accent" },
                  ]}
                />
                <MetricStrip
                  columns={2}
                  items={[
                    { label: "f(0)", value: evaluate(0, params).toFixed(2), tone: "accent" },
                    { label: "f(1)", value: evaluate(1, params).toFixed(2) },
                  ]}
                />
                <Callout label="提示" tone="accent">
                  拖动图中的圆点（或按左右方向键）可直接沿曲线探测任意 x 处的函数值。
                </Callout>
              </>
            }
          />
        </FigureFrame>
      </Workspace>
    </div>
  );
}
`;

  const testSource = `import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultParams, evaluate, sampleCurve } from "../${essayDir}/model.ts";

test("${slug}: evaluate and sampleCurve stay consistent", () => {
  assert.equal(evaluate(0, defaultParams), defaultParams.bias);
  assert.equal(evaluate(1, { weight: 2, bias: -0.5 }), 1.5);
  const curve = sampleCurve(defaultParams, 11);
  assert.equal(curve.length, 11);
  assert.equal(curve[0].x, -2);
  assert.equal(curve[curve.length - 1].x, 2);
});
`;

  const mdxSource = `---
interactive:
  category: ${category}
  cover: auto
  lab: "${labAnchor}"
  subtitle: "${escapeDoubleQuotes(subtitle)}"
  label: "${escapeDoubleQuotes(title)}"
  caption: "用可交互实验探索 ${escapeDoubleQuotes(title)}。"
title: "${escapeDoubleQuotes(title)}"
description: "通过可交互实验直观理解 ${escapeDoubleQuotes(title)}。"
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

先用一段简短的直觉问题引出本篇主题，再让读者动手拖动下面的交互实验。

## 01　动手实验

<Lab client:visible />
`;

  return {
    slug,
    title,
    subtitle,
    category,
    accent,
    date,
    labAnchor,
    files: [
      { relPath: `${essayDir}/model.ts`, content: modelSource },
      { relPath: `${essayDir}/manifest.ts`, content: manifestSource },
      { relPath: `${essayDir}/${slug}.css`, content: cssSource },
      { relPath: `${essayDir}/Lab.tsx`, content: labSource },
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
    fs.writeFileSync(absPath, file.content, "utf8");
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.slug) {
    console.log(
      banner("astro-orbit · Interactive Essay Scaffold", "Generate a @kit-powered interactive essay slice"),
    );
    console.log(
      panel("Usage", [
        "npm run interactive:new -- --slug <kebab-case> --title \"<标题>\" [options]",
        "",
        "Options:",
        "  --slug       Required lowercase kebab-case identifier (e.g. bayes-theorem)",
        "  --title      Article title (defaults to Title Case from slug)",
        "  --subtitle   English subtitle for the catalog card",
        "  --category   Interactive category (default: machine-learning)",
        "  --accent     CSS accent color (default: #2a6f97)",
        "  --date       Publish date YYYY-MM-DD (default: today)",
        "  --out-dir    Optional target root directory (default: cwd)",
        "  --dry-run    Preview planned files without writing",
      ]),
    );
    process.exit(args.help ? 0 : 1);
  }

  const rootDir = args.outDir ? path.resolve(args.outDir) : process.cwd();
  const plan = planInteractiveScaffold(args);

  console.log(banner("astro-orbit · Interactive Essay Scaffold", `Slug: ${plan.slug}`));

  if (args.dryRun) {
    console.log(statusLine("info", "Dry run", "No files were written to disk."));
  } else {
    writeInteractiveScaffold(plan, rootDir);
    console.log(statusLine("ok", "Scaffold created", `${plan.files.length} files generated`));
  }

  console.log(
    table(
      ["Role", "Path"],
      plan.files.map((file) => [path.basename(file.relPath), c.cyan(file.relPath)]),
    ),
  );

  console.log(
    panel("Next steps", [
      `1. Run unit test:  node --test scripts/${plan.slug}.test.mjs`,
      `2. Preview essay:  npm run dev  ->  /blog/visual-${plan.slug}/`,
      `3. Publish ready:  change draft: true -> draft: false in src/content/blog/visual-${plan.slug}.mdx`,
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
