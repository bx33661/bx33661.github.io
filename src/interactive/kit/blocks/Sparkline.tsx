import { useId } from "react";
import { createPlot, svgNumber } from "../math/scale.js";

export interface SparklineSeries {
  id: string;
  label: string;
  values: readonly number[];
  color?: string;
  dashed?: boolean;
}

export interface SparklineProps {
  series: ReadonlyArray<SparklineSeries>;
  width?: number;
  height?: number;
  logScale?: boolean;
  cursorIndex?: number;
  label?: string;
  className?: string;
}

const SERIES_COLORS = [
  "var(--ik-data-1)",
  "var(--ik-data-2)",
  "var(--ik-data-3)",
  "var(--ik-data-4)",
  "var(--ik-data-5)",
  "var(--ik-data-6)",
];

export function Sparkline({
  series,
  width = 360,
  height = 140,
  logScale = false,
  cursorIndex,
  label = "趋势曲线",
  className,
}: SparklineProps) {
  const gradId = `ik-spark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const maxLen = Math.max(2, ...series.map((s) => s.values.length));
  // The marker and the legend describe the same sample, even for unequal series.
  const cursor =
    cursorIndex !== undefined && Number.isFinite(cursorIndex)
      ? Math.max(0, Math.min(maxLen - 1, Math.round(cursorIndex)))
      : undefined;
  const indexFor = (s: SparklineSeries) => Math.min(cursor ?? s.values.length - 1, s.values.length - 1);
  const mapY = (v: number) => (logScale ? Math.log10(Math.max(1e-6, v)) : v);

  const allY = series.flatMap((s) => s.values.map(mapY));
  const rawMin = allY.length ? Math.min(...allY) : 0;
  const rawMax = allY.length ? Math.max(...allY) : 1;
  const padSpan = rawMax === rawMin ? 1 : (rawMax - rawMin) * 0.1;

  const plot = createPlot({
    width,
    height,
    pad: { top: 14, right: 16, bottom: 20, left: 16 },
    xDomain: [0, maxLen - 1],
    yDomain: [rawMin - padSpan, rawMax + padSpan],
  });

  const baselineY = height - plot.pad.bottom;
  const primary = series[0];
  const primaryColor = primary?.color ?? SERIES_COLORS[0];
  const primaryAreaPath =
    primary && primary.values.length > 1
      ? `${plot.pathFromPoints(primary.values.map((v, i) => ({ x: i, y: mapY(v) })))} L${plot.x.to(primary.values.length - 1).toFixed(2)} ${baselineY.toFixed(2)} L${plot.x.to(0).toFixed(2)} ${baselineY.toFixed(2)} Z`
      : "";

  return (
    <div className={["ik-sparkline", className].filter(Boolean).join(" ")}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="ik-svg-stage">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line
          x1={plot.pad.left}
          y1={baselineY}
          x2={width - plot.pad.right}
          y2={baselineY}
          stroke="var(--ik-line-strong)"
          strokeWidth="0.9"
          opacity="0.6"
        />

        {primaryAreaPath && <path d={primaryAreaPath} fill={`url(#${gradId})`} />}

        {cursor !== undefined && (
          <path
            d={`M${svgNumber(plot.x.to(cursor))} ${plot.pad.top}V${baselineY}`}
            stroke="var(--ik-ink-muted)"
            opacity=".65"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
        )}
        {series.map((item, sIdx) => {
          const stroke = item.color ?? SERIES_COLORS[sIdx % SERIES_COLORS.length];
          const pts = item.values.map((v, i) => ({ x: i, y: mapY(v) }));
          const d = plot.pathFromPoints(pts);
          const markerIdx = cursor === undefined ? -1 : indexFor(item);
          const marker = markerIdx >= 0 ? plot.toScreen(markerIdx, mapY(item.values[markerIdx])) : null;

          return (
            <g key={item.id}>
              <path
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={item.dashed ? "5 4" : undefined}
              />
              {marker && (
                <g>
                  <circle cx={marker.x} cy={marker.y} r="7.5" fill={stroke} fillOpacity="0.16" />
                  <circle cx={marker.x} cy={marker.y} r="4" fill={stroke} stroke="var(--ik-bg)" strokeWidth="2" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="ik-sparkline-legend">
        {series.map((item, sIdx) => {
          const color = item.color ?? SERIES_COLORS[sIdx % SERIES_COLORS.length];
          const value = item.values[indexFor(item)];
          return (
            <span key={item.id} className="ik-legend-item">
              <i
                style={{
                  background: item.dashed
                    ? `repeating-linear-gradient(90deg, ${color} 0 5px, transparent 5px 8px)`
                    : color,
                }}
              />
              <span>{item.label}</span>
              {value !== undefined && (
                <b>{value !== 0 && Math.abs(value) < 0.001 ? value.toExponential(1) : value.toFixed(3)}</b>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
