import type { ReactNode } from "react";

export interface CalloutProps {
  label?: string;
  tone?: "info" | "accent" | "warn";
  children: ReactNode;
  className?: string;
}

export function Callout({ label, tone = "info", children, className }: CalloutProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={["ik-callout", `ik-callout--${tone}`, className].filter(Boolean).join(" ")}
    >
      {label && <span className="ik-callout-label">{label}</span>}
      <div className="ik-callout-body">{children}</div>
    </div>
  );
}
