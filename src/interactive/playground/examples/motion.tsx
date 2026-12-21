import { useId, useEffect, useRef, useState } from "react";
import {
  CompareCurtain,
  FigureFrame,
  FocalStat,
  Segmented,
  SplitStage,
  TimelineScrubber,
  svgNumber,
  useAnimationLoop,
  useSpring,
  useUrlState,
} from "@kit";

export default function Example() {
  const ink = useId();
  const kit10Url = useUrlState("kit10", { shape: "ellipse", step: 2, curtain: 52 });
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const timelineRootRef = useRef<HTMLDivElement>(null);
  const timelineAccumRef = useRef(0);

  const springTargets =
    kit10Url.state.shape === "circle"
      ? { rx: 56, ry: 56, deg: 0 }
      : kit10Url.state.shape === "tilted"
        ? { rx: 94, ry: 34, deg: -28 }
        : { rx: 86, ry: 40, deg: 22 };
  const smoothRx = useSpring(springTargets.rx, { stiffness: 190, damping: 22, precision: 0.05 });
  const smoothRy = useSpring(springTargets.ry, { stiffness: 190, damping: 22, precision: 0.05 });
  const smoothDeg = useSpring(springTargets.deg, { stiffness: 190, damping: 22, precision: 0.05 });

  const step = Math.max(0, Math.min(8, Math.round(kit10Url.state.step)));
  const nx = 8 + step * 4,
    ny = Math.round((nx * 288) / 460);
  const dxCell = 460 / nx,
    dyCell = 288 / ny;
  const radians = (-smoothDeg * Math.PI) / 180;
  const cosine = Math.cos(radians),
    sine = Math.sin(radians);
  const timelineMilestones = [0, 2, 4, 6, 8].map((index) => ({ step: index, label: 8 + index * 4 + " 列" }));
  useEffect(() => {
    if (step === 8) setTimelinePlaying(false);
  }, [step]);

  useAnimationLoop(
    (dt) => {
      timelineAccumRef.current += dt;
      if (timelineAccumRef.current >= 0.7) {
        timelineAccumRef.current = 0;
        kit10Url.patch({ step: Math.min(8, step + 1) });
      }
    },
    { playing: timelinePlaying, rootRef: timelineRootRef },
  );

  return (
    <div ref={timelineRootRef}>
      <FigureFrame id="sample-motion" variant="slim" title="从连续分布到离散网格">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <SplitStage
            ratio="wide"
            media={
              <CompareCurtain
                beforeLabel="等密度线"
                afterLabel="网格中心采样"
                value={kit10Url.state.curtain}
                onChange={(curtain) => kit10Url.patch({ curtain })}
                before={
                  <svg
                    viewBox="0 0 460 288"
                    style={{ background: "var(--ik-paper)" }}
                    role="img"
                    aria-label="高精度等密度椭圆"
                  >
                    <defs>
                      <radialGradient id={ink}>
                        {Array.from({ length: 17 }, (_, i) => (
                          <stop
                            key={i}
                            offset={i / 16}
                            stopColor="var(--ik-accent)"
                            stopOpacity={svgNumber(0.9 * Math.exp(-0.5 * (i / 4) ** 2))}
                          />
                        ))}
                      </radialGradient>
                    </defs>
                    <g transform={`rotate(${smoothDeg} 230 144)`}>
                      <ellipse cx="230" cy="144" rx={smoothRx * 4} ry={smoothRy * 4} fill={`url(#${ink})`} />
                      {Array.from({ length: 16 }, (_, i) => {
                        const r = (i + 1) / 6;
                        return (
                          <ellipse
                            key={i}
                            cx="230"
                            cy="144"
                            rx={smoothRx * r}
                            ry={smoothRy * r}
                            fill="none"
                            stroke={r < 1 ? "var(--ik-paper)" : "var(--ik-accent)"}
                            strokeOpacity={r === 1 ? 0.95 : r < 2 ? 0.52 : 0.26}
                            strokeWidth={r === 1 ? 1.6 : 0.85}
                            strokeDasharray={r === 2 ? "4 4" : undefined}
                          />
                        );
                      })}
                    </g>
                    <circle cx="230" cy="144" r="4.5" fill="var(--ik-paper)" stroke="var(--ik-accent)" />
                  </svg>
                }
                after={
                  <svg viewBox="0 0 460 288" style={{ background: "var(--ik-paper)" }} role="img" aria-label="采样网格">
                    {Array.from({ length: nx }, (_, gx) =>
                      Array.from({ length: ny }, (_, gy) => {
                        const cx = (gx + 0.5) * dxCell;
                        const cy = (gy + 0.5) * dyCell;
                        const dx = cx - 230;
                        const dy = cy - 144;
                        const rx = dx * cosine - dy * sine;
                        const ry = dx * sine + dy * cosine;
                        const d2 = (rx / Math.max(12, smoothRx)) ** 2 + (ry / Math.max(12, smoothRy)) ** 2;
                        const alpha = Math.exp(-d2 / 2);
                        return (
                          <rect
                            key={`${gx}-${gy}`}
                            x={gx * dxCell + 0.6}
                            y={gy * dyCell + 0.6}
                            width={dxCell - 1.2}
                            height={dyCell - 1.2}
                            rx="1.5"
                            fill="var(--ik-accent)"
                            fillOpacity={svgNumber(alpha * 0.9)}
                            stroke="var(--ik-line)"
                            strokeOpacity=".45"
                            strokeWidth=".6"
                          />
                        );
                      }),
                    )}
                  </svg>
                }
              />
            }
            controls={
              <>
                <FocalStat
                  kicker="采样网格"
                  value={`${nx} × ${ny}`}
                  sub={`倾角 ${smoothDeg.toFixed(1)}° · 拉帘 ${kit10Url.state.curtain}%`}
                />
                <p className="ik-note">
                  左右拖动分界线，对比同一高斯分布的等密度线和格点读数。播放下方时间轴，观察采样变密后哪些细节重新出现。
                </p>
                <Segmented<string>
                  label="等密度线形态"
                  value={kit10Url.state.shape}
                  onChange={(shape) => kit10Url.patch({ shape })}
                  options={[
                    { value: "circle", label: "正圆" },
                    { value: "ellipse", label: "斜椭圆" },
                    { value: "tilted", label: "反倾细长" },
                  ]}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                  <button type="button" className="ik-btn" onClick={() => void kit10Url.copyShareUrl()}>
                    {kit10Url.copied ? "已复制实验链接" : "复制当前状态链接"}
                  </button>
                  <button
                    type="button"
                    className="ik-btn"
                    onClick={() => {
                      setTimelinePlaying(false);
                      kit10Url.reset();
                    }}
                  >
                    重置参数
                  </button>
                </div>
              </>
            }
          />

          <TimelineScrubber
            step={step}
            maxStep={8}
            onStepChange={(step) => {
              setTimelinePlaying(false);
              kit10Url.patch({ step });
            }}
            playing={timelinePlaying}
            onTogglePlay={() => {
              if (kit10Url.state.step >= 8) kit10Url.patch({ step: 0 });
              setTimelinePlaying((p) => !p);
            }}
            onReset={() => {
              setTimelinePlaying(false);
              kit10Url.patch({ step: 0 });
            }}
            milestones={timelineMilestones}
            status={`采样点 ${nx * ny}`}
          />
        </div>
      </FigureFrame>
    </div>
  );
}
