import { useId, type ReactNode } from "react";
import type { SvgPoint } from "./SvgStage.js";

export interface MathLabelProps extends SvgPoint {
  children: ReactNode;
  color?: string;
  size?: number;
  anchor?: "start" | "middle" | "end";
}

/** SVG text shares the plot's coordinates and scales with its viewBox. */
export function MathLabel({ x, y, children, color = "var(--ik-ink)", size = 12, anchor = "middle" }: MathLabelProps) {
  return (
    <text className="ik-math-label" x={x} y={y} textAnchor={anchor} fontSize={size} fill={color} pointerEvents="none">
      {children}
    </text>
  );
}

export interface AnnotationProps extends MathLabelProps {
  target: SvgPoint;
}

export function Annotation({ target, color = "var(--ik-accent)", ...label }: AnnotationProps) {
  const sign = label.x < target.x ? 1 : -1;
  const start = label.x + sign * 5;
  return (
    <g pointerEvents="none">
      <path
        d={`M${start} ${label.y - 4}h${sign * 12}L${target.x} ${target.y}`}
        fill="none"
        stroke={color}
        strokeWidth="0.9"
        opacity="0.72"
      />
      <circle cx={target.x} cy={target.y} r="2.5" fill={color} />
      <MathLabel color={color} anchor={sign === 1 ? "end" : "start"} {...label} />
    </g>
  );
}

export interface FocusRegionProps extends SvgPoint {
  width: number;
  height: number;
  radius: number;
  opacity?: number;
}

export function FocusRegion({ x, y, width, height, radius, opacity = 0.72 }: FocusRegionProps) {
  const id = useId();
  return (
    <g pointerEvents="none" aria-hidden="true">
      <defs>
        <mask id={id}>
          <rect width={width} height={height} fill="white" />
          <circle cx={x} cy={y} r={radius} fill="black" />
        </mask>
      </defs>
      <rect width={width} height={height} fill="var(--ik-paper)" opacity={opacity} mask={`url(#${id})`} />
      <circle cx={x} cy={y} r={radius} fill="none" stroke="var(--ik-accent)" strokeDasharray="3 4" />
    </g>
  );
}

export interface ZoomLensProps extends SvgPoint {
  radius: number;
  scale?: number;
  source?: SvgPoint;
  /** The id of an existing SVG group. Reuse geometry without duplicating ids or controls. */
  targetId: string;
}

export function ZoomLens({ x, y, radius, scale = 2, source = { x, y }, targetId }: ZoomLensProps) {
  const id = useId();
  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <clipPath id={id}>
          <circle cx={x} cy={y} r={radius} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y} r={radius} fill="var(--ik-paper)" />
      <g clipPath={`url(#${id})`}>
        <use
          href={"#" + targetId}
          transform={`translate(${x} ${y}) scale(${scale}) translate(${-source.x} ${-source.y})`}
        />
      </g>
      <g transform={`translate(${x} ${y})`} fill="none" stroke="var(--ik-ink)">
        <circle r={radius} strokeWidth="1.25" />
        {radius >= 32 && (
          <g strokeWidth=".9" strokeOpacity=".62">
            {Array.from({ length: 36 }, (_, i) => (
              <path
                key={i}
                transform={`rotate(${10 * i})`}
                d={`M0 ${-radius}v${i % 9 === 0 ? 9 : i % 3 === 0 ? 5 : 3}`}
              />
            ))}
          </g>
        )}
      </g>
    </g>
  );
}

export interface ColorScaleProps {
  label: string;
  colors: readonly string[];
  minLabel: string;
  maxLabel: string;
  value?: number;
}

/** Value is a normalized position on a continuous scale, not a data domain. */
export function ColorScale({ label, colors, minLabel, maxLabel, value }: ColorScaleProps) {
  const fraction = value !== undefined && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : undefined;
  return (
    <div
      className="ik-key"
      role="img"
      aria-label={
        label +
        "：" +
        minLabel +
        " – " +
        maxLabel +
        (fraction === undefined ? "" : "，当前位置 " + Math.round(fraction * 100) + "%")
      }
    >
      <span>{minLabel}</span>
      <i style={{ background: colors.length > 1 ? "linear-gradient(to right, " + colors.join(",") + ")" : colors[0] }}>
        {fraction !== undefined && <b style={{ left: fraction * 100 + "%" }} />}
      </i>
      <span>{maxLabel}</span>
    </div>
  );
}
