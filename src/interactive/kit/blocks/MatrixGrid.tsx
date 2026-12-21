import type { CSSProperties } from "react";

export interface MatrixGridProps {
  rows: ReadonlyArray<string>;
  cols: ReadonlyArray<string>;
  values: ReadonlyArray<ReadonlyArray<number | null>>;
  cornerLabel?: string;
  mode?: "sequential" | "diverging";
  max?: number;
  format?: (value: number) => string;
  blockedLabel?: string;
  activeRow?: number;
  onSelectRow?: (rowIndex: number) => void;
  activeCell?: readonly [number, number] | null;
  onSelectCell?: (row: number, col: number) => void;
  label?: string;
  className?: string;
}

const defaultFormat = (v: number) => v === 1 ? "100%" : `${(v * 100).toFixed(1)}%`;

function isBlocked(val: number | null | undefined): val is null | undefined {
  return val === null || val === undefined || !Number.isFinite(val);
}

function cellStyle(val: number | null | undefined, maxAbs: number, mode: "sequential" | "diverging"): CSSProperties {
  if (isBlocked(val)) return {};
  const denom = maxAbs > 0 ? maxAbs : 1;
  const norm = Math.max(0, Math.min(1, Math.abs(val) / denom));
  const tone = mode === "diverging" && val < 0 ? "var(--ik-accent-2)" : "var(--ik-accent)";
  const mixPct = norm > 0.42 ? 72 + norm * 28 : norm * 88;
  return {
    backgroundColor: `color-mix(in srgb, ${tone} ${mixPct.toFixed(1)}%, var(--ik-paper))`,
    color: norm > 0.42 ? "var(--ik-paper)" : "var(--ik-ink)",
  };
}

export function MatrixGrid({
  rows,
  cols,
  values,
  cornerLabel = "",
  mode = "sequential",
  max,
  format = defaultFormat,
  blockedLabel = "—",
  activeRow,
  onSelectRow,
  activeCell,
  onSelectCell,
  label = "数值矩阵",
  className,
}: MatrixGridProps) {
  let maxAbs = max ?? 0;
  if (max === undefined) {
    for (let r = 0; r < values.length; r += 1) {
      const row = values[r];
      for (let c = 0; c < row.length; c += 1) {
        const v = row[c];
        if (!isBlocked(v)) maxAbs = Math.max(maxAbs, Math.abs(v));
      }
    }
    if (maxAbs === 0) maxAbs = 1;
  }

  const gridStyle = {
    "--ik-matrix-cols": cols.length + 1,
  } as CSSProperties;

  return (
    <div className={["ik-matrix", className].filter(Boolean).join(" ")} style={gridStyle} role="region" aria-label={label}>
      <div className="ik-matrix-head" aria-hidden="true">
        <span className="ik-matrix-corner">{cornerLabel}</span>
        {cols.map((col, c) => (
          <span key={`col-${c}`} className="ik-matrix-col">
            {col}
          </span>
        ))}
      </div>

      {rows.map((rowLabel, r) => {
        const rowVals = values[r] ?? [];

        if (onSelectRow) {
          return (
            <button
              key={`row-${r}`}
              type="button"
              className="ik-matrix-row ik-matrix-row--selectable"
              aria-pressed={activeRow === r}
              onClick={() => onSelectRow(r)}
              aria-label={`${rowLabel}：${rowVals.map((v) => (isBlocked(v) ? blockedLabel : format(v))).join("、")}`}
            >
              <span className="ik-matrix-rlabel">{rowLabel}</span>
              {cols.map((_, c) => {
                const v = rowVals[c];
                const blocked = isBlocked(v);
                return (
                  <span
                    key={`cell-${r}-${c}`}
                    className={blocked ? "ik-matrix-cell ik-matrix-blocked" : "ik-matrix-cell"}
                    style={cellStyle(v, maxAbs, mode)}
                  >
                    {blocked ? blockedLabel : format(v)}
                  </span>
                );
              })}
            </button>
          );
        }

        return (
          <div key={`row-${r}`} className="ik-matrix-row">
            <span className="ik-matrix-rlabel">{rowLabel}</span>
            {cols.map((colLabel, c) => {
              const v = rowVals[c];
              const blocked = isBlocked(v);
              const selected = activeCell !== null && activeCell !== undefined && activeCell[0] === r && activeCell[1] === c;

              if (onSelectCell) {
                return (
                  <button
                    key={`cell-${r}-${c}`}
                    type="button"
                    className={blocked ? "ik-matrix-cell ik-matrix-cell--btn ik-matrix-blocked" : "ik-matrix-cell ik-matrix-cell--btn"}
                    style={cellStyle(v, maxAbs, mode)}
                    aria-pressed={selected}
                    aria-label={`${rowLabel} × ${colLabel}: ${blocked ? blockedLabel : format(v)}`}
                    onClick={() => onSelectCell(r, c)}
                  >
                    {blocked ? blockedLabel : format(v)}
                  </button>
                );
              }

              return (
                <span
                  key={`cell-${r}-${c}`}
                  className={blocked ? "ik-matrix-cell ik-matrix-blocked" : "ik-matrix-cell"}
                  style={cellStyle(v, maxAbs, mode)}
                >
                  {blocked ? blockedLabel : format(v)}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
