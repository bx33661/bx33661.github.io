import type { PointerEvent, ReactNode } from "react";
import "./optimizers.css";

export const blue = "var(--ik-accent)";
export const orange = "var(--ik-accent-2)";
export const fmt = (n: number, d = 3) =>
  (Math.abs(n) < 1e-14
    ? (0).toFixed(d)
    : n !== 0 && (Math.abs(n) < 0.5 * 10 ** -d || Math.abs(n) > 9999)
      ? n.toExponential(2)
      : n.toFixed(d)
  ).replace("-", "−");
export function Stats({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <div className="op-stats">
      {rows.map(([label, n]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{n}</b>
        </div>
      ))}
    </div>
  );
}
export function Chart({
  label,
  children,
  height = 254,
  inspect,
}: {
  label: string;
  children: ReactNode;
  height?: number;
  inspect?: (x: number) => void;
}) {
  function scrub(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    inspect?.((560 * (event.clientX - box.left)) / box.width);
  }
  return (
    <svg
      className="op-chart"
      data-scrub={inspect ? true : undefined}
      onPointerDown={(e) => {
        if (!inspect) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        scrub(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
      }}
      role="img"
      aria-label={label}
      viewBox={`0 0 560 ${height}`}
    >
      {children}
    </svg>
  );
}
type LinesProps = {
  names: [string, string];
  lines: [number[], number[]];
  at: number;
  seek: (step: number) => void;
  first?: number;
  min: number;
  max: number;
  label: string;
  log?: boolean;
  length?: number;
};
export function Lines({
  names,
  lines,
  at,
  seek,
  first = 0,
  min,
  max,
  label,
  log = false,
  length = lines[0].length,
}: LinesProps) {
  const x = (i: number) => 78 + (452 * i) / (length - 1);
  const y = (n: number) => 202 - (173 * ((log ? Math.max(min, Math.log10(n)) : n) - min)) / (max - min);
  const atIndex = at - first;
  const ticks = [max, (max + min) / 2, min];
  const tickLabel = (n: number) =>
    log
      ? "10" +
        String(n)
          .split("")
          .map((c) => (c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]))
          .join("")
      : Number(n.toFixed(2));
  return (
    <>
      <div className="op-key">
        <span>{names[0]}</span>
        <span>{names[1]}</span>
      </div>
      <Chart
        label={label}
        inspect={(px) => seek(first + Math.min(length - 1, Math.max(0, Math.round((px - x(0)) / (x(1) - x(0))))))}
      >
        <rect x={x(0)} width={x(atIndex) - x(0)} y="21" height="185" fill={blue} opacity=".055" />
        <path d={`M${x(atIndex) - 5} 10h10l-5 6Z`} fill="var(--ik-ink)" />
        {ticks.map((n, i) => (
          <g key={i} transform={`translate(0 ${29 + i * 86.5})`}>
            <path d="M78 0h452" stroke="var(--ik-line-strong)" strokeDasharray="2 5" />
            <text x="66" y="5" textAnchor="end">
              {tickLabel(n)}
            </text>
          </g>
        ))}
        {[0, Math.floor((length - 1) / 2), length - 1].map((i) => (
          <text key={i} x={x(i)} y="233" textAnchor="middle">
            {first + i}
          </text>
        ))}
        <path d={`M${x(atIndex)} 16V208`} stroke="var(--ik-ink-muted)" strokeDasharray="4 5" />
        {lines.map((line, i) => {
          const color = i ? orange : blue;
          const index = Math.min(atIndex, line.length - 1);
          return (
            <g key={i}>
              <path
                d={"M" + line.map((v, j) => x(j).toFixed(2) + "," + y(v).toFixed(2)).join("L")}
                fill="none"
                stroke={color}
                strokeWidth="3.4"
                strokeDasharray={i ? undefined : "8 5"}
                strokeLinejoin="round"
              />
              <g
                transform={`translate(${x(index)} ${y(line[index])})`}
                stroke={color}
                fill="var(--ik-paper)"
                strokeWidth="3"
              >
                {i ? <circle r="5.8" /> : <rect x="-7" y="-7" width="14" height="14" />}
              </g>
            </g>
          );
        })}
      </Chart>
    </>
  );
}
