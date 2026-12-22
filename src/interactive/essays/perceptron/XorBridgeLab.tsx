import { useId, useMemo, useRef, useState } from "react";
import {
  FigureFrame,
  GridAxes,
  MathLabel,
  PlayBar,
  QuizCheck,
  ReadoutList,
  Segmented,
  Slider,
  SplitStage,
  SvgStage,
  createPlot,
  svgNumber,
  useAnimationLoop,
  useSpring,
} from "@kit";
import {
  GATE_POINTS,
  clipHyperplaneToBox,
  runPerceptronTrace,
  xorHiddenCoords,
  xorHiddenTransform,
  type Hyperplane,
} from "./model";
import "./perceptron.css";

type XorMode = "and" | "or" | "xor" | "mlp" | "lift";

const GATE_DOMAIN: readonly [number, number] = [-0.45, 1.45];

const FIXED_LINES: Record<"and" | "or" | "mlp", Hyperplane> = {
  and: { w1: 1, w2: 1, b: -1.5 },
  or: { w1: 1, w2: 1, b: -0.5 },
  mlp: { w1: 1, w2: 1, b: -1.5 }, // AND(h1, h2) in hidden (h1, h2) space
};

export default function XorBridgeLab() {
  const [mode, setMode] = useState<XorMode>("mlp");
  const [morphPct, setMorphPct] = useState(100);
  const [xorStep, setXorStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const accumRef = useRef(0);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const smoothMorph = useSpring(morphPct, { stiffness: 170, damping: 24, precision: 0.05 });
  const t = Math.max(0, Math.min(1, smoothMorph / 100));

  const xorTrace = useMemo(
    () => runPerceptronTrace(GATE_POINTS.xor, { lr: 0.5, init: { w1: 0.2, w2: -0.3, b: 0.1 }, maxSteps: 28 }),
    [],
  );

  useAnimationLoop(
    (dt) => {
      accumRef.current += dt;
      if (accumRef.current >= 0.36) {
        accumRef.current = 0;
        setXorStep((s) => (s + 1) % xorTrace.steps.length);
      }
    },
    { playing: playing && mode === "xor", rootRef },
  );

  const plot = useMemo(
    () =>
      createPlot({
        width: 460,
        height: 356,
        pad: { top: 24, right: 26, bottom: 34, left: 46 },
        xDomain: GATE_DOMAIN,
        yDomain: GATE_DOMAIN,
      }),
    [],
  );

  const activePlane = useMemo(() => {
    if (mode === "and") return FIXED_LINES.and;
    if (mode === "or") return FIXED_LINES.or;
    if (mode === "mlp") return FIXED_LINES.mlp;
    if (mode === "xor") return xorTrace.steps[xorStep].w;
    return null;
  }, [mode, xorStep, xorTrace]);

  const clipped = useMemo(
    () => (activePlane ? clipHyperplaneToBox(activePlane, GATE_DOMAIN, GATE_DOMAIN) : null),
    [activePlane],
  );

  // Isometric projection helper for 3D lift mode phi(x) = (x1, x2, x1 * x2)
  function project3d(x1: number, x2: number, x3: number) {
    const cx = 230;
    const cy = 248;
    const sx = cx + (x1 - x2) * 124;
    const sy = cy - (x1 + x2) * 56 - x3 * 122;
    return { x: sx, y: sy };
  }

  function switchMode(next: XorMode) {
    setPlaying(false);
    accumRef.current = 0;
    setMode(next);
  }

  const xorCurrent = xorTrace.steps[xorStep];

  return (
    <div ref={rootRef}>
      <FigureFrame
        id="perc-xor"
        className="essay-perc"
        number="FIG. 06 · 1969 寒冬与多层破壁"
        title="从单层 XOR 死循环，到隐藏层折叠空间与 3D 特征升维"
        caption="切到「XOR 单层」点击播放，观察分界线永无止境地来回震荡；切到「两层折叠」并拖动折叠进度，看隐藏层 (h₁, h₂) = (OR, NAND) 如何把交叉的四点折成直线可分。"
      >
        <div className="perc-lab-bar">
          <Segmented
            value={mode}
            label="切换逻辑门与破壁模式"
            options={[
              { value: "and", label: "AND" },
              { value: "or", label: "OR" },
              { value: "xor", label: "XOR 单层死循环" },
              { value: "mlp", label: "两层折叠 (MLP)" },
              { value: "lift", label: "3D 升维 φ(x)" },
            ]}
            onChange={(v) => switchMode(v as XorMode)}
          />
        </div>

        <SplitStage
          ratio="wide"
          media={
            mode === "lift" ? (
              <SvgStage width={460} height={356} label="将 XOR 映射至三维特征空间 (x₁, x₂, x₁x₂) 后用平面切分">
                {/* Base square at z = 0 */}
                {(() => {
                  const p00 = project3d(0, 0, 0);
                  const p10 = project3d(1, 0, 0);
                  const p11 = project3d(1, 1, 0);
                  const p01 = project3d(0, 1, 0);
                  const planeA = project3d(-0.15, 0.55, 0.25);
                  const planeB = project3d(0.55, -0.15, 0.25);
                  const planeC = project3d(1.18, 0.48, 0.72);
                  const planeD = project3d(0.48, 1.18, 0.72);
                  const liftPts = [
                    { id: "(0,0,0)", x1: 0, x2: 0, x3: 0, label: -1 as const },
                    { id: "(0,1,0)", x1: 0, x2: 1, x3: 0, label: 1 as const },
                    { id: "(1,0,0)", x1: 1, x2: 0, x3: 0, label: 1 as const },
                    { id: "(1,1,1)", x1: 1, x2: 1, x3: 1, label: -1 as const },
                  ];
                  const zAxisTop = project3d(0, 0, 1.25);
                  return (
                    <>
                      <polygon
                        points={`${svgNumber(p00.x)},${svgNumber(p00.y)} ${svgNumber(p10.x)},${svgNumber(p10.y)} ${svgNumber(p11.x)},${svgNumber(p11.y)} ${svgNumber(p01.x)},${svgNumber(p01.y)}`}
                        fill="var(--ik-ink)"
                        fillOpacity="0.04"
                        stroke="var(--ik-line-strong)"
                        strokeWidth="1.2"
                      />
                      {/* z = x1*x2 vertical axis */}
                      <line
                        x1={svgNumber(p00.x)}
                        y1={svgNumber(p00.y)}
                        x2={svgNumber(zAxisTop.x)}
                        y2={svgNumber(zAxisTop.y)}
                        stroke="var(--ik-ink-muted)"
                        strokeWidth="1.4"
                        strokeDasharray="4 3"
                      />
                      <MathLabel x={svgNumber(zAxisTop.x + 12)} y={svgNumber(zAxisTop.y + 4)} size={11}>
                        x₃ = x₁·x₂
                      </MathLabel>

                      {/* Lifting stem for (1,1) -> (1,1,1) */}
                      <line
                        x1={svgNumber(p11.x)}
                        y1={svgNumber(p11.y)}
                        x2={svgNumber(project3d(1, 1, 1).x)}
                        y2={svgNumber(project3d(1, 1, 1).y)}
                        stroke="var(--ik-accent-2)"
                        strokeWidth="2.2"
                        strokeDasharray="4 3"
                      />

                      {/* Separating 3D plane */}
                      <polygon
                        points={`${svgNumber(planeA.x)},${svgNumber(planeA.y)} ${svgNumber(planeB.x)},${svgNumber(planeB.y)} ${svgNumber(planeC.x)},${svgNumber(planeC.y)} ${svgNumber(planeD.x)},${svgNumber(planeD.y)}`}
                        fill="var(--ik-accent)"
                        fillOpacity="0.16"
                        stroke="var(--ik-accent)"
                        strokeWidth="2"
                      />

                      {liftPts.map((pt) => {
                        const s = project3d(pt.x1, pt.x2, pt.x3);
                        return (
                          <g key={pt.id}>
                            {pt.label === 1 ? (
                              <circle
                                cx={svgNumber(s.x)}
                                cy={svgNumber(s.y)}
                                r="7.5"
                                fill="var(--ik-accent)"
                                stroke="var(--ik-paper)"
                                strokeWidth="2.2"
                              />
                            ) : (
                              <rect
                                x={svgNumber(s.x - 6)}
                                y={svgNumber(s.y - 6)}
                                width="12"
                                height="12"
                                transform={`rotate(45 ${svgNumber(s.x)} ${svgNumber(s.y)})`}
                                fill="var(--ik-accent-2)"
                                stroke="var(--ik-paper)"
                                strokeWidth="2.2"
                              />
                            )}
                            <MathLabel x={svgNumber(s.x + 16)} y={svgNumber(s.y - 10)} size={11}>
                              {pt.id}
                            </MathLabel>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </SvgStage>
            ) : (
              <SvgStage width={460} height={356} label="逻辑门线性可分性与两层隐藏空间折叠图">
                <defs>
                  <clipPath id={`${uid}-clip`}>
                    <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
                  </clipPath>
                </defs>

                <GridAxes
                  plot={plot}
                  xLabel={mode === "mlp" && t > 0.5 ? "h₁ (OR)" : "x₁"}
                  yLabel={mode === "mlp" && t > 0.5 ? "h₂ (NAND)" : "x₂"}
                />

                <g clipPath={`url(#${uid}-clip)`}>
                  {/* Show positive half-space and boundary */}
                  {clipped && (mode !== "mlp" || t > 0.15) && (
                    <>
                      <polygon
                        points={clipped.positivePoly
                          .map((p) => {
                            const s = plot.toScreen(p.x, p.y);
                            return `${svgNumber(s.x)},${svgNumber(s.y)}`;
                          })
                          .join(" ")}
                        fill="var(--ik-accent)"
                        fillOpacity={mode === "mlp" ? svgNumber(0.11 * t) : 0.11}
                      />
                      {clipped.line && (
                        <line
                          x1={svgNumber(plot.toScreen(clipped.line[0].x, clipped.line[0].y).x)}
                          y1={svgNumber(plot.toScreen(clipped.line[0].x, clipped.line[0].y).y)}
                          x2={svgNumber(plot.toScreen(clipped.line[1].x, clipped.line[1].y).x)}
                          y2={svgNumber(plot.toScreen(clipped.line[1].x, clipped.line[1].y).y)}
                          stroke={mode === "xor" ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                          strokeOpacity={mode === "mlp" ? svgNumber(Math.min(1, t * 1.25)) : 1}
                          strokeWidth="2.8"
                          strokeDasharray={mode === "xor" ? "6 4" : undefined}
                        />
                      )}
                    </>
                  )}

                  {/* In MLP mode, draw subtle motion trails from (x1,x2) to (h1,h2) */}
                  {mode === "mlp" &&
                    GATE_POINTS.xor.map((pt) => {
                      const from = plot.toScreen(pt.x, pt.y);
                      const dest = xorHiddenCoords(pt.x, pt.y);
                      const to = plot.toScreen(dest.h1, dest.h2);
                      return (
                        <line
                          key={`trail-${pt.id}`}
                          x1={svgNumber(from.x)}
                          y1={svgNumber(from.y)}
                          x2={svgNumber(to.x)}
                          y2={svgNumber(to.y)}
                          stroke="var(--ik-ink-muted)"
                          strokeOpacity="0.35"
                          strokeWidth="1.4"
                          strokeDasharray="3 3"
                        />
                      );
                    })}

                  {/* Gate corners */}
                  {(mode === "and" ? GATE_POINTS.and : mode === "or" ? GATE_POINTS.or : GATE_POINTS.xor).map((pt) => {
                    const pos = mode === "mlp" ? xorHiddenTransform(pt.x, pt.y, t) : { x: pt.x, y: pt.y };
                    // Slightly offset overlapping (0,1) and (1,0) when fully morphed to (1,1) so both remain visible
                    const jitterX = mode === "mlp" && pt.id === "(0,1)" ? -0.04 * t : mode === "mlp" && pt.id === "(1,0)" ? 0.04 * t : 0;
                    const jitterY = mode === "mlp" && pt.id === "(0,1)" ? 0.03 * t : mode === "mlp" && pt.id === "(1,0)" ? -0.03 * t : 0;
                    const s = plot.toScreen(pos.x + jitterX, pos.y + jitterY);
                    return (
                      <g key={pt.id}>
                        {pt.label === 1 ? (
                          <circle
                            cx={svgNumber(s.x)}
                            cy={svgNumber(s.y)}
                            r="8"
                            fill="var(--ik-accent)"
                            stroke="var(--ik-paper)"
                            strokeWidth="2.4"
                          />
                        ) : (
                          <rect
                            x={svgNumber(s.x - 6.5)}
                            y={svgNumber(s.y - 6.5)}
                            width="13"
                            height="13"
                            transform={`rotate(45 ${svgNumber(s.x)} ${svgNumber(s.y)})`}
                            fill="var(--ik-accent-2)"
                            stroke="var(--ik-paper)"
                            strokeWidth="2.4"
                          />
                        )}
                        <MathLabel
                          x={svgNumber(s.x + (mode === "mlp" && pt.id === "(1,0)" ? -26 : mode === "mlp" && pt.id === "(0,1)" ? 22 : pt.x > 0.5 ? -26 : 18))}
                          y={svgNumber(s.y + (mode === "mlp" && pt.id === "(1,0)" ? 20 : -12))}
                          size={11}
                        >
                          {pt.id}
                        </MathLabel>
                      </g>
                    );
                  })}
                </g>
              </SvgStage>
            )
          }
          controls={
            <>
              {mode === "mlp" && (
                <>
                  <h3 className="perc-panel-h3">隐藏层把平面折了一道弯</h3>
                  <Slider
                    label="隐藏层折叠进度"
                    value={morphPct}
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={100}
                    marks={[
                      { value: 0, label: "原平面 (x₁,x₂)" },
                      { value: 100, label: "隐藏层 (h₁,h₂)" },
                    ]}
                    format={(v) => `${v}%`}
                    onChange={setMorphPct}
                  />
                  <ReadoutList
                    items={[
                      { label: "(0, 0) → (h₁, h₂)", value: "(0, 1) · 负类", dotColor: "var(--ik-accent-2)" },
                      { label: "(0, 1) → (h₁, h₂)", value: "(1, 1) · 正类", dotColor: "var(--ik-accent)" },
                      { label: "(1, 0) → (h₁, h₂)", value: "(1, 1) · 正类", dotColor: "var(--ik-accent)" },
                      { label: "(1, 1) → (h₁, h₂)", value: "(1, 0) · 负类", dotColor: "var(--ik-accent-2)" },
                    ]}
                  />
                  <p className="perc-hint-row">
                    两个正类角点 <code>(0,1)</code> 与 <code>(1,0)</code> 在隐藏空间里折叠到同一个角落{" "}
                    <code>(1,1)</code>，输出层只需一条直线 <code>h₁ + h₂ − 1.5 = 0</code> 即可完美切分。
                  </p>
                </>
              )}

              {mode === "xor" && (
                <>
                  <h3 className="perc-panel-h3">单层感知机的周期死循环</h3>
                  <PlayBar
                    playing={playing}
                    onToggle={() => setPlaying((p) => !p)}
                    onStep={() => setXorStep((s) => (s + 1) % xorTrace.steps.length)}
                    onReset={() => {
                      setPlaying(false);
                      setXorStep(0);
                    }}
                    status={`第 ${xorStep} 步 · 错 ${xorCurrent.mistakes}/4`}
                  />
                  <ReadoutList
                    items={[
                      { label: "当前权重 w", value: `(${xorCurrent.w.w1.toFixed(2)}, ${xorCurrent.w.w2.toFixed(2)})` },
                      { label: "当前偏置 b", value: xorCurrent.w.b.toFixed(2) },
                      { label: "当前误分类数", value: `${xorCurrent.mistakes} / 4`, dotColor: "var(--ik-accent-2)" },
                      { label: "是否收敛", value: "永不收敛（线性不可分）" },
                    ]}
                  />
                </>
              )}

              {(mode === "and" || mode === "or") && (
                <>
                  <h3 className="perc-panel-h3">{mode === "and" ? "AND 门：一条直线轻松搞定" : "OR 门：一条直线轻松搞定"}</h3>
                  <ReadoutList
                    items={[
                      { label: "分界方程", value: mode === "and" ? "x₁ + x₂ − 1.5 = 0" : "x₁ + x₂ − 0.5 = 0", dotColor: "var(--ik-accent)" },
                      { label: "分类准确率", value: "4 / 4 (100%)" },
                      { label: "可分性", value: "线性可分" },
                    ]}
                  />
                  <p className="perc-hint-row">
                    只要能把正类与负类各自装进凸包的互不相交区域，单层感知机就能在有限步内找到分界线。
                  </p>
                </>
              )}

              {mode === "lift" && (
                <>
                  <h3 className="perc-panel-h3">特征升维：把 (1, 1) 抬离桌面</h3>
                  <ReadoutList
                    items={[
                      { label: "特征映射 φ(x)", value: "(x₁, x₂, x₁·x₂)" },
                      { label: "唯一抬起的点", value: "(1, 1) → (1, 1, 1)", dotColor: "var(--ik-accent-2)" },
                      { label: "三维切分平面", value: "x₁ + x₂ − 2x₃ − 0.5 = 0", dotColor: "var(--ik-accent)" },
                    ]}
                  />
                  <p className="perc-hint-row">
                    这正是核方法（Kernel Trick）与特征工程的精髓：在低维打结的数据，多加一维非线性坐标就能用一张平坦的纸切开。
                  </p>
                </>
              )}
            </>
          }
        />

        <QuizCheck
          badge="CHECK / 01"
          question="既然两层感知机就能解决 XOR，为什么 1958–1970 年代人们却无法用梯度法自动训练多层感知机？"
          options={[
            "当时算力连 4 个样本都算不动",
            "阶跃函数 sign(z) 几乎处处导数为 0，误差无法逐层反传",
            "两层感知机存在无解的局部极小值",
          ]}
          answerIndex={1}
          explanation="硬阈值 sign(z) 在 z ≠ 0 处导数恒为 0、在 z = 0 处不可导，链式法则在这里直接断流。直到把 sign 换成平滑的 Sigmoid / ReLU 并配合反向传播，多层网络才真正活了起来。"
        />
      </FigureFrame>
    </div>
  );
}
