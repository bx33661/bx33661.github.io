import type { ReactNode } from "react";
import { ToolMark } from "./ToolMark.js";

export interface PlayBarProps {
  playing: boolean;
  onToggle: () => void;
  onStep?: () => void;
  onReset?: () => void;
  speed?: number;
  speeds?: readonly number[];
  onSpeedChange?: (speed: number) => void;
  status?: ReactNode;
  playLabel?: string;
  pauseLabel?: string;
  stepLabel?: string;
  resetLabel?: string;
  className?: string;
}

export function PlayBar({
  playing,
  onToggle,
  onStep,
  onReset,
  speed,
  speeds,
  onSpeedChange,
  status,
  playLabel = "播放",
  pauseLabel = "暂停",
  stepLabel = "单步",
  resetLabel = "重置",
  className,
}: PlayBarProps) {
  return (
    <div className={["ik-playbar", className].filter(Boolean).join(" ")}>
      <div className="ik-playbar-group">
        <button type="button" className="ik-btn ik-btn--primary" aria-pressed={playing} onClick={onToggle}>
          <ToolMark name={playing ? "pause" : "play"} />
          {playing ? pauseLabel : playLabel}
        </button>
        {onStep && (
          <button type="button" className="ik-btn" onClick={onStep}>
            {stepLabel}
          </button>
        )}
        {onReset && (
          <button type="button" className="ik-btn" onClick={onReset}>
            <ToolMark name="reset" />
            {resetLabel}
          </button>
        )}
      </div>
      <div className="ik-playbar-group">
        {speeds && speeds.length > 0 && speed !== undefined && onSpeedChange && (
          <div className="ik-segmented ik-segmented--sm" role="group" aria-label="播放倍速">
            {speeds.map((rate) => (
              <button
                key={rate}
                type="button"
                className="ik-segmented-btn"
                aria-pressed={rate === speed}
                onClick={() => onSpeedChange(rate)}
              >
                {rate}×
              </button>
            ))}
          </div>
        )}
        {status !== undefined && <span className="ik-playbar-status">{status}</span>}
      </div>
    </div>
  );
}
