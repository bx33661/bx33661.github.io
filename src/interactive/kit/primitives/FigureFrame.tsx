import type { CSSProperties, ReactNode } from "react";

export type FigureFrameVariant = "default" | "slim" | "bare";

export interface FigureFrameProps {
  id?: string;
  number?: string;
  title?: string;
  subtitle?: string;
  caption?: ReactNode;
  variant?: FigureFrameVariant;
  accent?: string;
  accentSoft?: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function FigureFrame({
  id,
  number,
  title,
  subtitle,
  caption,
  variant = "default",
  accent,
  accentSoft,
  actions,
  className,
  children,
}: FigureFrameProps) {
  const style: CSSProperties | undefined =
    accent || accentSoft
      ? ({
          ...(accent ? { "--ik-accent": accent } : {}),
          ...(accentSoft ? { "--ik-accent-soft": accentSoft } : {}),
        } as CSSProperties)
      : undefined;

  const variantClass = variant === "default" ? "" : `ik-frame--${variant}`;

  return (
    <figure
      id={id}
      className={["ik-scope ik-frame", variantClass, className].filter(Boolean).join(" ")}
      style={style}
    >
      {variant === "slim" && (number || title || actions) && (
        <header className="ik-head ik-head--slim">
          {number && <span className="ik-num">{number}</span>}
          {title && <span className="ik-title">{title}</span>}
          {actions && <div className="ik-head-actions">{actions}</div>}
        </header>
      )}
      {variant === "default" && (number || title || subtitle || actions) && (
        <header className="ik-head">
          <div className="ik-head-meta">
            {number && <span className="ik-num">{number}</span>}
            {title && <h3 className="ik-title">{title}</h3>}
            {subtitle && <p className="ik-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="ik-head-actions">{actions}</div>}
        </header>
      )}
      <div className="ik-body">{children}</div>
      {caption && <figcaption className="ik-caption">{caption}</figcaption>}
    </figure>
  );
}
