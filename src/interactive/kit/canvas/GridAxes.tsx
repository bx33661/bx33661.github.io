import type { PlotSystem } from "../math/scale.js";

export interface GridAxesProps {
  plot: PlotSystem;
  xTicks?: number;
  yTicks?: number;
  xLabel?: string;
  yLabel?: string;
  formatX?: (v: number) => string;
  formatY?: (v: number) => string;
  showGrid?: boolean;
  showZeroAxes?: boolean;
  showBorder?: boolean;
}

const defaultFormat = (v: number) => (Math.abs(v) < 1e-9 ? "0" : String(Number(v.toFixed(2))));

export function GridAxes({
  plot,
  xTicks = 5,
  yTicks = 5,
  xLabel,
  yLabel,
  formatX = defaultFormat,
  formatY = defaultFormat,
  showGrid = true,
  showZeroAxes = true,
  showBorder = false,
}: GridAxesProps) {
  const xs = plot.xTicks(xTicks);
  const ys = plot.yTicks(yTicks);
  const left = plot.pad.left;
  const right = plot.width - plot.pad.right;
  const top = plot.pad.top;
  const bottom = plot.height - plot.pad.bottom;
  // On small screens the axis type grows to 17 units. Use the extra gutter when it exists.
  const yLabelX = Math.max(13, Math.min(21, left - 36));

  const [x0, x1] = plot.x.domain;
  const [y0, y1] = plot.y.domain;
  const hasZeroX = Math.min(x0, x1) <= 0 && Math.max(x0, x1) >= 0;
  const hasZeroY = Math.min(y0, y1) <= 0 && Math.max(y0, y1) >= 0;

  return (
    <g className="ik-grid-axes" aria-hidden="true">
      {showGrid && (
        <g stroke="var(--ik-line)" strokeWidth="0.9" strokeDasharray="2 3" opacity="0.58">
          {xs.map((v) => {
            const sx = plot.x.to(v);
            return <line key={`gx-${v}`} x1={sx} y1={top} x2={sx} y2={bottom} />;
          })}
          {ys.map((v) => {
            const sy = plot.y.to(v);
            return <line key={`gy-${v}`} x1={left} y1={sy} x2={right} y2={sy} />;
          })}
        </g>
      )}

      {showZeroAxes && (
        <g stroke="var(--ik-line-strong)" strokeWidth="1.15" opacity="0.85">
          {hasZeroX && <line x1={plot.x.to(0)} y1={top} x2={plot.x.to(0)} y2={bottom} />}
          {hasZeroY && <line x1={left} y1={plot.y.to(0)} x2={right} y2={plot.y.to(0)} />}
        </g>
      )}

      {showBorder && (
        <rect
          x={left}
          y={top}
          width={plot.innerWidth}
          height={plot.innerHeight}
          fill="none"
          stroke="var(--ik-line)"
          strokeWidth="1"
        />
      )}

      <g stroke="var(--ik-line-strong)" strokeWidth="1" opacity="0.6">
        {xs.map((v) => {
          const sx = plot.x.to(v);
          return <line key={`mx-${v}`} x1={sx} y1={bottom} x2={sx} y2={bottom + 4} />;
        })}
        {ys.map((v) => {
          const sy = plot.y.to(v);
          return <line key={`my-${v}`} x1={left - 4} y1={sy} x2={left} y2={sy} />;
        })}
      </g>

      <g className="ik-axis-ticks" fill="var(--ik-ink-muted)" fontSize="10.5">
        {xs.map((v) => (
          <text key={`tx-${v}`} x={plot.x.to(v)} y={bottom + 17} textAnchor="middle">
            {formatX(v)}
          </text>
        ))}
        {ys.map((v) => (
          <text key={`ty-${v}`} x={left - 9} y={plot.y.to(v) + 3.5} textAnchor="end">
            {formatY(v)}
          </text>
        ))}
      </g>

      {xLabel && (
        <text
          className="ik-axis-label"
          x={left + plot.innerWidth / 2}
          y={plot.height - (plot.pad.bottom >= 45 ? 8 : 3)}
          textAnchor="middle"
          fontSize="11"
          fill="var(--ik-ink-muted)"
        >
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text
          className="ik-axis-label"
          x={yLabelX}
          y={top + plot.innerHeight / 2}
          textAnchor="middle"
          fontSize="11"
          fill="var(--ik-ink-muted)"
          transform={`rotate(-90 ${yLabelX} ${top + plot.innerHeight / 2})`}
        >
          {yLabel}
        </text>
      )}
    </g>
  );
}
