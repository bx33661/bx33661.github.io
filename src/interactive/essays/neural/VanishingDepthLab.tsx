import { useId, useMemo, useState } from "react";
import {
  FigureFrame,
  FocalStat,
  ReadoutList,
  Segmented,
  Slider,
  SplitStage,
  SvgStage,
  Toggle,
  svgNumber,
} from "@kit";
import { simulateDepthGradients, type DepthMode, type InitKind } from "./model";
import "./neural.css";

const INIT_LABELS: Record<InitKind, string> = {
  small: "过小 (0.25/√n)",
  xavier: "Xavier (1/√n)",
  he: "He (√2/√n)",
  large: "过大 (1.9/√n)",
};

export default function VanishingDepthLab() {
  const [depth, setDepth] = useState(16);
  const [mode, setMode] = useState<DepthMode>("Sigmoid");
  const [initKind, setInitKind] = useState<InitKind>("xavier");
  const [residual, setResidual] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const sim = useMemo(
    () => simulateDepthGradients({ depth, mode, initKind, residual }),
    [depth, mode, initKind, residual],
  );

  // Plot geometry: X = layer 1..depth, Y = log10(relative grad norm) in [-12, 6]
  const width = 480;
  const height = 336;
  const pad = { top: 24, right: 20, bottom: 38, left: 48 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const yMin = -12;
  const yMax = 6;
  const toY = (logV: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, logV));
    return pad.top + ((yMax - clamped) / (yMax - yMin)) * innerH;
  };
  const zeroY = toY(0);
  const healthyTopY = toY(1.2);
  const healthyBotY = toY(-1.5);

  const barGap = depth > 16 ? 3 : 5;
  const barW = Math.max(6, (innerW - barGap * (depth - 1)) / depth);

  const ratioDisplay =
    sim.ratio < 1e-6 ? sim.ratio.toExponential(1) : sim.ratio > 1e4 ? sim.ratio.toExponential(1) : `${(sim.ratio * 100).toFixed(1)}%`;

  const statusText =
    sim.status === "vanishing"
      ? "梯度消失（浅层几乎学不动）"
      : sim.status === "exploding"
        ? "梯度爆炸（更新极易发散 NaN）"
        : "梯度畅通（首尾层量级健康）";

  return (
    <FigureFrame
      id="nn-depth"
      className="essay-nn"
      number="FIG. 06 · 深度网络的梯度消失、爆炸与残差直通"
      title="观察第 1 层到第 L 层的相对梯度量级（对数刻度）"
      caption="默认是 16 层 Sigmoid 网络：因为每层导数峰值只有 0.25，梯度传回第 1 层时已经跌落近十个数量级。试着切到「ReLU + He 初始化」，或者直接打开下方的「ResNet 残差直通」开关，看整条柱状图如何瞬间复活。"
    >
      <div className="nn-toolbar">
        <Segmented
          value={mode}
          label="选择激活函数"
          options={[
            { value: "Sigmoid", label: "Sigmoid" },
            { value: "tanh", label: "tanh" },
            { value: "ReLU", label: "ReLU" },
          ]}
          onChange={(v) => setMode(v as DepthMode)}
        />
        <span className="nn-status-pill" data-status={sim.status}>
          {statusText}
        </span>
      </div>

      <SplitStage
        ratio="wide"
        media={
          <SvgStage width={width} height={height} label="深层神经网络各层相对梯度范数对数柱状图">
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x={pad.left} y={pad.top} width={innerW} height={innerH} />
              </clipPath>
            </defs>

            {/* Horizontal log10 grid lines */}
            {[-12, -9, -6, -3, 0, 3, 6].map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={svgNumber(y)}
                    x2={width - pad.right}
                    y2={svgNumber(y)}
                    stroke={tick === 0 ? "var(--ik-ink-muted)" : "var(--ik-line)"}
                    strokeWidth={tick === 0 ? 1.3 : 1}
                    strokeDasharray={tick === 0 ? undefined : "3 4"}
                  />
                  <text
                    x={pad.left - 8}
                    y={svgNumber(y + 4)}
                    textAnchor="end"
                    fill="var(--ik-ink-muted)"
                    fontSize="10"
                    fontFamily="var(--ik-font-mono)"
                  >
                    10^{tick}
                  </text>
                </g>
              );
            })}

            <g clipPath={`url(#${uid}-clip)`}>
              {/* Healthy corridor band */}
              <rect
                x={pad.left}
                y={svgNumber(healthyTopY)}
                width={innerW}
                height={svgNumber(healthyBotY - healthyTopY)}
                fill="var(--ik-accent)"
                fillOpacity="0.09"
              />
              <text
                x={width - pad.right - 6}
                y={svgNumber(healthyTopY + 13)}
                textAnchor="end"
                fill="var(--ik-accent)"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="var(--ik-font-mono)"
              >
                健康梯度带
              </text>

              {/* Bars per layer (L1 on left .. L_depth on right) */}
              {sim.logNorms.map((logV, idx) => {
                const x = pad.left + idx * (barW + barGap);
                const y = toY(logV);
                const top = Math.min(y, zeroY);
                const h = Math.max(2, Math.abs(y - zeroY));
                const bad = logV < -2 || logV > 2;
                return (
                  <rect
                    key={idx}
                    x={svgNumber(x)}
                    y={svgNumber(top)}
                    width={svgNumber(barW)}
                    height={svgNumber(h)}
                    rx="2"
                    fill={bad ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                    fillOpacity={idx === 0 || idx === depth - 1 ? 0.96 : 0.78}
                  />
                );
              })}
            </g>

            {/* Axis labels */}
            <text x={pad.left + barW / 2} y={height - 12} textAnchor="middle" fill="var(--ik-ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
              L1 (最浅)
            </text>
            <text x={pad.left + innerW / 2} y={height - 12} textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="10.5" fontFamily="var(--ik-font-mono)">
              ← 反向梯度流向（从 L{depth} 倒传回 L1）
            </text>
            <text x={width - pad.right - barW / 2} y={height - 12} textAnchor="end" fill="var(--ik-ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--ik-font-mono)">
              L{depth} (出口)
            </text>
          </SvgStage>
        }
        controls={
          <>
            <FocalStat
              kicker="首尾层梯度保留比 ‖∇W¹‖ / ‖∇Wᴸ‖"
              value={ratioDisplay}
              sub={`${depth} 层 · ${mode} · ${INIT_LABELS[initKind]}`}
              tone={sim.status === "healthy" ? "accent" : "warn"}
            />

            <Slider
              label="网络深度 L"
              value={depth}
              min={2}
              max={24}
              step={1}
              defaultValue={16}
              marks={[
                { value: 2, label: "2 层" },
                { value: 8, label: "8 层" },
                { value: 16, label: "16 层" },
                { value: 24, label: "24 层" },
              ]}
              format={(v) => `${v} 层`}
              onChange={setDepth}
            />

            <Segmented
              value={initKind}
              label="权重初始化尺度"
              options={[
                { value: "small", label: "过小" },
                { value: "xavier", label: "Xavier" },
                { value: "he", label: "He" },
                { value: "large", label: "过大" },
              ]}
              onChange={(v) => setInitKind(v as InitKind)}
            />

            <Toggle
              label="开启 ResNet 残差直通（y = x + 0.35·f(Wx)）"
              checked={residual}
              onChange={setResidual}
            />

            <div className="nn-btn-row">
              <button
                type="button"
                className="ik-btn"
                onClick={() => {
                  setDepth(16);
                  setMode("Sigmoid");
                  setInitKind("xavier");
                  setResidual(false);
                }}
              >
                经典消失态
              </button>
              <button
                type="button"
                className="ik-btn"
                onClick={() => {
                  setDepth(16);
                  setMode("ReLU");
                  setInitKind("he");
                  setResidual(false);
                }}
              >
                ReLU + He
              </button>
              <button
                type="button"
                className="ik-btn"
                onClick={() => {
                  setDepth(24);
                  setMode("tanh");
                  setInitKind("xavier");
                  setResidual(true);
                }}
              >
                24 层残差复活
              </button>
            </div>

            <ReadoutList
              items={[
                { label: "最浅层 L1 相对量级", value: `10^${sim.logNorms[0].toFixed(1)}`, dotColor: sim.status === "healthy" ? "var(--ik-accent)" : "var(--ik-accent-2)" },
                { label: "中层 L" + Math.ceil(depth / 2) + " 相对量级", value: `10^${sim.logNorms[Math.floor(depth / 2)].toFixed(1)}` },
                { label: "残差跳连", value: residual ? "已开启（加法门提供 1 恒等通道）" : "关闭（纯连乘衰减）" },
              ]}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
