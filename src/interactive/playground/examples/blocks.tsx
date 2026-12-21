import { useState } from "react";
import { BarChart, FigureFrame, Slider, Sparkline, SplitStage, Toggle } from "@kit";

const tokens = ["白猫", "追", "黑猫", "它", "跑"];
const scores = [2, -0.6, 0.9, 0.1, 1.1];
const curve = Array.from({ length: 28 }, (_, i) => {
  const t = (i + 3) / 10;
  const weights = scores.map((v) => Math.exp(v / t));
  const total = weights.reduce((s, w) => s + w, 0);
  return weights.map((w) => w / total);
});
const color = (i: number) => (i === 1 ? "var(--ik-accent-2)" : "var(--ik-accent)");
const series = [0, 1].map((i) => ({
  id: "w" + i,
  label: tokens[i],
  values: curve.map((row) => row[i]),
  color: color(i),
  dashed: i === 1,
}));

export default function Example() {
  const [temp, setTemp] = useState(1);
  const [logScale, setLogScale] = useState(false);
  const index = Math.round(temp * 10) - 3;
  const items = tokens.map((label, i) => ({
    id: "w" + i,
    label,
    value: curve[index][i],
    color: color(i),
    highlight: i < 2,
  }));

  return (
    <FigureFrame id="sample-blocks" title="温度怎样改变 Softmax 分布？">
      <SplitStage
        ratio="balanced"
        media={
          <div style={{ padding: "1.2rem", display: "grid", gap: "1.2rem" }}>
            <BarChart
              items={items}
              min={0}
              max={1}
              height={190}
              format={(v) => (v < 0.001 ? "<0.1%" : (v * 100).toFixed(1) + "%")}
              label={`温度 ${temp.toFixed(1)} 下五个词的 Softmax 概率`}
            />
            <Slider
              label="Softmax 温度 T"
              value={temp}
              defaultValue={1}
              min={0.3}
              max={3}
              step={0.1}
              format={(v) => v.toFixed(1)}
              onChange={setTemp}
            />
          </div>
        }
        controls={
          <>
            <p className="ik-note">
              分数最高的是「白猫」，最低的是「追」。从左到右，温度由 0.3 升到 3.0。移动滑块，看两者的概率差距如何变化。
            </p>
            <Sparkline
              series={series}
              logScale={logScale}
              cursorIndex={index}
              label="两个词的概率随温度变化，圆点标出当前温度"
            />
            <Toggle label="对数纵轴" hint="放大小概率之间的相对差异" checked={logScale} onChange={setLogScale} />
          </>
        }
      />
    </FigureFrame>
  );
}
