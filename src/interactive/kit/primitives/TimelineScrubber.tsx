import type { CSSProperties } from "react";
import { ToolMark } from "./ToolMark.js";

export interface TimelineMilestone {
  step: number;
  label: string;
}

export interface TimelineScrubberProps {
  step: number;
  maxStep: number;
  onStepChange: (step: number) => void;
  playing?: boolean;
  onTogglePlay?: () => void;
  onReset?: () => void;
  milestones?: ReadonlyArray<TimelineMilestone>;
  status?: string;
  label?: string;
  className?: string;
}

export function TimelineScrubber({
  step,
  maxStep,
  onStepChange,
  playing = false,
  onTogglePlay,
  onReset,
  milestones,
  status,
  label = "时间轴进度",
  className,
}: TimelineScrubberProps) {
  const safeMax = Math.max(1, maxStep);
  const pct = Math.max(0, Math.min(100, (step / safeMax) * 100));

  return (
    <div className={["ik-timeline", className].filter(Boolean).join(" ")}>
      <div className="ik-timeline-head">
        <div className="ik-timeline-actions">
          {onTogglePlay && (
            <button type="button" className="ik-btn ik-btn--primary" onClick={onTogglePlay}>
              <ToolMark name={playing ? "pause" : "play"} />
              {playing ? "暂停" : "播放"}
            </button>
          )}
          <button
            type="button"
            className="ik-btn"
            disabled={step <= 0}
            aria-label="上一步"
            onClick={() => onStepChange(Math.max(0, step - 1))}
          >
            <ToolMark name="previous" />
          </button>
          <button
            type="button"
            className="ik-btn"
            disabled={step >= maxStep}
            aria-label="下一步"
            onClick={() => onStepChange(Math.min(maxStep, step + 1))}
          >
            <ToolMark name="next" />
          </button>
          {onReset && (
            <button type="button" className="ik-btn" onClick={onReset}>
              <ToolMark name="reset" />
              复位
            </button>
          )}
        </div>
        <span className="ik-playbar-status">{status ?? `${step} / ${maxStep}`}</span>
      </div>

      <input
        type="range"
        className="ik-slider-input ik-timeline-range"
        style={{ "--ik-fill": `${pct}%` } as CSSProperties}
        min={0}
        max={maxStep}
        step={1}
        value={step}
        aria-label={label}
        aria-valuetext={status ?? `${step} / ${maxStep}`}
        onChange={(e) => onStepChange(Number(e.target.value))}
      />

      {milestones && milestones.length > 0 && (
        <div className="ik-timeline-marks" role="group" aria-label="关键阶段">
          {milestones.map((m) => (
            <button
              key={`${m.step}-${m.label}`}
              type="button"
              className="ik-slider-mark"
              data-active={step === m.step}
              onClick={() => onStepChange(m.step)}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
