import type { ReactNode } from "react";

export interface ReadoutItem {
  id?: string;
  label: ReactNode;
  value: ReactNode;
  dotColor?: string;
  tone?: "accent" | "warn" | "muted" | "default";
}

export interface ReadoutListProps {
  items: ReadonlyArray<ReadoutItem>;
  className?: string;
}

export function ReadoutList({ items, className }: ReadoutListProps) {
  return (
    <div className={["ik-read-list", className].filter(Boolean).join(" ")}>
      {items.map((item, idx) => {
        const toneClass = item.tone && item.tone !== "accent" ? `ik-read-row--${item.tone}` : "";
        return (
          <div key={item.id ?? idx} className={["ik-read-row", toneClass].filter(Boolean).join(" ")}>
            <span className="ik-read-label">
              {item.dotColor && (
                <i className="ik-read-dot" style={{ background: item.dotColor }} aria-hidden="true" />
              )}
              {item.label}
            </span>
            <b>{item.value}</b>
          </div>
        );
      })}
    </div>
  );
}
