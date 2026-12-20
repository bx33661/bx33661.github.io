import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  BarChart,
  Callout,
  CompareCurtain,
  DragHandle,
  FigureFrame,
  FlowRibbons,
  FocalStat,
  FormulaLine,
  GridAxes,
  MatrixGrid,
  MetricStrip,
  PlayBar,
  PlotCanvas,
  QuizCheck,
  ReadoutList,
  ScrollyStage,
  Segmented,
  SignedMeter,
  Slider,
  Sparkline,
  SplitStage,
  SvgStage,
  TimelineScrubber,
  Toggle,
  WeightBars,
  Workspace,
  createInteractiveStore,
  createPlot,
  divergingColor,
  sequentialColor,
  snap,
  useAnimationLoop,
  useSpring,
  useStore,
  useThemeMode,
  useUrlState,
  type CanvasDrawInfo,
  type FigureFrameVariant,
} from "./index";

type AccentKey = "teal" | "terracotta" | "indigo" | "forest";

const ACCENTS: Record<AccentKey, { label: string; light: string; dark: string }> = {
  teal: { label: "深青", light: "#1c6b7c", dark: "#6ee0d5" },
  terracotta: { label: "赤陶", light: "#c25128", dark: "#f4956c" },
  indigo: { label: "靛蓝", light: "#3d52a0", dark: "#9aaaff" },
  forest: { label: "松绿", light: "#1d6f52", dark: "#5cd4a4" },
};

function CodePeek({ code, label = "查看用法代码" }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard denial
    }
  }

  return (
    <details className="ik-code-peek">
      <summary>{label}</summary>
      <div className="ik-code-peek-body">
        <button type="button" className="ik-btn ik-code-copy" onClick={onCopy}>
          {copied ? "已复制 ✓" : "复制"}
        </button>
        <pre>
          <code>{code}</code>
        </pre>
      </div>
    </details>
  );
}

const sharedStore = createInteractiveStore({ ratio: 0.42, samples: 16 });

function StoreProducer() {
  const state = useStore(sharedStore);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <Slider
        label="共享参数 ratio（岛 A 写入）"
        value={state.ratio}
        defaultValue={0.42}
        min={0}
        max={1}
        step={0.02}
        format={(v) => `${(v * 100).toFixed(0)}%`}
        onChange={(ratio) => sharedStore.update((prev) => ({ ...prev, ratio }))}
      />
      <Slider
        label="采样点数（岛 A 写入）"
        value={state.samples}
        defaultValue={16}
        min={6}
        max={32}
        step={2}
        onChange={(samples) => sharedStore.update((prev) => ({ ...prev, samples }))}
      />
    </div>
  );
}

function StoreConsumer() {
  const state = useStore(sharedStore);
  const bars = useMemo(
    () =>
      Array.from({ length: state.samples }, (_, i) => {
        const t = i / Math.max(1, state.samples - 1);
        const weight = Math.exp(-((t - state.ratio) ** 2) / 0.045);
        return { i, weight };
      }),
    [state],
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <svg viewBox="0 0 360 140" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="跨岛共享状态柱状图">
        {bars.map(({ i, weight }) => {
          const gap = 320 / state.samples;
          const barW = Math.max(4, gap * 0.68);
          const h = Math.max(6, weight * 100);
          return (
            <rect
              key={i}
              x={20 + i * gap}
              y={122 - h}
              width={barW}
              height={h}
              rx={3}
              fill="var(--ik-accent)"
              opacity={0.3 + 0.7 * weight}
            />
          );
        })}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <span className="ik-playbar-status">
          岛 B 实时同步：center={(state.ratio * 100).toFixed(0)}%, n={state.samples}
        </span>
        <button type="button" className="ik-btn" onClick={() => sharedStore.reset()}>
          重置共享状态
        </button>
      </div>
    </div>
  );
}

export default function Showcase() {
  const [accentKey, setAccentKey] = useState<AccentKey>("teal");
  const [amplitude, setAmplitude] = useState(48);
  const [frequency, setFrequency] = useState(2);
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const animRoot = useRef<HTMLDivElement>(null);

  // KIT 05: Draggable 2D plot state
  const [probe, setProbe] = useState({ x: 1.4, y: 0.8 });
  const [showGrid, setShowGrid] = useState(true);
  const [showBoundary, setShowBoundary] = useState(true);
  const plot2d = useMemo(
    () => createPlot({ width: 440, height: 290, xDomain: [-3, 3], yDomain: [-2, 2] }),
    [],
  );
  const scoreZ = 0.8 * probe.x + 0.6 * probe.y;
  const probP = 1 / (1 + Math.exp(-scoreZ));
  const probeScreen = plot2d.toScreen(probe.x, probe.y);

  // KIT 06: HiDPI PlotCanvas dual-layer offscreen scalar field probe
  const [fieldProbe, setFieldProbe] = useState({ u: 0.62, v: 0.38 });
  const [useSequential, setUseSequential] = useState(false);
  const fieldVal = useMemo(() => {
    const dx = (fieldProbe.u - 0.5) * 4;
    const dy = (fieldProbe.v - 0.5) * 4;
    return Math.sin(dx * 1.35) * Math.cos(dy * 1.35) + 0.32 * Math.exp(-(dx * dx + dy * dy));
  }, [fieldProbe]);

  const drawFieldBackground = useCallback(
    (ctx: CanvasRenderingContext2D, { width, height }: CanvasDrawInfo) => {
      const dark =
        typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark";
      const gridW = 160;
      const gridH = 100;
      const buffer = document.createElement("canvas");
      buffer.width = gridW;
      buffer.height = gridH;
      const bctx = buffer.getContext("2d");
      if (!bctx) return;
      const img = bctx.createImageData(gridW, gridH);
      const data = img.data;

      for (let py = 0; py < gridH; py += 1) {
        const y = ((py + 0.5) / gridH - 0.5) * 4;
        for (let px = 0; px < gridW; px += 1) {
          const x = ((px + 0.5) / gridW - 0.5) * 4;
          const v = Math.sin(x * 1.35) * Math.cos(y * 1.35) + 0.32 * Math.exp(-(x * x + y * y));
          const [r, g, b] = useSequential
            ? sequentialColor((v + 1) / 2.2, dark)
            : divergingColor(v / 1.15, dark);
          const idx = (py * gridW + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
      bctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(buffer, 0, 0, width, height);

      // Subtle hairline grid over the smooth field
      ctx.strokeStyle = dark ? "rgba(255,255,255,0.08)" : "rgba(17,22,27,0.08)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo((width * i) / 4, 0);
        ctx.lineTo((width * i) / 4, height);
        ctx.moveTo(0, (height * i) / 4);
        ctx.lineTo(width, (height * i) / 4);
        ctx.stroke();
      }
    },
    [useSequential],
  );

  const drawFieldOverlay = useCallback(
    (ctx: CanvasRenderingContext2D, { width, height }: CanvasDrawInfo) => {
      const px = fieldProbe.u * width;
      const py = fieldProbe.v * height;
      ctx.strokeStyle = "rgba(255,255,255,0.82)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#11161b";
      ctx.lineWidth = 2;
      ctx.stroke();
    },
    [fieldProbe],
  );

  // KIT 07: Blocks (Sparkline + BarChart)
  const [temp, setTemp] = useState(1.0);
  const [logLoss, setLogLoss] = useState(false);
  const rawLogits = useMemo(
    () => [
      { id: "w0", label: "白猫", score: 2.0 },
      { id: "w1", label: "追", score: -0.6 },
      { id: "w2", label: "黑猫", score: 0.9 },
      { id: "w3", label: "它", score: 0.1 },
      { id: "w4", label: "跑", score: 1.1 },
    ],
    [],
  );
  const softmaxBars = useMemo(() => {
    const exps = rawLogits.map((item) => Math.exp(item.score / temp));
    const sum = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map((e) => e / sum);
    const maxP = Math.max(...probs);
    return rawLogits.map((item, i) => ({
      id: item.id,
      label: item.label,
      value: probs[i],
      highlight: probs[i] >= maxP - 1e-6,
    }));
  }, [rawLogits, temp]);
  const lossSeries = useMemo(
    () => [
      {
        id: "sgd",
        label: "SGD",
        values: Array.from({ length: 24 }, (_, i) => 1.8 * Math.exp(-i * 0.11) + 0.08),
      },
      {
        id: "adam",
        label: "Adam",
        values: Array.from({ length: 24 }, (_, i) => 1.8 * Math.exp(-i * 0.24) + 0.015),
        dashed: true,
      },
    ],
    [],
  );

  useAnimationLoop(
    (dt) => {
      setPhase((prev) => (prev + dt * speed * 1.8) % (Math.PI * 2));
    },
    { playing, rootRef: animRoot },
  );

  const wavePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i += 1) {
      const t = i / 80;
      const x = 20 + t * 400;
      const y = 110 - Math.sin(t * Math.PI * 2 * frequency + phase) * amplitude;
      pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [amplitude, frequency, phase]);

  // KIT 08: MatrixGrid + WeightBars (with baseline comparison tick)
  const matrixTokens = ["白猫", "追", "黑猫", "它", "跑"] as const;
  const fullMatrix: ReadonlyArray<ReadonlyArray<number>> = [
    [0.52, 0.14, 0.18, 0.08, 0.08],
    [0.24, 0.36, 0.22, 0.08, 0.1],
    [0.2, 0.12, 0.48, 0.1, 0.1],
    [0.56, 0.05, 0.11, 0.07, 0.21],
    [0.16, 0.18, 0.12, 0.24, 0.3],
  ];
  const [causalMask, setCausalMask] = useState(true);
  const [showBaseline, setShowBaseline] = useState(true);
  const [selectedRow, setSelectedRow] = useState(3);

  const displayedMatrix = useMemo(() => {
    if (!causalMask) return fullMatrix;
    return fullMatrix.map((row, r) => {
      const visible = row.slice(0, r + 1);
      const sum = visible.reduce((a, b) => a + b, 0) || 1;
      return row.map((v, c) => (c > r ? null : v / sum));
    });
  }, [causalMask]);

  // KIT 09: FigureFrame variants + FocalStat + ReadoutList + QuizCheck
  const [frameVariant, setFrameVariant] = useState<FigureFrameVariant>("slim");

  // KIT 10: useSpring + CompareCurtain + TimelineScrubber + useUrlState
  const themeMode = useThemeMode();
  const activeAccentColor = ACCENTS[accentKey][themeMode];
  const kit10Url = useUrlState("kit10", { shape: "ellipse", step: 2, curtain: 52 });
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const timelineRootRef = useRef<HTMLDivElement>(null);
  const timelineAccumRef = useRef(0);

  const springTargets =
    kit10Url.state.shape === "circle"
      ? { rx: 56, ry: 56, deg: 0 }
      : kit10Url.state.shape === "tilted"
        ? { rx: 94, ry: 34, deg: -28 }
        : { rx: 86, ry: 40, deg: 22 };
  const smoothRx = useSpring(springTargets.rx, { stiffness: 190, damping: 22, precision: 0.05 });
  const smoothRy = useSpring(springTargets.ry, { stiffness: 190, damping: 22, precision: 0.05 });
  const smoothDeg = useSpring(springTargets.deg, { stiffness: 190, damping: 22, precision: 0.05 });

  const timelineMilestones = [
    { step: 0, label: "0 初始化" },
    { step: 2, label: "2 E 步" },
    { step: 4, label: "4 M 步" },
    { step: 6, label: "6 收敛" },
    { step: 8, label: "8 BIC" },
  ] as const;

  useAnimationLoop(
    (dt) => {
      timelineAccumRef.current += dt;
      if (timelineAccumRef.current >= 0.7) {
        timelineAccumRef.current = 0;
        kit10Url.setState((prev) => {
          if (prev.step >= 8) {
            setTimelinePlaying(false);
            return prev;
          }
          return { ...prev, step: prev.step + 1 };
        });
      }
    },
    { playing: timelinePlaying, rootRef: timelineRootRef },
  );

  // KIT 11: FlowRibbons (MoE / Attention-style woven routing)
  const [ribbonTarget, setRibbonTarget] = useState(1);
  const [ribbonTemp, setRibbonTemp] = useState(1.0);
  const smoothRibbonTemp = useSpring(ribbonTemp, { stiffness: 180, damping: 24, precision: 0.01 });

  const ribbonSources = ["语义", "句法", "代码", "数学"] as const;
  const ribbonTargets = ["主干", "推理", "工具", "输出"] as const;
  const ribbonLogits: ReadonlyArray<ReadonlyArray<number>> = [
    [1.6, 0.5, 0.2, 0.7],
    [0.8, 1.8, 0.4, 1.5],
    [0.3, 0.9, 2.0, 0.6],
    [1.2, 1.1, 0.7, 1.4],
  ];

  const ribbonFlows = useMemo(() => {
    const tSafe = Math.max(0.25, smoothRibbonTemp);
    const out: Array<{ from: number; to: number; weight: number }> = [];
    for (let to = 0; to < ribbonTargets.length; to += 1) {
      const exps = ribbonSources.map((_, from) => Math.exp(ribbonLogits[to][from] / tSafe));
      const sum = exps.reduce((a, b) => a + b, 0) || 1;
      for (let from = 0; from < ribbonSources.length; from += 1) {
        out.push({ from, to, weight: exps[from] / sum });
      }
    }
    return out;
  }, [smoothRibbonTemp]);

  const activeIncoming = useMemo(() => {
    const arr = ribbonSources.map(() => 0);
    for (const f of ribbonFlows) {
      if (f.to === ribbonTarget) arr[f.from] = f.weight;
    }
    return arr;
  }, [ribbonFlows, ribbonTarget]);

  const scopeStyle = {
    "--ik-accent": activeAccentColor,
  } as CSSProperties;

  return (
    <div className="ik-scope" style={scopeStyle}>
      <nav className="ik-showcase-nav" aria-label="组件目录跳转">
        {[
          ["#kit-controls", "01 控件与动画"],
          ["#kit-demo-lab", "02 全屏实验室"],
          ["#kit-store", "03 跨岛状态"],
          ["#kit-scrolly", "04 滚动叙事"],
          ["#kit-plot-2d", "05 拖拽与公式"],
          ["#kit-canvas", "06 双层 Canvas"],
          ["#kit-blocks", "07 曲线与柱图"],
          ["#kit-matrix", "08 矩阵与比例条"],
          ["#kit-editorial", "09 印刷排版与小测"],
          ["#kit-motion", "10 弹簧/拉帘/时间轴"],
          ["#kit-ribbons", "11 流线编织图"],
        ].map(([href, label]) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </nav>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem" }}>
        <Segmented<AccentKey>
          label="切换文章主题色（--ik-accent）"
          value={accentKey}
          onChange={setAccentKey}
          options={[
            { value: "teal", label: "深青" },
            { value: "terracotta", label: "赤陶" },
            { value: "indigo", label: "靛蓝" },
            { value: "forest", label: "松绿" },
          ]}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <span className="ik-segmented-label">出版级 6 色数据色板（--ik-data-1..6）</span>
          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <span
                key={idx}
                title={`--ik-data-${idx}`}
                style={{
                  width: "1.65rem",
                  height: "1.65rem",
                  borderRadius: "999px",
                  background: `var(--ik-data-${idx})`,
                  border: "2px solid var(--ik-bg)",
                  boxShadow: "0 0 0 1px var(--ik-line-strong)",
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 1. FigureFrame + SplitStage + Slider + MetricStrip + PlayBar */}
      <div ref={animRoot}>
        <FigureFrame
          id="kit-controls"
          number="KIT 01"
          title="FigureFrame · SplitStage · Slider · PlayBar · MetricStrip"
          subtitle="统一图框、双栏布局、等宽读数滑块与离屏自动暂停动画控制条。"
          caption="每篇交互文章只需覆写 --ik-accent，即可直接组合这些原语而无需重写控件 CSS。"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <SplitStage
              media={
                <svg viewBox="0 0 440 220" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="波形参数实验画布">
                  <line x1="20" y1="110" x2="420" y2="110" stroke="var(--ik-line-strong)" strokeDasharray="4 5" />
                  <path d={wavePath} fill="none" stroke="var(--ik-accent)" strokeWidth="3.2" strokeLinecap="round" />
                </svg>
              }
              controls={
                <>
                  <Slider
                    label="振幅 A"
                    value={amplitude}
                    defaultValue={48}
                    min={10}
                    max={85}
                    step={1}
                    unit=" px"
                    marks={[
                      { value: 20, label: "小" },
                      { value: 48, label: "默认" },
                      { value: 80, label: "大" },
                    ]}
                    onChange={setAmplitude}
                  />
                  <Slider
                    label="频率 f"
                    value={frequency}
                    defaultValue={2}
                    min={1}
                    max={5}
                    step={0.5}
                    format={(v) => `${v.toFixed(1)} Hz`}
                    onChange={setFrequency}
                  />
                  <MetricStrip
                    columns={3}
                    items={[
                      { label: "振幅", value: `${amplitude} px`, tone: "accent" },
                      { label: "频率", value: `${frequency.toFixed(1)} Hz` },
                      { label: "相位", value: `${phase.toFixed(2)} rad`, tone: "muted" },
                    ]}
                  />
                </>
              }
            />
            <PlayBar
              playing={playing}
              onToggle={() => setPlaying((p) => !p)}
              onStep={() => setPhase((prev) => (prev + 0.35) % (Math.PI * 2))}
              onReset={() => {
                setPlaying(false);
                setPhase(0);
                setAmplitude(48);
                setFrequency(2);
              }}
              speed={speed}
              speeds={[0.5, 1, 2]}
              onSpeedChange={setSpeed}
              status={`phase = ${phase.toFixed(2)} rad`}
            />
          </div>
        </FigureFrame>
      </div>

      {/* 2. Workspace (single-card plate, zero nested FigureFrame) */}
      <Workspace id="kit-demo-lab" title="KIT 02 · WORKSPACE / 原生 <dialog> 全屏实验室">
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <p className="ik-note">
            Workspace 本身即为单层纸面图板，无需再嵌套 FigureFrame。点击右上角「全屏实验室」切换为原生模态弹窗，按 Esc 或「退出全屏」回到原滚动位置，状态与画布完全保留。
          </p>
          <MetricStrip
            columns={3}
            items={[
              { label: "当前主题", value: ACCENTS[accentKey].label, tone: "accent" },
              { label: "共享中心", value: `${(sharedStore.get().ratio * 100).toFixed(0)}%` },
              { label: "当前振幅", value: `${amplitude} px` },
            ]}
          />
        </div>
      </Workspace>

      {/* 3. createInteractiveStore */}
      <FigureFrame
        id="kit-store"
        number="KIT 03"
        title="createInteractiveStore · 跨 Astro Island 轻量状态同步"
        subtitle="无需把整篇文章包成一个大 React 根组件，多个独立岛可共享实时参数。"
      >
        <SplitStage ratio="balanced" media={<div style={{ padding: "1rem" }}><StoreConsumer /></div>} controls={<StoreProducer />} />
      </FigureFrame>

      {/* 4. ScrollyStage */}
      <FigureFrame
        id="kit-scrolly"
        number="KIT 04"
        title="ScrollyStage · 滚动叙事与点击切换"
        subtitle="桌面端固定图形、跟随段落滚动切换，同时支持点击任意步骤手动锁定。"
      >
        <ScrollyStage
          steps={[
            {
              id: "step-0",
              title: "01 · 输入信号",
              body: "左侧画布高亮第一层节点，适合引入原始数据或直观问题。",
            },
            {
              id: "step-1",
              title: "02 · 变换与权重",
              body: "滚动到本段或点击卡片时，画布平滑聚焦中间变换层。",
            },
            {
              id: "step-2",
              title: "03 · 输出与决策",
              body: "最后一步聚焦输出端，完成从直觉到结论的叙事闭环。",
            },
          ]}
          renderVisual={(step) => (
            <svg viewBox="0 0 360 180" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="三阶段叙事图">
              {[0, 1, 2].map((idx) => {
                const cx = 65 + idx * 115;
                const active = step === idx;
                return (
                  <g key={idx}>
                    {idx < 2 && (
                      <line
                        x1={cx + 30}
                        y1={90}
                        x2={cx + 85}
                        y2={90}
                        stroke={step >= idx + 1 ? "var(--ik-accent)" : "var(--ik-line-strong)"}
                        strokeWidth={step >= idx + 1 ? 3 : 1.5}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={90}
                      r={active ? 30 : 22}
                      fill={active ? "var(--ik-accent)" : "var(--ik-surface-subtle)"}
                      stroke="var(--ik-accent)"
                      strokeWidth={active ? 3 : 1.5}
                    />
                    <text
                      x={cx}
                      y={95}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill={active ? "#ffffff" : "var(--ik-ink)"}
                    >
                      0{idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        />
      </FigureFrame>

      {/* 5. v0.2 SvgStage + createPlot + GridAxes + DragHandle + Toggle + SignedMeter + FormulaLine + Callout */}
      <FigureFrame
        id="kit-plot-2d"
        number="KIT 05"
        title="SvgStage · createPlot · GridAxes · DragHandle · 教学控件"
        subtitle="在画布内拖动圆点（或聚焦圆点后按方向键微调），实时驱动公式代入、有符号计量条与结论提示。"
      >
        <SplitStage
          media={
            <SvgStage
              width={plot2d.width}
              height={plot2d.height}
              label="可拖拽二维坐标实验：拖动圆点观察线性打分与概率变化"
              onDrag={(pt) => {
                const d = plot2d.toData(pt.x, pt.y);
                const clamped = plot2d.clampData(snap(d.x, 0.1), snap(d.y, 0.1));
                setProbe(clamped);
              }}
            >
              <GridAxes plot={plot2d} xLabel="特征 x₁" yLabel="特征 x₂" showGrid={showGrid} />
              {showBoundary && (
                <line
                  x1={plot2d.x.to(-1.5)}
                  y1={plot2d.y.to(2)}
                  x2={plot2d.x.to(1.5)}
                  y2={plot2d.y.to(-2)}
                  stroke="var(--ik-accent-2)"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                />
              )}
              <DragHandle
                x={probeScreen.x}
                y={probeScreen.y}
                label="样本点坐标"
                stepX={0.2}
                stepY={0.2}
                dropTo={{ x: plot2d.pad.left, y: plot2d.height - plot2d.pad.bottom }}
                valueText={`x1=${probe.x.toFixed(1)}, x2=${probe.y.toFixed(1)}`}
                onNudge={(dx, dy) =>
                  setProbe((prev) => plot2d.clampData(snap(prev.x + dx, 0.1), snap(prev.y + dy, 0.1)))
                }
              />
            </SvgStage>
          }
          controls={
            <>
              <FormulaLine
                label="实时公式代入"
                parts={[
                  "z = 0.8·(",
                  { value: probe.x.toFixed(1), tone: "accent", label: "x1" },
                  ") + 0.6·(",
                  { value: probe.y.toFixed(1), tone: "accent", label: "x2" },
                  ") = ",
                  { value: (scoreZ >= 0 ? "+" : "") + scoreZ.toFixed(2), tone: scoreZ >= 0 ? "accent" : "accent2" },
                ]}
              />
              <SignedMeter label="线性得分 z" value={scoreZ} max={3.6} />
              <SignedMeter label="偏置贡献 x₁" value={0.8 * probe.x} max={2.4} />
              <Toggle label="显示坐标网格" checked={showGrid} onChange={setShowGrid} />
              <Toggle label="显示决策边界 z = 0" checked={showBoundary} onChange={setShowBoundary} />
              <Callout
                label="实时判定"
                tone={scoreZ >= 0 ? "accent" : "warn"}
              >
                当前点 ({probe.x.toFixed(1)}, {probe.y.toFixed(1)}) 的 Sigmoid 概率为{" "}
                <strong>{(probP * 100).toFixed(1)}%</strong>，位于{scoreZ >= 0 ? "正类一侧" : "负类一侧"}。
              </Callout>
            </>
          }
        />
      </FigureFrame>

      {/* 6. v0.3 Dual-Layer Offscreen HiDPI PlotCanvas */}
      <FigureFrame
        id="kit-canvas"
        number="KIT 06"
        title="PlotCanvas · 双层离屏缓存 + 感知均匀标量场画布"
        subtitle="背景像素场仅在尺寸或色阶变化时渲染并缓存在离屏 Canvas；拖动准星时只叠加前景层，高刷屏保持 120fps。"
      >
        <SplitStage
          media={
            <PlotCanvas
              aspectRatio={16 / 10}
              label="二维标量势场画布，可拖动十字准星探测场值"
              drawBackground={drawFieldBackground}
              backgroundDeps={[useSequential]}
              drawOverlay={drawFieldOverlay}
              overlayDeps={[fieldProbe.u, fieldProbe.v]}
              onDrag={(pt) => {
                if (!pt.width || !pt.height) return;
                setFieldProbe({
                  u: Math.max(0, Math.min(1, pt.x / pt.width)),
                  v: Math.max(0, Math.min(1, pt.y / pt.height)),
                });
              }}
            />
          }
          controls={
            <>
              <MetricStrip
                columns={2}
                items={[
                  { label: "探测点 u", value: fieldProbe.u.toFixed(2), tone: "accent" },
                  { label: "探测点 v", value: fieldProbe.v.toFixed(2) },
                ]}
              />
              <SignedMeter label="势场值 f(u,v)" value={fieldVal} max={1.4} />
              <Toggle
                label="顺序色阶（Sequential）"
                hint="关闭时使用暖陶–深青双极色阶（Diverging）"
                checked={useSequential}
                onChange={setUseSequential}
              />
              <Callout label="双层缓存机制">
                <code>drawBackground</code> 渲染 160×100 平滑 <code>ImageData</code> 并离屏缓存；拖动指针仅触发 rAF 合帧的 <code>drawOverlay</code>，避免每帧重算标量场。
              </Callout>
            </>
          }
        />
      </FigureFrame>

      {/* 7. v0.2 Blocks: Sparkline + BarChart */}
      <FigureFrame
        id="kit-blocks"
        number="KIT 07"
        title="Blocks · Sparkline 损失曲线 & BarChart 概率分布"
        subtitle="遵循“三次法则”沉淀的首批跨文章领域积木。"
      >
        <SplitStage
          ratio="balanced"
          media={
            <div style={{ padding: "0.9rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <BarChart
                items={softmaxBars}
                min={0}
                max={1}
                format={(v) => `${(v * 100).toFixed(0)}%`}
                label="Softmax 概率分布柱状图"
              />
              <Slider
                label="Softmax 温度 T"
                value={temp}
                defaultValue={1.0}
                min={0.3}
                max={3.0}
                step={0.1}
                format={(v) => v.toFixed(1)}
                onChange={setTemp}
              />
            </div>
          }
          controls={
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div style={{ border: "1px solid var(--ik-line)", borderRadius: "var(--ik-radius-md)", padding: "0.75rem", background: "var(--ik-bg)" }}>
                <Sparkline series={lossSeries} logScale={logLoss} cursorIndex={16} label="SGD 与 Adam 损失曲线对比" />
              </div>
              <Toggle label="对数纵轴（log₁₀）" hint="更清晰地观察训练后期的收敛差距" checked={logLoss} onChange={setLogLoss} />
            </div>
          }
        />
      </FigureFrame>
      {/* 8. v0.4 MatrixGrid + WeightBars */}
      <FigureFrame
        id="kit-matrix"
        variant="slim"
        number="KIT 08 / MATRIX & WEIGHTS"
        title="MatrixGrid · WeightBars"
      >
        <SplitStage
          ratio="balanced"
          media={
            <MatrixGrid
              cornerLabel="↓ Q"
              rows={matrixTokens}
              cols={matrixTokens}
              values={displayedMatrix}
              activeRow={selectedRow}
              onSelectRow={setSelectedRow}
              label="注意力权重热力矩阵，点击任意行查看分布"
            />
          }
          controls={
            <>
              <FocalStat
                kicker={`ROW 0${selectedRow + 1} · ${matrixTokens[selectedRow]}`}
                value={`${((displayedMatrix[selectedRow].filter((v): v is number => v !== null).reduce((a, b) => Math.max(a, b), 0)) * 100).toFixed(1)}%`}
                sub={causalMask ? `因果可见 ${selectedRow + 1} 项` : "双向全可见"}
              />
              <WeightBars
                label={`${matrixTokens[selectedRow]} 的归一化权重`}
                items={matrixTokens.map((tok, c) => {
                  const val = displayedMatrix[selectedRow][c];
                  return {
                    id: `wb-${c}`,
                    label: tok,
                    value: val ?? 0,
                    blocked: val === null,
                    baseline: showBaseline && causalMask ? fullMatrix[selectedRow][c] : undefined,
                    color: `var(--ik-data-${(c % 6) + 1})`,
                  };
                })}
              />
              <Toggle
                label="启用因果遮罩（屏蔽未来位置）"
                hint="观察斜纹遮罩如何把被屏蔽项的权重重新分配给可见词"
                checked={causalMask}
                onChange={setCausalMask}
              />
              <Toggle
                label="显示双向原权重刻度线（baseline）"
                checked={showBaseline}
                disabled={!causalMask}
                onChange={setShowBaseline}
              />
            </>
          }
        />
        <CodePeek
          label="查看 MatrixGrid + WeightBars 用法代码"
          code={`import { MatrixGrid, WeightBars } from "@kit";

<MatrixGrid cornerLabel="↓ Q" rows={tokens} cols={tokens} values={matrix} activeRow={row} onSelectRow={setRow} />
<WeightBars items={tokens.map((t, i) => ({ id: t, label: t, value: matrix[row][i] ?? 0, baseline: full[row][i] }))} />`}
        />
      </FigureFrame>

      {/* 9. v0.4 Editorial Grammar: FigureFrame variants + FocalStat + ReadoutList + QuizCheck */}
      <FigureFrame
        id="kit-editorial"
        variant={frameVariant}
        number="KIT 09 / EDITORIAL"
        title="FocalStat · ReadoutList · QuizCheck · 图板变体"
        subtitle="按文章节奏在 default（完整标题栏）、slim（极细单行栏）与 bare（无顶栏）之间自由切换。"
      >
        <SplitStage
          media={
            <div style={{ padding: "1.4rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <FocalStat kicker="EDITORIAL METRIC" value="94.2%" sub="Δ +3.8% · 印刷级等宽读数" />
              <p className="ik-note">
                切换到 <code>slim</code> 或 <code>bare</code> 后，图板立即退去冗余标题壳，让图形与右侧大号衬线主读数直接唱主角。
              </p>
              <ReadoutList
                items={[
                  { id: "r1", label: "主色变量 --ik-accent", value: activeAccentColor, dotColor: "var(--ik-accent)" },
                  { id: "r2", label: "辅助暖色 --ik-accent-2", value: "var(--ik-data-2)", dotColor: "var(--ik-accent-2)", tone: "warn" },
                  { id: "r3", label: "当前主题模式", value: `${themeMode} · ${frameVariant}`, tone: "default" },
                ]}
              />
            </div>
          }
          controls={
            <>
              <Segmented<FigureFrameVariant>
                label="切换 FigureFrame variant"
                value={frameVariant}
                onChange={setFrameVariant}
                options={[
                  { value: "default", label: "default" },
                  { value: "slim", label: "slim" },
                  { value: "bare", label: "bare" },
                ]}
              />
              <Slider
                layout="inline"
                label="单行滑块 (inline)"
                value={temp}
                defaultValue={1.0}
                min={0.3}
                max={3.0}
                step={0.1}
                format={(v) => v.toFixed(1)}
                onChange={setTemp}
              />
            </>
          }
        />
        <CodePeek
          label="查看印刷排版与 QuizCheck 用法代码"
          code={`import { FigureFrame, FocalStat, ReadoutList, QuizCheck } from "@kit";

<FigureFrame variant="slim" number="FIG. 01 / MODEL" title="核心读数">
  <FocalStat kicker="METRIC" value="94.2%" sub="Δ +3.8%" />
  <ReadoutList items={[{ label: "参数量", value: "17", dotColor: "var(--ik-accent)" }]} />
</FigureFrame>
<QuizCheck badge="CHECK / 01" question="..." options={["A", "B"]} answerIndex={0} explanation="..." />`}
        />
      </FigureFrame>

      <QuizCheck
        badge="CHECK / KIT 09"
        question="当全屏实验室使用 <Workspace> 时，还需要再往里套一层 <FigureFrame> 吗？"
        options={["不需要，单层更清爽", "需要再套一层"]}
        answerIndex={0}
        explanation="Workspace 本身已具备单层纸面图板样式，直接放工具条和 SplitStage 可避免卡片套卡片。"
      />

      {/* 10. v0.5 useSpring + CompareCurtain + TimelineScrubber + useUrlState */}
      <div ref={timelineRootRef}>
        <FigureFrame
          id="kit-motion"
          variant="slim"
          number="KIT 10 / MOTION, CURTAIN & TIMELINE"
          title="useSpring · CompareCurtain · TimelineScrubber · useUrlState"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <SplitStage
              ratio="wide"
              media={
                <CompareCurtain
                  beforeLabel="平滑矢量（高精）"
                  afterLabel="量化近似（低秩）"
                  value={kit10Url.state.curtain}
                  onChange={(curtain) => kit10Url.patch({ curtain })}
                  before={
                    <svg viewBox="0 0 460 288" style={{ background: "var(--ik-paper)" }} role="img" aria-label="高精度等密度椭圆">
                      {[2.1, 1.5, 1.0, 0.55].map((m) => (
                        <ellipse
                          key={m}
                          cx="230"
                          cy="144"
                          rx={smoothRx * m}
                          ry={smoothRy * m}
                          transform={`rotate(${smoothDeg} 230 144)`}
                          fill="var(--ik-accent)"
                          fillOpacity={m === 1 ? 0.16 : 0.05}
                          stroke="var(--ik-accent)"
                          strokeWidth={m === 1 ? 2.4 : 1.1}
                          strokeDasharray={m > 1.2 ? "4 4" : undefined}
                        />
                      ))}
                      <circle cx="230" cy="144" r="4.5" fill="var(--ik-accent)" />
                    </svg>
                  }
                  after={
                    <svg
                      viewBox="0 0 460 288"
                      style={{ background: "color-mix(in srgb, var(--ik-accent-2) 7%, var(--ik-paper))" }}
                      role="img"
                      aria-label="低秩近似网格"
                    >
                      {Array.from({ length: 12 }, (_, gx) =>
                        Array.from({ length: 8 }, (_, gy) => {
                          const cx = 36 + gx * 35;
                          const cy = 28 + gy * 33;
                          const dx = cx - 230;
                          const dy = cy - 144;
                          const rad = (-smoothDeg * Math.PI) / 180;
                          const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
                          const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
                          const d2 = (rx / Math.max(12, smoothRx)) ** 2 + (ry / Math.max(12, smoothRy)) ** 2;
                          const alpha = Math.max(0.06, Math.min(0.85, Math.exp(-d2 * 0.75)));
                          return (
                            <rect
                              key={`${gx}-${gy}`}
                              x={cx - 13}
                              y={cy - 12}
                              width="26"
                              height="24"
                              rx="3"
                              fill="var(--ik-accent-2)"
                              fillOpacity={alpha * 0.65}
                            />
                          );
                        }),
                      )}
                    </svg>
                  }
                />
              }
              controls={
                <>
                  <FocalStat
                    kicker="SPRING MORPH · USE_SPRING"
                    value={`${smoothRx.toFixed(0)} × ${smoothRy.toFixed(0)}`}
                    sub={`倾角 ${smoothDeg.toFixed(1)}° · 拉帘 ${kit10Url.state.curtain}%`}
                  />
                  <p className="ik-note">
                    切换下方预设时，长短轴与倾角通过 <code>useSpring</code> 阻尼插值丝滑过渡，并在系统开启「减少动态效果」时自动瞬时到位。
                  </p>
                  <Segmented<string>
                    label="弹簧变形预设"
                    value={kit10Url.state.shape}
                    onChange={(shape) => kit10Url.patch({ shape })}
                    options={[
                      { value: "circle", label: "正圆" },
                      { value: "ellipse", label: "斜椭圆" },
                      { value: "tilted", label: "反倾细长" },
                    ]}
                  />
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                    <button type="button" className="ik-btn" onClick={() => void kit10Url.copyShareUrl()}>
                      {kit10Url.copied ? "已复制实验链接 ✓" : "复制当前状态链接"}
                    </button>
                    <button type="button" className="ik-btn" onClick={() => kit10Url.reset()}>
                      重置参数 ↺
                    </button>
                  </div>
                </>
              }
            />

            <TimelineScrubber
              step={kit10Url.state.step}
              maxStep={8}
              onStepChange={(step) => {
                setTimelinePlaying(false);
                kit10Url.patch({ step });
              }}
              playing={timelinePlaying}
              onTogglePlay={() => {
                if (kit10Url.state.step >= 8) kit10Url.patch({ step: 0 });
                setTimelinePlaying((p) => !p);
              }}
              onReset={() => {
                setTimelinePlaying(false);
                kit10Url.patch({ step: 0 });
              }}
              milestones={timelineMilestones}
              status={`阶段 ${kit10Url.state.step} / 8`}
            />

            <CodePeek
              label="查看 @kit v0.5 组合用法代码"
              code={`import { CompareCurtain, TimelineScrubber, useSpring, useUrlState } from "@kit";

const { state, patch, copyShareUrl } = useUrlState("lab", { shape: "ellipse", step: 2 });
const smoothRx = useSpring(state.shape === "circle" ? 56 : 86);

<CompareCurtain before={<HighResSvg rx={smoothRx} />} after={<QuantizedSvg />} />
<TimelineScrubber step={state.step} maxStep={8} onStepChange={(step) => patch({ step })} />`}
            />
          </div>
        </FigureFrame>
      </div>

      {/* 11. v0.6 FlowRibbons + Multi-Template CLI Reference */}
      <FigureFrame
        id="kit-ribbons"
        variant="slim"
        number="KIT 11 / FLOW RIBBONS"
        title="FlowRibbons · 编织流线图与多模板脚手架"
      >
        <SplitStage
          ratio="wide"
          media={
            <FlowRibbons
              sources={ribbonSources.map((s, i) => ({
                id: `src-${i}`,
                label: s,
                badge: `${(activeIncoming[i] * 100).toFixed(1)}%`,
              }))}
              targets={ribbonTargets.map((t, i) => ({ id: `tgt-${i}`, label: t }))}
              flows={ribbonFlows}
              activeTarget={ribbonTarget}
              onSelectTarget={setRibbonTarget}
              label="四路特征向四个路由目标的加权流线编织图，点击底部目标可切换聚焦"
            />
          }
          controls={
            <>
              <FocalStat
                kicker={`TARGET 0${ribbonTarget + 1} · ${ribbonTargets[ribbonTarget]}`}
                value={`${(Math.max(...activeIncoming) * 100).toFixed(1)}%`}
                sub={`峰值来源 · T = ${ribbonTemp.toFixed(2)}`}
              />
              <p className="ik-note">
                直接点击左侧底部任意目标栏（或用下方按钮切换），高亮它的全部入向流线；调低温度 T 观察路由权重如何迅速向单一来源集中。
              </p>
              <Segmented<string>
                label="聚焦目标节点"
                size="sm"
                value={String(ribbonTarget)}
                onChange={(v) => setRibbonTarget(Number(v))}
                options={ribbonTargets.map((t, i) => ({ value: String(i), label: t }))}
              />
              <Slider
                layout="inline"
                label="路由温度 T"
                value={ribbonTemp}
                defaultValue={1.0}
                min={0.35}
                max={2.4}
                step={0.05}
                format={(v) => v.toFixed(2)}
                onChange={setRibbonTemp}
              />
            </>
          }
        />
        <CodePeek
          label="查看 FlowRibbons 与多模板脚手架命令"
          code={`import { FlowRibbons } from "@kit";

<FlowRibbons
  sources={[{ id: "s0", label: "语义", badge: "48.2%" }, ...]}
  targets={[{ id: "t0", label: "推理" }, ...]}
  flows={[{ from: 0, to: 1, weight: 0.48 }, ...]}
  activeTarget={active}
  onSelectTarget={setActive}
/>

# 一键生成新交互文章（支持 lab / scrolly / matrix 三种模板）
npm run interactive:new -- --slug rope-attention --title "旋转位置编码 RoPE" --template matrix`}
        />
      </FigureFrame>
    </div>
  );
}
