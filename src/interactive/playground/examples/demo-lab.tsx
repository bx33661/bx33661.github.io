import { useId, useMemo } from "react";
import {
  Experiment,
  FocalStat,
  Slider,
  SplitStage,
  SvgStage,
  Workspace,
  clamp,
  seededRandom,
  useExperiment,
  type ExperimentSpec,
} from "@kit";

type Inputs = { seed: number; count: number };
const spec: ExperimentSpec<Inputs> = {
  id: "kit-demo-lab",
  revision: 1,
  defaults: { seed: 42, count: 240 },
  normalize: (p) => ({
    seed: clamp(Math.round(p.seed), 1, 999),
    count: clamp(20 * Math.round(p.count / 20), 20, 1200),
  }),
};
function sample({ seed, count }: Inputs) {
  const random = seededRandom(seed);
  const dots = Array.from({ length: count }, () => {
    const x = 2 * random() - 1,
      y = 2 * random() - 1;
    return { x, y, inside: x ** 2 + y ** 2 <= 1 };
  });
  const hits = dots.filter((p) => p.inside).length;
  return { dots, hits, estimate: (4 * hits) / count };
}

export default function Example() {
  const ink = useId();
  const session = useExperiment(spec);
  const { current, patch } = session;
  const { hits, dots, estimate } = useMemo(() => sample(current), [current]);
  const size = Math.max(1.12, Math.min(3, 2.28 * Math.sqrt(240 / current.count)));
  return (
    <Workspace id="sample-demo-lab" title="随机投点 · 估算圆周率">
      <Experiment
        session={session}
        metrics={[
          { label: "种子", value: (p) => p.seed },
          { label: "样本量", value: (p) => p.count },
          { label: "π 估计", value: (p) => sample(p).estimate, format: (n) => Number(n).toFixed(4) },
        ]}
      >
        <SplitStage
          ratio="balanced"
          media={
            <SvgStage width={320} height={320} label={"随机投点，其中 " + hits + " 个落在圆内"}>
              <defs>
                <radialGradient id={ink}>
                  <stop stopColor="var(--ik-accent)" stopOpacity=".025" />
                  <stop offset="1" stopColor="var(--ik-accent)" stopOpacity=".14" />
                </radialGradient>
              </defs>
              <rect x="16" y="16" width="288" height="288" stroke="var(--ik-line-strong)" fill="var(--ik-paper)" />
              <path
                d="M16 16H304V304H16ZM16 160a144 144 0 1 0 288 0a144 144 0 1 0-288 0"
                fill="var(--ik-accent-2)"
                fillOpacity=".1"
                fillRule="evenodd"
              />
              <circle cx="160" cy="160" r="144" stroke="var(--ik-accent)" strokeWidth="1.05" fill={`url(#${ink})`} />
              <g stroke="var(--ik-ink)" strokeOpacity=".3" strokeWidth=".7">
                <path d="M16 160H304M160 16V304" strokeDasharray="2.2 3" />
                {Array.from({ length: 21 }, (_, i) => {
                  const pos = 16 + i * 14.4;
                  const tick = i % 5 ? 3 : 6;
                  return (
                    <path key={i} d={`M${pos} 16v${tick}M${pos} 304v-${tick}M16 ${pos}h${tick}M304 ${pos}h-${tick}`} />
                  );
                })}
              </g>
              {dots.map(({ x, y, inside }, i) => (
                <circle
                  key={i}
                  r={size}
                  cx={160 + x * 144}
                  cy={160 + y * 144}
                  fill={inside ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                  stroke="var(--ik-paper)"
                  strokeWidth=".46"
                  opacity=".9"
                />
              ))}
            </SvgStage>
          }
          controls={
            <>
              <FocalStat kicker="π ≈ 4 × 圆内占比" value={estimate.toFixed(4)} sub={hits + " / " + current.count} />
              <p className="ik-note">
                这次估计与 π 相差 <strong>{Math.abs(estimate - Math.PI).toFixed(4)}</strong>。固定为
                A，保持随机种子不变，增加投点数。误差每次都会缩小吗？
              </p>
              <Slider
                label="样本量"
                value={current.count}
                min={20}
                max={1200}
                step={20}
                onChange={(count) => patch({ count }, "count")}
              />
              <Slider
                label="随机种子"
                value={current.seed}
                min={1}
                max={999}
                onChange={(seed) => patch({ seed }, "seed")}
              />
              <button type="button" className="ik-btn" onClick={() => patch({ seed: (current.seed % 999) + 1 })}>
                换一组样本
              </button>
            </>
          }
        />
      </Experiment>
    </Workspace>
  );
}
