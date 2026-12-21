import { useState, type CSSProperties, type ReactNode } from "react";
import { ToolMark } from "../primitives/ToolMark.js";

export interface CompareCurtainProps {
  before: ReactNode;
  after: ReactNode;
  beforeLabel?: string;
  afterLabel?: string;
  value?: number;
  defaultValue?: number;
  onChange?: (pct: number) => void;
  aspectRatio?: number | string;
  label?: string;
  className?: string;
}

export function CompareCurtain({
  before,
  after,
  beforeLabel,
  afterLabel,
  value,
  defaultValue = 50,
  onChange,
  aspectRatio = "16 / 10",
  label = "左右拖动拉帘对比前后效果",
  className,
}: CompareCurtainProps) {
  const [internalPct, setInternalPct] = useState(defaultValue);
  const pct = Math.max(0, Math.min(100, value ?? internalPct));

  function update(next: number) {
    const clamped = Math.max(0, Math.min(100, next));
    if (value === undefined) setInternalPct(clamped);
    onChange?.(clamped);
  }

  return (
    <div className={["ik-curtain", className].filter(Boolean).join(" ")} style={{ aspectRatio } as CSSProperties}>
      <div className="ik-curtain-layer">{after}</div>
      <div
        className="ik-curtain-layer ik-curtain-layer--before"
        style={{ clipPath: `inset(0 ${(100 - pct).toFixed(2)}% 0 0)` }}
      >
        {before}
      </div>

      {beforeLabel && <span className="ik-curtain-badge ik-curtain-badge--before">{beforeLabel}</span>}
      {afterLabel && <span className="ik-curtain-badge ik-curtain-badge--after">{afterLabel}</span>}

      <div className="ik-curtain-divider" style={{ left: `${pct}%` }} aria-hidden="true">
        <span className="ik-curtain-handle">
          <ToolMark name="split" />
        </span>
      </div>

      <input
        type="range"
        className="ik-curtain-input"
        min={0}
        max={100}
        step={1}
        value={Math.round(pct)}
        aria-label={label}
        aria-valuetext={`${Math.round(pct)}%`}
        onChange={(e) => update(Number(e.target.value))}
      />
    </div>
  );
}
