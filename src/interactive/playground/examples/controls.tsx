import { useId, useRef, useState } from "react";
import { FigureFrame, MathLabel, MetricStrip, PlayBar, Slider, SplitStage, useAnimationLoop } from "@kit";

const tau = Math.PI * 2;
function wave(f: number, a: number, phase: number) {
  return Array.from({ length: 221 }, (_, i) => {
    const t = i / 220;
    return (
      (i === 0 ? "M" : "L") + (34 + t * 412).toFixed(2) + " " + (134 - Math.sin(t * tau * f + phase) * a).toFixed(2)
    );
  }).join("");
}

export default function Example() {
  const ink = useId();
  const [amplitude, setAmplitude] = useState(48);
  const [frequency, setFrequency] = useState(2);
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  useAnimationLoop((dt) => setPhase((prev) => (prev + dt * speed * 1.8) % tau), { playing, rootRef: root });
  const path = wave(frequency, amplitude, phase);
  const y = 134 - Math.sin(phase) * amplitude;
  return (
    <div ref={root}>
      <FigureFrame id="sample-controls" title="正弦波 · 振幅与频率">
        <div style={{ display: "grid", gap: "1.35rem" }}>
          <SplitStage
            media={
              <svg
                viewBox="0 0 480 280"
                style={{ width: "100%", display: "block" }}
                role="img"
                aria-label={`一秒内的正弦波，频率 ${frequency} 赫兹，振幅 ${amplitude} 像素`}
              >
                <defs>
                  <linearGradient id={ink}>
                    <stop stopColor="var(--ik-data-1)" />
                    <stop offset=".6" stopColor="var(--ik-accent)" />
                    <stop offset="1" stopColor="var(--ik-data-3)" />
                  </linearGradient>
                </defs>
                <g fill="none" stroke="var(--ik-line-strong)" strokeWidth=".8">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <path key={i} d={`M${34 + i * 103} 40V228`} />
                  ))}
                  <path d="M34 134H446" />
                  <path strokeDasharray="3 4" d={`M34 ${134 - amplitude}H446M34 ${134 + amplitude}H446`} />
                </g>
                <g stroke={`url(#${ink})`} fill="none" strokeLinecap="round">
                  {/* The thin traces divide the local displacement into ten equal intervals. */}
                  {Array.from({ length: 9 }, (_, i) => (
                    <path
                      key={i}
                      d={path}
                      transform={`translate(0 134) scale(1 ${(i + 1) / 10}) translate(0 -134)`}
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                      opacity={0.23 + 0.04 * i}
                    />
                  ))}
                  <path d={path} strokeWidth="2.45" />
                </g>
                {[0, 1, 2, 3, 4].map((i) => (
                  <MathLabel key={i} x={34 + i * 103} y={250} size={12}>
                    {i === 4 ? "1 s" : i / 4}
                  </MathLabel>
                ))}
                <MathLabel x={34} y={27} anchor="start" size={13}>
                  A sin(2πft + φ)
                </MathLabel>
                <path d={`M34 134V${y}`} stroke="var(--ik-accent-2)" strokeWidth="1.6" />
                <circle cx="34" cy={y} r="4.6" stroke="var(--ik-paper)" fill="var(--ik-accent-2)" strokeWidth="1.6" />
              </svg>
            }
            controls={
              <>
                <Slider
                  label="振幅 A"
                  value={amplitude}
                  defaultValue={48}
                  min={10}
                  max={85}
                  unit=" px"
                  marks={[
                    { value: 20, label: "小" },
                    { value: 48, label: "默认" },
                    { value: 80, label: "大" },
                  ]}
                  alignMarks
                  onChange={setAmplitude}
                />
                <Slider
                  label="频率 f"
                  value={frequency}
                  defaultValue={2}
                  min={1}
                  max={5}
                  step={0.5}
                  format={(v) => v.toFixed(1) + " Hz"}
                  onChange={setFrequency}
                />
                <MetricStrip
                  columns={3}
                  items={[
                    { label: "周期 / s", value: (1 / frequency).toFixed(2), tone: "accent" },
                    { label: "峰峰值 / px", value: 2 * amplitude },
                    { label: "相位 / rad", value: phase.toFixed(2) },
                  ]}
                />
                <p className="ik-note">
                  画面横跨一秒。看最外侧的曲线：振幅决定波峰的高度，频率决定一秒里能排下几个周期。
                </p>
              </>
            }
          />
          <PlayBar
            playing={playing}
            onToggle={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setPhase((prev) => (prev + Math.PI / 6) % tau);
            }}
            onReset={() => {
              setPlaying(false);
              setPhase(0);
              setAmplitude(48);
              setFrequency(2);
              setSpeed(1);
            }}
            speed={speed}
            speeds={[0.5, 1, 2]}
            onSpeedChange={setSpeed}
            status={`φ = ${Math.round((phase * 360) / tau) % 360}°`}
          />
        </div>
      </FigureFrame>
    </div>
  );
}
