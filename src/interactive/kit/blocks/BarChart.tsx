import { createScale, svgNumber } from "../math/scale.js";

export interface BarChartItem {
  id: string;
  label: string;
  value: number;
  color?: string;
  highlight?: boolean;
}

export interface BarChartProps {
  items: ReadonlyArray<BarChartItem>;
  width?: number;
  height?: number;
  min?: number;
  max?: number;
  format?: (value: number) => string;
  label?: string;
  className?: string;
}

const defaultFormat = (v: number) => v.toFixed(2);

export function BarChart({
  items,
  width = 360,
  height = 170,
  min,
  max,
  format = defaultFormat,
  label = "分布柱状图",
  className,
}: BarChartProps) {
  const pad = { top: 22, right: 14, bottom: 28, left: 14 };
  const vals = items.map((i) => i.value);
  const lo = min ?? Math.min(0, ...vals);
  const hi = max ?? Math.max(0.01, ...vals);
  const yScale = createScale([lo, hi === lo ? lo + 1 : hi], [height - pad.bottom, pad.top]);
  const baseVal = lo <= 0 && hi >= 0 ? 0 : lo;
  const zeroY = svgNumber(yScale.to(baseVal));

  const count = Math.max(1, items.length);
  const slotW = (width - pad.left - pad.right) / count;
  const barW = Math.min(44, Math.max(12, slotW * 0.58));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={["ik-svg-stage ik-barchart", className].filter(Boolean).join(" ")}
    >
      {[0.25, 0.5, 0.75, 1].map((n) => (
        <path
          key={n}
          d={`M${pad.left} ${svgNumber(yScale.to(lo + n * (hi - lo)))}H${width - pad.right}`}
          stroke="var(--ik-line)"
          strokeDasharray="2 4"
        />
      ))}
      <line x1={pad.left} y1={zeroY} x2={width - pad.right} y2={zeroY} stroke="var(--ik-line-strong)" strokeWidth="1" />
      {items.map((item, idx) => {
        const cx = pad.left + slotW * (idx + 0.5);
        const yVal = svgNumber(yScale.to(item.value));
        const top = Math.min(zeroY, yVal);
        const barH = Math.abs(zeroY - yVal);
        const fill = item.color ?? (item.value < 0 ? "var(--ik-accent-2)" : "var(--ik-accent)");

        return (
          <g key={item.id}>
            <rect
              x={cx - barW / 2}
              y={top}
              width={barW}
              height={barH}
              rx={Math.min(3, barH / 2)}
              fill={fill}
              opacity={item.highlight === false ? 0.38 : 0.9}
            />
            <text
              x={cx}
              y={item.value >= 0 ? Math.max(13, top - 6) : Math.min(height - pad.bottom - 4, top + barH + 13)}
              textAnchor="middle"
              fontSize="12"
              className="ik-barchart-val"
              fill={item.highlight ? fill : "var(--ik-ink-muted)"}
            >
              {format(item.value)}
            </text>
            <text
              x={cx}
              y={height - 8}
              textAnchor="middle"
              fontSize="12"
              fill="var(--ik-ink)"
              fontWeight={item.highlight ? "700" : "500"}
            >
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
