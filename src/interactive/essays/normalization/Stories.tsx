import { useMemo, useState, type ReactNode } from "react";
import { Slider, ScrollyStage, Workspace } from "@kit";
import { modes, stats, batch, experiment, seq, moving, backward, avg, type Mode } from "./model";
import { chapters, fmt } from "./Essay";

const stories = [
  [
    ["给 6 找一把尺子", "四个点里，6 排第三。先看上排均值的位置，再顺着橙线读下排。它离平均值还不到半个标准差。"],
    [
      "只移动另外三个点",
      "把同伴整体向右推 8 格。橙色的 6 没动，均值却跑到它右边。把滑杆拉回去，找出橙线落在零点的时刻。",
    ],
  ],
  [
    ["三格相距 1", "对称地摆三个点。把间距从 1 缩到 0.1，看看下排最右边的点动了多少。"],
    ["把间距缩到千分之一", "小到这个量级，分母里原本不起眼的 ε 开始主导结果。把滑杆推到最左，观察三点重合后的输出。"],
  ],
  [
    ["同一通道，跨四张图", "把立方体沿空间轴摊开。每个小格里有六个位置，橙点是被追踪的 6。沿着着色的区域数一数。"],
    [
      "同一张图，跨四个通道",
      "参与统计的数量仍是 24，成员已换了。试试 IN 和 GN：前者只保留一个通道，后者在这里保留两个。",
    ],
  ],
  [
    [
      "先记住第一批",
      "每次都送进同样的四个数。训练输出一直是橙色虚线，蓝线是此时切到推理会得到的值。横轴为已更新的批数。",
    ],
    ["连看一百批", "均值已经很接近 5。把新批权重调到 1，为什么两条线还隔着一点距离？看方差的分母。"],
  ],
  [
    ["所有响应向右平移", "每个点先乘 γ 再加 β。拖动 β 穿过零点，观察右边还有几个位置能通过 ReLU。"],
    ["把刻度反过来", "只将 γ 取反。原本最小的输入现在排在最右。再让 γ 归零，看四个输出能否继续区分。"],
  ],
  [
    [
      "只奖励第一项",
      "令损失等于第一个标准化输出。输入条形的正负代表往哪个方向微调会让损失增加。其余三项也收到了梯度。",
    ],
    ["四项一起奖励", "把另外三项的上游梯度都提到 1。四根条一起缩到零。把它调回 0.5，再看每根条与第一幕的比例。"],
  ],
  [
    ["一个词，四个维度", "只给第一行的每一维加上相同的数。比较左右的颜色，为什么 LN 之后整行看起来纹丝不动？"],
    ["换一把保留原点的尺子", "RMSNorm 除以均方根，不减去均值。再平移第一行，观察输出首项在哪里变号。"],
  ],
];
type Props = { second: boolean };
const ink = "var(--ik-ink)",
  paper = "var(--ik-paper)",
  blue = "var(--ik-accent)",
  orange = "var(--ik-accent-2)";
function Chart({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 540 242"
      className="nm-chart"
      role="img"
      aria-label={label}
      textAnchor="middle"
      fontSize="18"
      fill={ink}
    >
      {children}
    </svg>
  );
}
function Stats({ data }: { data: [string, number | string][] }) {
  return (
    <div className="nm-stats">
      {data.map(([k, v]) => (
        <span key={k}>
          {k}
          <b>{typeof v === "number" ? fmt(v) : v}</b>
        </span>
      ))}
    </div>
  );
}
function Choices({ mode, set }: { mode: Mode; set: (m: Mode) => void }) {
  return (
    <div className="nm-choices">
      {modes.map((m) => (
        <button key={m} aria-pressed={mode === m} onClick={() => set(m)}>
          {m}
        </button>
      ))}
    </div>
  );
}
function Pairs({ xs, z, span, probe = 0 }: { xs: number[]; z: number[]; span: number; probe?: number }) {
  const center = avg(xs),
    x = (v: number) => 270 + (208 * (v - center)) / span,
    y = (v: number) => 270 + 117 * v;
  return (
    <Chart label="原始位置与标准化位置逐项对照">
      <path d="M36 54H504M36 185H504M270 35V207" stroke={ink} opacity=".38" fill="none" />
      <text x="270" y="24">
        μ = {fmt(center)}
      </text>
      <text x="62" y="24">
        5
      </text>
      <text x="478" y="24">
        7
      </text>
      <text x="153" y="230">
        −1
      </text>
      <text x="387" y="230">
        1
      </text>
      <text x="270" y="230">
        0
      </text>
      {xs.map((v, i) => (
        <g key={i} fill={i === probe ? orange : blue}>
          <path
            d={`M${x(v)} 54 C${x(v)} 118 ${y(z[i])} 118 ${y(z[i])} 185`}
            stroke={i === probe ? orange : blue}
            strokeWidth={i === probe ? 4 : 2}
            opacity={i === probe ? 1 : 0.45}
            fill="none"
          />
          <circle cx={x(v)} cy="54" r={i === probe ? 9 : 6} />
          <circle cx={y(z[i])} cy="185" r={i === probe ? 9 : 6} />
        </g>
      ))}
    </Chart>
  );
}
function Neighbors({ second }: Props) {
  const [d, set] = useState(second ? 8 : 0);
  const xs = batch(d),
    r = stats(xs);
  const x = (v: number) => 38 + 28 * v,
    y = (v: number) => 270 + 117 * v;
  return (
    <>
      <Chart label="6 不动，均值移动">
        <path d="M38 54H507M38 185H507" stroke={ink} opacity=".4" />
        <path d={`M${x(r.mu)} 42L270 199`} stroke={ink} strokeDasharray="4 5" />
        <text x={x(r.mu)} y="91" stroke={paper} strokeWidth="6" paintOrder="stroke">
          均值
        </text>
        {[0, 2, 4, 6, 8, 10, 12, 14, 16].map((v) => (
          <text x={x(v)} y="26" key={v}>
            {v}
          </text>
        ))}
        {[-2, -1, 0, 1, 2].map((v) => (
          <text x={y(v)} y="226" key={v}>
            {v}
          </text>
        ))}
        {[1, 2, 3, 0].map((i) => (
          <g key={i} fill={i ? blue : orange}>
            <path
              d={`M${x(xs[i])} 54C${x(xs[i])} 122 ${y(r.z[i])} 122 ${y(r.z[i])} 185`}
              fill="none"
              stroke={i ? blue : orange}
              opacity={i ? 0.45 : 1}
              strokeWidth={i ? 2 : 4}
            />
            <circle cx={x(xs[i])} cy="54" r={i ? 6 : 9} />
            <circle cx={y(r.z[i])} cy="185" r={i ? 6 : 9} />
          </g>
        ))}
      </Chart>
      <Stats
        data={[
          ["均值", r.mu],
          ["6 的输出", r.z[0]],
          ["方差", r.variance],
        ]}
      />
      <Slider label="同伴平移" layout="inline" min={0} max={8} step={0.01} value={d} format={fmt} onChange={set} />
    </>
  );
}
function Scale({ second }: Props) {
  const [i, set] = useState(second ? 1 : 4),
    d = [0, 0.001, 0.01, 0.1, 1][i];
  const xs = [6 - d, 6, 6 + d],
    { z, variance } = stats(xs);
  return (
    <>
      <Pairs xs={xs} z={z} span={1} probe={2} />
      <Stats
        data={[
          ["输入方差", variance ? variance.toExponential(1) : 0],
          ["右端输出", z[2]],
          ["输出方差", String(+avg(z.map((v) => v * v)).toFixed(5))],
        ]}
      />
      <Slider label="间距" layout="inline" min={0} max={4} step={1} value={i} onChange={set} format={() => fmt(d)} />
    </>
  );
}
function Slice({ second }: Props) {
  const [mode, set] = useState<Mode>(second ? "LN" : "BN");
  const { cells, values, z, mu } = experiment(mode);
  return (
    <>
      <Chart label="四张图，四个通道，每块六个位置">
        {seq(4).map((i) => (
          <g key={i}>
            <text x={122 + i * 114} y="25">
              图 {i + 1}
            </text>
            <text x="32" y={65 + 48 * i}>
              C{i + 1}
            </text>
          </g>
        ))}
        {cells.map(({ b, c, s, active }, i) => (
          <rect
            key={i}
            x={78 + b * 114 + (s % 3) * 30}
            y={41 + c * 48 + 18 * Math.floor(s / 3)}
            width="28"
            height="16"
            rx="2"
            fill={i ? blue : orange}
            opacity={active ? 1 : 0.1}
          />
        ))}
        <circle cx="92" cy="49" r="4" fill={paper} />
      </Chart>
      <Stats
        data={[
          ["同组个数", values.length],
          ["6 的输出", z[0]],
          ["均值", mu],
        ]}
      />
      <Choices mode={mode} set={set} />
    </>
  );
}
function Memory({ second }: Props) {
  const [step, set] = useState(second ? 100 : 1),
    [rate, change] = useState(0.1);
  const log = moving(100, rate),
    x = (i: number) => 45 + 4.6 * i,
    y = (v: number) => 205 - v * 29,
    ref = stats(batch()).z[0];
  return (
    <>
      <Chart label="训练输出和运行统计对应的推理输出">
        <path d="M45 20V205H505" fill="none" stroke={ink} opacity=".4" />
        {[0, 2, 4, 6].map((v) => (
          <text key={v} x="21" y={y(v) + 6}>
            {v}
          </text>
        ))}
        {[0, 25, 50, 75, 100].map((i) => (
          <text key={i} x={x(i)} y="232">
            {i}
          </text>
        ))}
        <path d={`M45 ${y(ref)}H505`} stroke={orange} strokeWidth="3" strokeDasharray="6 5" />
        <path
          d={"M" + log.map(({ out }, i) => [x(i), y(out)]).join("L")}
          stroke={blue}
          strokeWidth="3"
          opacity=".28"
          fill="none"
        />
        <path
          d={
            "M" +
            log
              .slice(0, step + 1)
              .map(({ out }, i) => [x(i), y(out)])
              .join("L")
          }
          stroke={blue}
          strokeWidth="3"
          fill="none"
        />
        <circle cx={x(step)} cy={y(log[step].out)} r="7" fill={blue} />
        <text x="375" y="61" fill={orange}>
          训练 {fmt(ref)}
        </text>
        <text x="375" y="94" fill={blue}>
          推理 {fmt(log[step].out)}
        </text>
      </Chart>
      <Stats
        data={[
          ["运行均值", log[step].mean],
          ["运行方差", log[step].v],
          ["推理输出", log[step].out],
        ]}
      />
      <Slider label="批数" layout="inline" min={0} max={100} step={1} value={step} onChange={set} />
      <Slider
        label="新批权重"
        layout="inline"
        min={0.01}
        max={1}
        step={0.01}
        value={rate}
        onChange={change}
        format={fmt}
      />
    </>
  );
}
function Affine({ second }: Props) {
  const [g, set] = useState(second ? -1 : 1),
    [b, change] = useState(0);
  const { z } = stats(batch()),
    out = z.map((v) => g * v + b);
  const x = (v: number) => 270 + 47 * v;
  return (
    <>
      <Chart label="缩放、平移，再经过 ReLU">
        <path d="M270 12V218" stroke={ink} opacity=".45" />
        <rect x="270" y="12" width="235" height="198" fill={blue} opacity=".06" />
        {[-4, -2, 0, 2, 4].map((v) => (
          <text key={v} x={x(v)} y="235">
            {v}
          </text>
        ))}
        {out.map((v, i) => (
          <g key={i} transform={`translate(0 ${40 + i * 47})`}>
            <path d="M35 0H505" stroke={ink} opacity=".16" />
            <path d={`M${x(z[i])} 0H${x(v)}`} stroke={i ? blue : orange} strokeWidth="3" />
            <circle cx={x(z[i])} r="9" fill={paper} stroke={i ? blue : orange} strokeWidth="2" />
            <circle cx={x(v)} r="6" fill={i ? blue : orange} />
            <text x={x(v)} y="-13" fill={i ? blue : orange}>
              {fmt(v)}
            </text>
          </g>
        ))}
      </Chart>
      <Stats
        data={[
          ["均值", avg(out)],
          ["6 的输出", out[0]],
          ["大于零", out.filter((v) => v > 0).length + " / 4"],
        ]}
      />
      <Slider label="缩放 γ" layout="inline" min={-2} max={2} step={0.1} value={g} onChange={set} format={fmt} />
      <Slider label="平移 β" layout="inline" min={-2} max={2} step={0.1} value={b} onChange={change} format={fmt} />
    </>
  );
}
function Grad({ second }: Props) {
  const [a, set] = useState(+second),
    xs = batch(),
    dx = backward(xs, [1, a, a, a]);
  return (
    <>
      <Chart label="四个输入对损失的梯度">
        <path d="M25 132H515" stroke={ink} opacity=".4" />
        {dx.map((v, i) => (
          <g key={i} transform={`translate(${79 + i * 127} 0)`}>
            <rect
              x="-27"
              y={132 - 300 * Math.max(v, 0)}
              width="54"
              height={300 * Math.abs(v)}
              fill={i ? blue : orange}
            />
            <text y={v >= 0 ? 117 - v * 300 : 155 - v * 300}>{fmt(v)}</text>
            <text y="234">x = {xs[i]}</text>
          </g>
        ))}
      </Chart>
      <Stats
        data={[
          ["首项上游", 1],
          ["首项梯度", dx[0]],
          ["梯度和", dx.reduce((s, v) => s + v, 0)],
        ]}
      />
      <Slider label="其余上游" layout="inline" min={0} max={1} step={0.05} value={a} onChange={set} format={fmt} />
    </>
  );
}
function Tokens({ second }: Props) {
  const [d, set] = useState(0);
  const rows = [[1, 2, 3, 4].map((v) => v + d), [4, 1, 2, 1], [-2, 1, 2, 3]];
  const out = rows.map((row) => stats(row, undefined, second).z);
  return (
    <>
      <Chart label="三个词的向量，每行单独归一化">
        <text x="117" y="31">
          输入
        </text>
        <text x="421" y="31">
          {second ? "RMSNorm" : "LayerNorm"}
        </text>
        {[rows, out].map((a, j) =>
          a.map((row, i) => (
            <g key={i + 3 * j}>
              {row.map((v, k) => (
                <g key={k} transform={`translate(${10 + 54 * k + 306 * j} ${48 + i * 61})`}>
                  <rect
                    width="51"
                    height="53"
                    rx="3"
                    fill={v < 0 ? orange : blue}
                    opacity={0.05 + 0.67 * Math.min(1, Math.abs(v) / (j ? 2 : 8))}
                  />
                  <text x="26" y="33" fontSize="16">
                    {+v.toFixed(1)}
                  </text>
                </g>
              ))}
              {!j && (
                <text x="269" y={81 + i * 61}>
                  {["白猫", "追", "它"][i]}
                </text>
              )}
            </g>
          )),
        )}
      </Chart>
      <Stats
        data={[
          ["首行均值", avg(rows[0])],
          ["输出首项", out[0][0]],
          ["输出均值", avg(out[0])],
        ]}
      />
      <Slider label="首行平移" layout="inline" min={-4} max={4} step={0.5} value={d} onChange={set} format={fmt} />
    </>
  );
}
const panels = [Neighbors, Scale, Slice, Memory, Affine, Grad, Tokens];
export function Story({ id }: { id: number }) {
  const Panel = panels[id - 1];
  return (
    <div className="nm-scene not-prose" id={"norm-" + id} data-figure={id % 2 ? "right" : "left"}>
      <ScrollyStage
        className="nm-story vx-scrolly-act"
        pace="story"
        steps={stories[id - 1].map(([title, body], i) => ({
          title,
          body: (
            <>
              <span>{body}</span>
              <small>
                {i ? "B" : "A"}　/　{chapters[id - 1].label}
              </small>
            </>
          ),
        }))}
        renderVisual={(step, select) => (
          <>
            <header>
              <b>
                FIG. 0{id + 1}　/　{chapters[id - 1].label}
              </b>
              <div>
                {stories[id - 1].map(([title], i) => (
                  <button key={title} aria-label={title} aria-pressed={step === i} onClick={() => select(i)}>
                    {i ? "B" : "A"}
                  </button>
                ))}
              </div>
            </header>
            <div className="nm-panel" data-scene={step} key={step}>
              <Panel second={step === 1} />
            </div>
          </>
        )}
      />
    </div>
  );
}

export function Lab() {
  const [mode, pick] = useState<Mode>("LN"),
    [n, count] = useState(4),
    [d, move] = useState(8),
    [groups, group] = useState(2);
  const curve = useMemo(() => {
    const reference = mode === "BN" ? experiment("BN").z[0] : experiment(mode, 0, n, groups).z[0];
    return seq(81).map((i) => {
      const live = experiment("BN", i / 10, n);
      return [live.z[0], reference];
    });
  }, [n, mode, groups]);
  const [live, other] = curve[Math.round(10 * d)];
  const x = (s: number) => 58 + 56 * s,
    y = (z: number) => 105 - 67 * z;
  return (
    <div id="norm-8" className="nm-scene not-prose">
      <Workspace id="norm-lab" title="只换同伴，谁会改变？" className="nm-work">
        <div className="nm-panel">
          <Chart label="同伴平移时，训练 BN 和对照组的输出曲线">
            {[-1.5, -1, -0.5, 0, 0.5, 1].map((v) => (
              <g key={v}>
                <text x="27" y={y(v) + 5} fontSize="15">
                  {v}
                </text>
                <path d={`M58 ${y(v)}H506`} opacity={v ? 0.12 : 0.42} stroke={ink} />
              </g>
            ))}
            {[0, 2, 4, 6, 8].map((v) => (
              <text key={v} x={x(v)} y="232">
                {v}
              </text>
            ))}
            <text x="163" y="23" fill={blue}>
              实线 · 训练 BN
            </text>
            <text x="393" y="23" fill={orange}>
              虚线 · {mode === "BN" ? "冻结 BN" : mode}
            </text>
            <path d={`M${x(d)} 32V211`} stroke={ink} opacity=".48" />
            {[0, 1].map((k) => (
              <g key={k}>
                <path
                  d={"M" + curve.map((vs, j) => [x(j / 10), y(vs[k])]).join("L")}
                  stroke={k ? orange : blue}
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray={k ? "7 5" : undefined}
                />
                <circle
                  cx={x(d)}
                  cy={y(k ? other : live)}
                  r={k ? 5 : 8}
                  fill={k ? orange : blue}
                  stroke={paper}
                  strokeWidth="1.5"
                />
              </g>
            ))}
          </Chart>
          <Stats
            data={[
              ["训练 BN", live],
              [mode === "BN" ? "冻结 BN" : mode, other],
              ["两者之差", live - other],
            ]}
          />
          <Slider label="同伴平移" layout="inline" min={0} max={8} step={0.1} value={d} onChange={move} format={fmt} />
          <Slider label="批大小 N" layout="inline" min={1} max={4} step={1} value={n} onChange={count} />
          {mode === "GN" && (
            <Slider
              label="组数 G"
              layout="inline"
              min={0}
              max={2}
              step={1}
              value={Math.log2(groups)}
              onChange={(i) => group(2 ** i)}
              format={(i) => String(2 ** i)}
            />
          )}
          <div className="nm-choices">
            {modes.map((m) => (
              <button key={m} aria-pressed={m === mode} onClick={() => pick(m)}>
                {m === "BN" ? "冻结 BN" : m}
              </button>
            ))}
            <button
              onClick={() => {
                move(8);
                count(4);
                group(2);
                pick("LN");
              }}
            >
              复位
            </button>
          </div>
        </div>
      </Workspace>
    </div>
  );
}
