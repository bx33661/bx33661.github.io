export interface WeightBarItem {
  id: string;
  label: string;
  value: number;
  color?: string;
  baseline?: number;
  blocked?: boolean;
  blockedLabel?: string;
}

export interface WeightBarsProps {
  items: ReadonlyArray<WeightBarItem>;
  max?: number;
  format?: (value: number) => string;
  label?: string;
  className?: string;
}

const defaultFormat = (v: number) => `${(v * 100).toFixed(1)}%`;

function clampPct(value: number, max: number): string {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return `${(ratio * 100).toFixed(2)}%`;
}

export function WeightBars({
  items,
  max = 1,
  format = defaultFormat,
  label = "权重分布",
  className,
}: WeightBarsProps) {
  return (
    <div className={["ik-weight-bars", className].filter(Boolean).join(" ")} role="group" aria-label={label}>
      {items.map((item, idx) => {
        const barColor = item.color ?? `var(--ik-data-${(idx % 6) + 1})`;
        const fillWidth = item.blocked ? "0%" : clampPct(item.value, max);
        const showTick = !item.blocked && item.baseline !== undefined && item.baseline > 0;
        const tickLeft = showTick ? clampPct(item.baseline!, max) : undefined;

        return (
          <div className="ik-weight-row" key={item.id}>
            <span className="ik-weight-label">{item.label}</span>
            <div className="ik-weight-track">
              <div className="ik-weight-clip">
                <i className="ik-weight-fill" style={{ width: fillWidth, background: barColor }} />
              </div>
              {showTick && <i className="ik-weight-tick" style={{ left: tickLeft }} aria-hidden="true" />}
            </div>
            <output style={{ color: item.blocked ? "var(--ik-ink-muted)" : barColor }}>
              {item.blocked ? (item.blockedLabel ?? "屏蔽") : format(item.value)}
            </output>
          </div>
        );
      })}
    </div>
  );
}
