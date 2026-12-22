import { useId, useMemo, useState } from "react";
import {
  DragHandle,
  FigureFrame,
  GridAxes,
  ReadoutList,
  Segmented,
  SignedMeter,
  Slider,
  SplitStage,
  SvgStage,
  createPlot,
  svgNumber,
} from "@kit";
import { activate, activateDeriv, type CurveMode } from "./model";
import "./neural.css";

const X_DOMAIN: readonly [number, number] = [-4.2, 4.2];
const Y_DOMAIN: readonly [number, number] = [-1.6, 2.6];

const MODE_NOTES: Record<CurveMode, string> = {
  tanh: "零中心对称，原点斜率高达 1.00；但一旦 |z| > 2.5 进入饱和区，导数迅速塌向 0，反向梯度被截断。",
  ReLU: "正半轴斜率恒为 1（梯度无损穿透），计算极快；但负半轴输出与导数全为 0，可能触发「死神经元（Dying ReLU）」。",
  LeakyReLU: "在负半轴留出一道微小正斜率气窗（图示 α=0.1，工程常取 0.01），让落入负区的神经元依然能收到梯度并爬回来。",
  Sigmoid: "把任意实数压进 (0, 1) 适合做概率出口，但导数峰值仅 0.25 且非零中心，放进深层隐藏层极易梯度消失。",
  GELU: "GPT / BERT / ViT 的标配激活：处处平滑可导，负区保留柔和凹槽，兼顾畅通梯度与精细门控。",
  SiLU: "即 Swish（z·σ(z)），LLaMA / Qwen 中 SwiGLU 模块的核心激活：平滑非单调、深层优化表现优异。",
  Linear: "导数恒为 1，但没有任何弯曲——叠一百层线性层也等价于一层，学不会异或与同心圆。",
};

export default function ActivationGateLab() {
  const [mode, setMode] = useState<CurveMode>("tanh");
  const [z, setZ] = useState(1.0);
  const [compareAll, setCompareAll] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const plot = useMemo(
    () =>
      createPlot({
        width: 480,
        height: 330,
        pad: { top: 20, right: 24, bottom: 32, left: 38 },
        xDomain: X_DOMAIN,
        yDomain: Y_DOMAIN,
      }),
    [],
  );

  const val = activate(z, mode);
  const deriv = activateDeriv(z, mode);

  const curvePath = useMemo(() => {
    const pts = Array.from({ length: 169 }, (_, i) => {
      const x = -4.2 + (i / 168) * 8.4;
      return { x, y: Math.max(Y_DOMAIN[0], Math.min(Y_DOMAIN[1], activate(x, mode))) };
    });
    return plot.pathFromPoints(pts);
  }, [mode, plot]);

  const derivPath = useMemo(() => {
    const pts = Array.from({ length: 169 }, (_, i) => {
      const x = -4.2 + (i / 168) * 8.4;
      return { x, y: Math.max(Y_DOMAIN[0], Math.min(Y_DOMAIN[1], activateDeriv(x, mode))) };
    });
    return plot.pathFromPoints(pts);
  }, [mode, plot]);

  const ptVal = plot.toScreen(z, Math.max(Y_DOMAIN[0], Math.min(Y_DOMAIN[1], val)));
  const ptDer = plot.toScreen(z, Math.max(Y_DOMAIN[0], Math.min(Y_DOMAIN[1], deriv)));

  // Tangent segment on f(z)
  const tanSpan = 0.85;
  const tA = plot.toScreen(z - tanSpan, val - deriv * tanSpan);
  const tB = plot.toScreen(z + tanSpan, val + deriv * tanSpan);

  const ghostPaths = useMemo(() => {
    const modes: readonly CurveMode[] = ["Sigmoid", "tanh", "ReLU", "GELU", "SiLU"];
    return modes.map((m) => {
      const pts = Array.from({ length: 121 }, (_, i) => {
        const x = -4.2 + (i / 120) * 8.4;
        return { x, y: Math.max(Y_DOMAIN[0], Math.min(Y_DOMAIN[1], activate(x, m))) };
      });
      return { mode: m, d: plot.pathFromPoints(pts) };
    });
  }, [plot]);

  function dragZ(svgX: number) {
    const next = Math.max(-4, Math.min(4, plot.x.from(svgX)));
    setZ(Number((Math.round(next * 20) / 20).toFixed(2)));
  }

  return (
    <FigureFrame
      id="nn-activation"
      className="essay-nn"
      number="FIG. 02 · 激活函数与反向梯度阀门"
      title="直接拖动曲线上的蓝球：蓝实线是正向输出 f(z)，橙虚线是反向斜率 f'(z)"
      caption="激活函数身兼两职：正向传播时给直线折出弯道；反向传播时充当「梯度阀门」——把上游误差乘上当地斜率 f'(z)。直接在图上左右拖动蓝球到 ±3.5 感受饱和区，或打开「叠加对比」。"
    >
      <div className="nn-toolbar">
        <Segmented
          value={mode}
          label="选择激活函数"
          options={[
            { value: "Sigmoid", label: "Sigmoid" },
            { value: "tanh", label: "tanh" },
            { value: "ReLU", label: "ReLU" },
            { value: "LeakyReLU", label: "LeakyReLU" },
            { value: "GELU", label: "GELU" },
            { value: "SiLU", label: "SiLU" },
            { value: "Linear", label: "Linear" },
          ]}
          onChange={(v) => setMode(v as CurveMode)}
        />
        <button
          type="button"
          className={`ik-btn${compareAll ? " ik-btn--primary" : ""}`}
          aria-pressed={compareAll}
          onClick={() => setCompareAll((c) => !c)}
        >
          {compareAll ? "隐藏叠加对比" : "叠加对比 5 曲线"}
        </button>
      </div>

      <SplitStage
        ratio="wide"
        media={
          <SvgStage
            width={480}
            height={330}
            label="激活函数曲线与导数曲线对比图，可拖动蓝球直接调节净输入 z"
            onPointClick={(pt) => dragZ(pt.x)}
            onDrag={(pt) => dragZ(pt.x)}
          >
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
              </clipPath>
            </defs>

            <GridAxes plot={plot} xLabel="净输入 z（可直接在图上拖动）" yLabel="输出 / 斜率" />

            <g clipPath={`url(#${uid}-clip)`}>
              {compareAll &&
                ghostPaths
                  .filter((g) => g.mode !== mode)
                  .map((g) => (
                    <path
                      key={g.mode}
                      d={g.d}
                      fill="none"
                      stroke="var(--ik-ink-muted)"
                      strokeOpacity="0.28"
                      strokeWidth="1.4"
                    />
                  ))}

              {/* Vertical probe line at z */}
              <line
                x1={svgNumber(plot.x.to(z))}
                y1={plot.pad.top}
                x2={svgNumber(plot.x.to(z))}
                y2={330 - plot.pad.bottom}
                stroke="var(--ik-ink-muted)"
                strokeOpacity="0.35"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />

              {/* Derivative curve (dashed orange) */}
              <path d={derivPath} fill="none" stroke="var(--ik-accent-2)" strokeWidth="2.1" strokeDasharray="6 4" />

              {/* Activation curve (solid blue) */}
              <path d={curvePath} fill="none" stroke="var(--ik-accent)" strokeWidth="2.8" />

              {/* Local tangent line */}
              <line
                x1={svgNumber(tA.x)}
                y1={svgNumber(tA.y)}
                x2={svgNumber(tB.x)}
                y2={svgNumber(tB.y)}
                stroke="var(--ik-accent-2)"
                strokeWidth="2"
                strokeOpacity="0.85"
              />

              {/* Active markers */}
              <circle cx={svgNumber(ptDer.x)} cy={svgNumber(ptDer.y)} r="5.5" fill="var(--ik-accent-2)" stroke="var(--ik-paper)" strokeWidth="2" />
            </g>

            <DragHandle
              x={ptVal.x}
              y={ptVal.y}
              label="拖动调节净输入 z"
              color="var(--ik-accent)"
              axis={{ value: z, min: -4, max: 4 }}
              valueText={`z = ${z.toFixed(2)}, f(z) = ${val.toFixed(3)}`}
              onNudge={(dx) => setZ((prev) => Number(Math.max(-4, Math.min(4, prev + dx * 0.1)).toFixed(2)))}
            />
          </SvgStage>
        }
        controls={
          <>
            <h3 className="nn-panel-h3">拖动净输入 z，检查梯度阀门</h3>
            <Slider
              label="净输入 z"
              value={z}
              min={-4}
              max={4}
              step={0.05}
              defaultValue={1.0}
              marks={[
                { value: -3.5, label: "−3.5" },
                { value: 0, label: "0" },
                { value: 1, label: "+1" },
                { value: 3.5, label: "+3.5" },
              ]}
              format={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`}
              onChange={setZ}
            />

            <SignedMeter label="正向输出 f(z)" value={val} max={2.5} />
            <SignedMeter
              label="反向阀门 f'(z)"
              value={deriv}
              max={1.2}
              positiveColor="var(--ik-accent-2)"
              negativeColor="var(--ik-accent-2)"
            />

            <ReadoutList
              items={[
                { label: "当前激活", value: mode },
                { label: "正向输出 f(z)", value: val.toFixed(4), dotColor: "var(--ik-accent)" },
                {
                  label: "局部斜率 f'(z)",
                  value: mode === "ReLU" && Math.abs(z) < 1e-9 ? "0 (折点次梯度)" : deriv.toFixed(4),
                  dotColor: "var(--ik-accent-2)",
                },
                {
                  label: "梯度透传状态",
                  value: Math.abs(deriv) < 0.05 ? "几乎关死（饱和/死区）" : Math.abs(deriv) >= 0.7 ? "全速畅通" : "部分衰减",
                },
              ]}
            />

            <p className="nn-hint">{MODE_NOTES[mode]}</p>
          </>
        }
      />
    </FigureFrame>
  );
}
