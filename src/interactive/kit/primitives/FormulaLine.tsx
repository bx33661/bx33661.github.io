export interface FormulaToken {
  value: string | number;
  label?: string;
  tone?: "default" | "accent" | "accent2";
}

export interface FormulaLineProps {
  label?: string;
  parts: ReadonlyArray<string | FormulaToken>;
  className?: string;
}

export function FormulaLine({ label, parts, className }: FormulaLineProps) {
  return (
    <div className={["ik-formula", className].filter(Boolean).join(" ")}>
      {label && <span className="ik-formula-label">{label}</span>}
      <div className="ik-formula-expr">
        {parts.map((part, idx) => {
          if (typeof part === "string") {
            return (
              <span key={idx} className="ik-formula-text">
                {part}
              </span>
            );
          }
          return (
            <span
              key={idx}
              className={[
                "ik-formula-token",
                part.tone && part.tone !== "default" ? `ik-formula-token--${part.tone}` : "",
              ]
                .filter(Boolean)
                .join(" ")}
              title={part.label}
            >
              {part.value}
            </span>
          );
        })}
      </div>
    </div>
  );
}
