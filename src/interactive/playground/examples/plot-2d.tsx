import { useId, useState } from "react";
import {
  DragHandle,
  FigureFrame,
  FocalStat,
  FormulaLine,
  GridAxes,
  MathLabel,
  SignedMeter,
  SplitStage,
  SvgStage,
  Toggle,
  createPlot,
  snap,
  svgNumber,
} from "@kit";

const plot = createPlot({
  width: 448,
  height: 310,
  pad: { top: 24, right: 25, left: 58, bottom: 54 },
  xDomain: [-3, 3],
  yDomain: [-2, 2],
});
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const origin = plot.toScreen(0, 0);
// The gradient must follow the score in screen coordinates, including the flipped y-axis.
const nx = 0.8 / (plot.x.to(1) - origin.x);
const ny = 0.6 / (plot.y.to(1) - origin.y);
const scale = 3.6 / (nx * nx + ny * ny);
const levels = Array.from({ length: 13 }, (_, i) => (i - 6) * 0.5);

function ProbabilityField({ boundary }: { boundary: boolean }) {
  const id = useId();
  const rect = { x: plot.pad.left, y: plot.pad.top, width: plot.innerWidth, height: plot.innerHeight };
  return (
    <g>
      <defs>
        <linearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1={origin.x - nx * scale}
          y1={origin.y - ny * scale}
          x2={origin.x + nx * scale}
          y2={origin.y + ny * scale}
        >
          {Array.from({ length: 25 }, (_, i) => {
            const z = (i - 12) * 0.3;
            return (
              <stop
                key={i}
                offset={i / 24}
                stopColor={z < 0 ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                stopOpacity={svgNumber(Math.abs(sigmoid(z) - 0.5))}
              />
            );
          })}
        </linearGradient>
        <clipPath id={id + "-clip"}>
          <rect {...rect} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect {...rect} fill={`url(#${id})`} />
        {levels.map((z) => {
          if (z === 0 && !boundary) return null;
          const x = (y: number) => svgNumber(plot.x.to((z - 0.6 * y) / 0.8));
          const ink = z < 0 ? "var(--ik-accent-2)" : "var(--ik-accent)";
          return (
            <path
              key={z}
              d={`M${x(2)} ${plot.y.to(2)}L${x(-2)} ${plot.y.to(-2)}`}
              stroke={z === 0 ? "var(--ik-ink)" : ink}
              strokeWidth={z === 0 ? 1.8 : 0.85}
              strokeDasharray={z === 0 ? "7 4" : undefined}
              opacity={z === 0 ? 0.98 : 0.44}
            />
          );
        })}
      </g>
      <MathLabel x={78} y={plot.y.to(-2) - 15} anchor="start" size={13} color="var(--ik-accent-2)">
        z &lt; 0
      </MathLabel>
      <MathLabel x={404} y={48} anchor="end" size={13} color="var(--ik-accent)">
        z &gt; 0
      </MathLabel>
    </g>
  );
}

export default function Example() {
  const [probe, setProbe] = useState({ x: 1.4, y: 0.8 });
  const [showGrid, setShowGrid] = useState(true);
  const [showBoundary, setShowBoundary] = useState(true);
  // Scores at snapped positions are exact multiples of .02.
  const z = Math.round(50 * (0.8 * probe.x + 0.6 * probe.y)) / 50;
  const pos = plot.toScreen(probe.x, probe.y);
  // Keep each product intact when the expression wraps on a phone.
  const factor = (n: number) => (n < 0 ? `(−${Math.abs(n).toFixed(1)})` : n.toFixed(1));
  const move = (x: number, y: number) => plot.clampData(snap(x, 0.1), snap(y, 0.1));
  return (
    <FigureFrame id="sample-plot-2d" title="逻辑回归 · 概率与边界">
      <SplitStage
        media={
          <SvgStage
            width={plot.width}
            height={plot.height}
            label="拖动样本点，观察概率变化。每条平行线上的概率相同。"
            onDrag={(pt) => {
              const d = plot.toData(pt.x, pt.y);
              setProbe(move(d.x, d.y));
            }}
          >
            <ProbabilityField boundary={showBoundary} />
            <GridAxes plot={plot} xTicks={7} xLabel="特征 x₁" yLabel="特征 x₂" showGrid={showGrid} showBorder />
            <DragHandle
              x={pos.x}
              y={pos.y}
              label="样本点坐标"
              color={z < 0 ? "var(--ik-accent-2)" : "var(--ik-accent)"}
              axis={{ min: -3, max: 3, value: probe.x }}
              stepX={0.2}
              stepY={0.2}
              dropTo={{ x: plot.pad.left, y: plot.y.to(-2) }}
              valueText={`x1=${probe.x.toFixed(1)}, x2=${probe.y.toFixed(1)}`}
              onNudge={(dx, dy) => setProbe((prev) => move(prev.x + dx, prev.y + dy))}
            />
          </SvgStage>
        }
        controls={
          <>
            <FocalStat
              kicker="正类概率  /  σ(z)"
              value={`${(sigmoid(z) * 100).toFixed(1)}%`}
              sub={z === 0 ? "决策边界" : z > 0 ? "正类一侧" : "负类一侧"}
              tone={z < 0 ? "warn" : "accent"}
            />
            <p className="ik-note">沿斜线移动样本，概率保持不变。用方向键微调，试着找到概率恰好为 50% 的点。</p>
            <FormulaLine
              label="线性打分"
              parts={[
                { value: `z = 0.8·${factor(probe.x)}`, label: "x₁" },
                { value: `+ 0.6·${factor(probe.y)}`, label: "x₂" },
                { value: `= ${z.toFixed(2)}`, tone: z >= 0 ? "accent" : "accent2" },
              ]}
            />
            <SignedMeter label="线性得分 z" value={z} max={3.6} />
            <Toggle label="显示坐标网格" checked={showGrid} onChange={setShowGrid} />
            <Toggle label="显示决策边界 z = 0" checked={showBoundary} onChange={setShowBoundary} />
          </>
        }
      />
    </FigureFrame>
  );
}
