import type { KeyboardEvent } from "react";

export interface DragHandleProps {
  x: number;
  y: number;
  label: string;
  radius?: number;
  hitRadius?: number;
  color?: string;
  active?: boolean;
  stepX?: number;
  stepY?: number;
  onNudge?: (dx: number, dy: number) => void;
  valueText?: string;
  /** Numeric keyboard coordinate, in data units when supplied. */
  axis?: { value: number; min: number; max: number };
  /** Optional SVG viewBox coordinates to drop dashed projection lines onto X/Y axes. */
  dropTo?: { x?: number; y?: number };
}

export function DragHandle({
  x,
  y,
  label,
  radius = 7.5,
  hitRadius = 22,
  color = "var(--ik-accent)",
  active = false,
  stepX = 1,
  stepY = 1,
  onNudge,
  valueText,
  axis,
  dropTo,
}: DragHandleProps) {
  function handleKeyDown(e: KeyboardEvent<SVGGElement>) {
    if (!onNudge) return;
    const mult = e.shiftKey ? 5 : 1;
    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault();
        onNudge(-stepX * mult, 0);
        break;
      case "ArrowRight":
        e.preventDefault();
        onNudge(stepX * mult, 0);
        break;
      case "ArrowUp":
        e.preventDefault();
        onNudge(0, stepY * mult);
        break;
      case "ArrowDown":
        e.preventDefault();
        onNudge(0, -stepY * mult);
        break;
      default:
        break;
    }
  }

  return (
    <g className="ik-drag-wrap">
      {dropTo && (
        <g className="ik-drag-drops" stroke={color} strokeWidth="1.15" strokeDasharray="3 4" opacity="0.52" pointerEvents="none">
          {dropTo.y !== undefined && <line x1={x} y1={y} x2={x} y2={dropTo.y} />}
          {dropTo.x !== undefined && <line x1={x} y1={y} x2={dropTo.x} y2={y} />}
        </g>
      )}
      <g
        className="ik-drag-handle"
        transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
        tabIndex={onNudge ? 0 : undefined}
        role={onNudge ? "slider" : undefined}
        aria-label={label}
        aria-valuenow={onNudge ? (axis?.value ?? x) : undefined}
        aria-valuemin={onNudge ? (axis?.min ?? 0) : undefined}
        aria-valuemax={onNudge ? (axis?.max ?? Math.max(100, Math.ceil(x))) : undefined}
        aria-valuetext={valueText}
        data-active={active}
        onKeyDown={handleKeyDown}
      >
        <circle r={hitRadius} fill="transparent" />
        <circle
          className="ik-drag-halo"
          r={radius + 7}
          fill={color}
          fillOpacity={active ? 0.22 : 0.12}
        />
        <circle
          className="ik-drag-ring"
          r={radius + 3}
          fill="none"
          stroke={color}
          strokeWidth="1.2"
          strokeOpacity={active ? 0.65 : 0.35}
        />
        <circle
          className="ik-drag-core"
          r={radius}
          fill={color}
          stroke="var(--ik-bg)"
          strokeWidth="2.5"
        />
      </g>
    </g>
  );
}
