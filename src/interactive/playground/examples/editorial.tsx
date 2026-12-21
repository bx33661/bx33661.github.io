import { useState } from "react";
import {
  FigureFrame,
  FocalStat,
  QuizCheck,
  ReadoutList,
  Segmented,
  Slider,
  SplitStage,
  type FigureFrameVariant,
} from "@kit";

export default function Example() {
  const [rare, setRare] = useState(8);
  const [variant, setVariant] = useState<FigureFrameVariant>("slim");
  return (
    <>
      <FigureFrame
        id="sample-editorial"
        variant={variant}
        number="FIG. 01"
        title="只猜多数类，准确率能有多高？"
        subtitle="100 个样本，每个方格代表一次预测。"
      >
        <SplitStage
          media={
            <div
              style={{
                display: "grid",
                alignItems: "center",
                gap: "1.4rem",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(12rem,100%),1fr))",
                padding: "clamp(1.1rem, 5cqw, 2.5rem)",
              }}
            >
              <svg
                width="100%"
                style={{ maxWidth: "16rem", justifySelf: "center" }}
                viewBox="0 0 200 200"
                role="img"
                aria-label={`共一百次预测，答对 ${100 - rare} 次，答错 ${rare} 次`}
              >
                {Array.from({ length: 100 }, (_, i) => {
                  const missed = i >= 100 - rare;
                  return (
                    <g key={i} transform={`translate(${(i % 10) * 20 + 2} ${Math.floor(i / 10) * 20 + 2})`}>
                      <rect
                        width="16"
                        height="16"
                        rx="2.5"
                        fill={missed ? "var(--ik-accent-2)" : "var(--ik-accent)"}
                        opacity={missed ? 0.13 : 0.87}
                      />
                      {missed && (
                        <path
                          d="M4 4l8 8M12 4l-8 8"
                          fill="none"
                          stroke="var(--ik-accent-2)"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
              <div style={{ display: "grid", gap: "1.15rem" }}>
                <FocalStat kicker="总体准确率" value={`${100 - rare}%`} />
                <ReadoutList
                  items={[
                    { id: "common", label: "多数类 · 对", value: 100 - rare, dotColor: "var(--ik-accent)" },
                    { id: "rare", label: "少数类 · 错", value: rare, dotColor: "var(--ik-accent-2)", tone: "warn" },
                    { id: "recall", label: "少数类召回率", value: "0%", tone: "default" },
                  ]}
                />
              </div>
            </div>
          }
          controls={
            <>
              <p className="ik-note">
                模型总是猜多数类。拖动滑块，改变 100 个样本中少数类的数量。注意看：准确率提高时，模型的判断变了吗？
              </p>
              <Slider
                label="少数类样本数"
                value={rare}
                defaultValue={8}
                min={1}
                max={49}
                step={1}
                format={(v) => v + " / 100"}
                onChange={setRare}
              />
              <Segmented<FigureFrameVariant>
                label="图版标题"
                value={variant}
                onChange={setVariant}
                options={[
                  { value: "default", label: "完整" },
                  { value: "slim", label: "单行" },
                  { value: "bare", label: "隐藏" },
                ]}
              />
            </>
          }
        />
      </FigureFrame>

      <QuizCheck
        badge="CHECK / 01"
        question="如果少数类只占 1%，模型能找出其中几个？"
        options={["0 个", "1 个"]}
        answerIndex={0}
        explanation="即使总体准确率达到 99%，模型也会把唯一的少数类样本判错，少数类召回率依然是 0%。"
      />
    </>
  );
}
