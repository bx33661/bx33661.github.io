import { useMemo, useState } from "react";
import { FigureFrame, FlowRibbons, FocalStat, Segmented, Slider, SplitStage, useSpring } from "@kit";

export default function Example() {
  const [ribbonTarget, setRibbonTarget] = useState(1);
  const [ribbonTemp, setRibbonTemp] = useState(1.0);
  const smoothRibbonTemp = useSpring(ribbonTemp, { stiffness: 180, damping: 24, precision: 0.01 });

  const ribbonSources = ["语义", "句法", "代码", "数学"] as const;
  const ribbonTargets = ["主干", "推理", "工具", "输出"] as const;
  const ribbonLogits: ReadonlyArray<ReadonlyArray<number>> = [
    [1.6, 0.5, 0.2, 0.7],
    [0.8, 1.8, 0.4, 1.5],
    [0.3, 0.9, 2.0, 0.6],
    [1.2, 1.1, 0.7, 1.4],
  ];

  const ribbonFlows = useMemo(() => {
    const tSafe = Math.max(0.25, smoothRibbonTemp);
    const out: Array<{ from: number; to: number; weight: number }> = [];
    for (let to = 0; to < ribbonTargets.length; to += 1) {
      const exps = ribbonSources.map((_, from) => Math.exp(ribbonLogits[to][from] / tSafe));
      const sum = exps.reduce((a, b) => a + b, 0) || 1;
      for (let from = 0; from < ribbonSources.length; from += 1) {
        out.push({ from, to, weight: exps[from] / sum });
      }
    }
    return out;
  }, [smoothRibbonTemp]);

  const activeIncoming = useMemo(() => {
    const arr = ribbonSources.map(() => 0);
    for (const f of ribbonFlows) {
      if (f.to === ribbonTarget) arr[f.from] = f.weight;
    }
    return arr;
  }, [ribbonFlows, ribbonTarget]);

  return (
    <FigureFrame id="sample-ribbons" variant="slim" title="四路特征如何汇成一个输出？">
      <SplitStage
        ratio="wide"
        media={
          <FlowRibbons
            sources={ribbonSources.map((s, i) => ({
              id: `src-${i}`,
              label: s,
              badge: `${(activeIncoming[i] * 100).toFixed(1)}%`,
            }))}
            targets={ribbonTargets.map((t, i) => ({ id: `tgt-${i}`, label: t }))}
            flows={ribbonFlows}
            activeTarget={ribbonTarget}
            onSelectTarget={setRibbonTarget}
            label="四路特征向四个路由目标的加权流线编织图，点击底部目标可切换聚焦"
          />
        }
        controls={
          <>
            <FocalStat
              kicker={`TARGET 0${ribbonTarget + 1} · ${ribbonTargets[ribbonTarget]}`}
              value={`${(Math.max(...activeIncoming) * 100).toFixed(1)}%`}
              sub={`来自 ${ribbonSources[activeIncoming.indexOf(Math.max(...activeIncoming))]} · T = ${ribbonTemp.toFixed(2)}`}
            />
            <p className="ik-note">
              选一个目标，沿高亮的线往回看。降低温度 T，哪一路会变宽？顶部的百分比表示各来源占这个目标的份额。
            </p>
            <Segmented<string>
              label="聚焦目标节点"
              size="sm"
              value={String(ribbonTarget)}
              onChange={(v) => setRibbonTarget(Number(v))}
              options={ribbonTargets.map((t, i) => ({ value: String(i), label: t }))}
            />
            <Slider
              layout="inline"
              label="路由温度 T"
              value={ribbonTemp}
              defaultValue={1.0}
              min={0.35}
              max={2.4}
              step={0.05}
              format={(v) => v.toFixed(2)}
              onChange={setRibbonTemp}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
