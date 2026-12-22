import { useId, useMemo, useRef, useState } from "react";
import {
  GridAxes,
  PlayBar,
  ReadoutList,
  Segmented,
  Slider,
  Sparkline,
  SplitStage,
  SvgStage,
  Workspace,
  clamp,
  createPlot,
  svgNumber,
  useAnimationLoop,
} from "@kit";
import {
  PLAYGROUND_PRESETS,
  clipHyperplaneToBox,
  isMisclassified,
  runPerceptronTrace,
  type LabeledPoint,
} from "./model";
import "./perceptron.css";

type PresetKey = keyof typeof PLAYGROUND_PRESETS;
type AlgoMode = "standard" | "pocket" | "averaged";

const DOMAIN: readonly [number, number] = [-3.8, 3.8];

export default function PerceptronPlayground() {
  const [preset, setPreset] = useState<PresetKey>("noisy");
  const [customPoints, setCustomPoints] = useState<LabeledPoint[] | null>(null);
  const [brushLabel, setBrushLabel] = useState<1 | -1>(1);
  const [algo, setAlgo] = useState<AlgoMode>("pocket");
  const [lr, setLr] = useState(0.25);
  const [stepIdx, setStepIdx] = useState(25);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const rootRef = useRef<HTMLDivElement>(null);
  const accumRef = useRef(0);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const points = customPoints ?? PLAYGROUND_PRESETS[preset].points;

  const trace = useMemo(
    () =>
      runPerceptronTrace(points, {
        lr,
        init: { w1: -0.35, w2: -0.75, b: 0.25 },
        maxSteps: 60,
      }),
    [points, lr],
  );

  const maxStep = trace.steps.length - 1;
  const safeStep = Math.min(stepIdx, maxStep);
  const snap = trace.steps[safeStep];

  const activePlane = algo === "pocket" ? snap.bestW : algo === "averaged" ? snap.avgW : snap.w;
  const activeAcc = algo === "pocket" ? snap.bestAccuracy : algo === "averaged" ? snap.avgAccuracy : snap.accuracy;

  const plot = useMemo(
    () =>
      createPlot({
        width: 540,
        height: 368,
        pad: { top: 20, right: 24, bottom: 30, left: 36 },
        xDomain: DOMAIN,
        yDomain: DOMAIN,
      }),
    [],
  );

  useAnimationLoop(
    (dt) => {
      accumRef.current += dt * speed;
      if (accumRef.current >= 0.42) {
        accumRef.current = 0;
        setStepIdx((cur) => {
          if (cur >= maxStep) {
            setPlaying(false);
            return maxStep;
          }
          return cur + 1;
        });
      }
    },
    { playing, rootRef },
  );

  const clippedActive = useMemo(() => clipHyperplaneToBox(activePlane, DOMAIN, DOMAIN), [activePlane]);
  const clippedRaw = useMemo(() => clipHyperplaneToBox(snap.w, DOMAIN, DOMAIN), [snap.w]);

  const sparkSeries = useMemo(
    () => [
      {
        id: "raw",
        label: "经典准确率",
        values: trace.steps.map((s) => s.accuracy * 100),
        color: "var(--ik-accent-2)",
        dashed: algo !== "standard",
      },
      {
        id: "pocket",
        label: "口袋最佳",
        values: trace.steps.map((s) => s.bestAccuracy * 100),
        color: "var(--ik-accent)",
      },
      {
        id: "avg",
        label: "平均感知机",
        values: trace.steps.map((s) => s.avgAccuracy * 100),
        color: "var(--ik-data-3)",
      },
    ],
    [trace, algo],
  );

  function selectPreset(next: PresetKey) {
    setPlaying(false);
    accumRef.current = 0;
    setPreset(next);
    setCustomPoints(null);
    setStepIdx(0);
  }

  function addPointAtSvg(svgPt: { x: number; y: number }) {
    const data = plot.toData(svgPt.x, svgPt.y);
    const x = clamp(Number(data.x.toFixed(2)), -3.5, 3.5);
    const y = clamp(Number(data.y.toFixed(2)), -3.5, 3.5);
    const nextPt: LabeledPoint = {
      id: `u-${points.length + 1}`,
      x,
      y,
      label: brushLabel,
    };
    setPlaying(false);
    setCustomPoints([...points, nextPt]);
    setStepIdx(0);
  }

  return (
    <div ref={rootRef} className="essay-perc">
      <Workspace id="perc-lab" title="感知机交互实验室 · 经典 / 口袋 / 平均算法对照">
        <div className="perc-lab-bar">
          <div className="perc-preset-row" role="group" aria-label="选择数据集预设">
            {(Object.keys(PLAYGROUND_PRESETS) as PresetKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className="ik-btn"
                aria-pressed={!customPoints && preset === key}
                onClick={() => selectPreset(key)}
              >
                {PLAYGROUND_PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="perc-lab-actions">
            <Segmented
              value={algo}
              label="切换感知机变体"
              options={[
                { value: "standard", label: "经典感知机" },
                { value: "pocket", label: "口袋算法" },
                { value: "averaged", label: "平均感知机" },
              ]}
              onChange={(v) => setAlgo(v as AlgoMode)}
            />
          </div>
        </div>

        <SplitStage
          ratio="wide"
          media={
            <SvgStage
              width={540}
              height={368}
              label="感知机全屏沙盒画布，点击空白处可添加新样本点"
              onPointClick={(pt) => {
                if (
                  pt.x >= plot.pad.left &&
                  pt.x <= 540 - plot.pad.right &&
                  pt.y >= plot.pad.top &&
                  pt.y <= 368 - plot.pad.bottom
                ) {
                  addPointAtSvg(pt);
                }
              }}
            >
              <defs>
                <clipPath id={`${uid}-clip`}>
                  <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
                </clipPath>
              </defs>

              <GridAxes plot={plot} xLabel="x₁" yLabel="x₂" />

              <g clipPath={`url(#${uid}-clip)`}>
                <polygon
                  points={clippedActive.positivePoly
                    .map((p) => {
                      const s = plot.toScreen(p.x, p.y);
                      return `${svgNumber(s.x)},${svgNumber(s.y)}`;
                    })
                    .join(" ")}
                  fill="var(--ik-accent)"
                  fillOpacity="0.1"
                />

                {/* Raw perceptron line as dashed ghost when comparing Pocket/Averaged */}
                {algo !== "standard" && clippedRaw.line && (
                  <line
                    x1={svgNumber(plot.toScreen(clippedRaw.line[0].x, clippedRaw.line[0].y).x)}
                    y1={svgNumber(plot.toScreen(clippedRaw.line[0].x, clippedRaw.line[0].y).y)}
                    x2={svgNumber(plot.toScreen(clippedRaw.line[1].x, clippedRaw.line[1].y).x)}
                    y2={svgNumber(plot.toScreen(clippedRaw.line[1].x, clippedRaw.line[1].y).y)}
                    stroke="var(--ik-accent-2)"
                    strokeOpacity="0.5"
                    strokeWidth="1.6"
                    strokeDasharray="6 5"
                  />
                )}

                {/* Active selected algorithm boundary */}
                {clippedActive.line && (
                  <line
                    x1={svgNumber(plot.toScreen(clippedActive.line[0].x, clippedActive.line[0].y).x)}
                    y1={svgNumber(plot.toScreen(clippedActive.line[0].x, clippedActive.line[0].y).y)}
                    x2={svgNumber(plot.toScreen(clippedActive.line[1].x, clippedActive.line[1].y).x)}
                    y2={svgNumber(plot.toScreen(clippedActive.line[1].x, clippedActive.line[1].y).y)}
                    stroke="var(--ik-accent)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                )}

                {points.map((pt, idx) => {
                  const s = plot.toScreen(pt.x, pt.y);
                  const wrong = isMisclassified(activePlane, pt);
                  const isActive = idx === snap.activeIndex;
                  return (
                    <g key={pt.id}>
                      {isActive && (
                        <circle
                          cx={svgNumber(s.x)}
                          cy={svgNumber(s.y)}
                          r="14"
                          fill="none"
                          stroke="var(--ik-accent-2)"
                          strokeWidth="1.8"
                          strokeDasharray="4 3"
                        />
                      )}
                      {wrong && (
                        <circle
                          cx={svgNumber(s.x)}
                          cy={svgNumber(s.y)}
                          r="10"
                          fill="none"
                          stroke="#e11d48"
                          strokeWidth="1.5"
                        />
                      )}
                      {pt.label === 1 ? (
                        <circle
                          cx={svgNumber(s.x)}
                          cy={svgNumber(s.y)}
                          r="5.6"
                          fill="var(--ik-accent)"
                          stroke="var(--ik-paper)"
                          strokeWidth="1.8"
                        />
                      ) : (
                        <rect
                          x={svgNumber(s.x - 4.8)}
                          y={svgNumber(s.y - 4.8)}
                          width="9.6"
                          height="9.6"
                          transform={`rotate(45 ${svgNumber(s.x)} ${svgNumber(s.y)})`}
                          fill="var(--ik-accent-2)"
                          stroke="var(--ik-paper)"
                          strokeWidth="1.8"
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
              <PlayBar
                playing={playing}
                onToggle={() => {
                  if (!playing && safeStep >= maxStep) setStepIdx(0);
                  setPlaying((p) => !p);
                }}
                onStep={() => {
                  setPlaying(false);
                  setStepIdx((cur) => Math.min(maxStep, cur + 1));
                }}
                onReset={() => {
                  setPlaying(false);
                  setStepIdx(0);
                }}
                speed={speed}
                speeds={[0.5, 1, 2]}
                onSpeedChange={setSpeed}
                status={`步 ${safeStep}/${maxStep}`}
              />

              <Slider
                label="学习率 η"
                value={lr}
                min={0.05}
                max={0.8}
                step={0.05}
                defaultValue={0.25}
                format={(v) => v.toFixed(2)}
                onChange={(v) => {
                  setPlaying(false);
                  setLr(v);
                  setStepIdx(0);
                }}
              />

              <div className="perc-lab-actions">
                <Segmented
                  value={String(brushLabel)}
                  label="点击画布时放置的样本类别"
                  options={[
                    { value: "1", label: "点画布加 +1" },
                    { value: "-1", label: "点画布加 −1" },
                  ]}
                  onChange={(v) => setBrushLabel(v === "1" ? 1 : -1)}
                />
                {customPoints && (
                  <button
                    type="button"
                    className="ik-btn"
                    onClick={() => {
                      setCustomPoints(null);
                      setStepIdx(0);
                    }}
                  >
                    清空自加点
                  </button>
                )}
              </div>

              <p className="perc-hint-row">{PLAYGROUND_PRESETS[preset].note}</p>

              <ReadoutList
                items={[
                  {
                    label: "当前方案准确率",
                    value: `${(activeAcc * 100).toFixed(1)}%`,
                    dotColor: "var(--ik-accent)",
                  },
                  {
                    label: "经典末步准确率",
                    value: `${(snap.accuracy * 100).toFixed(1)}%`,
                    dotColor: "var(--ik-accent-2)",
                  },
                  {
                    label: "口袋历史最佳",
                    value: `${(snap.bestAccuracy * 100).toFixed(1)}%`,
                  },
                  {
                    label: "当前权重 (w₁, w₂, b)",
                    value: `(${activePlane.w1.toFixed(2)}, ${activePlane.w2.toFixed(2)}, ${activePlane.b.toFixed(2)})`,
                  },
                ]}
              />

              <Sparkline
                series={sparkSeries}
                cursorIndex={safeStep}
                height={122}
                label="经典感知机、口袋算法与平均感知机的准确率演进曲线"
              />
            </>
          }
        />
      </Workspace>
    </div>
  );
}
