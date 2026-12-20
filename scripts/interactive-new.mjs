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
  const template = String(rawOptions.template || "lab").trim().toLowerCase();
  if (!VALID_TEMPLATES.has(template)) {
    throw new Error(`Invalid template "${rawOptions.template}". Expected one of: lab, scrolly, matrix.`);
  }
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
}

.essay-${slug}-svg {
  display: block;
  width: 100%;
  height: auto;
}
`;

  const labSource = `import { useMemo, useState } from "react";
import {
  DragHandle,
  FocalStat,
  FormulaLine,
  GridAxes,
  QuizCheck,
  ReadoutList,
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
    () => createPlot({ width: 450, height: 300, xDomain: [-2, 2], yDomain: [-3, 3] }),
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
      <Workspace id="${labAnchor}" title="01 / ${escapeDoubleQuotes(title)} LAB">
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
              <FocalStat
                kicker="01 / MODEL"
                value={probeY.toFixed(2)}
                sub={\`x = \${probeX.toFixed(1)}\`}
              />
              <p className="ik-note">
                拖动图中的圆点（或按左右方向键）沿曲线探测任意 x 处的函数值。
              </p>
              <Segmented<Preset>
                value={preset}
                onChange={pickPreset}
                options={[
                  { value: "default", label: "默认" },
                  { value: "steep", label: "陡峭" },
                  { value: "shifted", label: "上移" },
                ]}
              />
              <Slider
                layout="inline"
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
                layout="inline"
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
              <ReadoutList
                items={[
                  { id: "f0", label: "f(0)", value: evaluate(0, params).toFixed(2) },
                  { id: "f1", label: "f(1)", value: evaluate(1, params).toFixed(2) },
                ]}
              />
            </>
          }
        />
      </Workspace>
      <QuizCheck
        badge="CHECK / 01"
        question="当截距 b 增大 1 个单位时，整条直线如何变化？"
        options={["向上平移 1", "斜率变陡"]}
        answerIndex={0}
        explanation="截距 b 只改变函数在纵轴上的整体平移，不影响斜率 w。"
      />
    </div>
  );
}
`;

  const scrollyLabSource = `import { useMemo, useState } from "react";
import {
  FigureFrame,
  FocalStat,
  GridAxes,
  QuizCheck,
  ScrollyStage,
  SvgStage,
  TimelineScrubber,
  createPlot,
} from "@kit";
import { defaultParams, sampleCurve } from "./model";
import "./${slug}.css";

const STEPS = [
  { id: "init", title: "01 · 观察初始分布", body: "先看原始样本或默认参数下的曲线形态，建立直觉基线。", weight: 0.6, bias: -0.4 },
  { id: "mid", title: "02 · 调整关键参数", body: "随着斜率增大，输出对输入的敏感度明显提高。", weight: 1.4, bias: 0.1 },
  { id: "end", title: "03 · 收敛与结论", body: "对比三个阶段的变化，用下方时间轴可以随时回放。", weight: 2.1, bias: 0.5 },
] as const;

export default function Lab() {
  const [step, setStep] = useState(0);
  const plot = useMemo(
    () => createPlot({ width: 440, height: 280, xDomain: [-2, 2], yDomain: [-3, 3] }),
    [],
  );

  const active = STEPS[Math.min(step, STEPS.length - 1)];
  const pathData = useMemo(
    () => plot.pathFromPoints(sampleCurve({ weight: active.weight, bias: active.bias })),
    [plot, active],
  );

  return (
    <div id="${labAnchor}" className="essay-${slug}">
      <FigureFrame variant="slim" number="FIG. 01 / WALKTHROUGH" title="${escapeDoubleQuotes(title)}">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
          <ScrollyStage
            activeStep={step}
            onStepChange={setStep}
            steps={STEPS.map((s) => ({ id: s.id, title: s.title, body: s.body }))}
            renderVisual={() => (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <FocalStat kicker={\`STEP 0\${step + 1}\`} value={\`w = \${active.weight.toFixed(1)}\`} sub={\`b = \${active.bias.toFixed(1)}\`} />
                <SvgStage width={plot.width} height={plot.height} label="${escapeDoubleQuotes(title)}分步演化图">
                  <GridAxes plot={plot} xLabel="x" yLabel="f(x)" />
                  <path d={pathData} fill="none" stroke="var(--ik-accent)" strokeWidth="3" strokeLinecap="round" />
                </SvgStage>
              </div>
            )}
          />
          <TimelineScrubber
            step={step}
            maxStep={STEPS.length - 1}
            onStepChange={setStep}
            onReset={() => setStep(0)}
            milestones={STEPS.map((s, idx) => ({ step: idx, label: \`0\${idx + 1}\` }))}
            status={\`阶段 \${step + 1} / \${STEPS.length}\`}
          />
        </div>
      </FigureFrame>
      <QuizCheck
        badge="CHECK / 01"
        question="从第 1 步走到第 3 步时，曲线的斜率发生了什么变化？"
        options={["逐渐变陡", "保持水平"]}
        answerIndex={0}
        explanation="示例参数 w 从 0.6 增大到 2.1，曲线整体变得更陡峭。"
      />
    </div>
  );
}
`;

  const matrixLabSource = `import { useMemo, useState } from "react";
import {
  FigureFrame,
  FocalStat,
  MatrixGrid,
  QuizCheck,
  SplitStage,
  Toggle,
  WeightBars,
} from "@kit";
import "./${slug}.css";

const TOKENS = ["输入 A", "输入 B", "输入 C", "输入 D"] as const;
const BASE_WEIGHTS: ReadonlyArray<ReadonlyArray<number>> = [
  [0.52, 0.22, 0.16, 0.1],
  [0.24, 0.44, 0.2, 0.12],
  [0.18, 0.2, 0.42, 0.2],
  [0.32, 0.14, 0.18, 0.36],
];

export default function Lab() {
  const [activeRow, setActiveRow] = useState(2);
  const [causal, setCausal] = useState(true);

  const matrix = useMemo(() => {
    if (!causal) return BASE_WEIGHTS;
    return BASE_WEIGHTS.map((row, r) => {
      const sum = row.slice(0, r + 1).reduce((a, b) => a + b, 0) || 1;
      return row.map((v, c) => (c > r ? null : v / sum));
    });
  }, [causal]);

  const peak = matrix[activeRow].reduce<number>((m, v) => (v !== null && v > m ? v : m), 0);

  return (
    <div id="${labAnchor}" className="essay-${slug}">
      <FigureFrame variant="slim" number="FIG. 01 / MATRIX" title="${escapeDoubleQuotes(title)}">
        <SplitStage
          ratio="balanced"
          media={
            <MatrixGrid
              cornerLabel="↓ 行"
              rows={TOKENS}
              cols={TOKENS}
              values={matrix}
              activeRow={activeRow}
              onSelectRow={setActiveRow}
              label="${escapeDoubleQuotes(title)}交互矩阵"
            />
          }
          controls={
            <>
              <FocalStat
                kicker={\`ROW 0\${activeRow + 1} · \${TOKENS[activeRow]}\`}
                value={\`\${(peak * 100).toFixed(1)}%\`}
                sub={causal ? \`可见 \${activeRow + 1} 项\` : "全部可见"}
              />
              <WeightBars
                label="当前行归一化权重"
                items={TOKENS.map((tok, c) => ({
                  id: \`w-\${c}\`,
                  label: tok,
                  value: matrix[activeRow][c] ?? 0,
                  blocked: matrix[activeRow][c] === null,
                  baseline: causal ? BASE_WEIGHTS[activeRow][c] : undefined,
                  color: \`var(--ik-data-\${(c % 6) + 1})\`,
                }))}
              />
              <Toggle label="启用因果遮罩" checked={causal} onChange={setCausal} />
            </>
          }
        />
      </FigureFrame>
      <QuizCheck
        badge="CHECK / 01"
        question="开启因果遮罩后，被屏蔽位置的权重去哪了？"
        options={["按比例重新分配给可见项", "直接丢弃使总和小于 100%"]}
        answerIndex={0}
        explanation="归一化会把可见项的权重同比例放大，保证每一行权重之和仍为 100%。"
      />
    </div>
  );
}
`;

  const selectedLabSource =
    template === "scrolly" ? scrollyLabSource : template === "matrix" ? matrixLabSource : labSource;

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
