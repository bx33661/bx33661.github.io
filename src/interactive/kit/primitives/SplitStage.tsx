import type { ReactNode } from "react";

export interface SplitStageProps {
  media: ReactNode;
  controls: ReactNode;
  ratio?: "wide" | "balanced";
  reverse?: boolean;
  className?: string;
}

export function SplitStage({ media, controls, ratio = "wide", reverse = false, className }: SplitStageProps) {
  return (
    <div
      className={["ik-split", `ik-split--${ratio}`, reverse ? "ik-split--reverse" : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="ik-media">{media}</div>
      <div className="ik-controls">{controls}</div>
    </div>
  );
}
