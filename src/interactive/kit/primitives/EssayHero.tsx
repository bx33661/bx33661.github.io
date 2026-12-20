import type { ReactNode } from "react";

export interface EssayHeroChapter {
  num: string;
  label: string;
  href: string;
  icon: string;
  primary?: boolean;
}

export interface EssayHeroProps {
  id?: string;
  figureLabel?: string;
  figureMeta?: string;
  visual: ReactNode;
  legend?: ReactNode;
  telemetry?: ReactNode;
  controls?: ReactNode;
  chapters?: ReadonlyArray<EssayHeroChapter>;
  className?: string;
}

export function EssayHero({
  id,
  figureLabel,
  figureMeta,
  visual,
  legend,
  telemetry,
  controls,
  chapters,
  className,
}: EssayHeroProps) {
  return (
    <div id={id} className={["ik-scope ik-hero not-prose", className].filter(Boolean).join(" ")}>
      <div className="ik-hero-stage">
        <div className="ik-hero-vessel">
          {(figureLabel || figureMeta) && (
            <div className="ik-hero-vhead">
              <span>{figureLabel}</span>
              <span>{figureMeta}</span>
            </div>
          )}
          <div className="ik-hero-visual">{visual}</div>
          {legend && <div className="ik-hero-legend">{legend}</div>}
          {telemetry && <div className="ik-hero-strip">{telemetry}</div>}
        </div>
        {controls && <div className="ik-hero-controls">{controls}</div>}
      </div>

      {chapters && chapters.length > 0 && (
        <nav className="ik-hero-nav" aria-label="章节与实验导航">
          {chapters.map((ch) => (
            <a key={ch.num + ch.href} href={ch.href} data-primary={ch.primary ? "true" : undefined}>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d={ch.icon} />
              </svg>
              <span>
                <small>{ch.num} </small>
                {ch.label}
              </span>
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
