import { useMemo, useState } from "react";
import { FigureFrame, FocalStat, MatrixGrid, Observation, QuizCheck, SplitStage, Toggle, WeightBars } from "@kit";
import "./__SLUG__.css";

import { TOKENS, BASE_WEIGHTS, attentionMatrix } from "./model";

export default function Lab() {
  const [activeRow, setActiveRow] = useState(2);
  const [causal, setCausal] = useState(true);

  const matrix = useMemo(() => attentionMatrix(causal), [causal]);

  const peak = matrix[activeRow].reduce<number>((m, v) => (v !== null && v > m ? v : m), 0);
  const mass = BASE_WEIGHTS[activeRow].slice(0, activeRow + 1).reduce((a, b) => a + b, 0);

  return (
    <div id="__SLUG__-lab" className="essay-__SLUG__ not-prose">
      <FigureFrame variant="slim" number="FIG. 01 / MATRIX" title={"__TITLE__"}>
        <SplitStage
          ratio="balanced"
          media={
            <MatrixGrid
              cornerLabel="↓ 行"
              rows={TOKENS}
              cols={TOKENS}
              values={matrix}
              activeRow={activeRow}
              onSelectRow={setActiveRow}
              label={"__TITLE__交互矩阵"}
            />
          }
          controls={
            <>
              <FocalStat
                kicker={`ROW 0${activeRow + 1} · ${TOKENS[activeRow]}`}
                value={`${(peak * 100).toFixed(1)}%`}
                sub={causal ? `可见 ${activeRow + 1} 项` : "全部可见"}
              />
              <WeightBars
                label="当前行归一化权重"
                items={TOKENS.map((tok, c) => ({
                  id: `w-${c}`,
                  label: "输入 " + tok,
                  value: matrix[activeRow][c] ?? 0,
                  blocked: matrix[activeRow][c] === null,
                  baseline: causal ? BASE_WEIGHTS[activeRow][c] : undefined,
                  color: `var(--ik-data-${(c % 6) + 1})`,
                }))}
              />
              <Toggle label="启用因果遮罩" checked={causal} onChange={setCausal} />
              <Observation>
                {!causal
                  ? "未遮罩时，每一行的四项权重之和都是 1。"
                  : activeRow === TOKENS.length - 1
                    ? "最后一行可以看到全部输入，所以权重不变。"
                    : "细线标记原权重。可见项原本合计 " +
                      (100 * mass).toFixed(0) +
                      "%，重新归一化后，每一项都变为原来的 " +
                      (1 / mass).toFixed(3) +
                      " 倍。"}
              </Observation>
            </>
          }
        />
      </FigureFrame>
      <QuizCheck
        badge="CHECK / 01"
        question="开启因果遮罩后，被屏蔽位置的权重去哪了？"
        options={["按比例重新分配给可见项", "直接丢弃使总和小于 100%"]}
        answerIndex={0}
        explanation="归一化会把可见项的权重同比例放大，保证每一行权重之和仍为 100%。"
      />
    </div>
  );
}
