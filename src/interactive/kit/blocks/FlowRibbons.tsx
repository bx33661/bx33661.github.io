import { useMemo } from "react";
import { computeRibbonGeometry, type RibbonFlowInput } from "../math/ribbons.js";

export interface RibbonNode {
  id: string;
  label: string;
  color?: string;
  badge?: string;
}

export interface FlowRibbonsProps {
  sources: ReadonlyArray<RibbonNode>;
  targets: ReadonlyArray<RibbonNode>;
  flows: ReadonlyArray<RibbonFlowInput>;
  activeTarget?: number;
  onSelectTarget?: (index: number) => void;
  width?: number;
  height?: number;
  label?: string;
  className?: string;
}

export function FlowRibbons({
  sources,
  targets,
  flows,
  activeTarget = 0,
  onSelectTarget,
  width = 640,
  height = 356,
  label = "流线编织关系图",
  className,
}: FlowRibbonsProps) {
  const topY = 86;
  const bottomY = 274;

  const layout = useMemo(
    () =>
      computeRibbonGeometry(flows, {
        sourceCount: sources.length,
        targetCount: targets.length,
        width,
        topY,
        bottomY,
        activeTarget,
      }),
    [flows, sources.length, targets.length, width, activeTarget],
  );

  const inactiveBands = layout.bands.filter((b) => b.to !== activeTarget);
  const activeBands = layout.bands.filter((b) => b.to === activeTarget);

  const sourceColor = (idx: number) => sources[idx]?.color ?? `var(--ik-data-${(idx % 6) + 1})`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      role={onSelectTarget ? "group" : "img"}
      aria-label={label}
      className={["ik-svg-stage ik-ribbons", className].filter(Boolean).join(" ")}
    >
      {/* Subtle vertical lane hairlines */}
      {layout.sourceXs.map((x, i) => (
        <line
          key={`lane-${i}`}
          x1={x}
          y1={16}
          x2={x}
          y2={height - 20}
          stroke="var(--ik-ink)"
          opacity="0.12"
          strokeDasharray="2 5"
        />
      ))}

      {/* Inactive background ribbons */}
      <g opacity="0.34">
        {inactiveBands.map((band) => {
          const color = sourceColor(band.from);
          return (
            <g key={`bg-${band.from}-${band.to}`}>
              <path d={band.areaPath} fill={color} fillOpacity="0.18" />
              {band.strandPaths.map((d, k) => (
                <path key={k} d={d} stroke={color} strokeOpacity="0.58" strokeWidth="0.8" />
              ))}
            </g>
          );
        })}
      </g>

      {/* Active focused ribbons on top */}
      <g>
        {activeBands.map((band) => {
          const color = sourceColor(band.from);
          return (
            <g key={`fg-${band.from}-${band.to}`}>
              <path d={band.areaPath} fill={color} fillOpacity="0.44" />
              {band.strandPaths.map((d, k) => (
                <path key={k} d={d} stroke={color} strokeOpacity="0.85" strokeWidth="1.1" />
              ))}
              <path
                d={band.centerPath}
                className="ik-ribbon-thread"
                pathLength={100}
                stroke="var(--ik-paper)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </g>

      {/* Top source nodes */}
      {sources.map((src, i) => {
        const x = layout.sourceXs[i];
        const color = sourceColor(i);
        return (
          <g key={src.id} transform={`translate(${x}, 0)`} textAnchor="middle">
            <text y="34" className="ik-ribbon-word">
              {src.label}
            </text>
            {src.badge && (
              <text y="62" className="ik-ribbon-badge" fill={color}>
                {src.badge}
              </text>
            )}
            <path d="M-38 82H38" stroke={color} strokeWidth="4.5" strokeLinecap="round" />
          </g>
        );
      })}

      {/* Bottom target nodes (clickable when onSelectTarget provided) */}
      {targets.map((tgt, i) => {
        const x = layout.targetXs[i];
        const active = i === activeTarget;
        const interactive = Boolean(onSelectTarget);
        const halfBar = active ? 46 : 34;

        return (
          <g
            key={tgt.id}
            transform={`translate(${x}, 0)`}
            textAnchor="middle"
            className={interactive ? "ik-ribbon-target--btn" : undefined}
            role={interactive ? "button" : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-pressed={interactive ? active : undefined}
            aria-label={interactive ? `聚焦目标：${tgt.label}` : undefined}
            onClick={interactive ? () => onSelectTarget?.(i) : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectTarget?.(i);
                    }
                  }
                : undefined
            }
          >
            {interactive && <rect x={-52} y={bottomY - 8} width={104} height={74} fill="transparent" />}
            <path
              d={`M${-halfBar} ${bottomY + 3}H${halfBar}`}
              stroke={active ? "var(--ik-accent-2)" : "var(--ik-ink)"}
              strokeWidth={active ? "4.5" : "3.5"}
              strokeLinecap="round"
              opacity={active ? 1 : 0.34}
            />
            {active && <path d={`M-6 ${bottomY + 12}H6L0 ${bottomY + 21}Z`} fill="var(--ik-accent-2)" />}
            <text y={bottomY + 46} className="ik-ribbon-word" opacity={active ? 1 : 0.56}>
              {tgt.label}
            </text>
            {tgt.badge && (
              <text y={bottomY + 66} className="ik-ribbon-badge" fill="var(--ik-ink-muted)">
                {tgt.badge}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
