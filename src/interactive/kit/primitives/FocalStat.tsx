import type { ReactNode } from "react";

export interface FocalStatProps {
  kicker?: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "accent" | "warn" | "default";
  className?: string;
}

export function FocalStat({ kicker, value, sub, tone = "accent", className }: FocalStatProps) {
  const valClass =
    tone === "warn"
      ? "ik-focal-val ik-focal-val--warn"
      : tone === "default"
        ? "ik-focal-val ik-focal-val--default"
        : "ik-focal-val";

  return (
    <div className={["ik-focal-wrap", className].filter(Boolean).join(" ")}>
      {kicker && <span className="ik-kicker">{kicker}</span>}
      <div className="ik-focal">
        <span className={valClass}>{value}</span>
        {sub && <span className="ik-focal-sub">{sub}</span>}
      </div>
    </div>
  );
}
