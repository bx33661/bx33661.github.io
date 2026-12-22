import { useId, useMemo, useState } from "react";
import {
  Challenge,
  Derivation,
  Experiment,
  FigureFrame,
  FormulaLine,
  Observation,
  PredictFirst,
  ReadoutList,
  Segmented,
  Slider,
  SplitStage,
  SvgStage,
  TimelineScrubber,
  clamp,
  svgNumber,
  useExperiment,
  type ExperimentMetric,
  type ExperimentSpec,
} from "@kit";
import { computeNineParamPass } from "./model";
import "./neural.css";

type BackpropInputs = {
  w11: number;
  w21: number;
  branch: number; // 0 = top (w11), 1 = bottom (w21)
};

const spec: ExperimentSpec<BackpropInputs> = {
  id: "nn-backprop",
  revision: 1,
  defaults: { w11: 0.5, w21: 0.5, branch: 1 },
  normalize: ({ w11, w21, branch }) => ({
    w11: clamp(Number(w11.toFixed(2)), -1.5, 2.5),
    w21: clamp(Number(w21.toFixed(2)), -1.5, 2.5),
    branch: branch >= 0.5 ? 1 : 0,
  }),
};

const metrics: readonly ExperimentMetric<BackpropInputs>[] = [
  { label: "w₁₁", value: (i) => i.w11, format: (v) => Number(v).toFixed(2) },
  { label: "w₂₁", value: (i) => i.w21, format: (v) => Number(v).toFixed(2) },
  {
    label: "∂L/∂w₁₁",
    value: (i) => computeNineParamPass(i.w11, i.w21).dL_dw11,
    format: (v) => `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(4)}`,
  },
  {
    label: "∂L/∂w₂₁",
    value: (i) => computeNineParamPass(i.w11, i.w21).dL_dw21,
    format: (v) => `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(4)}`,
  },
];

const REVERSE_MILESTONES = [
  { step: 0, label: "R1 输出误差" },
  { step: 1, label: "R2 出边与隐藏" },
  { step: 2, label: "R3 穿 tanh 阀" },
  { step: 3, label: "R4 全部入边" },
  { step: 4, label: "R5 更新对照" },
] as const;

export default function BackpropStepperLab() {
  const session = useExperiment(spec);
  const { current, patch } = session;
  const [rStep, setRStep] = useState(3);
  const [activeFactor, setActiveFactor] = useState(2);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const pass = useMemo(() => computeNineParamPass(current.w11, current.w21, 0.2), [current.w11, current.w21]);
  const isBottom = current.branch === 1;

  const factors = isBottom
    ? [
        { name: "p − y", val: pass.dL_ds, hint: "出口误差（损失对分数 s 的导数）" },
        { name: "v₂", val: pass.v2, hint: "负出边权重把方向翻转为正" },
        { name: "1 − h₂²", val: pass.dtanh2, hint: "tanh(0)=0 恰在最陡坡心，斜率 = 1" },
        { name: "x₁", val: pass.x1, hint: "输入 x₁ = 1，直接保留符号与幅值" },
      ]
    : [
        { name: "p − y", val: pass.dL_ds, hint: "出口误差（两路共用同一个输出梯度）" },
        { name: "v₁", val: pass.v1, hint: "正出边权重，方向不变" },
        { name: "1 − h₁²", val: pass.dtanh1, hint: "上路已略饱和，斜率折损到 0.42" },
        { name: "x₁", val: pass.x1, hint: "输入 x₁ = 1，直接保留符号与幅值" },
      ];

  const activeGrad = isBottom ? pass.dL_dw21 : pass.dL_dw11;
  const challengeComplete = Math.abs(pass.dL_dw11) < 0.01 && current.w11 > 1.2;

  const pos = {
    x1: { x: 64, y: 98 },
    x2: { x: 64, y: 222 },
    h1: { x: 220, y: 98 },
    h2: { x: 220, y: 222 },
    s: { x: 374, y: 160 },
    L: { x: 486, y: 160 },
  };

  return (
    <section id="nn-backprop" className="essay-nn">
      <Experiment session={session} metrics={metrics}>
        <FigureFrame
          number="FIG. 05 · 反向传播五步倒序代入（BACKWARD PASS）"
          title="保留蓝色前向缓存，沿着橙色箭头一步步算齐全部 9 个梯度"
          caption="先完成直觉预测，再点按 R1 → R5 倒序追踪误差如何从出口 L 一步步穿回第一层。点击右侧「四因子按钮」可点亮计算图上对应的那一段乘数。"
        >
          <PredictFirst
            question="在初值 w₁₁ = w₂₁ = 0.5 下，下路隐藏输出 h₂ = 0。如果只允许更新一条边，改哪条能让损失降得更多？"
            options={["改上路 w₁₁", "改下路 w₂₁", "下路 h₂ = 0，改 w₂₁ 没用"]}
            answerIndex={1}
            onVerify={() => {
              patch({ w11: 0.5, w21: 0.5, branch: 1 });
              setRStep(4);
            }}
            explanation={
              <>
                反直觉的答案是<strong>改下路 w₂₁</strong>！<code>h₂ = 0</code> 只让<strong>出边 v₂</strong>
                梯度归零；对<strong>入边 w₂₁</strong>来说，它恰恰踩在 <code>tanh</code> 最陡峭的坡心（斜率{" "}
                <code>1.00</code>），梯度 <code>+0.3183</code> 是上路的 2.4 倍，单步降损是上路的 5.7 倍！
              </>
            }
          />

          <TimelineScrubber
            step={rStep}
            maxStep={4}
            onStepChange={setRStep}
            milestones={REVERSE_MILESTONES}
            status={REVERSE_MILESTONES[rStep].label}
            label="反向传播倒序步骤"
          />

          <SplitStage
            ratio="wide"
            media={
              <SvgStage width={540} height={316} label="9 参数神经网络反向传播倒序计算图">
                <defs>
                  <marker id={`${uid}-bwd`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent-2)" />
                  </marker>
                </defs>

                {/* L -> s (R1, factor 0) */}
                <g
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setRStep(0);
                    setActiveFactor(0);
                  }}
                >
                  <line
                    x1={pos.L.x - 28}
                    y1={pos.L.y}
                    x2={pos.s.x + 30}
                    y2={pos.s.y}
                    stroke="var(--ik-accent-2)"
                    strokeWidth={activeFactor === 0 ? 4 : 2.6}
                    markerEnd={`url(#${uid}-bwd)`}
                  />
                  <text x="430" y="146" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="10.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                    {pass.dL_ds.toFixed(3)}
                  </text>
                </g>

                {/* s -> h1, h2 (R2, factor 1) */}
                {[
                  { to: pos.h1, v: pass.v1, gOut: pass.dL_dv1, dy: -14, isCur: !isBottom },
                  { to: pos.h2, v: pass.v2, gOut: pass.dL_dv2, dy: 18, isCur: isBottom },
                ].map((e, idx) => {
                  const active = rStep >= 1;
                  const focus = active && e.isCur && activeFactor === 1;
                  return (
                    <g
                      key={idx}
                      opacity={active ? (e.isCur ? 1 : 0.45) : 0.2}
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        patch({ branch: idx });
                        setRStep(Math.max(rStep, 1));
                        setActiveFactor(1);
                      }}
                    >
                      <line
                        x1={pos.s.x - 26}
                        y1={pos.s.y}
                        x2={e.to.x + 30}
                        y2={e.to.y}
                        stroke="var(--ik-accent-2)"
                        strokeWidth={focus ? 4 : 2.4}
                        strokeDasharray={Math.abs(e.gOut) < 1e-6 ? "5 4" : undefined}
                        markerEnd={active ? `url(#${uid}-bwd)` : undefined}
                      />
                      {active && (
                        <text
                          x={svgNumber((pos.s.x + e.to.x) / 2)}
                          y={svgNumber((pos.s.y + e.to.y) / 2 + e.dy)}
                          textAnchor="middle"
                          fill="var(--ik-accent-2)"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="var(--ik-font-mono)"
                        >
                          ∂v{idx + 1}={e.gOut.toFixed(3)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* h -> x1 (R4, factor 3) */}
                {[
                  { from: pos.h1, to: pos.x1, g: pass.dL_dw11, dy: -12, isCur: !isBottom, lbl: "w₁₁" },
                  { from: pos.h2, to: pos.x1, g: pass.dL_dw21, dy: 16, isCur: isBottom, lbl: "w₂₁" },
                ].map((e, idx) => {
                  const active = rStep >= 3;
                  const focus = active && e.isCur && activeFactor === 3;
                  return (
                    <g
                      key={idx}
                      opacity={active ? (e.isCur ? 1 : 0.45) : 0.18}
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        patch({ branch: idx });
                        setRStep(Math.max(rStep, 3));
                        setActiveFactor(3);
                      }}
                    >
                      <line
                        x1={e.from.x - 28}
                        y1={e.from.y}
                        x2={e.to.x + 28}
                        y2={e.to.y}
                        stroke="var(--ik-accent-2)"
                        strokeWidth={focus ? 4 : 2.4}
                        markerEnd={active ? `url(#${uid}-bwd)` : undefined}
                      />
                      {active && (
                        <text
                          x={svgNumber((e.from.x + e.to.x) / 2)}
                          y={svgNumber((e.from.y + e.to.y) / 2 + e.dy)}
                          textAnchor="middle"
                          fill="var(--ik-accent-2)"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="var(--ik-font-mono)"
                        >
                          ∂{e.lbl}={e.g >= 0 ? "+" : ""}
                          {e.g.toFixed(3)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Dim secondary edges from x2 */}
                <line x1={pos.h1.x - 26} y1={pos.h1.y} x2={pos.x2.x + 26} y2={pos.x2.y} stroke="var(--ik-line-strong)" strokeOpacity="0.3" strokeWidth="1.2" />
                <line x1={pos.h2.x - 26} y1={pos.h2.y} x2={pos.x2.x + 26} y2={pos.x2.y} stroke="var(--ik-line-strong)" strokeOpacity="0.3" strokeWidth="1.2" />

                {/* Nodes: blue forward cache inside, orange backward delta below */}
                {[
                  { ...pos.x1, name: "x₁", fwd: "+1.00", bwd: "", focusSlope: false },
                  { ...pos.x2, name: "x₂", fwd: "−1.00", bwd: "", focusSlope: false },
                  {
                    ...pos.h1,
                    name: "h₁",
                    fwd: pass.h1.toFixed(3),
                    bwd: rStep >= 2 ? `δ₁=${pass.dL_dz1.toFixed(3)}` : rStep >= 1 ? `∂h₁=${pass.dL_dh1.toFixed(3)}` : "",
                    focusSlope: rStep >= 2 && !isBottom && activeFactor === 2,
                  },
                  {
                    ...pos.h2,
                    name: "h₂",
                    fwd: pass.h2.toFixed(3),
                    bwd: rStep >= 2 ? `δ₂=${pass.dL_dz2 >= 0 ? "+" : ""}${pass.dL_dz2.toFixed(3)}` : rStep >= 1 ? `∂h₂=${pass.dL_dh2 >= 0 ? "+" : ""}${pass.dL_dh2.toFixed(3)}` : "",
                    focusSlope: rStep >= 2 && isBottom && activeFactor === 2,
                  },
                  { ...pos.s, name: "p", fwd: pass.p.toFixed(3), bwd: `δ=${pass.dL_ds.toFixed(3)}`, focusSlope: false },
                  { ...pos.L, name: "L", fwd: pass.loss.toFixed(3), bwd: "∂L/∂L=1", focusSlope: false },
                ].map((n) => (
                  <g
                    key={n.name}
                    transform={`translate(${n.x} ${n.y})`}
                    style={{ cursor: n.name === "h₁" || n.name === "h₂" ? "pointer" : "default" }}
                    onClick={() => {
                      if (n.name === "h₁") {
                        patch({ branch: 0 });
                        setRStep(Math.max(rStep, 2));
                        setActiveFactor(2);
                      } else if (n.name === "h₂") {
                        patch({ branch: 1 });
                        setRStep(Math.max(rStep, 2));
                        setActiveFactor(2);
                      }
                    }}
                  >
                    {n.focusSlope && (
                      <circle r="33" fill="none" stroke="var(--ik-accent-2)" strokeWidth="2.4" strokeDasharray="4 3" />
                    )}
                    <circle
                      r="26"
                      fill="var(--ik-paper)"
                      stroke={n.bwd ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                      strokeWidth="2"
                    />
                    <text y="-6" textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="10" fontFamily="var(--ik-font-mono)">
                      {n.name}
                    </text>
                    <text y="10" textAnchor="middle" fill="var(--ik-accent)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                      {n.fwd}
                    </text>
                    {n.bwd && (
                      <text y="42" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="10.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                        {n.bwd}
                      </text>
                    )}
                  </g>
                ))}
              </SvgStage>
            }
            controls={
              <>
                <Segmented
                  value={String(current.branch)}
                  label="选择追踪路径"
                  options={[
                    { value: "0", label: "追踪上路 w₁₁" },
                    { value: "1", label: "追踪下路 w₂₁" },
                  ]}
                  onChange={(v) => patch({ branch: Number(v) })}
                />

                <div className="nn-factor-strip" role="group" aria-label="链式法则四个乘数">
                  {factors.map((f, idx) => (
                    <button
                      key={f.name}
                      type="button"
                      className="nn-factor-btn"
                      aria-pressed={activeFactor === idx}
                      onClick={() => setActiveFactor(idx)}
                    >
                      <small>{f.name}</small>
                      <span>{f.val >= 0 ? `+${f.val.toFixed(3)}` : f.val.toFixed(3)}</span>
                    </button>
                  ))}
                </div>

                <FormulaLine
                  label={`∂L / ∂${isBottom ? "w₂₁" : "w₁₁"} 四因子连乘`}
                  parts={[
                    { value: factors[0].val.toFixed(3), tone: "accent2" },
                    " × ",
                    { value: factors[1].val.toFixed(1) },
                    " × ",
                    { value: factors[2].val.toFixed(3), tone: "accent" },
                    " × ",
                    { value: factors[3].val.toFixed(1) },
                    " = ",
                    { value: `${activeGrad >= 0 ? "+" : ""}${activeGrad.toFixed(4)}`, tone: "accent2" },
                  ]}
                />

                <Observation>{factors[activeFactor].hint}</Observation>

                <Slider
                  label="调节上路权重 w₁₁（推向饱和区试试）"
                  value={current.w11}
                  min={-1.0}
                  max={2.4}
                  step={0.05}
                  defaultValue={0.5}
                  format={(v) => v.toFixed(2)}
                  onChange={(w11) => patch({ w11 }, "w11")}
                />

                <div className="nn-btn-row">
                  <button
                    type="button"
                    className="ik-btn ik-btn--primary"
                    onClick={() => {
                      patch({
                        w11: Number((current.w11 - 0.2 * pass.dL_dw11).toFixed(2)),
                        w21: Number((current.w21 - 0.2 * pass.dL_dw21).toFixed(2)),
                      });
                      setRStep(4);
                    }}
                  >
                    实走一步更新 (−η∇L)
                  </button>
                  <button
                    type="button"
                    className="ik-btn"
                    onClick={() => {
                      patch({ w11: 0.5, w21: 0.5, branch: 1 });
                      setRStep(3);
                    }}
                  >
                    恢复初值
                  </button>
                </div>

                {rStep === 4 && (
                  <ReadoutList
                    items={[
                      { label: "更新前损失 L", value: pass.loss.toFixed(4) },
                      { label: "只改上路 w₁₁ (η=0.2)", value: pass.lossOnlyTop.toFixed(4) },
                      { label: "只改下路 w₂₁ (η=0.2)", value: pass.lossOnlyBottom.toFixed(4), dotColor: "var(--ik-accent-2)" },
                      { label: "9 参数同时更新", value: pass.lossAll.toFixed(4), dotColor: "var(--ik-accent)" },
                    ]}
                  />
                )}

                <Challenge
                  goal="把上路权重 w₁₁ 推入 tanh 饱和区，使上路梯度 |∂L/∂w₁₁| 跌破 0.01。"
                  complete={challengeComplete}
                  hint="把 w₁₁ 拉到 2.0 附近：h₁ 会飙到 0.987，而 tanh 局部斜率 1 − h₁² 会缩水到不足 0.03。"
                  success={`触发饱和！此时 h₁ = ${pass.h1.toFixed(4)}，1 − h₁² = ${pass.dtanh1.toFixed(4)}，|∂L/∂w₁₁| 仅剩 ${Math.abs(pass.dL_dw11).toFixed(4)}。`}
                />

                <Derivation
                  title="展开推导：为什么只改下路的降损幅度是上路的 5.7 倍？"
                  steps={[
                    {
                      expression: "w' = w − η · g,  ΔL ≈ g · (w' − w) = −η · g²",
                      reason: "梯度 g 用了两次：一次决定迈多大步（−ηg），一次决定该方向每走一单位降多少损（g）。",
                    },
                    {
                      expression: "(0.3183 / 0.1337)² ≈ 2.38² ≈ 5.67",
                      reason: "梯度绝对值只差 2.38 倍，平方后降损幅度就拉开了约 5.7 倍的差距。",
                    },
                  ]}
                />
              </>
            }
          />
        </FigureFrame>
      </Experiment>
    </section>
  );
}
