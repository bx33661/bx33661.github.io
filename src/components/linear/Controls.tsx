import { range } from "./model";

export const fmt = (v: number, d = 2) => Number(v.toFixed(d)).toFixed(d);
export function Slider({
  name,
  value,
  min = 0,
  max,
  step = 1,
  set,
  display,
  disabled = false,
}: {
  name: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  set: (n: number) => void;
  display?: string;
  disabled?: boolean;
}) {
  return (
    <label className="lr-slider">
      {name}
      <input
        type="range"
        aria-label={name}
        aria-valuetext={display}
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => set(+e.target.value)}
      />
      <b>{display ?? value}</b>
    </label>
  );
}
export function Choices({
  options,
  index,
  set,
  disabled = false,
}: {
  options: string[];
  index: number;
  set: (i: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="lr-options">
      {options.map((v, i) => (
        <button key={v} disabled={disabled} aria-pressed={i === index} onClick={() => set(i)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function Meter({ name, value, max }: { name: string; value: number; max: number }) {
  return (
    <div className="lr-meter">
      <span>{name}</span>
      <div>
        <i
          style={{
            left: 50 + 50 * Math.min(0, value / max) + "%",
            width: 50 * Math.abs(value / max) + "%",
            background: value < 0 ? "var(--lr-red)" : "var(--lr-sea)",
          }}
        />
      </div>
      <b>{fmt(value)}</b>
    </div>
  );
}
export function Paper() {
  return (
    <g stroke="currentColor" opacity=".105">
      {range(19).map((i) => (
        <path key={i} d={"M" + (30 + i * 30) + " 25v300" + (i <= 10 ? " M30 " + (25 + i * 30) + "h540" : "")} />
      ))}
    </g>
  );
}
