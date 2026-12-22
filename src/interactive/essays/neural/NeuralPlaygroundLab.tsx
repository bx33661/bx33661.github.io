import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  PlayBar,
  ReadoutList,
  Segmented,
  Slider,
  Sparkline,
  Workspace,
  svgNumber,
  useAnimationLoop,
} from "@kit";
import {
  createOptimizerState,
  dataset,
  evalNeuronField,
  forwardNet,
  gradientNet,
  initNet,
  parseLabConfig,
  stepOptimizer,
  type CurveMode,
  type LabConfig,
  type Net,
  type OptimizerKind,
  type OptimizerState,
  type Sample,
} from "./model";
import "./neural.css";

const MODES: readonly CurveMode[] = ["tanh", "ReLU", "LeakyReLU", "GELU", "SiLU", "Sigmoid", "Linear"];
const OPTIMIZERS: readonly OptimizerKind[] = ["SGD", "Momentum", "Adam", "AdamW"];
const BLUE = "#1b5299";
const ORANGE = "#c94a1f";

interface PresetRecipe {
  readonly id: string;
  readonly label: string;
  readonly kind: string;
  readonly depth: number;
  readonly width: number;
  readonly mode: CurveMode;
  readonly optimizer: OptimizerKind;
  readonly rate: number;
  readonly reg: number;
}

const PRESETS: readonly PresetRecipe[] = [
  {
    id: "circle-adam",
    label: "同心圆 · Adam 速破",
    kind: "同心圆",
    depth: 2,
    width: 6,
    mode: "tanh",
    optimizer: "Adam",
    rate: 0.08,
    reg: 0,
  },
  {
    id: "spiral-adamw",
    label: "双螺旋 · AdamW 破局",
    kind: "双螺旋",
    depth: 3,
    width: 8,
    mode: "tanh",
    optimizer: "AdamW",
    rate: 0.05,
    reg: 0.002,
  },
  {
    id: "moons-gelu",
    label: "月牙 · GELU",
    kind: "月牙",
    depth: 2,
    width: 6,
    mode: "GELU",
    optimizer: "Adam",
    rate: 0.08,
    reg: 0,
  },
  {
    id: "linear-fail",
    label: "Linear 折不弯对照",
    kind: "同心圆",
    depth: 2,
    width: 6,
    mode: "Linear",
    optimizer: "Adam",
    rate: 0.08,
    reg: 0,
  },
];

function DecisionPlane({
  net,
  mode,
  data,
  hoverPt,
  onHover,
  onPaint,
}: {
  net: Net;
  mode: CurveMode;
  data: Sample[];
  hoverPt: readonly [number, number] | null;
  onHover: (pt: readonly [number, number] | null) => void;
  onPaint?: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const paintingRef = useRef(false);
  const lastPaintRef = useRef<readonly [number, number] | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const n = 104;
    const probs = new Float32Array(n * n);
    const im = ctx.createImageData(n, n);
    for (let iy = 0; iy < n; iy += 1) {
      const gy = 1 - ((iy + 0.5) / n) * 2;
      for (let ix = 0; ix < n; ix += 1) {
        const gx = ((ix + 0.5) / n) * 2 - 1;
        const { p } = forwardNet(net, [gx, gy], mode);
        probs[iy * n + ix] = p;
        const idx = (iy * n + ix) * 4;
        im.data[idx] = Math.round(24 + 186 * p);
        im.data[idx + 1] = Math.round(86 - 10 * p);
        im.data[idx + 2] = Math.round(162 - 130 * p);
        im.data[idx + 3] = Math.round(Math.min(235, Math.abs(p - 0.5) * 340 + 26));
      }
    }
    // Crisp p = 0.5 decision boundary isoline
    for (let iy = 0; iy < n - 1; iy += 1) {
      for (let ix = 0; ix < n - 1; ix += 1) {
        const p0 = probs[iy * n + ix] - 0.5;
        const pR = probs[iy * n + ix + 1] - 0.5;
        const pD = probs[(iy + 1) * n + ix] - 0.5;
        if (p0 * pR <= 0 || p0 * pD <= 0) {
          const idx = (iy * n + ix) * 4;
          im.data[idx] = 252;
          im.data[idx + 1] = 250;
          im.data[idx + 2] = 245;
          im.data[idx + 3] = 245;
        }
      }
    }
    ctx.putImageData(im, 0, 0);
  }, [net, mode]);

  function coordsFromEvent(e: PointerEvent<HTMLDivElement>): readonly [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (2 * (e.clientX - r.left)) / r.width - 1));
    const y = Math.max(-1, Math.min(1, 1 - (2 * (e.clientY - r.top)) / r.height));
    return [x, y];
  }

  function tryPaint(pt: readonly [number, number]) {
    if (!onPaint) return;
    const prev = lastPaintRef.current;
    if (prev && Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 0.08) return;
    lastPaintRef.current = pt;
    onPaint(pt[0], pt[1]);
  }

  const hoverProb = useMemo(() => {
    if (!hoverPt) return null;
    return forwardNet(net, [hoverPt[0], hoverPt[1]], mode).p;
  }, [net, mode, hoverPt]);

  return (
    <div
      className="nn-plane-wrap"
      style={{ cursor: onPaint ? "crosshair" : "default", touchAction: "none" }}
      onPointerDown={(e) => {
        const pt = coordsFromEvent(e);
        onHover(pt);
        if (onPaint) {
          paintingRef.current = true;
          lastPaintRef.current = null;
          e.currentTarget.setPointerCapture(e.pointerId);
          tryPaint(pt);
        }
      }}
      onPointerMove={(e) => {
        const pt = coordsFromEvent(e);
        onHover(pt);
        if (paintingRef.current) tryPaint(pt);
      }}
      onPointerUp={(e) => {
        if (paintingRef.current) {
          paintingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }
      }}
      onPointerLeave={() => {
        paintingRef.current = false;
        onHover(null);
      }}
    >
      <canvas width="104" height="104" ref={ref} />
      <svg viewBox="0 0 320 320" role="img" aria-label="神经网络二维决策边界与训练样本分布图">
        <path d="M0 160H320 M160 0V320" stroke="currentColor" opacity="0.28" strokeDasharray="3 4" />
        {data.map(([x, y, c], i) => (
          <circle
            key={i}
            cx={svgNumber(160 + 160 * x)}
            cy={svgNumber(160 - 160 * y)}
            r="4.2"
            fill={c ? ORANGE : BLUE}
            stroke="#fdfbf7"
            strokeWidth="1.5"
          />
        ))}
        {hoverPt && (
          <g pointerEvents="none">
            <line
              x1={svgNumber(160 + 160 * hoverPt[0])}
              y1="0"
              x2={svgNumber(160 + 160 * hoverPt[0])}
              y2="320"
              stroke="#fdfbf7"
              strokeOpacity="0.65"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <line
              x1="0"
              y1={svgNumber(160 - 160 * hoverPt[1])}
              x2="320"
              y2={svgNumber(160 - 160 * hoverPt[1])}
              stroke="#fdfbf7"
              strokeOpacity="0.65"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={svgNumber(160 + 160 * hoverPt[0])}
              cy={svgNumber(160 - 160 * hoverPt[1])}
              r="5.5"
              fill="none"
              stroke="#fdfbf7"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
      <div className="nn-plane-hud">
        {hoverPt && hoverProb !== null
          ? `(${hoverPt[0].toFixed(2)}, ${hoverPt[1].toFixed(2)}) → P(橙) = ${(hoverProb * 100).toFixed(1)}%`
          : onPaint
            ? "悬停联动右侧电路 · 点击/拖动直接画新样本（不重置权重）"
            : "验证集视图 · 悬停任意坐标查看预测概率"}
      </div>
    </div>
  );
}

function NeuronTile({
  net,
  layerIdx,
  neuronIdx,
  mode,
  size,
}: {
  net: Net;
  layerIdx: number;
  neuronIdx: number;
  mode: CurveMode;
  size: number;
}) {
  const grid = 8;
  const values = useMemo(
    () => evalNeuronField(net, layerIdx, neuronIdx, mode, grid),
    [net, layerIdx, neuronIdx, mode],
  );
  const cell = size / grid;
  const half = size / 2;

  return (
    <g transform={`translate(${svgNumber(-half)} ${svgNumber(-half)})`} pointerEvents="none">
      {Array.from(values, (v, idx) => {
        const ix = idx % grid;
        const iy = Math.floor(idx / grid);
        const t = Math.max(-1, Math.min(1, v));
        const fill = t >= 0 ? ORANGE : BLUE;
        const opacity = Math.min(0.92, Math.abs(t) * 0.85 + 0.08);
        return (
          <rect
            key={idx}
            x={svgNumber(ix * cell)}
            y={svgNumber(iy * cell)}
            width={svgNumber(cell + 0.35)}
            height={svgNumber(cell + 0.35)}
            fill={fill}
            fillOpacity={svgNumber(opacity)}
          />
        );
      })}
    </g>
  );
}

function CircuitProbe({
  net,
  grad,
  mode,
  probeInput,
  onMutateEdge,
}: {
  net: Net;
  grad: Net;
  mode: CurveMode;
  probeInput: readonly [number, number];
  onMutateEdge: (l: number, i: number, j: number) => void;
}) {
  const [selected, setSelected] = useState(0);
  const { a, p } = forwardNet(net, [probeInput[0], probeInput[1]], mode);
  const nodes = net.flatMap((layer, l) => layer.map((w, i) => ({ l, i, w })));
  const safeSel = Math.min(selected, Math.max(0, nodes.length - 1));
  const picked = nodes[safeSel];

  const px = (l: number) => 46 + (468 * l) / net.length;
  const py = (l: number, i: number) =>
    144 + (i - (a[l].length - 1) / 2) * Math.min(68, 212 / Math.max(a[l].length - 1, 1));

  const pickedGradNorm = picked
    ? Math.hypot(...(grad[picked.l]?.[picked.i] ?? [0]))
    : 0;

  return (
    <div>
      <svg viewBox="0 0 560 288" role="img" aria-label="实时神经网络特征图与突触权重电路图" style={{ width: "100%", height: "auto" }}>
        {a.map((_, l) => (
          <text key={l} x={px(l)} y="18" textAnchor="middle" fill="var(--ik-ink-muted)" fontSize="10.5" fontFamily="var(--ik-font-mono)">
            {l === 0 ? "INPUT" : l === net.length ? "OUTPUT" : `H${l}`}
          </text>
        ))}

        {nodes.map(({ l, i, w }, k) =>
          w.slice(0, -1).map((v, j) => {
            const x0 = px(l);
            const x1 = px(l + 1);
            const mx = (x0 + x1) / 2;
            const d = `M${svgNumber(x0)} ${svgNumber(py(l, j))} C${svgNumber(mx)} ${svgNumber(py(l, j))} ${svgNumber(mx)} ${svgNumber(py(l + 1, i))} ${svgNumber(x1)} ${svgNumber(py(l + 1, i))}`;
            const isZero = Math.abs(v) < 1e-6;
            return (
              <g
                key={`${k}-${j}`}
                style={{ cursor: "pointer" }}
                onClick={() => onMutateEdge(l, i, j)}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth="10" />
                <path
                  d={d}
                  fill="none"
                  stroke={isZero ? "var(--ik-line-strong)" : v >= 0 ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                  strokeWidth={svgNumber(isZero ? 1 : Math.min(3.8, 0.7 + Math.abs(v) * 1.15))}
                  strokeDasharray={isZero ? "2 4" : v < 0 ? "4 3" : undefined}
                  opacity={isZero ? 0.35 : safeSel === k ? 1 : 0.38}
                />
              </g>
            );
          }),
        )}

        {a.map((row, l) =>
          row.map((v, i) => {
            const k = nodes.findIndex((n) => n.l === l - 1 && n.i === i);
            const isHidden = l > 0 && l < net.length;
            const r = l === 0 || l === net.length ? 18 : Math.min(13, 94 / row.length);
            const tileSize = Math.min(20, Math.max(13, 136 / row.length));
            return (
              <g
                key={`${l}-${i}`}
                transform={`translate(${svgNumber(px(l))} ${svgNumber(py(l, i))})`}
                style={{ cursor: k >= 0 ? "pointer" : "default" }}
                onClick={() => k >= 0 && setSelected(k)}
              >
                {isHidden ? (
                  <>
                    <rect
                      x={svgNumber(-tileSize / 2 - 2)}
                      y={svgNumber(-tileSize / 2 - 2)}
                      width={svgNumber(tileSize + 4)}
                      height={svgNumber(tileSize + 4)}
                      rx="4"
                      fill="var(--ik-paper)"
                      stroke={k === safeSel ? "var(--ik-ink)" : v >= 0 ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                      strokeWidth={k === safeSel ? 2.2 : 1.5}
                    />
                    <NeuronTile net={net} layerIdx={l - 1} neuronIdx={i} mode={mode} size={tileSize} />
                  </>
                ) : (
                  <>
                    <circle r={r} fill="var(--ik-paper)" stroke={v >= 0 ? "var(--ik-accent-2)" : "var(--ik-accent)"} strokeWidth="1.8" />
                    <circle
                      r={Math.max(2, r - 3)}
                      fill={v >= 0 ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                      opacity={svgNumber(Math.min(0.84, Math.abs(v) * 0.65))}
                    />
                    <text
                      y="3.5"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="var(--ik-font-mono)"
                      fill="var(--ik-ink)"
                    >
                      {l === 0 ? (i === 0 ? "x₁" : "x₂") : `${Math.round(p * 100)}%`}
                    </text>
                  </>
                )}
              </g>
            );
          }),
        )}
      </svg>
      {picked && (
        <p className="nn-hint" style={{ fontFamily: "var(--ik-font-mono)", fontSize: "0.75rem" }}>
          探针：{picked.l === net.length - 1 ? "输出层" : `隐藏层 H${picked.l + 1} · #${picked.i + 1}`} · 激活{" "}
          {a[picked.l + 1][picked.i].toFixed(3)} · 偏置 {picked.w[picked.w.length - 1].toFixed(2)} · ‖∂L/∂w‖{" "}
          {pickedGradNorm.toFixed(4)}（点任意连线可清零/恢复该突触）
        </p>
      )}
    </div>
  );
}

export default function NeuralPlaygroundLab() {
  const [kind, setKind] = useState("同心圆");
  const [depth, setDepth] = useState(2);
  const [width, setWidth] = useState(6);
  const [mode, setMode] = useState<CurveMode>("tanh");
  const [optimizer, setOptimizer] = useState<OptimizerKind>("Adam");
  const [rate, setRate] = useState(0.08);
  const [reg, setReg] = useState(0);
  const [pen, setPen] = useState<0 | 1>(1);
  const [inspectVal, setInspectVal] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [hoverPt, setHoverPt] = useState<readonly [number, number] | null>(null);

  const [data, setData] = useState<Sample[]>(() => dataset("同心圆"));
  const [net, setNet] = useState<Net>(() => initNet(2, 6));
  const [optState, setOptState] = useState<OptimizerState>(() => createOptimizerState(initNet(2, 6)));
  const [history, setHistory] = useState<number[]>([]);
  const [gradHistory, setGradHistory] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [unstable, setUnstable] = useState(false);
  const [notice, setNotice] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const accumRef = useRef(0);
  const edgeBackupRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const cfg = parseLabConfig(new URLSearchParams(location.search).get("network"));
    if (!cfg) return;
    setKind(cfg.kind);
    setDepth(cfg.depth);
    setWidth(cfg.width);
    setRate(cfg.rate);
    setMode(cfg.mode);
    setReg(cfg.reg);
    if (cfg.optimizer) setOptimizer(cfg.optimizer);
    setData([...dataset(cfg.kind), ...cfg.extra]);
    const fresh = initNet(cfg.depth, cfg.width);
    setNet(fresh);
    setOptState(createOptimizerState(fresh));
    setHistory([]);
    setGradHistory([]);
    setNotice("已载入分享配置，从第 0 步开始。");
  }, []);

  const valid = useMemo(() => dataset(kind, true), [kind]);
  const coupledL2 = optimizer === "AdamW" ? 0 : reg;
  const currentStats = useMemo(() => gradientNet(net, data, mode, coupledL2), [net, data, mode, coupledL2]);
  const limit = 3000;

  function resetWeights(d = depth, w = width) {
    setPlaying(false);
    setUnstable(false);
    setHistory([]);
    setGradHistory([]);
    edgeBackupRef.current.clear();
    const fresh = initNet(d, w);
    setNet(fresh);
    setOptState(createOptimizerState(fresh));
  }

  function applyPreset(p: PresetRecipe) {
    setKind(p.kind);
    setDepth(p.depth);
    setWidth(p.width);
    setMode(p.mode);
    setOptimizer(p.optimizer);
    setRate(p.rate);
    setReg(p.reg);
    setInspectVal(false);
    setData(dataset(p.kind));
    const fresh = initNet(p.depth, p.width);
    setNet(fresh);
    setOptState(createOptimizerState(fresh));
    setHistory([]);
    setGradHistory([]);
    setUnstable(false);
    edgeBackupRef.current.clear();
    setNotice(`已启动配方「${p.label}」`);
    setPlaying(true);
  }

  function runSteps(count: number) {
    if (history.length >= limit) return;
    let curNet = net;
    let curState = optState;
    const nextHist = [...history];
    const nextGradHist = [...gradHistory];
    for (let k = 0; k < count && nextHist.length < limit; k += 1) {
      const res = k === 0 ? currentStats : gradientNet(curNet, data, mode, coupledL2);
      const stepped = stepOptimizer(curNet, res.grad, curState, {
        optimizer,
        lr: rate,
        weightDecay: optimizer === "AdamW" ? reg : 0,
      });
      if (stepped.net.some((layer) => layer.some((w) => w.some((v) => !Number.isFinite(v) || Math.abs(v) > 100)))) {
        setPlaying(false);
        setUnstable(true);
        return;
      }
      curNet = stepped.net;
      curState = stepped.state;
      nextHist.push(res.loss);
      nextGradHist.push(stepped.gradNorm);
    }
    setUnstable(false);
    setNet(curNet);
    setOptState(curState);
    setHistory(nextHist);
    setGradHistory(nextGradHist);
    if (nextHist.length >= limit) setPlaying(false);
  }

  useAnimationLoop(
    (dt) => {
      accumRef.current += dt;
      if (accumRef.current >= 0.036) {
        accumRef.current = 0;
        runSteps(speed);
      }
    },
    { playing, rootRef },
  );

  function mutateEdge(l: number, i: number, j: number) {
    const key = `${l}-${i}-${j}`;
    const curVal = net[l][i][j];
    let nextVal = 0;
    if (Math.abs(curVal) > 1e-6) {
      edgeBackupRef.current.set(key, curVal);
      nextVal = 0;
      setNotice(`已剪除突触 L${l + 1}[${i + 1},${j + 1}]（权重置 0），再次点击可恢复`);
    } else {
      nextVal = edgeBackupRef.current.get(key) ?? 0.6;
      setNotice(`已恢复突触 L${l + 1}[${i + 1},${j + 1}] = ${nextVal.toFixed(2)}`);
    }
    const nextNet = net.map((layer, li) =>
      li !== l ? layer : layer.map((row, ri) => (ri !== i ? row : row.map((v, ji) => (ji === j ? nextVal : v)))),
    );
    setNet(nextNet);
  }

  async function shareConfig() {
    const cfg: LabConfig = {
      depth,
      width,
      rate,
      kind,
      mode,
      reg,
      optimizer,
      extra: data.slice(dataset(kind).length),
    };
    const url = new URL(location.href);
    url.searchParams.set("network", JSON.stringify(cfg));
    url.hash = "signal-8";
    try {
      await navigator.clipboard.writeText(url.href);
      setNotice("已复制配置链接，打开后从第 0 步开始。");
    } catch {
      setNotice(`分享链接：${url.href}`);
    }
  }

  const countCorrect = (pts: Sample[]) =>
    pts.filter(([x, y, c]) => Number(forwardNet(net, [x, y], mode).p >= 0.5) === c).length;

  const trainCorrect = countCorrect(data);
  const valCorrect = countCorrect(valid);
  const currentGradNorm = gradHistory.length
    ? gradHistory[gradHistory.length - 1]
    : Math.sqrt(
        currentStats.grad.reduce(
          (sum, layer) => sum + layer.reduce((s2, row) => s2 + row.reduce((s3, g) => s3 + g * g, 0), 0),
          0,
        ),
      );
  const probeInput: readonly [number, number] = hoverPt ?? [
    (inspectVal ? valid : data).at(-1)?.[0] ?? 0.3,
    (inspectVal ? valid : data).at(-1)?.[1] ?? -0.2,
  ];

  return (
    <div ref={rootRef} className="essay-nn">
      <Workspace id="signal-8" title="神经网络训练与优化工作室 · 特征图、优化器与实时画布">
        <div className="nn-preset-row" role="group" aria-label="一键实验配方">
          <span className="nn-preset-label">一键实验配方：</span>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" className="ik-btn" onClick={() => applyPreset(p)}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="nn-toolbar">
          <div className="nn-btn-row">
            <Segmented
              value={kind}
              label="选择数据集"
              options={[
                { value: "同心圆", label: "同心圆" },
                { value: "月牙", label: "月牙" },
                { value: "异或", label: "异或" },
                { value: "双螺旋", label: "双螺旋" },
              ]}
              onChange={(v) => {
                setKind(v);
                setData(dataset(v));
                resetWeights();
              }}
            />
          </div>

          <div className="nn-btn-row">
            <Segmented
              value={optimizer}
              label="选择优化器"
              options={OPTIMIZERS.map((o) => ({ value: o, label: o }))}
              onChange={(v) => {
                const nextOpt = v as OptimizerKind;
                setOptimizer(nextOpt);
                setRate(nextOpt === "SGD" ? 0.2 : nextOpt === "Momentum" ? 0.08 : 0.06);
                setOptState(createOptimizerState(net));
              }}
            />

            <label className="nn-select-label">
              激活
              <select
                className="nn-select"
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value as CurveMode);
                  resetWeights();
                }}
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="nn-select-label">
              衰减
              <select
                className="nn-select"
                value={reg}
                onChange={(e) => {
                  setReg(Number(e.target.value));
                  setOptState(createOptimizerState(net));
                }}
              >
                {[0, 0.0005, 0.002, 0.01].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="nn-playground-grid">
          <div>
            <DecisionPlane
              net={net}
              mode={mode}
              data={inspectVal ? valid : data}
              hoverPt={hoverPt}
              onHover={setHoverPt}
              onPaint={
                inspectVal
                  ? undefined
                  : (x, y) => {
                      if (data.length < 180) {
                        setData((prev) => [...prev, [x, y, pen]]);
                      }
                    }
              }
            />
            <div className="nn-btn-row" style={{ marginTop: "0.65rem", justifyContent: "space-between" }}>
              <Segmented
                value={inspectVal ? "val" : "train"}
                label="切换训练集或验证集"
                options={[
                  { value: "train", label: "训练集" },
                  { value: "val", label: "验证集" },
                ]}
                onChange={(v) => setInspectVal(v === "val")}
              />
              {!inspectVal && (
                <Segmented
                  value={String(pen)}
                  label="画笔类别"
                  options={[
                    { value: "0", label: "画蓝点" },
                    { value: "1", label: "画橙点" },
                  ]}
                  onChange={(v) => setPen(v === "1" ? 1 : 0)}
                />
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <PlayBar
              playing={playing}
              onToggle={() => setPlaying((p) => !p)}
              onStep={() => runSteps(1)}
              onReset={() => resetWeights()}
              speeds={[1, 3, 10]}
              speed={speed}
              onSpeedChange={setSpeed}
              playLabel="开始训练"
              status={`${optimizer} · 第 ${history.length} 步`}
            />

            <div className="nn-btn-row">
              <button type="button" className="ik-btn" disabled={playing || history.length >= limit} onClick={() => runSteps(50)}>
                +50 步
              </button>
              <button
                type="button"
                className="ik-btn"
                onClick={() => {
                  setData(dataset(kind));
                  resetWeights();
                }}
              >
                还原数据
              </button>
              <button type="button" className="ik-btn" onClick={shareConfig}>
                分享配置
              </button>
            </div>

            {unstable && (
              <p className="nn-hint" role="alert" style={{ color: "var(--ik-accent-2)", fontWeight: 600 }}>
                更新过大已暂停，请降低学习率或重置权重。
              </p>
            )}
            {notice && (
              <p className="nn-hint" role="status">
                {notice}
              </p>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(8.5rem, 1fr))", gap: "0.6rem" }}>
              <Slider
                label="隐藏层数"
                value={depth}
                min={1}
                max={3}
                step={1}
                defaultValue={2}
                format={(v) => `${v} 层`}
                onChange={(v) => {
                  setDepth(v);
                  resetWeights(v, width);
                }}
              />
              <Slider
                label="每层节点"
                value={width}
                min={2}
                max={10}
                step={1}
                defaultValue={6}
                format={(v) => `${v} 个`}
                onChange={(v) => {
                  setWidth(v);
                  resetWeights(depth, v);
                }}
              />
              <Slider
                label="学习率 η"
                value={rate}
                min={0.01}
                max={0.4}
                step={0.01}
                defaultValue={0.08}
                format={(v) => v.toFixed(2)}
                onChange={setRate}
              />
            </div>

            <ReadoutList
              items={[
                { label: "交叉熵损失 L", value: currentStats.loss.toFixed(4), dotColor: "var(--ik-accent)" },
                { label: "梯度范数 ‖∇L‖", value: currentGradNorm.toFixed(4), dotColor: "var(--ik-accent-2)" },
                { label: "训练集判对", value: `${trainCorrect} / ${data.length}` },
                { label: "验证集判对", value: `${valCorrect} / ${valid.length}` },
              ]}
            />

            <div className="nn-spark-dual">
              <Sparkline
                series={[
                  {
                    id: "loss",
                    label: "训练损失 L",
                    values: history.length ? [...history, currentStats.loss] : [currentStats.loss, currentStats.loss],
                    color: "var(--ik-accent)",
                  },
                ]}
                height={84}
                label="训练交叉熵随步数下降曲线"
              />
              <Sparkline
                series={[
                  {
                    id: "gnorm",
                    label: "梯度范数 ‖∇L‖",
                    values: gradHistory.length ? gradHistory : [currentGradNorm, currentGradNorm],
                    color: "var(--ik-accent-2)",
                  },
                ]}
                height={84}
                label="全网梯度范数随步数变化曲线"
              />
            </div>

            <CircuitProbe
              net={net}
              grad={currentStats.grad}
              mode={mode}
              probeInput={probeInput}
              onMutateEdge={mutateEdge}
            />
          </div>
        </div>
      </Workspace>
    </div>
  );
}
