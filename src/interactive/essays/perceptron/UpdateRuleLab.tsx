import { useId, useMemo, useState } from "react";
import {
  Challenge,
  Derivation,
  Experiment,
  FigureFrame,
  FormulaLine,
  GridAxes,
  LinkedHighlight,
  MathLabel,
  Observation,
  PredictFirst,
  Slider,
  SplitStage,
  SvgStage,
  clamp,
  createPlot,
  svgNumber,
  useExperiment,
  type ExperimentMetric,
  type ExperimentSpec,
} from "@kit";
import { WORKED_UPDATE, clipHyperplaneToBox, criticalLearningRate, singleStepUpdate } from "./model";
import "./perceptron.css";

type UpdateInputs = { lr: number };

const spec: ExperimentSpec<UpdateInputs> = {
  id: "perc-update",
  revision: 1,
  defaults: { lr: WORKED_UPDATE.defaultLr },
  normalize: ({ lr }) => ({ lr: clamp(Number(lr.toFixed(2)), 0.05, 1.0) }),
};

const CRITICAL_LR = criticalLearningRate(WORKED_UPDATE.wInit, WORKED_UPDATE.point); // 0.8 / 3 ≈ 0.2667
const DOMAIN: readonly [number, number] = [-2.4, 2.4];

const metrics: readonly ExperimentMetric<UpdateInputs>[] = [
  { label: "学习率 η", value: (i) => i.lr, format: (v) => Number(v).toFixed(2) },
  {
    label: "更新后分数 z_new",
    value: (i) => singleStepUpdate(WORKED_UPDATE.wInit, WORKED_UPDATE.point, i.lr).zAfter,
    format: (v) => {
      const n = Number(v);
      return `${n >= 0 ? "+" : ""}${n.toFixed(2)}`;
    },
  },
  {
    label: "更新后判定",
    value: (i) => (singleStepUpdate(WORKED_UPDATE.wInit, WORKED_UPDATE.point, i.lr).flipped ? "+1 翻正" : "−1 仍错判"),
  },
];

export default function UpdateRuleLab() {
  const session = useExperiment(spec);
  const { current, patch } = session;
  const [highlightVec, setHighlightVec] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const deltaId = `${uid}-delta`;

  const result = useMemo(
    () => singleStepUpdate(WORKED_UPDATE.wInit, WORKED_UPDATE.point, current.lr),
    [current.lr],
  );

  const plot = useMemo(
    () =>
      createPlot({
        width: 480,
        height: 368,
        pad: { top: 22, right: 24, bottom: 32, left: 36 },
        xDomain: DOMAIN,
        yDomain: DOMAIN,
      }),
    [],
  );

  const oldLine = useMemo(() => clipHyperplaneToBox(WORKED_UPDATE.wInit, DOMAIN, DOMAIN), []);
  const newLine = useMemo(() => clipHyperplaneToBox(result.wAfter, DOMAIN, DOMAIN), [result.wAfter]);

  const origin = plot.toScreen(0, 0);
  const oldTip = plot.toScreen(WORKED_UPDATE.wInit.w1, WORKED_UPDATE.wInit.w2);
  const newTip = plot.toScreen(result.wAfter.w1, result.wAfter.w2);
  const ptScreen = plot.toScreen(WORKED_UPDATE.point.x, WORKED_UPDATE.point.y);

  const challengeComplete = result.flipped && current.lr <= 0.3;

  return (
    <section id="perc-update" className="essay-perc">
      <Experiment session={session} metrics={metrics}>
        <FigureFrame
          number="FIG. 03 · 向量加法与单步纠偏"
          title="一次更新，未必立刻把错点翻正"
          caption="初始法向量 w₀ = (0.20, −1.00), b₀ = 0 把正类样本 x* = (1, 1) 判成了 −0.80。观察向量加法 w_new = w₀ + η·y·x* 如何把分界线顺时针扳向错点。"
        >
          <PredictFirst
            question="保持 w₀ = (0.2, −1.0), b₀ = 0，取较小学习率 η = 0.20 对错点 x* = (1, 1) 做一次更新，它会被立刻判对吗？"
            options={["立刻翻正（判为 +1）", "分数升高，但仍然判错", "分数反而降低"]}
            answerIndex={1}
            onVerify={() => patch({ lr: 0.2 })}
            explanation={
              <>
                因为 <code>z_new = z_old + η(‖x*‖² + 1) = −0.80 + 0.20 × 3 = −0.20</code>，分数确实涨了 0.60，但仍小于
                0，一次小步长更新还不足以越过零线。
              </>
            }
          />

          <SplitStage
            ratio="wide"
            media={
              <SvgStage width={480} height={368} label="感知机单步权重更新的向量平行四边形几何图">
                <defs>
                  <marker id={`${uid}-old`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-ink-muted)" />
                  </marker>
                  <marker id={`${uid}-new`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                    <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent)" />
                  </marker>
                  <marker id={`${uid}-dlt`} viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                    <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent-2)" />
                  </marker>
                  <clipPath id={`${uid}-clip`}>
                    <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
                  </clipPath>
                </defs>

                <GridAxes plot={plot} xLabel="x₁" yLabel="x₂" />

                <g clipPath={`url(#${uid}-clip)`}>
                  {/* Updated positive half-space */}
                  <polygon
                    points={newLine.positivePoly
                      .map((p) => {
                        const s = plot.toScreen(p.x, p.y);
                        return `${svgNumber(s.x)},${svgNumber(s.y)}`;
                      })
                      .join(" ")}
                    fill="var(--ik-accent)"
                    fillOpacity="0.1"
                  />

                  {/* Old hyperplane (dashed) */}
                  {oldLine.line && (
                    <line
                      x1={svgNumber(plot.toScreen(oldLine.line[0].x, oldLine.line[0].y).x)}
                      y1={svgNumber(plot.toScreen(oldLine.line[0].x, oldLine.line[0].y).y)}
                      x2={svgNumber(plot.toScreen(oldLine.line[1].x, oldLine.line[1].y).x)}
                      y2={svgNumber(plot.toScreen(oldLine.line[1].x, oldLine.line[1].y).y)}
                      stroke="var(--ik-ink-muted)"
                      strokeWidth="1.8"
                      strokeDasharray="6 5"
                    />
                  )}

                  {/* New hyperplane (solid) */}
                  {newLine.line && (
                    <line
                      x1={svgNumber(plot.toScreen(newLine.line[0].x, newLine.line[0].y).x)}
                      y1={svgNumber(plot.toScreen(newLine.line[0].x, newLine.line[0].y).y)}
                      x2={svgNumber(plot.toScreen(newLine.line[1].x, newLine.line[1].y).x)}
                      y2={svgNumber(plot.toScreen(newLine.line[1].x, newLine.line[1].y).y)}
                      stroke="var(--ik-accent)"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Context background points */}
                  {WORKED_UPDATE.contextPoints.map((pt) => {
                    const s = plot.toScreen(pt.x, pt.y);
                    return pt.label === 1 ? (
                      <circle
                        key={pt.id}
                        cx={svgNumber(s.x)}
                        cy={svgNumber(s.y)}
                        r="4.6"
                        fill="var(--ik-accent)"
                        fillOpacity="0.55"
                      />
                    ) : (
                      <rect
                        key={pt.id}
                        x={svgNumber(s.x - 4)}
                        y={svgNumber(s.y - 4)}
                        width="8"
                        height="8"
                        transform={`rotate(45 ${svgNumber(s.x)} ${svgNumber(s.y)})`}
                        fill="var(--ik-accent-2)"
                        fillOpacity="0.55"
                      />
                    );
                  })}

                  {/* Old normal vector w0 */}
                  <line
                    x1={svgNumber(origin.x)}
                    y1={svgNumber(origin.y)}
                    x2={svgNumber(oldTip.x)}
                    y2={svgNumber(oldTip.y)}
                    stroke="var(--ik-ink-muted)"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    markerEnd={`url(#${uid}-old)`}
                  />

                  {/* Update vector η y x* from tip of w0 to tip of w_new */}
                  <g id={deltaId} opacity={highlightVec ? 1 : 0.92}>
                    {highlightVec && (
                      <line
                        x1={svgNumber(oldTip.x)}
                        y1={svgNumber(oldTip.y)}
                        x2={svgNumber(newTip.x)}
                        y2={svgNumber(newTip.y)}
                        stroke="var(--ik-accent-2)"
                        strokeOpacity="0.28"
                        strokeWidth="10"
                        strokeLinecap="round"
                      />
                    )}
                    <line
                      x1={svgNumber(oldTip.x)}
                      y1={svgNumber(oldTip.y)}
                      x2={svgNumber(newTip.x)}
                      y2={svgNumber(newTip.y)}
                      stroke="var(--ik-accent-2)"
                      strokeWidth={highlightVec ? 3.4 : 2.5}
                      strokeLinecap="round"
                      markerEnd={`url(#${uid}-dlt)`}
                    />
                  </g>

                  {/* New normal vector w_new */}
                  <line
                    x1={svgNumber(origin.x)}
                    y1={svgNumber(origin.y)}
                    x2={svgNumber(newTip.x)}
                    y2={svgNumber(newTip.y)}
                    stroke="var(--ik-accent)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    markerEnd={`url(#${uid}-new)`}
                  />

                  {/* Target misclassified point x* */}
                  <circle
                    cx={svgNumber(ptScreen.x)}
                    cy={svgNumber(ptScreen.y)}
                    r="14"
                    fill="none"
                    stroke={result.flipped ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                  />
                  <circle
                    cx={svgNumber(ptScreen.x)}
                    cy={svgNumber(ptScreen.y)}
                    r="6.8"
                    fill="var(--ik-accent)"
                    stroke="var(--ik-paper)"
                    strokeWidth="2.2"
                  />

                  <MathLabel x={svgNumber(oldTip.x - 16)} y={svgNumber(oldTip.y + 14)} size={11}>
                    w₀
                  </MathLabel>
                  <MathLabel x={svgNumber(newTip.x + 16)} y={svgNumber(newTip.y - 8)} size={11}>
                    w_new
                  </MathLabel>
                  <MathLabel x={svgNumber(ptScreen.x + 14)} y={svgNumber(ptScreen.y - 12)} size={12}>
                    x* (+1)
                  </MathLabel>
                </g>
              </SvgStage>
            }
            controls={
              <>
                <h3 className="perc-panel-h3">调节步长 η，寻找翻转临界点</h3>
                <Slider
                  label="学习率 η"
                  value={current.lr}
                  min={0.05}
                  max={1.0}
                  step={0.01}
                  defaultValue={WORKED_UPDATE.defaultLr}
                  marks={[
                    { value: 0.2, label: "0.20" },
                    { value: 0.27, label: "临界 0.27" },
                    { value: 0.5, label: "0.50" },
                    { value: 1.0, label: "1.00" },
                  ]}
                  format={(v) => v.toFixed(2)}
                  onChange={(lr) => patch({ lr }, "lr")}
                />

                <div className="perc-preset-row">
                  <button type="button" className="ik-btn" onClick={() => patch({ lr: 0.2 })}>
                    η = 0.20（未翻正）
                  </button>
                  <button type="button" className="ik-btn" onClick={() => patch({ lr: 0.5 })}>
                    η = 0.50（手算例）
                  </button>
                </div>

                <p className="perc-hint-row">
                  点击高亮{" "}
                  <LinkedHighlight
                    active={highlightVec}
                    controls={deltaId}
                    onChange={setHighlightVec}
                  >
                    修正向量 η·y·x*
                  </LinkedHighlight>{" "}
                  ，看它怎样把旧法向量 <code>w₀</code> 沿错点方向拉成 <code>w_new</code>。
                </p>

                <FormulaLine
                  label="更新后打分"
                  parts={[
                    "z_new = −0.80 + ",
                    { value: current.lr.toFixed(2), tone: "accent2" },
                    " × 3 = ",
                    {
                      value: `${result.zAfter >= 0 ? "+" : ""}${result.zAfter.toFixed(2)}`,
                      tone: result.flipped ? "accent" : "accent2",
                    },
                  ]}
                />

                <Observation>
                  当前 <code>w_new = ({result.wAfter.w1.toFixed(2)}, {result.wAfter.w2.toFixed(2)})</code>，
                  <code>b_new = +{result.wAfter.b.toFixed(2)}</code>。
                  {result.flipped
                    ? " 该点已越过分界线，判定为 +1（正确）。"
                    : " 仍落于负半空间（−1），需要更大步长或再来一轮修正。"}
                </Observation>

                <Challenge
                  goal="把学习率 η 调到刚好吃透临界点：使 x* 翻正（z_new > 0），且步长不超过 0.30。"
                  complete={challengeComplete}
                  hint={`令 z_new = −0.80 + 3η > 0，解得临界值 η* = 0.80 / 3 ≈ ${CRITICAL_LR.toFixed(3)}。`}
                  success={`漂亮！在 η = ${current.lr.toFixed(2)} 时 z_new = +${result.zAfter.toFixed(2)}，刚好越过临界值 η* = 0.8/3 ≈ 0.267。`}
                />

                <Derivation
                  title="展开推导：单步更新为什么必然改善该点分数？"
                  steps={[
                    {
                      expression: "w_new = w + η·y·x,  b_new = b + η·y",
                      reason: "将感知机更新规则直接代入当前错点 x 的新打分。",
                    },
                    {
                      expression: "y(w_newᵀx + b_new) = y·z_old + η·y²(‖x‖² + 1)",
                      reason: "展开内积并提取公共步长 η。",
                    },
                    {
                      expression: "y² = 1,  ‖x‖² + 1 ≥ 1 > 0",
                      reason: "只要 η > 0，带符号间隔必然严格增大 η(‖x‖² + 1)。",
                    },
                    {
                      expression: `η* = −z_old / (‖x*‖² + 1) = 0.80 / 3 ≈ ${CRITICAL_LR.toFixed(4)}`,
                      reason: "令 z_new > 0 即可解出刚好翻正的精确临界步长。",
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
