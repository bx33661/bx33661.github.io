import { useId, useMemo, useState } from "react";
import {
  FigureFrame,
  FormulaLine,
  GridAxes,
  MathLabel,
  MatrixGrid,
  ReadoutList,
  Segmented,
  SplitStage,
  SvgStage,
  WeightBars,
  createPlot,
  svgNumber,
} from "@kit";
import { DUAL_POINTS, clipHyperplaneToBox, runDualPerceptron, score } from "./model";
import "./perceptron.css";

const DOMAIN: readonly [number, number] = [-2.6, 2.8];

export default function DualGramLab() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [viewMode, setViewMode] = useState<"dual" | "primal">("dual");
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const dual = useMemo(() => runDualPerceptron(DUAL_POINTS, { lr: 1, maxSteps: 120 }), []);

  const plot = useMemo(
    () =>
      createPlot({
        width: 440,
        height: 356,
        pad: { top: 20, right: 22, bottom: 30, left: 34 },
        xDomain: DOMAIN,
        yDomain: DOMAIN,
      }),
    [],
  );

  const clipped = useMemo(() => clipHyperplaneToBox(dual.equivalentW, DOMAIN, DOMAIN), [dual.equivalentW]);
  const pt = DUAL_POINTS[selectedIdx];
  const primalScore = score(dual.equivalentW, pt.x, pt.y);

  const contributions = useMemo(() => {
    return DUAL_POINTS.map((src, j) => {
      const gramVal = dual.gram[j][selectedIdx];
      const contrib = dual.alphas[j] * src.label * gramVal;
      return {
        id: src.id,
        label: `${src.id} (n=${dual.counts[j]})`,
        raw: contrib,
        abs: Math.abs(contrib),
        active: dual.counts[j] > 0,
        sign: contrib >= 0 ? 1 : -1,
      };
    });
  }, [dual, selectedIdx]);

  const dualScore = contributions.reduce((acc, item) => acc + item.raw, dual.b);
  const maxAbsContrib = Math.max(1, ...contributions.map((c) => c.abs));

  const labels = DUAL_POINTS.map((p) => p.id);

  return (
    <FigureFrame
      id="perc-dual"
      className="essay-perc"
      number="FIG. 05 · 对偶形式与 GRAM 内积矩阵"
      title="点击任意样本，查看 Gram 矩阵如何不经显式权重直接算出同一分数"
      caption="收敛后只有 3 个边界样本（x₁、x₅、x₆）被用来纠偏过（nᵢ = 1），其余 5 个内点全程未参与更新（αᵢ = 0）。右侧矩阵给出全部内积 Gᵢⱼ = xᵢᵀxⱼ，点击任意行或左侧散点即可核对原始与对偶两种算法得分完全相等。"
    >
      <SplitStage
        ratio="balanced"
        media={
          <SvgStage width={440} height={356} label="对偶感知机样本支撑环与等效超平面图">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
              </clipPath>
            </defs>

            <GridAxes plot={plot} xLabel="x₁" yLabel="x₂" />

            <g clipPath={`url(#${uid}-clip)`}>
              <polygon
                points={clipped.positivePoly
                  .map((p) => {
                    const s = plot.toScreen(p.x, p.y);
                    return `${svgNumber(s.x)},${svgNumber(s.y)}`;
                  })
                  .join(" ")}
                fill="var(--ik-accent)"
                fillOpacity="0.1"
              />

              {clipped.line && (
                <line
                  x1={svgNumber(plot.toScreen(clipped.line[0].x, clipped.line[0].y).x)}
                  y1={svgNumber(plot.toScreen(clipped.line[0].x, clipped.line[0].y).y)}
                  x2={svgNumber(plot.toScreen(clipped.line[1].x, clipped.line[1].y).x)}
                  y2={svgNumber(plot.toScreen(clipped.line[1].x, clipped.line[1].y).y)}
                  stroke="var(--ik-accent)"
                  strokeWidth="2.6"
                />
              )}

              {/* Rays from active support points to the currently selected point in Dual mode */}
              {viewMode === "dual" &&
                DUAL_POINTS.map((src, j) => {
                  if (dual.counts[j] === 0 || j === selectedIdx) return null;
                  const a = plot.toScreen(src.x, src.y);
                  const b = plot.toScreen(pt.x, pt.y);
                  return (
                    <line
                      key={`ray-${src.id}`}
                      x1={svgNumber(a.x)}
                      y1={svgNumber(a.y)}
                      x2={svgNumber(b.x)}
                      y2={svgNumber(b.y)}
                      stroke={src.label === 1 ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                      strokeOpacity="0.45"
                      strokeWidth="1.6"
                      strokeDasharray="4 3"
                    />
                  );
                })}

              {DUAL_POINTS.map((p, idx) => {
                const s = plot.toScreen(p.x, p.y);
                const count = dual.counts[idx];
                const isSelected = idx === selectedIdx;
                const fill = p.label === 1 ? "var(--ik-accent)" : "var(--ik-accent-2)";
                return (
                  <g
                    key={p.id}
                    style={{ cursor: "pointer" }}
                    role="button"
                    tabIndex={0}
                    aria-label={`选择样本 ${p.id}，误分次数 ${count}`}
                    onClick={() => setSelectedIdx(idx)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedIdx(idx);
                      }
                    }}
                  >
                    {/* Support halo for points with alpha > 0 */}
                    {count > 0 && (
                      <circle
                        cx={svgNumber(s.x)}
                        cy={svgNumber(s.y)}
                        r={12 + count * 3}
                        fill={fill}
                        fillOpacity="0.16"
                        stroke={fill}
                        strokeWidth="1.6"
                      />
                    )}
                    {isSelected && (
                      <circle
                        cx={svgNumber(s.x)}
                        cy={svgNumber(s.y)}
                        r="19"
                        fill="none"
                        stroke="var(--ik-ink)"
                        strokeWidth="1.6"
                        strokeDasharray="4 3"
                      />
                    )}
                    <circle
                      cx={svgNumber(s.x)}
                      cy={svgNumber(s.y)}
                      r="6.2"
                      fill={count > 0 ? fill : "var(--ik-paper)"}
                      stroke={fill}
                      strokeWidth="2.4"
                    />
                    <MathLabel x={svgNumber(s.x + 12)} y={svgNumber(s.y - 10)} size={11}>
                      {p.id}
                    </MathLabel>
                  </g>
                );
              })}
            </g>
          </SvgStage>
        }
        controls={
          <>
            <div className="perc-lab-bar">
              <Segmented
                value={viewMode}
                label="切换原始形式与对偶形式视角"
                options={[
                  { value: "dual", label: "对偶视角 (α, Gram)" },
                  { value: "primal", label: "原始视角 (w, b)" },
                ]}
                onChange={(v) => setViewMode(v as "dual" | "primal")}
              />
              <span className="perc-pill-tag" data-tone="ok">
                当前：{pt.id} ({pt.label === 1 ? "+1" : "−1"})
              </span>
            </div>

            {viewMode === "dual" ? (
              <>
                <div className="perc-matrix-wrap">
                  <MatrixGrid
                    rows={labels}
                    cols={labels}
                    values={dual.gram}
                    cornerLabel="xᵢᵀxⱼ"
                    mode="diverging"
                    format={(v) => v.toFixed(1)}
                    activeRow={selectedIdx}
                    onSelectRow={setSelectedIdx}
                    label="8×8 Gram 内积矩阵，点击行选择对应样本"
                  />
                </div>
                <WeightBars
                  label="各支撑样本对当前点得分的贡献 |αⱼ yⱼ Gⱼᵢ|"
                  max={maxAbsContrib}
                  items={contributions
                    .filter((c) => c.active)
                    .map((c) => ({
                      id: c.id,
                      label: c.label,
                      value: c.abs,
                      color: c.sign >= 0 ? "var(--ik-accent)" : "var(--ik-accent-2)",
                    }))}
                  format={(v) => {
                    const match = contributions.find((c) => c.active && Math.abs(c.abs - v) < 1e-6);
                    const signed = match ? match.raw : v;
                    return `${signed >= 0 ? "+" : ""}${signed.toFixed(2)}`;
                  }}
                />
              </>
            ) : (
              <ReadoutList
                items={[
                  { label: "等效权重 w = Σ αⱼ yⱼ xⱼ", value: `(${dual.equivalentW.w1.toFixed(2)}, ${dual.equivalentW.w2.toFixed(2)})`, dotColor: "var(--ik-accent)" },
                  { label: "等效偏置 b = Σ αⱼ yⱼ", value: dual.b.toFixed(2) },
                  { label: "非零支撑点数", value: `${dual.counts.filter((c) => c > 0).length} / ${DUAL_POINTS.length} 个` },
                  { label: "原始形式得分 wᵀx + b", value: `${primalScore >= 0 ? "+" : ""}${primalScore.toFixed(4)}` },
                ]}
              />
            )}

            <FormulaLine
              label="两种视角等价性验算"
              parts={[
                "原始 ",
                { value: `${primalScore >= 0 ? "+" : ""}${primalScore.toFixed(2)}`, tone: "accent" },
                "  ≡  对偶 Σ αⱼyⱼGⱼᵢ + b = ",
                { value: `${dualScore >= 0 ? "+" : ""}${dualScore.toFixed(2)}`, tone: "accent2" },
              ]}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
