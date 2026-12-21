import { useMemo, useState } from "react";
import { FigureFrame, FocalStat, MatrixGrid, SplitStage, Toggle, WeightBars } from "@kit";

export default function Example() {
  const matrixTokens = ["白猫", "追", "黑猫", "它", "跑"] as const;
  const fullMatrix: ReadonlyArray<ReadonlyArray<number>> = [
    [0.52, 0.14, 0.18, 0.08, 0.08],
    [0.24, 0.36, 0.22, 0.08, 0.1],
    [0.2, 0.12, 0.48, 0.1, 0.1],
    [0.56, 0.05, 0.11, 0.07, 0.21],
    [0.16, 0.18, 0.12, 0.24, 0.3],
  ];
  const [causalMask, setCausalMask] = useState(true);
  const [showBaseline, setShowBaseline] = useState(true);
  const [selectedRow, setSelectedRow] = useState(3);

  const displayedMatrix = useMemo(() => {
    if (!causalMask) return fullMatrix;
    return fullMatrix.map((row, r) => {
      const visible = row.slice(0, r + 1);
      const sum = visible.reduce((a, b) => a + b, 0) || 1;
      return row.map((v, c) => (c > r ? null : v / sum));
    });
  }, [causalMask]);

  return (
    <FigureFrame id="sample-matrix" variant="slim" title="MatrixGrid · WeightBars">
      <SplitStage
        ratio="balanced"
        media={
          <MatrixGrid
            cornerLabel="↓ Q"
            rows={matrixTokens}
            cols={matrixTokens}
            values={displayedMatrix}
            activeRow={selectedRow}
            onSelectRow={setSelectedRow}
            label="注意力权重热力矩阵，点击任意行查看分布"
          />
        }
        controls={
          <>
            <FocalStat
              kicker={`ROW 0${selectedRow + 1} · ${matrixTokens[selectedRow]}`}
              value={`${(displayedMatrix[selectedRow].filter((v): v is number => v !== null).reduce((a, b) => Math.max(a, b), 0) * 100).toFixed(1)}%`}
              sub={causalMask ? `因果可见 ${selectedRow + 1} 项` : "双向全可见"}
            />
            <WeightBars
              label={`${matrixTokens[selectedRow]} 的归一化权重`}
              items={matrixTokens.map((tok, c) => {
                const val = displayedMatrix[selectedRow][c];
                return {
                  id: `wb-${c}`,
                  label: tok,
                  value: val ?? 0,
                  blocked: val === null,
                  baseline: showBaseline && causalMask ? fullMatrix[selectedRow][c] : undefined,
                  color: `var(--ik-data-${(c % 6) + 1})`,
                };
              })}
            />
            <Toggle
              label="屏蔽未来位置"
              hint="斜纹格表示这一行读不到的词"
              checked={causalMask}
              onChange={setCausalMask}
            />
            <Toggle
              label="用细线标出原来的权重"
              checked={showBaseline}
              disabled={!causalMask}
              onChange={setShowBaseline}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
