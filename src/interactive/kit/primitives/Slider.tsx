import { useId, type CSSProperties } from "react";
import { ToolMark } from "./ToolMark.js";

export interface SliderMark {
  value: number;
  label?: string;
}

export interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  unit?: string;
  defaultValue?: number;
  marks?: ReadonlyArray<SliderMark>;
  /** Use only for sparse numeric ticks. The default keeps longer preset labels in a wrapping row. */
  alignMarks?: boolean;
  layout?: "stacked" | "inline";
  disabled?: boolean;
  ariaValueText?: string;
  className?: string;
}

export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
  unit,
  defaultValue,
  marks,
  alignMarks = false,
  layout = "stacked",
  disabled = false,
  ariaValueText,
  className,
}: SliderProps) {
  const id = useId();
  const span = max - min || 1;
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  const formatted = format ? format(value) : unit ? `${value}${unit}` : String(value);
  const canReset = defaultValue !== undefined && Math.abs(value - defaultValue) > 1e-9;

  if (layout === "inline") {
    return (
      <div className={["ik-slider ik-slider--inline", className].filter(Boolean).join(" ")}>
        <label htmlFor={id} className="ik-slider-label">
          {label}
        </label>
        <input
          id={id}
          type="range"
          className="ik-slider-input"
          style={{ "--ik-fill": `${pct}%` } as CSSProperties}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={ariaValueText ?? formatted}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="ik-slider-readout">
          <output htmlFor={id} className="ik-slider-output">
            {formatted}
          </output>
          {canReset && (
            <button
              type="button"
              className="ik-slider-reset"
              disabled={disabled}
              onClick={() => onChange(defaultValue)}
              aria-label={`重置${label}`}
            >
              <ToolMark name="reset" />
            </button>
          )}
        </span>
      </div>
    );
  }

  return (
    <div className={["ik-slider", className].filter(Boolean).join(" ")}>
      <div className="ik-slider-head">
        <label htmlFor={id} className="ik-slider-label">
          {label}
        </label>
        <span className="ik-slider-readout">
          <output htmlFor={id} className="ik-slider-output">
            {formatted}
          </output>
          {canReset && (
            <button
              type="button"
              className="ik-slider-reset"
              disabled={disabled}
              onClick={() => onChange(defaultValue)}
              aria-label={`重置${label}`}
            >
              复位
            </button>
          )}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="ik-slider-input"
        style={{ "--ik-fill": `${pct}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={ariaValueText ?? formatted}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {marks && marks.length > 0 && (
        <div className="ik-slider-marks" data-aligned={alignMarks}>
          {marks.map((mark) => (
            <button
              key={mark.value}
              type="button"
              className="ik-slider-mark"
              data-edge={mark.value === min ? "min" : mark.value === max ? "max" : undefined}
              style={alignMarks ? { left: `${(100 * (mark.value - min)) / span}%` } : undefined}
              disabled={disabled}
              data-active={Math.abs(value - mark.value) <= step / 2}
              onClick={() => onChange(mark.value)}
            >
              {mark.label ?? (format ? format(mark.value) : String(mark.value))}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
