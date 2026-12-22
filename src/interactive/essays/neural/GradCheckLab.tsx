import { useId, useMemo, useState } from "react";
import {
  FigureFrame,
  GridAxes,
  ReadoutList,
  Slider,
  SplitStage,
  SvgStage,
  createPlot,
  svgNumber,
} from "@kit";
import { NINE_PARAM_LABELS, computeNineParamPass, probeNineParam } from "./model";
import "./neural.css";

export default function GradCheckLab() {
  const [paramIdx, setParamIdx] = useState(3); // default w21 (+0.3183)
  const [exp, setExp] = useState(-5);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const pass = useMemo(() => computeNineParamPass(0.5, 0.5, 0.2), []);
  const eps = 10 ** exp;
  const exact = pass.gradValues[paramIdx];
  const centerLoss = pass.loss;
  const lPlus = probeNineParam(0.5, 0.5, paramIdx, eps);
  const lMinus = probeNineParam(0.5, 0.5, paramIdx, -eps);
  const numeric = (lPlus - lMinus) / (2 * eps);
  const absErr = Math.abs(numeric - exact);

  const curvePts = useMemo(
    () =>
      Array.from({ length: 121 }, (_, k) => {
        const dx = -1 + (k / 120) * 2;
        return { x: dx, y: probeNineParam(0.5, 0.5, paramIdx, dx) };
      }),
    [paramIdx],
  );

  const yMin = Math.min(...curvePts.map((p) => p.y), centerLoss - 0.12);
  const yMax = Math.max(...curvePts.map((p) => p.y), centerLoss + 0.12);
  const yPad = Math.max(0.06, (yMax - yMin) * 0.14);

  const plot = useMemo(
    () =>
      createPlot({
        width: 480,
        height: 320,
        pad: { top: 20, right: 24, bottom: 32, left: 46 },
        xDomain: [-1, 1],
        yDomain: [yMin - yPad, yMax + yPad],
      }),
    [yMin, yMax, yPad],
  );

  const curvePath = plot.pathFromPoints(curvePts);
  const midY = (lPlus + lMinus) / 2;
  const secA = plot.toScreen(-0.9, midY - numeric * 0.9);
  const secB = plot.toScreen(0.9, midY + numeric * 0.9);
  const tanA = plot.toScreen(-0.9, centerLoss - exact * 0.9);
  const tanB = plot.toScreen(0.9, centerLoss + exact * 0.9);
  const clampEps = Math.min(1, eps);
  const dotL = plot.toScreen(-clampEps, probeNineParam(0.5, 0.5, paramIdx, -clampEps));
  const dotR = plot.toScreen(clampEps, probeNineParam(0.5, 0.5, paramIdx, clampEps));

  return (
    <FigureFrame
      id="signal-7"
      className="essay-nn"
      number="FIG. 06 · 中心差分梯度检查（GRADIENT CHECK）"
      title="用最朴素的微调割线，给反向传播做「第三方体检」"
      caption="蓝线是固定其余 8 个参数后，单改当前参数时的损失曲线；虚线是反向传播算出的切线，橙实线是步距为 ε 的中心差分割线。把 ε 拖到 10⁻⁵ 与 10⁻¹⁵，亲眼看浮点相减抵消如何毁掉过小的步距。"
    >
      <div className="nn-toolbar">
        <label className="nn-select-label">
          检查参数
          <select
            className="nn-select"
            value={paramIdx}
            onChange={(e) => setParamIdx(Number(e.target.value))}
          >
            {NINE_PARAM_LABELS.map((lbl, idx) => (
              <option key={lbl} value={idx}>
                {lbl}（当前值 {pass.paramValues[idx].toFixed(2)}）
              </option>
            ))}
          </select>
        </label>
        <div className="nn-btn-row">
          <button type="button" className="ik-btn" onClick={() => setExp(-1)}>
            粗步距 10⁻¹
          </button>
          <button type="button" className="ik-btn" onClick={() => setExp(-5)}>
            黄金步距 10⁻⁵
          </button>
          <button type="button" className="ik-btn" onClick={() => setExp(-15)}>
            浮点崩坏 10⁻¹⁵
          </button>
        </div>
      </div>

      <SplitStage
        ratio="wide"
        media={
          <SvgStage width={480} height={320} label="单参数损失曲线、中心差分割线与反向传播切线对比图">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
              </clipPath>
            </defs>

            <GridAxes plot={plot} xLabel={`相对位移 Δ${NINE_PARAM_LABELS[paramIdx]}`} yLabel="损失 L" />

            <g clipPath={`url(#${uid}-clip)`}>
              {/* Loss curve */}
              <path d={curvePath} fill="none" stroke="var(--ik-accent)" strokeWidth="2.8" />

              {/* Analytical tangent from backprop */}
              <line
                x1={svgNumber(tanA.x)}
                y1={svgNumber(tanA.y)}
                x2={svgNumber(tanB.x)}
                y2={svgNumber(tanB.y)}
                stroke="var(--ik-ink)"
                strokeWidth="1.8"
                strokeDasharray="5 4"
              />

              {/* Numerical central difference secant */}
              <line
                x1={svgNumber(secA.x)}
                y1={svgNumber(secA.y)}
                x2={svgNumber(secB.x)}
                y2={svgNumber(secB.y)}
                stroke="var(--ik-accent-2)"
                strokeWidth="2.2"
              />

              <circle cx={svgNumber(dotL.x)} cy={svgNumber(dotL.y)} r="5" fill="var(--ik-accent-2)" stroke="var(--ik-paper)" strokeWidth="1.8" />
              <circle cx={svgNumber(dotR.x)} cy={svgNumber(dotR.y)} r="5" fill="var(--ik-accent-2)" stroke="var(--ik-paper)" strokeWidth="1.8" />
            </g>
          </SvgStage>
        }
        controls={
          <>
            <h3 className="nn-panel-h3">截断误差 vs 浮点舍入的 V 型谷底</h3>
            <Slider
              label="步距指数 log₁₀(ε)"
              value={exp}
              min={-15}
              max={0}
              step={0.5}
              defaultValue={-5}
              marks={[
                { value: -15, label: "10⁻¹⁵" },
                { value: -5, label: "10⁻⁵" },
                { value: -1, label: "10⁻¹" },
              ]}
              format={(v) => `10^${v.toFixed(1)}`}
              onChange={setExp}
            />
            <ReadoutList
              items={[
                { label: "反向传播解析值", value: exact.toFixed(7), dotColor: "var(--ik-accent)" },
                { label: "中心差分数值估计", value: numeric.toFixed(7), dotColor: "var(--ik-accent-2)" },
                {
                  label: "绝对误差 |g_num − g_bp|",
                  value: absErr < 1e-9 ? "< 1.0e-9" : absErr.toExponential(1),
                  dotColor: absErr < 1e-6 ? "var(--ik-accent)" : "var(--ik-accent-2)",
                },
                {
                  label: "当前误差主导项",
                  value: exp > -3 ? "截断误差 O(ε²)" : exp < -11 ? "浮点相减抵消（精度崩塌）" : "黄金高精度区间",
                },
              ]}
            />
            <p className="nn-hint">
              切到参数 <code>v₂</code> 试试：损失曲线在原点处是一条完全水平的线，解析梯度与中心差分都精确等于{" "}
              <code>0.0000000</code>。
            </p>
          </>
        }
      />
    </FigureFrame>
  );
}
