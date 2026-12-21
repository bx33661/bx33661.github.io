import type { CSSProperties } from "react";
import { clamp } from "../math/scale.js";

export interface SignedMeterProps {
  label: string;
  value: number;
  max: number;
  format?: (value: number) => string;
  positiveColor?: string;
  negativeColor?: string;
  className?: string;
}

const defaultFormat = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}`;

export function SignedMeter({
  label,
  value,
  max,
  format = defaultFormat,
  positiveColor = "var(--ik-accent)",
  negativeColor = "var(--ik-accent-2)",
  className,
}: SignedMeterProps) {
  const safeMax = Math.max(1e-9, Math.abs(max));
  const norm = clamp(value / safeMax, -1, 1);
  const left = 50 + 50 * Math.min(0, norm);
  const width = 50 * Math.abs(norm);
  const fillStyle: CSSProperties = {
    left: `${left}%`,
    width: `${width}%`,
    background: norm < 0 ? negativeColor : positiveColor,
  };

  return (
    <div className={["ik-signed", className].filter(Boolean).join(" ")}>
      <span className="ik-signed-label">{label}</span>
      <div className="ik-signed-track" aria-hidden="true">
        <span className="ik-signed-zero" />
        <span className="ik-signed-bar" style={fillStyle} />
      </div>
      <output className="ik-signed-value" data-sign={norm < 0 ? "neg" : norm > 0 ? "pos" : "zero"}>
        {format(value)}
      </output>
    </div>
  );
}
