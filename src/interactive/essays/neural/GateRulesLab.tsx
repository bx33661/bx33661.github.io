import { useId, useMemo, useState } from "react";
import {
  FigureFrame,
  FormulaLine,
  ReadoutList,
  Segmented,
  Slider,
  SplitStage,
  SvgStage,
  svgNumber,
} from "@kit";
import { evalGate } from "./model";
import "./neural.css";

type GateKind = "mul" | "add" | "tanh" | "branch";

export default function GateRulesLab() {
  const [gate, setGate] = useState<GateKind>("mul");
  const [a, setA] = useState(0.0);
  const [b, setB] = useState(-1.0);
  const [up, setUp] = useState(-0.32);
  const [d2, setD2] = useState(0.6);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const mulRes = useMemo(() => evalGate.mul(a, b, up), [a, b, up]);
  const addRes = useMemo(() => evalGate.add(a, b, up), [a, b, up]);
  const tanhRes = useMemo(() => evalGate.tanhGate(a, up), [a, up]);
  const branchRes = useMemo(() => evalGate.branch(1.0, 0.5, -0.5, 0.6, d2), [d2]);

  function selectGate(next: GateKind) {
    setGate(next);
    if (next === "mul") {
      setA(0.0);
      setB(-1.0);
      setUp(-0.32);
    } else if (next === "add") {
      setA(0.76);
      setB(0.0);
      setUp(-0.32);
    } else if (next === "tanh") {
      setA(0.0);
      setUp(0.32);
    } else {
      setD2(0.6);
    }
  }

  return (
    <FigureFrame
      id="nn-gates"
      className="essay-nn"
      number="FIG. 04 · 反向传播的四大原子计算门"
      title="每个门只需记住一条局部规则：上游梯度 × 局部导数"
      caption="上方蓝线代表正向传进来的缓存值，下方橙线代表反向倒回来的梯度。默认展示的正是「乘法门」在 h₂ = 0、v₂ = −1 时的真实一幕：对 v₂ 传回 0，对 h₂ 却传回 +0.32！"
    >
      <div className="nn-toolbar">
        <Segmented
          value={gate}
          label="选择原子计算门"
          options={[
            { value: "mul", label: "乘法门 ×（交换器）" },
            { value: "add", label: "加法门 +（分发器）" },
            { value: "tanh", label: "激活门 tanh（阀门）" },
            { value: "branch", label: "分叉汇流（相加）" },
          ]}
          onChange={(v) => selectGate(v as GateKind)}
        />
      </div>

      <SplitStage
        ratio="wide"
        media={
          <SvgStage width={480} height={290} label="计算图局部前向值与反向梯度流向示意图">
            <defs>
              <marker id={`${uid}-f`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent)" />
              </marker>
              <marker id={`${uid}-b`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent-2)" />
              </marker>
            </defs>

            {gate === "branch" ? (
              <>
                {/* Branch fan-out: 1 upstream node h -> 2 downstream branches */}
                <circle cx="96" cy="145" r="36" fill="var(--ik-paper)" stroke="var(--ik-ink)" strokeWidth="2.2" />
                <text x="96" y="138" textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="11" fontFamily="var(--ik-font-mono)">
                  ∂L/∂h
                </text>
                <text x="96" y="158" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="14" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  {branchRes.gradH >= 0 ? "+" : ""}
                  {branchRes.gradH.toFixed(2)}
                </text>

                {[
                  { y: 78, w: "+0.5", d: "0.60", g: branchRes.grad1, name: "上路 δ₁" },
                  { y: 212, w: "−0.5", d: d2.toFixed(2), g: branchRes.grad2, name: "下路 δ₂" },
                ].map((br, idx) => (
                  <g key={br.name}>
                    <path
                      d={`M356 ${br.y} C250 ${br.y} 230 145 138 145`}
                      fill="none"
                      stroke={idx === 0 ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                      strokeWidth="2.8"
                      markerEnd={`url(#${uid}-b)`}
                    />
                    <circle cx="390" cy={br.y} r="32" fill="var(--ik-paper)" stroke={idx === 0 ? "var(--ik-accent)" : "var(--ik-accent-2)"} strokeWidth="2" />
                    <text x="390" y={br.y - 6} textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="10.5" fontFamily="var(--ik-font-mono)">
                      {br.name}
                    </text>
                    <text x="390" y={br.y + 12} textAnchor="middle" fill="var(--ik-ink)" fontSize="12.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                      {br.d}
                    </text>
                    <text x="260" y={idx === 0 ? 64 : 238} textAnchor="middle" fill="var(--ik-ink)" fontSize="11" fontWeight="600" fontFamily="var(--ik-font-mono)">
                      {br.w} × {br.d} = {br.g >= 0 ? "+" : ""}
                      {br.g.toFixed(2)}
                    </text>
                  </g>
                ))}
              </>
            ) : gate === "tanh" ? (
              <>
                {/* Single-input tanh gate */}
                <line x1="68" y1="130" x2="188" y2="130" stroke="var(--ik-accent)" strokeWidth="2.6" markerEnd={`url(#${uid}-f)`} />
                <line x1="292" y1="130" x2="410" y2="130" stroke="var(--ik-accent)" strokeWidth="2.6" markerEnd={`url(#${uid}-f)`} />
                <line x1="410" y1="168" x2="294" y2="168" stroke="var(--ik-accent-2)" strokeWidth="2.6" markerEnd={`url(#${uid}-b)`} />
                <line x1="188" y1="168" x2="70" y2="168" stroke="var(--ik-accent-2)" strokeWidth="2.6" markerEnd={`url(#${uid}-b)`} />

                <rect x="194" y="102" width="92" height="92" rx="14" fill="var(--ik-paper)" stroke="var(--ik-ink)" strokeWidth="2.2" />
                <text x="240" y="142" textAnchor="middle" fill="var(--ik-ink)" fontSize="15" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  tanh
                </text>
                <text x="240" y="164" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="11" fontWeight="600" fontFamily="var(--ik-font-mono)">
                  斜率 {tanhRes.localSlope.toFixed(2)}
                </text>

                <text x="128" y="118" textAnchor="middle" fill="var(--ik-accent)" fontSize="12" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  z = {a.toFixed(2)}
                </text>
                <text x="352" y="118" textAnchor="middle" fill="var(--ik-accent)" fontSize="12" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  h = {tanhRes.out.toFixed(3)}
                </text>
                <text x="352" y="190" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="12" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  上游 {up >= 0 ? "+" : ""}
                  {up.toFixed(2)}
                </text>
                <text x="128" y="190" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="12" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  ∂L/∂z = {tanhRes.gradZ >= 0 ? "+" : ""}
                  {tanhRes.gradZ.toFixed(3)}
                </text>
              </>
            ) : (
              <>
                {/* Two-input binary gate: mul or add */}
                {/* Top input a */}
                <line x1="66" y1="84" x2="196" y2="124" stroke="var(--ik-accent)" strokeWidth="2.5" markerEnd={`url(#${uid}-f)`} />
                <line x1="192" y1="138" x2="66" y2="104" stroke="var(--ik-accent-2)" strokeWidth="2.5" markerEnd={`url(#${uid}-b)`} />

                {/* Bottom input b */}
                <line x1="66" y1="194" x2="196" y2="156" stroke="var(--ik-accent)" strokeWidth="2.5" markerEnd={`url(#${uid}-f)`} />
                <line x1="192" y1="170" x2="66" y2="214" stroke="var(--ik-accent-2)" strokeWidth="2.5" markerEnd={`url(#${uid}-b)`} />

                {/* Output */}
                <line x1="286" y1="134" x2="416" y2="134" stroke="var(--ik-accent)" strokeWidth="2.6" markerEnd={`url(#${uid}-f)`} />
                <line x1="416" y1="164" x2="288" y2="164" stroke="var(--ik-accent-2)" strokeWidth="2.6" markerEnd={`url(#${uid}-b)`} />

                {/* Gate circle */}
                <circle cx="240" cy="148" r="40" fill="var(--ik-paper)" stroke="var(--ik-ink)" strokeWidth="2.4" />
                <text x="240" y="156" textAnchor="middle" fill="var(--ik-ink)" fontSize="26" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  {gate === "mul" ? "×" : "+"}
                </text>

                {/* Labels */}
                <text x={svgNumber(114)} y="70" textAnchor="middle" fill="var(--ik-accent)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  {gate === "mul" ? `h₂ = ${a.toFixed(2)}` : `a = ${a.toFixed(2)}`}
                </text>
                <text x={svgNumber(102)} y="140" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  回传 {(gate === "mul" ? mulRes.gradA : addRes.gradA) >= 0 ? "+" : ""}
                  {(gate === "mul" ? mulRes.gradA : addRes.gradA).toFixed(2)}
                </text>

                <text x={svgNumber(102)} y="172" textAnchor="middle" fill="var(--ik-accent)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  {gate === "mul" ? `v₂ = ${b.toFixed(2)}` : `b = ${b.toFixed(2)}`}
                </text>
                <text x={svgNumber(114)} y="236" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  回传 {(gate === "mul" ? mulRes.gradB : addRes.gradB) >= 0 ? "+" : ""}
                  {(gate === "mul" ? mulRes.gradB : addRes.gradB).toFixed(2)}
                </text>

                <text x="356" y="122" textAnchor="middle" fill="var(--ik-accent)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  输出 {(gate === "mul" ? mulRes.out : addRes.out).toFixed(2)}
                </text>
                <text x="356" y="186" textAnchor="middle" fill="var(--ik-accent-2)" fontSize="11.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
                  上游 {up >= 0 ? "+" : ""}
                  {up.toFixed(2)}
                </text>
              </>
            )}
          </SvgStage>
        }
        controls={
          <>
            {gate === "branch" ? (
              <>
                <h3 className="nn-panel-h3">分叉节点：两路意见直接相加</h3>
                <Slider
                  label="下路回传梯度 δ₂"
                  value={d2}
                  min={0}
                  max={1.2}
                  step={0.05}
                  defaultValue={0.6}
                  format={(v) => v.toFixed(2)}
                  onChange={setD2}
                />
                <FormulaLine
                  label="多元链式法则"
                  parts={[
                    "∂L/∂h = (+0.5)(0.60) + (−0.5)(",
                    { value: d2.toFixed(2), tone: "accent2" },
                    ") = ",
                    { value: `${branchRes.gradH >= 0 ? "+" : ""}${branchRes.gradH.toFixed(2)}`, tone: "accent" },
                  ]}
                />
                <p className="nn-hint">
                  把 δ₂ 调到 <code>0.60</code>：两路相反的拉扯刚好抵消为 <code>0.00</code>。总梯度为零不代表两条路都没错，可能是下游意见打平了。
                </p>
              </>
            ) : (
              <>
                <h3 className="nn-panel-h3">
                  {gate === "mul"
                    ? "乘法门：乘上对方的前向缓存"
                    : gate === "add"
                      ? "加法门：把上游梯度原样复制"
                      : "激活门：把上游梯度乘上局部斜率"}
                </h3>
                <Slider
                  label={gate === "mul" ? "上输入 h₂（前向缓存）" : gate === "tanh" ? "净输入 z" : "上输入 a"}
                  value={a}
                  min={-2.5}
                  max={2.5}
                  step={0.05}
                  defaultValue={0}
                  format={(v) => v.toFixed(2)}
                  onChange={setA}
                />
                {gate !== "tanh" && (
                  <Slider
                    label={gate === "mul" ? "下输入 v₂（权重）" : "下输入 b"}
                    value={b}
                    min={-2.5}
                    max={2.5}
                    step={0.05}
                    defaultValue={gate === "mul" ? -1.0 : 0}
                    format={(v) => v.toFixed(2)}
                    onChange={setB}
                  />
                )}
                <Slider
                  label="上游传回梯度 δ"
                  value={up}
                  min={-1.0}
                  max={1.0}
                  step={0.02}
                  defaultValue={gate === "tanh" ? 0.32 : -0.32}
                  format={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`}
                  onChange={setUp}
                />
                <ReadoutList
                  items={
                    gate === "mul"
                      ? [
                          { label: "传给 h₂（δ × v₂）", value: mulRes.gradA.toFixed(3), dotColor: "var(--ik-accent-2)" },
                          { label: "传给 v₂（δ × h₂）", value: mulRes.gradB.toFixed(3), dotColor: "var(--ik-accent)" },
                        ]
                      : gate === "add"
                        ? [
                            { label: "传给 a（1 × δ）", value: addRes.gradA.toFixed(3), dotColor: "var(--ik-accent-2)" },
                            { label: "传给 b（1 × δ）", value: addRes.gradB.toFixed(3), dotColor: "var(--ik-accent-2)" },
                          ]
                        : [
                            { label: "局部斜率 1 − tanh²(z)", value: tanhRes.localSlope.toFixed(4) },
                            { label: "传给 z（δ × 斜率）", value: tanhRes.gradZ.toFixed(4), dotColor: "var(--ik-accent-2)" },
                          ]
                  }
                />
              </>
            )}
          </>
        }
      />
    </FigureFrame>
  );
}
