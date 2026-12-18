import { onAstroPage } from "@/scripts/astro-lifecycle";
import { shrinkLeaf } from "@/scripts/leaf-penalty";
import {
  ACID_MAX,
  ACID_MIN,
  EXPERT_COLUMNS,
  GROUP_FULL,
  GROUP_SHOWN,
  SINGLE_EXPERT_RMSE,
  WINE_MEAN_QUALITY,
  bagMean,
  bagStd,
  boostPred,
  bottles,
  deepPred,
  expertPred,
  growth,
  heldOutPred,
  histPred,
  type Bottle,
  type Cut,
  type LeafSeg,
} from "@/data/wine-sample";

const W = 760;
const H = 500;
const ALC0 = 8.2;
const ALC1 = 15.1;
const Q0 = 2.6;
const Q1 = 8.8;
const A0 = 0.05;
const A1 = 1.7;

type Palette = {
  bg: string;
  ink: string;
  muted: string;
  line: string;
  blue: string;
  blueSoft: string;
  red: string;
  amber: string;
  green: string;
  greenSoft: string;
};

type Plot = { x0: number; x1: number; y0: number; y1: number; l: number; r: number; t: number; b: number };
type Hit = { x: number; y: number; tip: string };
type ActName = "tree" | "bag" | "boost";

const GROUP = ["普通样例", "酒精度 ≥ 12 且品质 ≤ 5", "酒精度 ≤ 9.5 且品质 ≥ 7", "挥发性酸 ≥ 0.8 且品质 ≥ 7"];
const COL_ZH: Record<string, string> = {
  alcohol: "酒精度",
  pH: "pH",
  "free sulfur dioxide": "游离二氧化硫",
};

function palette(): Palette {
  const dark = document.documentElement.dataset.theme === "dark";
  if (dark) {
    return {
      bg: "#151e29",
      ink: "#e9edf4",
      muted: "#8d9db2",
      line: "#2b3b4e",
      blue: "#78b8ff",
      blueSoft: "rgba(120,184,255,0.18)",
      red: "#ff705e",
      amber: "#f0b44c",
      green: "#46c978",
      greenSoft: "rgba(70,201,120,0.22)",
    };
  }
  return {
    bg: "#f7f8f4",
    ink: "#23272d",
    muted: "#646d76",
    line: "#d5ddd0",
    blue: "#1158d1",
    blueSoft: "rgba(17,88,209,0.12)",
    red: "#c43c29",
    amber: "#b8730a",
    green: "#1e874b",
    greenSoft: "rgba(30,135,75,0.16)",
  };
}

function plotOf(kind: "quality" | "acid"): Plot {
  return kind === "quality"
    ? { x0: ALC0, x1: ALC1, y0: Q0, y1: Q1, l: 54, r: 16, t: 22, b: 42 }
    : { x0: ALC0, x1: ALC1, y0: A0, y1: A1, l: 54, r: 16, t: 22, b: 42 };
}

function sx(p: Plot, x: number): number {
  return p.l + ((x - p.x0) / (p.x1 - p.x0)) * (W - p.l - p.r);
}
function sy(p: Plot, y: number): number {
  return p.t + ((p.y1 - y) / (p.y1 - p.y0)) * (H - p.t - p.b);
}

function resize(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clear(ctx: CanvasRenderingContext2D, pal: Palette): void {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);
}

function axes(ctx: CanvasRenderingContext2D, p: Plot, pal: Palette, xlabel: string, ylabel: string): void {
  ctx.save();
  ctx.strokeStyle = pal.line;
  ctx.fillStyle = pal.muted;
  ctx.lineWidth = 1;
  ctx.font = "12px ui-sans-serif, sans-serif";
  const xTicks = [9, 10, 11, 12, 13, 14, 15];
  for (const tick of xTicks) {
    const x = sx(p, tick);
    ctx.beginPath();
    ctx.moveTo(x, sy(p, p.y0));
    ctx.lineTo(x, sy(p, p.y0) + 5);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillText(String(tick), x, H - 22);
  }
  const yTicks = p.y1 > 3 ? [3, 4, 5, 6, 7, 8] : [0.2, 0.6, 1.0, 1.4];
  for (const tick of yTicks) {
    const y = sy(p, tick);
    ctx.beginPath();
    ctx.moveTo(p.l - 5, y);
    ctx.lineTo(p.l, y);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(p.y1 > 3 ? String(tick) : tick.toFixed(1), p.l - 8, y + 4);
  }
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  ctx.moveTo(p.l, p.t);
  ctx.lineTo(p.l, sy(p, p.y0));
  ctx.lineTo(W - p.r, sy(p, p.y0));
  ctx.stroke();
  ctx.fillStyle = pal.ink;
  ctx.textAlign = "center";
  ctx.fillText(xlabel, (p.l + W - p.r) / 2, H - 6);
  ctx.save();
  ctx.translate(16, (p.t + sy(p, p.y0)) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(ylabel, 0, 0);
  ctx.restore();
  ctx.restore();
}

function tipFor(b: Bottle, extra?: string): string {
  const head = `#${b.id} 酒精度 ${b.alcohol}，挥发性酸 ${b.volatileAcidity}，品质 ${b.quality}`;
  const group = b.group ? `。${GROUP[b.group]}` : "";
  return extra ? `${head}${group}。${extra}` : `${head}${group}`;
}

function drawBottles(
  ctx: CanvasRenderingContext2D,
  p: Plot,
  pal: Palette,
  hits: Hit[],
  yOf: (b: Bottle, i: number) => number,
  colorOf?: (b: Bottle) => string,
): void {
  bottles.forEach((b, i) => {
    const x = sx(p, b.alcohol);
    const y = sy(p, yOf(b, i));
    const color = colorOf ? colorOf(b) : b.group === 1 ? pal.red : b.group === 2 ? pal.amber : b.group === 3 ? pal.blue : pal.muted;
    ctx.beginPath();
    if (b.group === 0) {
      ctx.fillStyle = pal.bg;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.arc(x, y, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 6.2, y + 5);
      ctx.lineTo(x - 6.2, y + 5);
      ctx.closePath();
      ctx.fill();
    }
    hits.push({ x, y, tip: tipFor(b) });
  });
}

function qualityColor(q: number, pal: Palette): string {
  const t = Math.min(1, Math.max(0, (q - 3) / 5));
  if (t < 0.5) return pal.blue;
  if (t < 0.75) return pal.amber;
  return pal.red;
}

function binSeries(values: number[], half: number[] | number): { x: number; y: number; lo: number; hi: number }[] {
  const bins = 10;
  const acc = Array.from({ length: bins }, () => ({ xs: [] as number[], ys: [] as number[], hs: [] as number[] }));
  bottles.forEach((b, i) => {
    const t = (b.alcohol - ALC0) / (ALC1 - ALC0);
    const k = Math.min(bins - 1, Math.max(0, Math.floor(t * bins)));
    acc[k].xs.push(b.alcohol);
    acc[k].ys.push(values[i]);
    acc[k].hs.push(typeof half === "number" ? half : half[i]);
  });
  const out: { x: number; y: number; lo: number; hi: number }[] = [];
  for (const bin of acc) {
    if (!bin.ys.length) continue;
    const x = bin.xs.reduce((s, v) => s + v, 0) / bin.xs.length;
    const y = bin.ys.reduce((s, v) => s + v, 0) / bin.ys.length;
    const h = bin.hs.reduce((s, v) => s + v, 0) / bin.hs.length;
    out.push({ x, y, lo: y - h, hi: y + h });
  }
  return out;
}

function strokeBand(ctx: CanvasRenderingContext2D, p: Plot, pal: Palette, series: { x: number; y: number; lo: number; hi: number }[], color: string): void {
  if (series.length < 2) return;
  ctx.beginPath();
  series.forEach((pt, i) => {
    const x = sx(p, pt.x);
    const y = sy(p, pt.hi);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  for (let i = series.length - 1; i >= 0; i--) ctx.lineTo(sx(p, series[i].x), sy(p, series[i].lo));
  ctx.closePath();
  ctx.fillStyle = pal.greenSoft;
  ctx.fill();
  ctx.beginPath();
  series.forEach((pt, i) => {
    const x = sx(p, pt.x);
    const y = sy(p, pt.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

function mae(pred: number[]): number {
  let s = 0;
  bottles.forEach((b, i) => {
    s += Math.abs(b.quality - pred[i]);
  });
  return s / bottles.length;
}

function meanAt(pred: number[], group: number): number {
  const ids = bottles.map((b, i) => (b.group === group ? i : -1)).filter((i) => i >= 0);
  return ids.reduce((s, i) => s + pred[i], 0) / ids.length;
}

onAstroPage((signal) => {
  const treeCanvas = document.getElementById("vt-canvas-tree") as HTMLCanvasElement | null;
  const bagCanvas = document.getElementById("vt-canvas-bag") as HTMLCanvasElement | null;
  const boostCanvas = document.getElementById("vt-canvas-boost") as HTMLCanvasElement | null;
  if (!treeCanvas || !bagCanvas || !boostCanvas) return;
  const tree: HTMLCanvasElement = treeCanvas;
  const bag: HTMLCanvasElement = bagCanvas;
  const boost: HTMLCanvasElement = boostCanvas;

  const voteCanvas = document.getElementById("vt-canvas-vote") as HTMLCanvasElement | null;
  const growCanvas = document.getElementById("vt-canvas-grow") as HTMLCanvasElement | null;
  const canvases = [treeCanvas, bagCanvas, boostCanvas, voteCanvas, growCanvas].filter((c): c is HTMLCanvasElement => Boolean(c));
  const contexts = new Map(canvases.map((c) => [c, c.getContext("2d")!]));
  const hitMap = new Map<HTMLCanvasElement, Hit[]>();

  const actStep: Record<ActName, number> = { tree: 0, bag: 0, boost: 0 };
  let mode: "bag" | "boost" = "bag";
  let experts = 1;
  let round = 1;
  let bins: "raw" | "bins8" | "bins32" = "raw";
  let growMode: "leaf" | "depth" | "oblivious" = "leaf";
  let growStep = 0;
  let alpha = 0;
  let lambda = 0;

  function fitCanvases(): void {
    for (const canvas of canvases) resize(canvas, contexts.get(canvas)!);
    paint();
  }

  function setText(id: string, text: string): void {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function paintTree(pal: Palette): void {
    const ctx = contexts.get(tree)!;
    const hits: Hit[] = [];
    hitMap.set(tree, hits);
    const p = plotOf("quality");
    clear(ctx, pal);
    axes(ctx, p, pal, "酒精度 %", "品质分");
    const step = actStep.tree;
    if (step === 0) {
      setText("vt-metric-tree", `${bottles.length} 瓶`);
      setText("vt-caption-tree", "每一点是一瓶红酒。三角是化验和分数对不上的瓶子。");
    } else if (step === 1) {
      strokeBand(ctx, p, pal, binSeries(deepPred, 0), pal.blue);
      setText("vt-metric-tree", `这 8 瓶预测 ${meanAt(deepPred, 1).toFixed(2)}`);
      setText(
        "vt-caption-tree",
        `深树把酒精度高、分数却低的 ${GROUP_SHOWN.highAlcoholLowScore} 瓶单独记住了。全表一共 ${GROUP_FULL.highAlcoholLowScore} 瓶。`,
      );
    } else {
      ctx.save();
      ctx.globalAlpha = 0.45;
      strokeBand(ctx, p, pal, binSeries(deepPred, 0), pal.muted);
      ctx.restore();
      strokeBand(ctx, p, pal, binSeries(heldOutPred, 0), pal.blue);
      bottles.forEach((b, i) => {
        if (b.group !== 1) return;
        ctx.beginPath();
        ctx.moveTo(sx(p, b.alcohol), sy(p, deepPred[i]));
        ctx.lineTo(sx(p, b.alcohol), sy(p, heldOutPred[i]));
        ctx.strokeStyle = pal.amber;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });
      const jump = meanAt(heldOutPred, 1) - meanAt(deepPred, 1);
      setText("vt-metric-tree", `抽走后 +${jump.toFixed(2)} 分`);
      setText("vt-caption-tree", "抽走这 8 瓶再画一条线。它们的预测往旁边的瓶子靠，琥珀色竖线是跳变。");
    }
    drawBottles(ctx, p, pal, hits, (b) => b.quality);
  }

  function bagHalf(count: number): number[] | number {
    if (count === 1) return SINGLE_EXPERT_RMSE;
    const std = bagStd[count];
    return std.map((v) => v / Math.sqrt(count));
  }

  function bagValues(count: number): number[] {
    if (count === 1) return expertPred[0];
    return bagMean[count];
  }

  function paintBagChart(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, pal: Palette, count: number, captionId: string, metricId: string): void {
    const hits: Hit[] = [];
    hitMap.set(canvas, hits);
    const p = plotOf("quality");
    clear(ctx, pal);
    axes(ctx, p, pal, "酒精度 %", "品质分");
    if (count === 8) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      for (const line of expertPred) strokeBand(ctx, p, pal, binSeries(line, 0), pal.muted);
      ctx.restore();
    }
    strokeBand(ctx, p, pal, binSeries(bagValues(count), bagHalf(count)), pal.blue);
    drawBottles(ctx, p, pal, hits, (b) => b.quality);
    const width = count === 1 ? SINGLE_EXPERT_RMSE : bagStd[count].reduce((s, v) => s + v, 0) / bottles.length / Math.sqrt(count);
    setText(metricId, count === 1 ? `带宽 ±${width.toFixed(2)}` : `${count} 人，带宽 ±${width.toFixed(2)}`);
    const cols = EXPERT_COLUMNS.map((c) => COL_ZH[c] ?? c).join("、");
    if (count === 1) {
      setText(captionId, `这一位只看了 ${cols}。绿带是他一个人的误差，瓶子还离线很远。`);
    } else {
      setText(captionId, `${count} 位专家各看 11 项化验里的 3 项，再取平均。人数上去，绿带按 1/√人数收窄。`);
    }
  }

  function paintBoostChart(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, pal: Palette, which: number, captionId: string, metricId: string): void {
    const hits: Hit[] = [];
    hitMap.set(canvas, hits);
    const p = plotOf("quality");
    const pred = canvas.id === "vt-canvas-vote" && bins !== "raw" ? histPred[bins] : boostPred[Math.min(5, which - 1)];
    clear(ctx, pal);
    axes(ctx, p, pal, "酒精度 %", "品质分");
    strokeBand(ctx, p, pal, binSeries(pred, 0), pal.blue);
    bottles.forEach((b, i) => {
      ctx.beginPath();
      ctx.moveTo(sx(p, b.alcohol), sy(p, b.quality));
      ctx.lineTo(sx(p, b.alcohol), sy(p, pred[i]));
      ctx.strokeStyle = pal.amber;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    drawBottles(ctx, p, pal, hits, (b) => b.quality, () => pal.muted);
    const err = mae(pred);
    setText(metricId, `平均偏差 ${err.toFixed(2)}`);
    if (bins !== "raw" && canvas.id === "vt-canvas-vote") {
      const name = bins === "bins8" ? "8 桶" : "32 桶";
      setText(captionId, `下一棒只按挥发性酸来改。${name}相对原值的预测${bins === "bins32" ? "在这 74 瓶上重合" : "已经分开"}。酸度范围 ${ACID_MIN}–${ACID_MAX}。`);
    } else {
      setText(captionId, `第 ${which} 棒。蓝线是目前的预测，琥珀竖线是还没改掉的偏差。学习率 0.8。`);
    }
  }

  function paintGrow(pal: Palette): void {
    if (!growCanvas) return;
    const ctx = contexts.get(growCanvas)!;
    const hits: Hit[] = [];
    hitMap.set(growCanvas, hits);
    const p = plotOf("acid");
    const frames = growth[growMode];
    const frame = frames[Math.min(growStep, frames.length - 1)];
    clear(ctx, pal);
    axes(ctx, p, pal, "酒精度 %", "挥发性酸");
    for (const leaf of frame.leaves) {
      const dev = leaf.mu - WINE_MEAN_QUALITY;
      const shrunk = WINE_MEAN_QUALITY + shrinkLeaf(dev, leaf.n, alpha, lambda);
      const x = sx(p, leaf.x0);
      const y = sy(p, leaf.y1);
      const w = Math.max(2, sx(p, leaf.x1) - x);
      const h = Math.max(2, sy(p, leaf.y0) - y);
      ctx.fillStyle = leaf.odd ? "rgba(196,60,41,0.16)" : pal.blueSoft;
      ctx.strokeStyle = leaf.odd ? pal.red : pal.line;
      ctx.lineWidth = leaf.odd ? 2 : 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      if (w > 36 && h > 16) {
        ctx.fillStyle = pal.ink;
        ctx.font = "11px ui-sans-serif, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${leaf.n} 瓶 · ${shrunk.toFixed(2)}`, x + 4, y + 14);
      }
    }
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = pal.blue;
    for (const cut of frame.cuts) drawCut(ctx, p, cut);
    drawBottles(ctx, p, pal, hits, (b) => b.volatileAcidity, (b) => qualityColor(b.quality, pal));
    const shown = [...frame.leaves].sort((a, b) => a.n - b.n)[0];
    const shrunkNote = shown ? leafNote(shown) : "还没有叶子";
    setText("vt-metric-grow", `${frame.leaves.length} 片叶子 · MSE ${frame.mse.toFixed(2)}`);
    setText("vt-caption-grow", growCaption(frame.cuts.length));
    setText("vt-leaf-readout", shrunkNote);
    const stepBtn = document.getElementById("vt-grow-step");
    if (stepBtn) stepBtn.textContent = growMode === "leaf" ? "再劈一片" : "再长一层";
  }

  function leafNote(leaf: LeafSeg): string {
    const dev = leaf.mu - WINE_MEAN_QUALITY;
    const after = WINE_MEAN_QUALITY + shrinkLeaf(dev, leaf.n, alpha, lambda);
    return `最小的一片：${leaf.n} 瓶，惩罚前 ${leaf.mu.toFixed(2)}，惩罚后 ${after.toFixed(2)}。α=${alpha.toFixed(2)}，λ=${lambda.toFixed(1)}。`;
  }

  function growCaption(cuts: number): string {
    if (growMode === "leaf") return `leaf-wise：每次只劈增益最大的那一片。现在有 ${cuts} 刀，刀口只落在那一片里面。`;
    if (growMode === "depth") return `depth-wise：每一层把当前所有的片子都劈开。现在有 ${cuts} 刀。`;
    return `oblivious：同一层共用一条阈值，刀口横贯或纵贯整张图。现在有 ${cuts} 刀。`;
  }

  function drawCut(ctx: CanvasRenderingContext2D, p: Plot, cut: Cut): void {
    ctx.beginPath();
    ctx.moveTo(sx(p, cut.x0), sy(p, cut.y0));
    ctx.lineTo(sx(p, cut.x1), sy(p, cut.y1));
    ctx.stroke();
  }

  function paint(): void {
    const pal = palette();
    paintTree(pal);
    paintBagChart(contexts.get(bag)!, bag, pal, [1, 8, 200][actStep.bag] ?? 1, "vt-caption-bag", "vt-metric-bag");
    paintBoostChart(contexts.get(boost)!, boost, pal, [1, 3, 6][actStep.boost] ?? 1, "vt-caption-boost", "vt-metric-boost");
    if (voteCanvas) {
      if (mode === "bag") paintBagChart(contexts.get(voteCanvas)!, voteCanvas, pal, experts, "vt-caption-vote", "vt-metric-vote");
      else paintBoostChart(contexts.get(voteCanvas)!, voteCanvas, pal, round, "vt-caption-vote", "vt-metric-vote");
    }
    paintGrow(pal);
  }

  function syncPanels(): void {
    document.querySelectorAll<HTMLElement>("[data-vt-panel]").forEach((el) => {
      el.hidden = el.dataset.vtPanel !== mode;
    });
    document.querySelectorAll<HTMLButtonElement>("[data-vt-mode]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.vtMode === mode));
    });
    document.querySelectorAll<HTMLButtonElement>("[data-vt-experts]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.vtExperts) === experts));
    });
    document.querySelectorAll<HTMLButtonElement>("[data-vt-bins]").forEach((btn) => {
      const on = btn.dataset.vtBins === bins;
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-disabled", String(mode !== "boost"));
    });
    document.querySelectorAll<HTMLButtonElement>("[data-vt-grow]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.vtGrow === growMode));
    });
    setText("vt-round-label", `第 ${round} 棒 / 6`);
    setText("vt-alpha-out", alpha.toFixed(2));
    setText("vt-lambda-out", lambda.toFixed(1));
  }

  function detectStep(): void {
    const trigger = window.innerHeight * 0.45;
    let changed = false;
    for (const act of ["tree", "bag", "boost"] as ActName[]) {
      const steps = Array.from(document.querySelectorAll<HTMLElement>(`[data-vt-act="${act}"] .vt-step`));
      let best = actStep[act];
      let bestDist = Number.POSITIVE_INFINITY;
      for (const el of steps) {
        const r = el.getBoundingClientRect();
        if (r.top <= trigger + 180 && r.bottom >= trigger - 180) {
          const d = Math.abs((r.top + r.bottom) / 2 - trigger);
          if (d < bestDist) {
            bestDist = d;
            best = Number(el.dataset.step ?? 0);
          }
        }
      }
      steps.forEach((el) => el.classList.toggle("active", Number(el.dataset.step) === best));
      if (best !== actStep[act]) {
        actStep[act] = best;
        changed = true;
      }
    }
    if (changed) paint();
  }

  fitCanvases();
  syncPanels();
  detectStep();
  window.addEventListener("resize", fitCanvases, { signal, passive: true });
  window.addEventListener("scroll", detectStep, { signal, passive: true });

  const themeObs = new MutationObserver(() => paint());
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  signal.addEventListener("abort", () => themeObs.disconnect(), { once: true });

  for (const canvas of canvases) {
    const tip = canvas.parentElement?.querySelector<HTMLElement>(".vt-tip");
    const show = (clientX: number, clientY: number) => {
      if (!tip) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * W;
      const y = ((clientY - rect.top) / rect.height) * H;
      let found: Hit | undefined;
      let best = 18 * 18;
      for (const hit of hitMap.get(canvas) ?? []) {
        const d = (hit.x - x) ** 2 + (hit.y - y) ** 2;
        if (d < best) {
          best = d;
          found = hit;
        }
      }
      if (!found) {
        tip.style.opacity = "0";
        return;
      }
      tip.textContent = found.tip;
      tip.style.left = `${clientX - rect.left}px`;
      tip.style.top = `${clientY - rect.top}px`;
      tip.style.opacity = "1";
    };
    canvas.addEventListener("pointermove", (ev) => show(ev.clientX, ev.clientY), { signal });
    canvas.addEventListener("pointerdown", (ev) => show(ev.clientX, ev.clientY), { signal });
    canvas.addEventListener("pointerleave", () => {
      if (tip) tip.style.opacity = "0";
    }, { signal });
  }

  document.querySelectorAll<HTMLButtonElement>("[data-vt-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.dataset.vtMode === "boost" ? "boost" : "bag";
      if (mode === "bag") bins = "raw";
      syncPanels();
      paint();
    }, { signal });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-vt-experts]").forEach((btn) => {
    btn.addEventListener("click", () => {
      experts = Number(btn.dataset.vtExperts);
      syncPanels();
      paint();
    }, { signal });
  });
  document.getElementById("vt-round-prev")?.addEventListener("click", () => {
    round = Math.max(1, round - 1);
    syncPanels();
    paint();
  }, { signal });
  document.getElementById("vt-round-next")?.addEventListener("click", () => {
    round = Math.min(6, round + 1);
    syncPanels();
    paint();
  }, { signal });
  document.querySelectorAll<HTMLButtonElement>("[data-vt-bins]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (mode !== "boost") return;
      const next = btn.dataset.vtBins;
      bins = next === "bins8" || next === "bins32" ? next : "raw";
      syncPanels();
      paint();
    }, { signal });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-vt-grow]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.vtGrow;
      if (next === "leaf" || next === "depth" || next === "oblivious") growMode = next;
      growStep = 0;
      syncPanels();
      paint();
    }, { signal });
  });
  document.getElementById("vt-grow-step")?.addEventListener("click", () => {
    growStep = Math.min(growth[growMode].length - 1, growStep + 1);
    paint();
  }, { signal });
  document.getElementById("vt-grow-reset")?.addEventListener("click", () => {
    growStep = 0;
    alpha = 0;
    lambda = 0;
    const a = document.getElementById("vt-alpha") as HTMLInputElement | null;
    const l = document.getElementById("vt-lambda") as HTMLInputElement | null;
    if (a) a.value = "0";
    if (l) l.value = "0";
    syncPanels();
    paint();
  }, { signal });
  document.getElementById("vt-alpha")?.addEventListener("input", (ev) => {
    alpha = Number((ev.target as HTMLInputElement).value);
    syncPanels();
    paint();
  }, { signal });
  document.getElementById("vt-lambda")?.addEventListener("input", (ev) => {
    lambda = Number((ev.target as HTMLInputElement).value);
    syncPanels();
    paint();
  }, { signal });

});
