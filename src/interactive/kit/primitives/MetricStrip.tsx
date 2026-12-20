import type { CSSProperties, ReactNode } from "react";

export interface MetricItem {
  label: string;
  value: ReactNode;
  note?: string;
  tone?: "default" | "accent" | "muted";
}

export interface MetricStripProps {
  items: ReadonlyArray<MetricItem>;
  columns?: 2 | 3 | 4;
  className?: string;
}

export function MetricStrip({ items, columns, className }: MetricStripProps) {
  const cols = columns ?? Math.min(4, Math.max(2, items.length));
  return (
    <div
      className={["ik-metrics", className].filter(Boolean).join(" ")}
      style={{ "--ik-cols": cols } as CSSProperties}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className={["ik-metric", item.tone && item.tone !== "default" ? `ik-metric--${item.tone}` : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <span className="ik-metric-label">{item.label}</span>
          <span className="ik-metric-value">{item.value}</span>
          {item.note && <span className="ik-metric-note">{item.note}</span>}
        </div>
      ))}
    </div>
  );
}
