export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export interface SegmentedProps<T extends string> {
  label?: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
  className,
}: SegmentedProps<T>) {
  return (
    <div className={["ik-segmented-wrap", className].filter(Boolean).join(" ")}>
      {label && <span className="ik-segmented-label">{label}</span>}
      <div
        role="group"
        aria-label={label ?? "选项切换"}
        className={["ik-segmented", size === "sm" ? "ik-segmented--sm" : ""].filter(Boolean).join(" ")}
      >
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="ik-segmented-btn"
            aria-pressed={opt.value === value}
            onClick={() => onChange(opt.value)}
          >
            <span>{opt.label}</span>
            {opt.hint && <span className="ik-segmented-hint">{opt.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
