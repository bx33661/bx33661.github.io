import { useMemo, useRef, useState } from "react";
import {
  Segmented,
  Sparkline,
  SplitStage,
  SvgStage,
  Workspace,
  createPlot,
  useAnimationLoop,
} from "@kit";
import {
  BAY_POINTS,
  CLUSTER_LABELS,
  CLUSTER_RGB_LIGHT,
  INITIAL_PRESETS,
  eigenEllipse,
  runEm,
} from "./model";
import "./gmm.css";

type PresetKey = keyof typeof INITIAL_PRESETS;

const X_DOMAIN: readonly [number, number] = [-5.4, 5.4];
const Y_DOMAIN: readonly [number, number] = [-3.6, 3.8];

function blendPointColor(gamma: readonly number[]): string {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let k = 0; k < gamma.length; k += 1) {
    const c = CLUSTER_RGB_LIGHT[k % CLUSTER_RGB_LIGHT.length];
    r += gamma[k] * c[0];
    g += gamma[k] * c[1];
    b += gamma[k] * c[2];
  }
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

export default function EmStepperLab() {
  const [preset, setPreset] = useState<PresetKey>("balanced");
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const accumRef = useRef(0);

  const history = useMemo(() => runEm(BAY_POINTS, INITIAL_PRESETS[preset], 18, 0.03), [preset]);
  const maxStep = history.length - 1;
  const current = history[Math.min(stepIndex, maxStep)];
  const prevSnapshot = history[Math.max(0, stepIndex - 1)];
  const deltaLL = current.logLikelihood - prevSnapshot.logLikelihood;

  const plot = useMemo(
    () =>
      createPlot({
        width: 560,
        height: 368,
        pad: 24,
        xDomain: X_DOMAIN,
        yDomain: Y_DOMAIN,
      }),
    [],
  );

  const pxPerX = plot.innerWidth / (X_DOMAIN[1] - X_DOMAIN[0]);
  const pxPerY = plot.innerHeight / (Y_DOMAIN[1] - Y_DOMAIN[0]);

  const mStepSeries = useMemo(
    () => history.filter((s) => s.phase === "init" || s.phase === "M").map((s) => s.logLikelihood),
    [history],
  );
  const activeMIter = current.phase === "E" ? Math.max(0, current.iter - 1) : current.iter;

  const effectiveCounts = useMemo(() => {
    const sums = current.components.map(() => 0);
    for (let i = 0; i < current.gamma.length; i += 1) {
      for (let k = 0; k < sums.length; k += 1) {
        sums[k] += current.gamma[i][k] ?? 0;
      }
    }
    return sums;
  }, [current]);

  const trailData = useMemo(() => {
    const mSnaps = history.slice(0, stepIndex + 1).filter((s) => s.phase === "init" || s.phase === "M");
    return current.components.map((_, k) => {
      const pts = mSnaps.map((snap) => plot.toScreen(snap.components[k].mx, snap.components[k].my));
      const d =
        pts.length >= 2
          ? pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")
          : "";
      return { d, start: pts[0], moved: pts.length >= 2 };
    });
  }, [history, stepIndex, current.components, plot]);

  useAnimationLoop(
    (dt) => {
      accumRef.current += dt;
      if (accumRef.current >= 0.45) {
        accumRef.current = 0;
        setStepIndex((idx) => {
          if (idx >= maxStep) {
            setPlaying(false);
            return maxStep;
          }
          return idx + 1;
        });
      }
    },
    { playing, rootRef },
  );

  function switchPreset(next: PresetKey) {
    setPlaying(false);
    accumRef.current = 0;
    setPreset(next);
    setStepIndex(0);
  }

  function advanceOne() {
    setPlaying(false);
    setStepIndex((idx) => Math.min(maxStep, idx + 1));
  }

  function advanceFullIter() {
    setPlaying(false);
    setStepIndex((idx) => {
      const nextM = history.findIndex((s, i) => i > idx && s.phase === "M");
      return nextM === -1 ? maxStep : nextM;
    });
  }

  const phaseShort =
    current.phase === "init"
      ? "INIT"
      : current.phase === "E"
        ? `ITER ${current.iter} · E-STEP`
        : `ITER ${current.iter} · M-STEP`;

  return (
    <div className="essay-gmm" ref={rootRef}>
      <Workspace id="gmm-lab" title="03 / EM ITERATION LAB">
        <div className="gmm-lab-bar">
          <Segmented<PresetKey>
            size="sm"
            value={preset}
            onChange={switchPreset}
            options={[
              { value: "balanced", label: "均匀圆" },
              { value: "skewed", label: "偏置起点" },
              { value: "kmeansWarm", label: "K-means 预热" },
            ]}
          />
          <div className="gmm-lab-actions">
            <button
              type="button"
              className="ik-btn ik-btn--primary"
              onClick={() => {
                if (stepIndex >= maxStep) setStepIndex(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? "⏸ 暂停" : "▶ 播放"}
            </button>
            <button type="button" className="ik-btn" disabled={stepIndex >= maxStep} onClick={advanceOne}>
              {current.phase === "E" ? "执行 M 步 →" : "执行 E 步 →"}
            </button>
            <button type="button" className="ik-btn" disabled={stepIndex >= maxStep} onClick={advanceFullIter}>
              走一整轮
            </button>
            <button
              type="button"
              className="ik-btn"
              onClick={() => {
                setPlaying(false);
                accumRef.current = 0;
                setStepIndex(0);
              }}
            >
              复位 ↺
            </button>
            <span className="gmm-lab-step">
              第 {current.iter} 轮 · {stepIndex}/{maxStep}
            </span>
          </div>
        </div>

        <SplitStage
          ratio="wide"
          media={
            <SvgStage
              width={plot.width}
              height={plot.height}
              label="EM 算法迭代过程中的矢量高斯椭圆与软归属点云演化"
            >
              <defs>
                <clipPath id="gmm-em-clip">
                  <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
                </clipPath>
                {[1, 2, 3].map((k) => (
                  <radialGradient key={k} id={`em-glow-${k}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={`var(--ik-data-${k})`} stopOpacity="0.2" />
                    <stop offset="65%" stopColor={`var(--ik-data-${k})`} stopOpacity="0.05" />
                    <stop offset="100%" stopColor={`var(--ik-data-${k})`} stopOpacity="0" />
                  </radialGradient>
                ))}
              </defs>

              {/* Subtle grid hairlines */}
              <g stroke="var(--ik-ink)" opacity="0.08" strokeWidth="1">
                {[-4, -2, 0, 2, 4].map((x) => (
                  <line
                    key={`gx-${x}`}
                    x1={plot.x.to(x)}
                    y1={plot.pad.top}
                    x2={plot.x.to(x)}
                    y2={plot.height - plot.pad.bottom}
                  />
                ))}
                {[-2, 0, 2].map((y) => (
                  <line
                    key={`gy-${y}`}
                    x1={plot.pad.left}
                    y1={plot.y.to(y)}
                    x2={plot.width - plot.pad.right}
                    y2={plot.y.to(y)}
                  />
                ))}
              </g>

              <g clipPath="url(#gmm-em-clip)">
                {/* Soft radial density halos */}
                {current.components.map((comp, k) => {
                  const c = plot.toScreen(comp.mx, comp.my);
                  const eig = eigenEllipse(comp.cov);
                  return (
                    <ellipse
                      key={`halo-${k}`}
                      cx={c.x}
                      cy={c.y}
                      rx={eig.rx * 2.5 * pxPerX}
                      ry={eig.ry * 2.5 * pxPerY}
                      transform={`rotate(${-eig.angleDeg} ${c.x} ${c.y})`}
                      fill={`url(#em-glow-${k + 1})`}
                    />
                  );
                })}

                {/* Centroid drift trails with hollow initial markers */}
                {trailData.map((tr, k) =>
                  tr.moved ? (
                    <g key={`trail-${k}`}>
                      <path
                        d={tr.d}
                        fill="none"
                        stroke={`var(--ik-data-${k + 1})`}
                        strokeWidth="1.6"
                        strokeDasharray="3 3"
                        opacity="0.72"
                      />
                      <circle
                        cx={tr.start.x}
                        cy={tr.start.y}
                        r="3.5"
                        fill="var(--ik-paper)"
                        stroke={`var(--ik-data-${k + 1})`}
                        strokeWidth="1.6"
                      />
                    </g>
                  ) : null,
                )}

                {/* 1σ and 2σ ellipses */}
                {current.components.map((comp, k) => {
                  const c = plot.toScreen(comp.mx, comp.my);
                  const eig = eigenEllipse(comp.cov);
                  const color = `var(--ik-data-${k + 1})`;
                  return (
                    <g key={`ell-${k}`}>
                      <ellipse
                        cx={c.x}
                        cy={c.y}
                        rx={eig.rx * 2 * pxPerX}
                        ry={eig.ry * 2 * pxPerY}
                        transform={`rotate(${-eig.angleDeg} ${c.x} ${c.y})`}
                        fill="none"
                        stroke={color}
                        strokeWidth="1.15"
                        strokeDasharray="5 4"
                        opacity="0.48"
                      />
                      <ellipse
                        cx={c.x}
                        cy={c.y}
                        rx={eig.rx * pxPerX}
                        ry={eig.ry * pxPerY}
                        transform={`rotate(${-eig.angleDeg} ${c.x} ${c.y})`}
                        fill={color}
                        fillOpacity="0.1"
                        stroke={color}
                        strokeWidth="2.1"
                      />
                    </g>
                  );
                })}

                {/* 120 soft-colored buoys */}
                {BAY_POINTS.map((pt, i) => {
                  const s = plot.toScreen(pt.x, pt.y);
                  return (
                    <circle
                      key={i}
                      cx={s.x}
                      cy={s.y}
                      r="3.4"
                      fill={blendPointColor(current.gamma[i])}
                      stroke="var(--ik-paper)"
                      strokeWidth="0.9"
                      opacity="0.93"
                    />
                  );
                })}

                {/* Centers */}
                {current.components.map((comp, k) => {
                  const c = plot.toScreen(comp.mx, comp.my);
                  return (
                    <circle
                      key={`ctr-${k}`}
                      cx={c.x}
                      cy={c.y}
                      r="5.2"
                      fill={`var(--ik-data-${k + 1})`}
                      stroke="var(--ik-paper)"
                      strokeWidth="2"
                    />
                  );
                })}
              </g>

              {/* Subtle corner stamps */}
              <g fontFamily="var(--ik-font-mono)" fontSize="11" fontWeight="600" fill="var(--ik-ink-muted)">
                <text x="14" y="19">
                  PHASE · {phaseShort}
                </text>
                <text x={plot.width - 14} y={plot.height - 9} textAnchor="end">
                  N = 120
                </text>
              </g>
            </SvgStage>
          }
          controls={
            <>
              <div className="ik-focal">
                <span className="ik-focal-val">{current.logLikelihood.toFixed(1)}</span>
                <span className="ik-focal-sub">
                  {current.phase === "M" ? `+${Math.max(0, deltaLL).toFixed(2)} 似然提升` : "对数似然 L(θ)"}
                </span>
              </div>

              <Sparkline
                height={116}
                cursorIndex={activeMIter}
                label="EM 迭代过程中的对数似然上升曲线"
                series={[
                  {
                    id: "em-ll",
                    label: "L(θ)",
                    values: mStepSeries,
                  },
                ]}
              />

              <div>
                {current.components.map((comp, k) => (
                  <div className="ik-read-row" key={k}>
                    <span>
                      <i className="gmm-cluster-dot" style={{ background: `var(--ik-data-${k + 1})` }} />
                      {CLUSTER_LABELS[k]}
                    </span>
                    <b>
                      N = {effectiveCounts[k].toFixed(1)} · π = {(comp.weight * 100).toFixed(0)}%
                    </b>
                  </div>
                ))}
              </div>

              <p className="ik-note">
                {current.phase === "init" &&
                  "初始时三个分量只是粗略的正圆，先按下「执行 E 步」计算第一轮软归属。"}
                {current.phase === "E" &&
                  "E 步固定椭圆，按贝叶斯公式重新为 120 个点分配软归属颜色权重 γᵢₖ。"}
                {current.phase === "M" &&
                  `M 步按软权重重新加权求均值与协方差，对数似然提升 +${Math.max(0, deltaLL).toFixed(2)}。`}
              </p>
            </>
          }
        />
      </Workspace>
    </div>
  );
}
