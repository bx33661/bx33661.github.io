import { memo, useId, useMemo, useState } from "react";
import {
  Annotation,
  Challenge,
  Derivation,
  DragHandle,
  Experiment,
  FigureFrame,
  FormulaLine,
  LinkedHighlight,
  MathLabel,
  Observation,
  PredictFirst,
  Slider,
  SplitStage,
  SvgStage,
  WeightBars,
  createPlot,
  svgNumber,
  useExperiment,
  type ExperimentMetric,
  type ExperimentSpec,
} from "@kit";
import { CLUSTER_LABELS, WORKED_COMPONENTS, eigenEllipse } from "./model";
import { example, makeContour, normalizeProbe, probeAt, trial, type Probe } from "./softModel";
import "./gmm.css";

const spec: ExperimentSpec<Probe> = {
  id: "gmm-soft",
  revision: 1,
  defaults: example,
  normalize: normalizeProbe,
};
const pct = (n: number) => (100 * n).toFixed(1) + "%";
// Avoid false zeros in a mixture with positive density and false ties around the crossover.
function posterior(n: number) {
  if (n < 0.001) return "<0.1%";
  if (n > 0.999) return ">99.9%";
  return Math.abs(n - 0.5) <= 0.01 ? (n * 100).toFixed(2) + "%" : pct(n);
}
const format = (v: number | string) => pct(Number(v));
const coordinates = (p: Probe) => "(" + p.x.toFixed(1) + ", " + p.y.toFixed(1) + ")";
const metrics: ExperimentMetric<Probe>[] = [
  { label: "浮标位置", value: coordinates, raw: (p) => [p.x, p.y] },
  { label: "暖流先验", value: (p) => p.prior, format },
  ...CLUSTER_LABELS.map((label, index) => ({
    label: label + "后验",
    value: (p: Probe) => probeAt(p).gamma[index],
    format: (v: number | string) => posterior(Number(v)),
  })),
];
const plot = createPlot({
  width: 480,
  height: 368,
  pad: { left: 30, right: 30, top: 22, bottom: 26 },
  xDomain: [-4.2, 4.2],
  yDomain: [-2.8, 3.6],
});
const labels = [
  { x: 109, y: 240 },
  { x: 382, y: 102 },
  { x: 131, y: 55 },
];
// The prior and the buoy move; the component densities stay fixed.
const fields = WORKED_COMPONENTS.map((c, i) => ({
  center: plot.toScreen(c.mx, c.my),
  axis: eigenEllipse(c.cov),
  color: "var(--ik-data-" + (i + 1) + ")",
}));
const xTicks = [-4, -2, 0, 2, 4];
const yTicks = [-2, 0, 2];
const radii = Array.from({ length: 16 }, (_, i) => (i + 1) / 8);

const CurrentChart = memo(function CurrentChart() {
  const id = useId();
  const unit = plot.x.to(1) - plot.x.to(0); // Same scale on both axes.
  return (
    <g pointerEvents="none">
      <g stroke="var(--ik-line)" strokeWidth=".8" fill="none">
        <path d="M30 22H450V342H30Z" />
        {xTicks.map((n) => (
          <path key={n} d={`M${plot.x.to(n)} 22V342`} />
        ))}
        {yTicks.map((n) => (
          <path key={n} d={`M30 ${plot.y.to(n)}H450`} />
        ))}
      </g>
      <g stroke="var(--ik-ink)" strokeOpacity=".44" fill="none" strokeWidth=".9">
        {Array.from({ length: 41 }, (_, i) => (
          <path key={i} transform={`translate(${40 + i * 10} 0)`} d={i % 5 ? "M0 22v3M0 342v-3" : "M0 22v6M0 342v-6"} />
        ))}
        {Array.from({ length: 31 }, (_, i) => (
          <path
            key={i}
            transform={`translate(0 ${32 + i * 10})`}
            d={i % 5 === 2 ? "M30 0h6M450 0h-6" : "M30 0h3M450 0h-3"}
          />
        ))}
      </g>
      {xTicks.map((n) => (
        <MathLabel key={n} x={plot.x.to(n)} y={360} size={11}>
          {n}
        </MathLabel>
      ))}
      {yTicks.map((n) => (
        <MathLabel key={n} x={22} y={plot.y.to(n) + 4} anchor="end" size={11}>
          {n}
        </MathLabel>
      ))}
      {fields.map(({ center, axis, color }, i) => (
        <g key={i} transform={`translate(${center.x} ${center.y}) rotate(${svgNumber(-axis.angleDeg)})`}>
          {/* Each Gaussian is tinted relative to its own peak: exp(−r² / 2). */}
          <defs>
            <radialGradient id={id + i}>
              {[0, 0.5, 1, 1.5, 2].map((r) => (
                <stop key={r} offset={r / 2} stopColor={color} stopOpacity={svgNumber(0.38 * Math.exp((-r * r) / 2))} />
              ))}
            </radialGradient>
          </defs>
          <ellipse rx={svgNumber(unit * 2 * axis.rx)} ry={svgNumber(unit * 2 * axis.ry)} fill={`url(#${id + i})`} />
          {radii.map((r) => (
            <ellipse
              key={r}
              rx={svgNumber(unit * r * axis.rx)}
              ry={svgNumber(unit * r * axis.ry)}
              fill="none"
              stroke={color}
              strokeOpacity={r === 1 ? 0.95 : r % 0.5 === 0 ? 0.67 : 0.38}
              strokeWidth={r === 1 ? 1.45 : r % 0.5 === 0 ? 0.9 : 0.65}
              strokeDasharray={r === 2 ? "3 4" : undefined}
            />
          ))}
        </g>
      ))}
    </g>
  );
});

const density = (n: number) => (n < 0.0001 ? n.toExponential(2) : n.toFixed(5));
const fixed = probeAt(example);
const verified = probeAt(trial);

export default function SoftAssignLab() {
  const session = useExperiment(spec);
  const { current, patch, reference } = session;
  const { x, y, prior } = current;
  const { gamma, pdf, total, leader } = probeAt(current);
  const saved = reference && probeAt(reference);
  const [focus, setFocus] = useState(false);
  const curveId = useId();
  const contour = useMemo(() => makeContour(), []);
  const path = useMemo(
    () =>
      contour(prior)
        .map((pair) => plot.pathFromPoints(pair))
        .join(""),
    [contour, prior],
  );
  const pt = plot.toScreen(x, y);
  const fixedPoint = x === example.x && y === example.y;
  const gap = Math.abs(gamma[0] - gamma[1]);
  return (
    <div className="essay-gmm not-prose">
      <FigureFrame id="gmm-soft" variant="slim" number="FIG. 02 / E-STEP" title="软归属 · 贝叶斯后验">
        <PredictFirst
          question="浮标停在 (0.2, 0.2)，暖流先验从 50% 降到 25%。谁的后验最高？"
          options={CLUSTER_LABELS}
          answerIndex={verified.leader}
          verifyLabel="代入验证"
          onVerify={() => {
            session.pin(example);
            patch(trial);
          }}
          onRetry={() => {
            session.pin(null);
            patch(example);
          }}
          explanation={
            <>
              先验降至 25% 时，暖流的后验从 {pct(fixed.gamma[0])} 降到 {pct(verified.gamma[0])}。寒流的先验同时升到
              52.5%，于是反超。
            </>
          }
        />
        <Experiment session={session} metrics={metrics}>
          <SplitStage
            media={
              <SvgStage
                width={plot.width}
                height={plot.height}
                label="浮标的三组等密度线与暖寒等概率线，拖动浮标或按方向键微调"
                onDrag={(p) => patch(plot.toData(p.x, p.y), "point")}
              >
                <g className="gmm-field" opacity={focus ? 0.28 : 1}>
                  <CurrentChart />
                  {fields.map(({ center, color }, i) => (
                    <path
                      key={i}
                      d={`M${pt.x} ${pt.y}L${center.x} ${center.y}`}
                      stroke={color}
                      strokeWidth={svgNumber(1 + gamma[i] * 3.2)}
                      strokeDasharray={gamma[i] < 0.15 ? "3 4" : undefined}
                      opacity={svgNumber(0.28 + gamma[i] * 0.72)}
                    />
                  ))}
                </g>
                <g id={curveId}>
                  <path
                    d={path}
                    fill="none"
                    stroke="var(--ik-paper)"
                    strokeWidth={focus ? 5 : 3.2}
                    strokeLinecap="round"
                  />
                  <path
                    d={path}
                    fill="none"
                    stroke="var(--ik-ink)"
                    opacity={focus ? 1 : 0.68}
                    strokeWidth={focus ? 2.4 : 1.1}
                    strokeLinecap="round"
                  />
                </g>
                {WORKED_COMPONENTS.map((c, i) => (
                  <Annotation
                    key={i}
                    {...labels[i]}
                    target={plot.toScreen(c.mx, c.my)}
                    color={"var(--ik-data-" + (i + 1) + ")"}
                    size={13}
                  >
                    {CLUSTER_LABELS[i]}
                  </Annotation>
                ))}
                <MathLabel x={436} y={51} anchor="end" size={13}>
                  x = {coordinates(current)}
                </MathLabel>
                <path
                  transform={`translate(${pt.x} ${pt.y})`}
                  d="M-23 0h10M13 0h10M0 -23v10M0 13v10"
                  stroke="var(--ik-ink)"
                  strokeWidth="1.3"
                  opacity=".79"
                  pointerEvents="none"
                />
                <DragHandle
                  color={fields[leader].color}
                  x={pt.x}
                  y={pt.y}
                  label="待判定浮标位置"
                  hitRadius={34}
                  axis={{ min: -4.2, max: 4.2, value: x }}
                  stepX={0.1}
                  stepY={0.1}
                  valueText={coordinates(current)}
                  onNudge={(dx, dy) => patch({ x: x + dx, y: y + dy }, "point")}
                />
              </SvgStage>
            }
            controls={
              <>
                <h3 className="gmm-panel-h3">浮标属于哪股洋流？</h3>
                <div className="ik-note">
                  拖动浮标，或只调先验。点击突出显示
                  <LinkedHighlight active={focus} controls={curveId} onChange={setFocus}>
                    暖寒等概率线
                  </LinkedHighlight>
                  （γ₁ = γ₂）。线上也可能是港湾漩涡占优。
                </div>
                <WeightBars
                  label="当前浮标的后验责任度分布"
                  format={posterior}
                  items={CLUSTER_LABELS.map((label, i) => ({
                    id: label,
                    label,
                    value: gamma[i],
                    baseline: saved?.gamma[i],
                  }))}
                />
                <Slider
                  label="暖流先验 π₁"
                  value={prior}
                  min={0.1}
                  max={0.85}
                  step={0.005}
                  alignMarks
                  marks={[
                    { value: 0.1, label: "10%" },
                    { value: 0.25, label: "25%" },
                    { value: 0.5, label: "50%" },
                    { value: 0.85, label: "85%" },
                  ]}
                  format={pct}
                  onChange={(v) => patch({ prior: v }, "prior")}
                />
                <FormulaLine
                  parts={[
                    "γ₁ = (",
                    { value: prior.toFixed(3), tone: "accent" },
                    " × ",
                    { value: density(pdf[0]) },
                    ") / ",
                    { value: density(total) },
                    " = ",
                    { value: posterior(gamma[0]), tone: "accent" },
                  ]}
                />
                <Observation>
                  {CLUSTER_LABELS[leader]}占 {posterior(gamma[leader])}。暖寒相差
                  {gap < 0.0001 ? "不到 0.01" : " " + (100 * gap).toFixed(gap < 0.01 ? 2 : 1)} 个百分点。
                </Observation>
                <div>
                  <button type="button" className="ik-btn" onClick={() => patch(example)}>
                    回到例点 (0.2, 0.2)
                  </button>
                </div>
              </>
            }
          />
          <Challenge
            goal="回到例点，只调先验，让暖流和寒流的后验相差不到 1 个百分点。"
            complete={fixedPoint && gap < 0.01}
            hint="先试 25% 与 50%，再在两者之间缩小范围。可用方向键微调 0.5 个百分点。"
            success={"在例点，先验为 " + pct(prior) + " 时，已经很接近交界线。"}
          />
          <Derivation
            title="为什么临界值不是 50%？"
            steps={[
              {
                expression: "γ₁ = γ₂  ⇔  π₁ f₁ = π₂ f₂",
                reason: "两个后验的分母相同。f₁、f₂ 是例点处的暖流和寒流密度。",
              },
              {
                expression: "π₂ = 0.7 (1 − π₁)",
                reason: "实验始终把剩余权重按 7∶3 分给寒流和港湾。港湾参与归一化，但比较两项时分母消掉了。",
              },
              {
                expression: "π₁* = 0.7 f₂ / (f₁ + 0.7 f₂) ≈ " + pct(fixed.crossover),
                reason:
                  "代入例点的密度。由于这里暖流密度更大，暖流不需要一半的先验权重就能追平寒流。移动浮标后，临界值也会改变。",
              },
            ]}
          />
        </Experiment>
      </FigureFrame>
    </div>
  );
}
