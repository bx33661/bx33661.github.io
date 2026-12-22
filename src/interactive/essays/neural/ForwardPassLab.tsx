import { useId, useMemo, useState } from "react";
import {
  FigureFrame,
  FormulaLine,
  ReadoutList,
  Slider,
  SplitStage,
  SvgStage,
  TimelineScrubber,
  svgNumber,
} from "@kit";
import { computeNineParamPass } from "./model";
import "./neural.css";

const FORWARD_STEPS = [
  { step: 0, label: "输入" },
  { step: 1, label: "加权 z" },
  { step: 2, label: "激活 h" },
  { step: 3, label: "概率 p" },
  { step: 4, label: "损失 L" },
] as const;

export default function ForwardPassLab() {
  const [step, setStep] = useState(4);
  const [w11, setW11] = useState(0.5);
  const [w21, setW21] = useState(0.5);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const pass = useMemo(() => computeNineParamPass(w11, w21, 0.2), [w11, w21]);

  const pos = {
    x1: { x: 64, y: 100 },
    x2: { x: 64, y: 226 },
    z1: { x: 186, y: 100 },
    z2: { x: 186, y: 226 },
    h1: { x: 300, y: 100 },
    h2: { x: 300, y: 226 },
    p: { x: 406, y: 163 },
    L: { x: 500, y: 163 },
  };

  function reset() {
    setW11(0.5);
    setW21(0.5);
    setStep(4);
  }

  return (
    <FigureFrame
      id="nn-forward"
      className="essay-nn"
      number="FIG. 03 · 正向传播与前向缓存（FORWARD PASS）"
      title="先从左向右跑完正向计算，把每一步中间值写入缓存"
      caption="点按下方时间轴逐步推进：正向传播不只是为了算出最终损失 L = 0.3832，更重要的是顺手缓存住每个节点的 z 与 h——待会儿反向传播会回来逐个读取它们。试着把 w₂₁ 从 0.50 推到 0.55，观察 h₂ 变正时，为什么最终概率 p 反而下降。"
    >
      <TimelineScrubber
        step={step}
        maxStep={4}
        onStepChange={setStep}
        onReset={() => setStep(0)}
        milestones={FORWARD_STEPS}
        status={`步骤 ${step} / 4 · ${FORWARD_STEPS[step].label}`}
        label="正向传播阶段进度"
      />

      <SplitStage
        ratio="wide"
        media={
          <SvgStage width={556} height={320} label="9 参数网络正向传播分步计算图">
            <defs>
              <marker id={`${uid}-arr`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.6" markerHeight="5.6" orient="auto">
                <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent)" />
              </marker>
            </defs>

            {/* Stage column labels */}
            {[
              { x: 64, t: "输入 x" },
              { x: 186, t: "线性 z=Wx" },
              { x: 300, t: "缓存 h=tanh(z)" },
              { x: 406, t: "p=σ(vᵀh)" },
              { x: 500, t: "L=−ln p" },
            ].map((c) => (
              <text key={c.t} x={c.x} y="28" textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="10.5" fontWeight="600" fontFamily="var(--ik-font-mono)">
                {c.t}
              </text>
            ))}

            {/* Layer 1 edges: x -> z */}
            {[
              { from: pos.x1, to: pos.z1, lbl: `w₁₁=${w11.toFixed(2)}`, dy: -11 },
              { from: pos.x2, to: pos.z1, lbl: "", dy: 0 },
              { from: pos.x1, to: pos.z2, lbl: `w₂₁=${w21.toFixed(2)}`, dy: 15 },
              { from: pos.x2, to: pos.z2, lbl: "", dy: 0 },
            ].map((e, idx) => {
              const active = step >= 1;
              return (
                <g key={idx}>
                  <line
                    x1={e.from.x + 26}
                    y1={e.from.y}
                    x2={e.to.x - 28}
                    y2={e.to.y}
                    stroke={active ? "var(--ik-accent)" : "var(--ik-line-strong)"}
                    strokeWidth={active ? (idx === 0 || idx === 2 ? 2.4 : 1.5) : 1.2}
                    strokeOpacity={active ? (idx === 0 || idx === 2 ? 0.95 : 0.45) : 0.4}
                    markerEnd={active ? `url(#${uid}-arr)` : undefined}
                  />
                  {e.lbl && (
                    <g
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        const nudge = (prev: number) => {
                          const next = Number((prev + 0.15).toFixed(2));
                          return next > 2.0 ? -1.0 : next;
                        };
                        if (idx === 0) setW11(nudge);
                        else if (idx === 2) setW21(nudge);
                      }}
                    >
                      <rect
                        x={svgNumber((e.from.x + e.to.x) / 2 - 31)}
                        y={svgNumber((e.from.y + e.to.y) / 2 + e.dy - 11)}
                        width="62"
                        height="16"
                        rx="4"
                        fill="var(--ik-paper)"
                        stroke="var(--ik-accent)"
                        strokeOpacity="0.45"
                        strokeWidth="1"
                      />
                      <text
                        x={svgNumber((e.from.x + e.to.x) / 2)}
                        y={svgNumber((e.from.y + e.to.y) / 2 + e.dy)}
                        textAnchor="middle"
                        fill="var(--ik-accent)"
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="var(--ik-font-mono)"
                      >
                        {e.lbl}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* z -> h activation edges */}
            {[
              { from: pos.z1, to: pos.h1 },
              { from: pos.z2, to: pos.h2 },
            ].map((e, idx) => (
              <line
                key={idx}
                x1={e.from.x + 26}
                y1={e.from.y}
                x2={e.to.x - 28}
                y2={e.to.y}
                stroke={step >= 2 ? "var(--ik-accent)" : "var(--ik-line-strong)"}
                strokeWidth={step >= 2 ? 2.4 : 1.2}
                markerEnd={step >= 2 ? `url(#${uid}-arr)` : undefined}
              />
            ))}

            {/* h -> p output edges */}
            {[
              { from: pos.h1, to: pos.p, lbl: "v₁=+1", dy: -12 },
              { from: pos.h2, to: pos.p, lbl: "v₂=−1", dy: 16 },
            ].map((e, idx) => (
              <g key={idx}>
                <line
                  x1={e.from.x + 26}
                  y1={e.from.y}
                  x2={e.to.x - 28}
                  y2={e.to.y}
                  stroke={step >= 3 ? (idx === 1 ? "var(--ik-accent-2)" : "var(--ik-accent)") : "var(--ik-line-strong)"}
                  strokeWidth={step >= 3 ? 2.4 : 1.2}
                  strokeDasharray={idx === 1 ? "5 3" : undefined}
                  markerEnd={step >= 3 ? `url(#${uid}-arr)` : undefined}
                />
                <text
                  x={svgNumber((e.from.x + e.to.x) / 2)}
                  y={svgNumber((e.from.y + e.to.y) / 2 + e.dy)}
                  textAnchor="middle"
                  fill={idx === 1 ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="var(--ik-font-mono)"
                >
                  {e.lbl}
                </text>
              </g>
            ))}

            {/* p -> L edge */}
            <line
              x1={pos.p.x + 26}
              y1={pos.p.y}
              x2={pos.L.x - 28}
              y2={pos.L.y}
              stroke={step >= 4 ? "var(--ik-accent)" : "var(--ik-line-strong)"}
              strokeWidth={step >= 4 ? 2.4 : 1.2}
              markerEnd={step >= 4 ? `url(#${uid}-arr)` : undefined}
            />

            {/* All nodes with cache badges */}
            {[
              { ...pos.x1, name: "x₁", val: "+1.00", minStep: 0, cached: false },
              { ...pos.x2, name: "x₂", val: "−1.00", minStep: 0, cached: false },
              { ...pos.z1, name: "z₁", val: pass.z1.toFixed(2), minStep: 1, cached: true },
              { ...pos.z2, name: "z₂", val: pass.z2.toFixed(2), minStep: 1, cached: true },
              { ...pos.h1, name: "h₁", val: pass.h1.toFixed(3), minStep: 2, cached: true },
              { ...pos.h2, name: "h₂", val: pass.h2.toFixed(3), minStep: 2, cached: true },
              { ...pos.p, name: "p", val: pass.p.toFixed(3), minStep: 3, cached: true },
              { ...pos.L, name: "L", val: pass.loss.toFixed(4), minStep: 4, cached: false },
            ].map((n) => {
              const ready = step >= n.minStep;
              return (
                <g
                  key={n.name}
                  transform={`translate(${n.x} ${n.y})`}
                  style={{ cursor: "pointer" }}
                  onClick={() => setStep(n.minStep)}
                >
                  <circle
                    r="25"
                    fill="var(--ik-paper)"
                    stroke={ready ? "var(--ik-accent)" : "var(--ik-line-strong)"}
                    strokeWidth={step === n.minStep ? 2.8 : 1.8}
                  />
                  <text y="-6" textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="10" fontFamily="var(--ik-font-mono)">
                    {n.name}
                  </text>
                  <text y="10" textAnchor="middle" fill={ready ? "var(--ik-ink)" : "var(--ik-ink-muted)"} fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                    {ready ? n.val : "?"}
                  </text>
                  {n.cached && ready && (
                    <text y="38" textAnchor="middle" fill="var(--ik-accent)" fontSize="9.5" fontWeight="600" fontFamily="var(--ik-font-mono)">
                      已缓存
                    </text>
                  )}
                </g>
              );
            })}
          </SvgStage>
        }
        controls={
          <>
            <h3 className="nn-panel-h3">微调权重，看信号怎样层层传递</h3>
            <Slider
              label="上路权重 w₁₁"
              value={w11}
              min={-1.5}
              max={2.0}
              step={0.05}
              defaultValue={0.5}
              format={(v) => v.toFixed(2)}
              onChange={setW11}
            />
            <Slider
              label="下路权重 w₂₁"
              value={w21}
              min={-1.5}
              max={2.0}
              step={0.05}
              defaultValue={0.5}
              format={(v) => v.toFixed(2)}
              onChange={setW21}
            />
            <div className="nn-btn-row">
              <button type="button" className="ik-btn" onClick={() => setW21(0.55)}>
                试推 w₂₁ = 0.55
              </button>
              <button type="button" className="ik-btn" onClick={reset}>
                恢复初值
              </button>
            </div>
            <FormulaLine
              label="输出分数与概率"
              parts={[
                "s = ",
                { value: pass.h1.toFixed(3), tone: "accent" },
                " − ",
                { value: pass.h2.toFixed(3), tone: "accent2" },
                " = ",
                { value: pass.s.toFixed(3) },
                "  →  p = ",
                { value: `${(pass.p * 100).toFixed(1)}%`, tone: "accent" },
              ]}
            />
            <ReadoutList
              items={[
                { label: "上路缓存 (z₁, h₁)", value: `(${pass.z1.toFixed(2)}, ${pass.h1.toFixed(4)})`, dotColor: "var(--ik-accent)" },
                { label: "下路缓存 (z₂, h₂)", value: `(${pass.z2.toFixed(2)}, ${pass.h2.toFixed(4)})`, dotColor: "var(--ik-accent-2)" },
                { label: "交叉熵损失 L = −ln p", value: pass.loss.toFixed(4) },
              ]}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
