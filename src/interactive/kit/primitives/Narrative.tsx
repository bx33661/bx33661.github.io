import type { ReactNode } from "react";
import { useSpring } from "../hooks/useSpring.js";
import type { SpringConfig } from "../math/spring.js";
import type { SliderProps } from "./Slider.js";

export type InlineSliderProps = Pick<
  SliderProps,
  "min" | "max" | "value" | "step" | "format" | "label" | "disabled" | "onChange"
>;
export function InlineSlider({
  label,
  value,
  min,
  max,
  step = 1,
  format = String,
  disabled,
  onChange,
}: InlineSliderProps) {
  return (
    <label className="ik-inline">
      <span aria-hidden="true">{format(value)}</span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={format(value)}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

export interface LinkedHighlightProps {
  active: boolean;
  children: ReactNode;
  onChange: (active: boolean) => void;
  controls?: string;
}

export function LinkedHighlight({ active, children, onChange, controls }: LinkedHighlightProps) {
  return (
    <button
      type="button"
      className="ik-linked"
      aria-pressed={active}
      aria-controls={controls}
      onClick={() => onChange(!active)}
      onKeyDown={(e) => {
        if (e.key === "Escape") onChange(false);
      }}
    >
      {children}
    </button>
  );
}

// Use for short, presentational captions only. Don't remount a stateful lab.
export function SceneTransition({ scene, children }: { scene: string | number; children: ReactNode }) {
  return (
    <div key={scene} className="ik-scene">
      {children}
    </div>
  );
}

/** Animated values remain a projection of the model, never its source of truth. */
export function Transition({
  value,
  children,
  config,
}: {
  value: number;
  children: (displayValue: number) => ReactNode;
  config?: SpringConfig;
}) {
  return <>{children(useSpring(value, config))}</>;
}
