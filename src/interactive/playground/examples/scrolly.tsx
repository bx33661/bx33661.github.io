import { FigureFrame, MathLabel, ScrollyStage, SvgStage, useReducedMotion } from "@kit";

const layers = [
  { x: 58, y: [106, 206], name: "输入 x", values: [2, 1] },
  { x: 216, y: [74, 156, 238], name: "隐藏层 h", values: [3, 0, 1] },
  { x: 374, y: [156], name: "输出 y", values: [4] },
];
// Rows correspond to receiving nodes, in top-to-bottom order.
const weights = [
  [
    [1, 1],
    [-1, 1],
    [1, -1],
  ],
  [[1, -1, 1]],
];

function ForwardPass({ step }: { step: number }) {
  const reduced = useReducedMotion();
  const transition = reduced ? "none" : "opacity 240ms ease, fill 240ms ease, stroke 240ms ease";
  return (
    <SvgStage
      width={432}
      height={322}
      label={`前向传播，第 ${step + 1} 步，${layers[step].name}：${layers[step].values.join("、")}`}
    >
      <g fill="none" stroke="var(--ik-line)" strokeDasharray="3 5">
        {layers.map(({ x }) => (
          <path key={x} d={`M${x} 40V278`} />
        ))}
      </g>
      {weights.map((rows, i) => (
        <g key={i} fill="none" strokeWidth="2" style={{ transition }} opacity={step > i ? 1 : 0.25}>
          {rows.map((row, r) =>
            row.map((w, c) => {
              const from = layers[i],
                to = layers[i + 1];
              return (
                <path
                  key={r + "-" + c}
                  d={`M${from.x} ${from.y[c]} C${from.x + 86} ${from.y[c]} ${to.x - 86} ${to.y[r]} ${to.x} ${to.y[r]}`}
                  stroke={w > 0 ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                  strokeDasharray={w > 0 ? undefined : "6 4"}
                  opacity={from.values[c] === 0 && step > i ? 0.35 : 0.85}
                />
              );
            }),
          )}
        </g>
      ))}
      {layers.map(({ x, y, name, values }, i) => {
        const active = step === i;
        const ink = active ? "var(--ik-accent)" : step > i ? "var(--ik-ink)" : "var(--ik-ink-muted)";
        return (
          <g key={name}>
            <MathLabel x={x} y={23} color={ink} size={14}>
              {name}
            </MathLabel>
            {y.map((cy, j) => (
              <g key={cy} transform={`translate(${x} ${cy})`}>
                <g style={{ transition }} opacity={active ? 1 : 0} stroke="var(--ik-accent)" fill="none">
                  <circle r="35" strokeOpacity=".35" strokeDasharray="1 3" />
                  <circle r="32" strokeOpacity=".5" strokeWidth=".85" />
                </g>
                <circle
                  r={active ? 30 : 23}
                  fill={active ? "var(--ik-accent)" : "var(--ik-paper)"}
                  stroke={ink}
                  strokeWidth={active ? 1 : 1.4}
                  style={{ transition }}
                />
                <text
                  textAnchor="middle"
                  y="7"
                  fontFamily="var(--ik-font-mono)"
                  fontSize="21"
                  fontWeight="650"
                  fill={active ? "var(--ik-paper)" : ink}
                >
                  {step >= i ? values[j] : "?"}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      <path d="M90 300h35" stroke="var(--ik-accent)" strokeWidth="2" />
      <path d="M232 300h35" stroke="var(--ik-accent-2)" strokeWidth="2" strokeDasharray="6 4" />
      <MathLabel x={135} y={305} anchor="start" size={14}>
        权重 +1
      </MathLabel>
      <MathLabel x={277} y={305} anchor="start" size={14}>
        权重 −1
      </MathLabel>
    </SvgStage>
  );
}

export default function Example() {
  return (
    <FigureFrame id="sample-scrolly" title="两个数，怎样穿过三层网络？">
      <ScrollyStage
        steps={[
          {
            id: "step-0",
            title: "01 · 输入两个数",
            body: "从上到下读，x₁ = 2，x₂ = 1。实线传递原值，虚线把符号取反。这里所有偏置都是 0。",
          },
          {
            id: "step-1",
            title: "02 · 把负数截为零",
            body: "隐藏层分别算 2 + 1、−2 + 1、2 − 1。ReLU 只保留正值，其余归零，所以三个节点传出 3、0、1。",
          },
          {
            id: "step-2",
            title: "03 · 汇成一个输出",
            body: "最后一层只做加权求和：y = 3 − 0 + 1 = 4。中间的虚线虽然权重为 −1，这一次却没有改变输出。",
          },
        ]}
        renderVisual={(step) => <ForwardPass step={step} />}
      />
    </FigureFrame>
  );
}
