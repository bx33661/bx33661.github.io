import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  BarChart,
  Callout,
  DragHandle,
  FigureFrame,
  FormulaLine,
  GridAxes,
  MetricStrip,
  PlayBar,
  PlotCanvas,
  ScrollyStage,
  Segmented,
  SignedMeter,
  Slider,
  Sparkline,
  SplitStage,
  SvgStage,
  Toggle,
  Workspace,
  createInteractiveStore,
  createPlot,
  divergingColor,
  sequentialColor,
  snap,
  useAnimationLoop,
  useStore,
  type CanvasDrawInfo,
} from "./index";

type AccentKey = "teal" | "terracotta" | "indigo" | "forest";

const ACCENTS: Record<AccentKey, { label: string; color: string }> = {
  teal: { label: "深青", color: "#1c6b7c" },
  terracotta: { label: "赤陶", color: "#c25128" },
  indigo: { label: "靛蓝", color: "#3d52a0" },
  forest: { label: "松绿", color: "#1d6f52" },
};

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

  const scopeStyle = {
    "--ik-accent": ACCENTS[accentKey].color,
    "--ik-accent-soft": `color-mix(in srgb, ${ACCENTS[accentKey].color} 14%, transparent)`,
  } as CSSProperties;

  return (
    <div className="ik-scope" style={scopeStyle}>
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

      {/* 2. Workspace */}
      <FigureFrame
        id="kit-workspace"
        number="KIT 02"
        title="Workspace · 原生 <dialog> 全屏实验室"
        subtitle="在内联与全屏之间切换时不卸载 React 子树，实验状态与画布完全保留。"
      >
        <Workspace id="kit-demo-lab" title="全屏实验室样本">
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--ik-ink-muted)" }}>
              点击右上角「全屏实验室」切换为原生模态弹窗，按 Esc 或「退出全屏」回到原滚动位置。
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
      </FigureFrame>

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
    </div>
  );
}
