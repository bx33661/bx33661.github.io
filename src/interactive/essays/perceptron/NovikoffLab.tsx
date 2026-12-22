import { useId, useMemo, useState } from "react";
import {
  FigureFrame,
  FocalStat,
  GridAxes,
  ReadoutList,
  Slider,
  Sparkline,
  SplitStage,
  SvgStage,
  Toggle,
  createPlot,
  svgNumber,
} from "@kit";
import { buildNovikoffDataset, clipHyperplaneToBox, computeNovikoffStats } from "./model";
import "./perceptron.css";

const DOMAIN: readonly [number, number] = [-4.6, 4.6];

export default function NovikoffLab() {
  const [gap, setGap] = useState(0.7);
  const [includeOutlier, setIncludeOutlier] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const points = useMemo(() => buildNovikoffDataset(gap, includeOutlier), [gap, includeOutlier]);
  const stats = useMemo(() => computeNovikoffStats(points), [points]);

  const plot = useMemo(
    () =>
      createPlot({
        width: 480,
        height: 368,
        pad: { top: 20, right: 22, bottom: 30, left: 34 },
        xDomain: DOMAIN,
        yDomain: DOMAIN,
      }),
    [],
  );

  // Oracle corridor lines: oracle.w1*x + oracle.w2*y + oracle.b = +/- gamma
  const oracleCenter = useMemo(() => clipHyperplaneToBox(stats.oracle, DOMAIN, DOMAIN), [stats.oracle]);
  const oraclePos = useMemo(
    () =>
      clipHyperplaneToBox(
        { w1: stats.oracle.w1, w2: stats.oracle.w2, b: stats.oracle.b - stats.gamma },
        DOMAIN,
        DOMAIN,
      ),
    [stats.oracle, stats.gamma],
  );
  const oracleNeg = useMemo(
    () =>
      clipHyperplaneToBox(
        { w1: stats.oracle.w1, w2: stats.oracle.w2, b: stats.oracle.b + stats.gamma },
        DOMAIN,
        DOMAIN,
      ),
    [stats.oracle, stats.gamma],
  );
  const percFinal = useMemo(() => clipHyperplaneToBox(stats.finalW, DOMAIN, DOMAIN), [stats.finalW]);

  const origin = plot.toScreen(0, 0);
  const dataRadius2d = useMemo(
    () => Math.max(...points.map((p) => Math.hypot(p.x, p.y))),
    [points],
  );
  const pxPerUnit = plot.x.to(1) - plot.x.to(0);

  // Build curve comparing linear lower bound k*gamma vs sqrt upper bound sqrt(k)*R
  const curveCap = Math.min(Math.max(stats.actualMistakes + 4, Math.min(stats.bound + 2, 48)), 60);
  const sparkSeries = useMemo(() => {
    const ks = Array.from({ length: curveCap + 1 }, (_, k) => k);
    return [
      {
        id: "linear",
        label: "对齐下界 kγ",
        values: ks.map((k) => k * stats.gamma),
        color: "var(--ik-accent)",
      },
      {
        id: "sqrt",
        label: "范数上限 √k·R",
        values: ks.map((k) => Math.sqrt(k) * stats.radius),
        color: "var(--ik-accent-2)",
        dashed: true,
      },
      {
        id: "actual",
        label: "实际对齐 wₖ·w*",
        values: stats.trace.map((t) => t.alignment),
        color: "var(--ik-data-3)",
      },
    ];
  }, [curveCap, stats]);

  return (
    <FigureFrame
      id="perc-novikoff"
      className="essay-perc"
      number="FIG. 04 · NOVIKOFF 收敛定理（1962）"
      title="挤压类间间隔 γ 或拉大外接半径 R，观察犯错上限如何按平方律飙升"
      caption="两条淡虚线标出了理论最大间隔走廊（半宽 γ），实线是感知机实际停下来的分界线。留意：感知机只保证找到“某一条”分界线，并不追求最大间隔；当 γ 减半，理论上限 (R/γ)² 会立刻翻 4 倍。"
    >
      <SplitStage
        ratio="wide"
        media={
          <SvgStage width={480} height={368} label="最大间隔走廊、外接圆半径与感知机收敛边界图">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
              </clipPath>
            </defs>

            <GridAxes plot={plot} xLabel="x₁" yLabel="x₂" />

            <g clipPath={`url(#${uid}-clip)`}>
              {/* Enclosing radius circle */}
              <circle
                cx={svgNumber(origin.x)}
                cy={svgNumber(origin.y)}
                r={svgNumber(dataRadius2d * pxPerUnit)}
                fill="none"
                stroke="var(--ik-ink-muted)"
                strokeOpacity="0.35"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />

              {/* Oracle max-margin corridor edges */}
              {[oraclePos, oracleNeg].map((edge, idx) =>
                edge.line ? (
                  <line
                    key={idx}
                    x1={svgNumber(plot.toScreen(edge.line[0].x, edge.line[0].y).x)}
                    y1={svgNumber(plot.toScreen(edge.line[0].x, edge.line[0].y).y)}
                    x2={svgNumber(plot.toScreen(edge.line[1].x, edge.line[1].y).x)}
                    y2={svgNumber(plot.toScreen(edge.line[1].x, edge.line[1].y).y)}
                    stroke="var(--ik-accent-2)"
                    strokeOpacity="0.52"
                    strokeWidth="1.4"
                    strokeDasharray="5 4"
                  />
                ) : null,
              )}

              {/* Oracle center hyperplane */}
              {oracleCenter.line && (
                <line
                  x1={svgNumber(plot.toScreen(oracleCenter.line[0].x, oracleCenter.line[0].y).x)}
                  y1={svgNumber(plot.toScreen(oracleCenter.line[0].x, oracleCenter.line[0].y).y)}
                  x2={svgNumber(plot.toScreen(oracleCenter.line[1].x, oracleCenter.line[1].y).x)}
                  y2={svgNumber(plot.toScreen(oracleCenter.line[1].x, oracleCenter.line[1].y).y)}
                  stroke="var(--ik-accent-2)"
                  strokeOpacity="0.45"
                  strokeWidth="1.3"
                />
              )}

              {/* Perceptron actual converged hyperplane */}
              {percFinal.line && (
                <line
                  x1={svgNumber(plot.toScreen(percFinal.line[0].x, percFinal.line[0].y).x)}
                  y1={svgNumber(plot.toScreen(percFinal.line[0].x, percFinal.line[0].y).y)}
                  x2={svgNumber(plot.toScreen(percFinal.line[1].x, percFinal.line[1].y).x)}
                  y2={svgNumber(plot.toScreen(percFinal.line[1].x, percFinal.line[1].y).y)}
                  stroke="var(--ik-accent)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {/* Points */}
              {points.map((pt) => {
                const s = plot.toScreen(pt.x, pt.y);
                const isOutlier = pt.id === "nv-out";
                return (
                  <g key={pt.id}>
                    {isOutlier && (
                      <circle
                        cx={svgNumber(s.x)}
                        cy={svgNumber(s.y)}
                        r="11"
                        fill="none"
                        stroke="var(--ik-accent-2)"
                        strokeWidth="1.6"
                        strokeDasharray="3 2"
                      />
                    )}
                    {pt.label === 1 ? (
                      <circle
                        cx={svgNumber(s.x)}
                        cy={svgNumber(s.y)}
                        r="5.2"
                        fill="var(--ik-accent)"
                        stroke="var(--ik-paper)"
                        strokeWidth="1.6"
                      />
                    ) : (
                      <rect
                        x={svgNumber(s.x - 4.4)}
                        y={svgNumber(s.y - 4.4)}
                        width="8.8"
                        height="8.8"
                        transform={`rotate(45 ${svgNumber(s.x)} ${svgNumber(s.y)})`}
                        fill="var(--ik-accent-2)"
                        stroke="var(--ik-paper)"
                        strokeWidth="1.6"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          </SvgStage>
        }
        controls={
          <>
            <FocalStat
              kicker="Novikoff 犯错上限 ⌊(R / γ)²⌋"
              value={`${stats.bound} 次`}
              sub={`实际收敛仅错 ${stats.actualMistakes} 次`}
              tone={stats.bound > 35 ? "warn" : "accent"}
            />

            <Slider
              label="类间半间隔（挤压或拉开两类）"
              value={gap}
              min={0.25}
              max={1.3}
              step={0.05}
              defaultValue={0.7}
              marks={[
                { value: 0.3, label: "窄 0.3" },
                { value: 0.7, label: "中 0.7" },
                { value: 1.1, label: "宽 1.1" },
              ]}
              format={(v) => v.toFixed(2)}
              onChange={setGap}
            />

            <Toggle
              label="加入远端正类样本（保持 γ 不变，拉大半径 R）"
              checked={includeOutlier}
              onChange={setIncludeOutlier}
            />

            <ReadoutList
              items={[
                { label: "增广半径 R = max‖x̃ᵢ‖", value: stats.radius.toFixed(3) },
                { label: "真实最大间隔 γ", value: stats.gamma.toFixed(3), dotColor: "var(--ik-accent-2)" },
                { label: "几何难度比 R / γ", value: (stats.radius / Math.max(1e-6, stats.gamma)).toFixed(2) },
                { label: "实际犯错 k / 上限", value: `${stats.actualMistakes} / ${stats.bound}`, dotColor: "var(--ik-accent)" },
              ]}
            />

            <Sparkline
              series={sparkSeries}
              cursorIndex={stats.actualMistakes}
              height={128}
              label="线性对齐下界 kγ 与平方根范数上限 √k·R 的交汇曲线"
            />
          </>
        }
      />
    </FigureFrame>
  );
}
