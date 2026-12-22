import { useMemo, useState, type ReactNode, type PointerEvent } from "react";
import { ScrollyStage, Slider, Workspace } from "@kit";
import { Raster, chapters } from "./Essay";
import {
  mountain,
  mono,
  N,
  range,
  field,
  train,
  convolve,
  light,
  kernels,
  pigment,
  clip,
  run,
  size,
  orientation,
} from "./model";

const stories = [
  [
    ["在太阳上取一个点", "拖动取样列。白框里的颜色会拆成红、绿、蓝三根柱。试着停在第 69 列：红色分量比蓝色多了 199。"],
    ["下移到湖面", "取样行从 24 换到 71。沿同一行扫过倒影和湖水，三根柱子此消彼长。哪种颜色能单独代表太阳？"],
  ],
  [
    ["窗口先放在左边", "把描边的九个数字和右边的核逐格相乘。中间一列都乘零，两列的亮度相同，正负两边恰好抵消。"],
    ["向右挪一格", "橙框跨过明暗分界，右边三格突然有了贡献。继续拖到最右边，那里更亮，读数却回到了零。"],
  ],
  [
    [
      "让水面平静下来",
      "点「平滑」，看太阳边缘和湖上的细纹。核里的数全是正数，邻居一起决定中间的灰度。再点「锐化」对照。",
    ],
    ["只留水面的变化", "横边核比较上下两侧。切到「竖边」，太阳的侧面亮了，许多横波却消失了。下方给出原始响应的范围。"],
  ],
  [
    ["七格里能放几次？", "没有补零时，窗口左上角只能放在列 0 到 4。把步幅从 1 改成 2，看右边留下多少个采样点。"],
    ["在四周添一圈零", "虚线以内才是原图。现在第一个窗口也能以左上角像素为中心。拉大步幅，看看哪几列中心会被跳过。"],
  ],
  [
    ["一盏灯照亮一格", "把亮点从第 0 列移到第 1 列。左图变了，最大池化的结果却没变。切到「平均」看看强度还剩几成。"],
    ["越过一道接缝", "亮点到了第 2 列。再向左挪一格，观察右边亮块的位置。同样是移动一格，结果取决于从哪里出发。"],
  ],
  [
    [
      "三个切片组成一个核",
      "左边依次是 R、G、B。三个权重都是 1 时，右图按三个分量的和显示。拖动红色权重，比较太阳和雪顶。",
    ],
    ["从红色里减去蓝色", "现在权重是 1、0、−1。橙色代表正值，青色代表负值。雪顶接近中性，橙红的太阳却很突出。"],
  ],
  [
    ["每层只多看一圈", "拖动层数，框出中央单元可能用到的原图区域。图是从原图中心裁出的 32 × 32 块。第三层仍是卷积。"],
    ["把第三层换成池化", "看第三层的框先缩小，再看第五层。池化把相邻位置的间距拉大了，后续每层一次能多覆盖四格。"],
  ],
  [
    [
      "两个位置，借用同一个数",
      "两条细线表示两处窗口的误差贡献。拖动权重，橙点沿损失曲线滑动。点「更新一步」，两个位置同时改变。",
    ],
    ["步子迈得太大", "只把学习率调到 0.5。蓝点越过谷底，落到了更高的地方。比较前后损失，再把学习率拉回 0.2。"],
  ],
  [
    [
      "缩小图，增加通道",
      "从 LeNet-5 切到 AlexNet。图只摘出代表性片段，标记每一步输出的通道数。留意第一个核覆盖的范围。",
    ],
    [
      "连用小核，再加一条路",
      "从 VGG 切到 ResNet。注意上方绕过两个卷积的弧线，右端做相加而非拼接。这里选的是不改尺寸的基本块。",
    ],
  ],
];
type Props = { second: boolean };
const blue = "var(--ik-accent)",
  orange = "var(--ik-accent-2)",
  ink = "var(--ik-ink)",
  paper = "var(--ik-paper)";
const f = (x: number) => String(+x.toFixed(3)).replace("-", "−");
function Chart({ label, children, drag }: { label: string; children: ReactNode; drag?: (x: number) => void }) {
  function move(e: PointerEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    if (!drag) return;
    if (e.type === "pointerdown") svg.setPointerCapture(e.pointerId);
    if (!svg.hasPointerCapture(e.pointerId)) return;
    const m = svg.getScreenCTM();
    if (m) drag((e.clientX - m.e) / m.a);
  }
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 540 240"
      className="cn-chart"
      fill={ink}
      fontSize="19"
      textAnchor="middle"
      data-drag={!!drag}
      onPointerDown={move}
      onPointerMove={move}
    >
      {children}
    </svg>
  );
}
function Stats({ data }: { data: [string, string | number][] }) {
  return (
    <div className="cn-stats">
      {data.map(([k, v]) => (
        <span key={k}>
          {k}
          <b>{typeof v === "number" ? f(v) : v}</b>
        </span>
      ))}
    </div>
  );
}
function Choice({ items, i, on }: { items: string[]; i: number; on: (n: number) => void }) {
  return (
    <div className="cn-choices">
      {items.map((t, j) => (
        <button key={t} aria-pressed={i === j} onClick={() => on(j)}>
          {t}
        </button>
      ))}
    </div>
  );
}
function Grid({
  x,
  y,
  values,
  n,
  cell,
  accent = blue,
}: {
  x: number;
  y: number;
  values: number[];
  n: number;
  cell: number;
  accent?: string;
}) {
  const max = Math.max(1, ...values.map(Math.abs));
  return (
    <g transform={`translate(${x} ${y})`}>
      {values.map((v, i) => (
        <g key={i} transform={`translate(${(i % n) * cell} ${Math.floor(i / n) * cell})`}>
          <rect
            width={cell - 2}
            height={cell - 2}
            fill={v < 0 ? orange : accent}
            opacity={0.08 + (0.84 * Math.abs(v)) / max}
          />
          <text x={cell / 2 - 1} y={cell / 2 + 6} fill={Math.abs(v) / max > 0.7 ? paper : ink}>
            {f(v)}
          </text>
        </g>
      ))}
    </g>
  );
}
function Pixels({ second }: Props) {
  const [x, set] = useState(69),
    y = second ? 71 : 24,
    p = mountain[N * y + x];
  return (
    <>
      <Chart label="雪山像素与 RGB 分量" drag={(u) => set(Math.floor(clip((u - 16) / 216, 0.999) * N))}>
        <Raster data={mountain} x={16} y={12} w={216} />
        <path d={`M16 ${13 + y * 2.25}h216`} stroke="white" strokeDasharray="4 3" />
        <rect x={12 + x * 2.25} y={8 + y * 2.25} width="10" height="10" fill="none" stroke="white" strokeWidth="3" />
        <rect x="277" y="12" width="240" height="48" fill={`rgb(${p.join(",")})`} />
        {p.map((v, i) => (
          <g key={i} transform={`translate(313 ${90 + 50 * i})`}>
            <text x="-24" y="6">
              {"RGB"[i]}
            </text>
            <rect y="-10" width="204" height="20" fill={blue} opacity=".09" />
            <rect y="-10" width={v * 0.8} height="20" fill={["#ef5934", "#1fa078", "#488ae0"][i]} />
          </g>
        ))}
      </Chart>
      <Stats data={p.map((v, i) => ["RGB"[i], v])} />
      <Slider label={"行 " + y + " · 列"} layout="inline" min={0} max={95} step={1} value={x} onChange={set} />
    </>
  );
}
const stepImage = range(35).map((i) => (i % 7 < 3 ? 1 : 4));
function Window({ second }: Props) {
  const [x, set] = useState(second ? 1 : 0);
  const row = range(3).map((i) => stepImage[x + i]),
    v = 3 * (row[2] - row[0]);
  return (
    <>
      <Chart label="横拖橙框，比较左右两列" drag={(u) => set(Math.round(clip((u - 67) / 38, 4)))}>
        <Grid x={10} y={25} n={7} values={stepImage} cell={38} />
        <rect x={9 + 38 * x} y="62" width="114" height="114" stroke="#ff8327" fill="none" strokeWidth="5" />
        <text x="312" y="130" fontSize="34">
          ×
        </text>
        <Grid x={359} y={36} n={3} cell={56} values={[-1, 0, 1, -1, 0, 1, -1, 0, 1]} />
      </Chart>
      <Stats
        data={[
          ["左列贡献", -3 * row[0]],
          ["右列贡献", 3 * row[2]],
          ["输出", v],
        ]}
      />
      <Slider label="窗口起列" layout="inline" min={0} max={4} step={1} value={x} onChange={set} />
    </>
  );
}
function Filters({ second }: Props) {
  const [i, set] = useState(second ? 0 : 2);
  const values = useMemo(() => convolve(light, kernels[i], 1, 1), [i]);
  return (
    <>
      <Chart label="灰度输入和滤波输出">
        <Raster data={light.map(mono)} x={12} y={10} w={220} />
        <text x={270} y={127} fontSize="32">
          →
        </text>
        <Raster data={values.map((v) => (i < 2 ? pigment(v, !!i) : mono(v)))} x={308} y={10} w={220} />
      </Chart>
      <Stats
        data={[
          ["权重和", kernels[i].reduce((a, b) => a + b)],
          ["最小值", Math.min(...values).toFixed(1)],
          ["最大值", Math.max(...values).toFixed(1)],
        ]}
      />
      <Choice items={["横边", "竖边", "平滑", "锐化"]} i={i} on={set} />
    </>
  );
}
function Stride({ second }: Props) {
  const [s, set] = useState(1),
    p = +second,
    n = 7 + 2 * p,
    m = size(7, 3, s, p),
    u = 216 / n;
  return (
    <>
      <Chart label="带补零的采样格点与输出尺寸">
        {range(n * n).map((i) => {
          const x = i % n,
            y = Math.floor(i / n);
          return (
            <rect
              key={i}
              x={20 + x * u}
              y={12 + y * u}
              width={u - 2}
              height={u - 2}
              fill={blue}
              opacity={Math.min(x, y, n - 1 - x, n - 1 - y) < p ? 0.06 : 0.26}
            />
          );
        })}
        <rect
          x={20 + p * u}
          y={12 + p * u}
          width={u * 7}
          height={u * 7}
          fill="none"
          stroke={blue}
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <rect
          x={20}
          y={12}
          width={3 * u}
          height={3 * u}
          fill={orange}
          fillOpacity=".13"
          stroke={orange}
          strokeWidth="3"
        />
        {range(m * m).map((i) => {
          const x = i % m,
            y = Math.floor(i / m);
          return (
            <g key={i}>
              <circle cx={20 + u * (1.5 + s * x)} cy={12 + u * (1.5 + s * y)} r="5" fill={orange} />
              <rect x={408 + (x - m / 2) * 30} y={120 + (y - m / 2) * 30} width="27" height="27" fill={blue} />
            </g>
          );
        })}
        <text x="270" y="128" fontSize="30">
          →
        </text>
      </Chart>
      <Stats
        data={[
          ["补零", p],
          ["每行窗口", m],
          ["输出", m + " × " + m],
        ]}
      />
      <Slider label="步幅" layout="inline" min={1} max={4} step={1} value={s} onChange={set} />
    </>
  );
}
function Pooling({ second }: Props) {
  const [x, set] = useState(second ? 2 : 0),
    [mode, change] = useState(0);
  const out = 8 / (mode ? 4 : 1);
  return (
    <>
      <Chart label="移动单个亮点观察两种池化" drag={(u) => set(Math.floor(clip((u - 12) / 54, 3)))}>
        <Grid x={12} y={12} values={range(16).map((i) => (i === 4 + x ? 8 : 0))} n={4} cell={54} />
        <path d="M119 11v216M11 119h216" stroke={orange} strokeWidth="4" />
        <text x="270" y="128" fontSize="32">
          →
        </text>
        <Grid x={334} y={36} n={2} cell={84} values={range(4).map((i) => (i === Math.floor(x / 2) ? out : 0))} />
      </Chart>
      <Stats
        data={[
          ["亮点列", x],
          ["输出列", Math.floor(x / 2)],
          ["强度", out],
        ]}
      />
      <div className="cn-line">
        <Slider layout="inline" label="列" min={0} max={3} step={1} value={x} onChange={set} />
        <Choice items={["最大", "平均"]} i={mode} on={change} />
      </div>
    </>
  );
}
function Channels({ second }: Props) {
  const [r, set] = useState(1),
    w = [r, second ? 0 : 1, second ? -1 : 1];
  const color = mountain.map((p) => p.reduce((s, v, i) => s + w[i] * v, 0));
  return (
    <>
      <Chart label="三个通道经一乘一卷积融合">
        {w.map((_, i) => (
          <g key={i} transform={`translate(${9 + 74 * i} 61) skewY(-12)`}>
            <Raster data={mountain.map((p) => p.map((t, j) => (j === i ? t : 0)) as typeof p)} w={139} />
            <text x="30" y="165">
              {"RGB"[i]}
            </text>
          </g>
        ))}
        <text x="313" y="128" fontSize="26">
          →
        </text>
        <Raster data={color.map((v) => (second ? pigment(v, v >= 0) : mono(v / 3)))} x={345} y={27} w={186} />
      </Chart>
      <Stats data={w.map((v, i) => ["RGB"[i] + " 权重", v])} />
      <Slider layout="inline" label="红色权重" min={0} max={2} step={0.1} value={r} onChange={set} format={f} />
    </>
  );
}
const crop = mountain.filter(
  (_, i) => i % 96 >= 27 && i % 96 < 59 && Math.floor(i / 96) >= 12 && Math.floor(i / 96) < 44,
);
function Field({ second }: Props) {
  const [layers, set] = useState(5),
    list = field(layers, second),
    { r, jump } = list[layers - 1];
  return (
    <>
      <Chart label="从最深处向前追踪感受野">
        <Raster data={crop} x={10} y={8} w={224} />
        <rect
          x={10 + 7 * Math.floor((32 - r) / 2)}
          y={8 + 7 * Math.floor((32 - r) / 2)}
          width={7 * r}
          height={7 * r}
          stroke="white"
          strokeWidth="3"
          fill="#ffbf3755"
        />
        {list.map(({ r, poolHere }, i) => (
          <g key={i} transform={`translate(${273 + i * 32} 120) skewY(-24)`}>
            <rect x="-10" y={-r * 4} width="24" height={r * 8} fill={poolHere ? orange : blue} opacity=".86" />
            <text y={r * 4 + 23}>{r}</text>
          </g>
        ))}
      </Chart>
      <Stats
        data={[
          ["层数", layers],
          ["间距", jump],
          ["覆盖", r + " × " + r],
        ]}
      />
      <Slider layout="inline" label="层数" min={1} max={8} step={1} value={layers} onChange={set} />
    </>
  );
}
function Learn({ second }: Props) {
  const [w, set] = useState(0),
    [eta, rate] = useState(second ? 0.5 : 0.2);
  const { a, b, loss, grad, next, after } = train(w, eta);
  const pos = (x: number) => [374 + 58 * (x - 1), 209 - 33 * (x - 1) ** 2];
  return (
    <>
      <Chart label="共享权重的梯度与更新前后损失">
        <path d="M68 71L116 151L171 71" stroke={blue} strokeWidth="2" fill="none" />
        <text x="68" y="56" fill={blue}>
          2 × {f(a)}
        </text>
        <text x="175" y="56" fill={blue}>
          1 × {f(b)}
        </text>
        <circle cx="116" cy="151" r="30" fill={blue} />
        <text x="116" y="158" fill={paper}>
          Σ
        </text>
        <text x="116" y="212">
          梯度 {f(grad)}
        </text>
        <path d="M240 210H520M316 22V220" stroke={ink} opacity=".35" />
        <path
          d={
            "M" +
            range(101)
              .map((i) => pos(-1.25 + i * 0.045))
              .join("L")
          }
          stroke={ink}
          strokeWidth="3"
          fill="none"
        />
        <path d={`M${pos(w)} L${pos(next)}`} stroke={orange} strokeWidth="2" strokeDasharray="5 5" />
        {[w, next].map((x, i) => (
          <circle
            key={i}
            cx={pos(x)[0]}
            cy={pos(x)[1]}
            r={i ? 6 : 10}
            fill={i ? blue : orange}
            stroke={paper}
            strokeWidth="2"
          />
        ))}
        <text x="374" y="235">
          w = 1
        </text>
        <text x="377" y="27">
          L(w)
        </text>
      </Chart>
      <Stats
        data={[
          ["更新前", loss],
          ["更新后", after],
          ["新权重", next],
        ]}
      />
      <div className="cn-line">
        <Slider layout="inline" label="权重" min={-0.5} max={2.5} step={0.01} value={w} onChange={set} format={f} />
        <button className="cn-toggle" disabled={next < -0.5 || next > 2.5 || w === 1} onClick={() => set(next)}>
          更新一步
        </button>
      </div>
      <Slider layout="inline" label="学习率" min={0.05} max={0.5} step={0.05} value={eta} onChange={rate} format={f} />
    </>
  );
}
const examples = [
  ["LeNet-5", "1998", "交替采样", ["5×5", "下采样", "5×5", "下采样"], [6, 6, 16, 16]],
  ["AlexNet", "2012", "大步幅", ["11×11", "最大池", "5×5", "最大池"], [96, 96, 256, 256]],
  ["VGG-16", "2014", "叠小核", ["3×3", "3×3", "最大池", "3×3"], [64, 64, 64, 128]],
  ["ResNet-18", "2015", "残差相加", ["输入", "3×3", "3×3", "相加"], [64, 64, 64, 64]],
] as const;
function Architecture({ second }: Props) {
  const [i, set] = useState(second ? 2 : 0);
  const [name, year, design, ops, counts] = examples[i];
  return (
    <>
      <Chart label={name + " 的四步节选"}>
        <path d="M65 120H478" stroke={blue} strokeWidth="3" />
        {i === 3 && (
          <path d="M65 119V48Q65 20 93 20H447Q475 20 475 48V119" fill="none" stroke={orange} strokeWidth="4" />
        )}
        {ops.map((t, j) => {
          const h = 110 / 2 ** ops.slice(0, j + 1).filter((op) => op.includes("采") || op.includes("池")).length;
          return (
            <g key={j} transform={`translate(${65 + j * 136} 120)`}>
              {range(1 + Math.ceil(Math.log2(counts[j] / 6))).map((n) => (
                <path
                  key={n}
                  d={`M${-45 + n * 8} ${-h / 2 + 9}l45 -18v${h}l-45 18Z`}
                  fill={t.includes("×") ? blue : orange}
                  stroke={paper}
                  strokeWidth="1.25"
                />
              ))}
              <text y="86">{t}</text>
              <text y="111" fill={blue}>
                C = {counts[j]}
              </text>
            </g>
          );
        })}
      </Chart>
      <Stats
        data={[
          ["网络", name],
          ["论文年份", year],
          ["设计", design],
        ]}
      />
      <Choice items={examples.map((a) => a[0])} i={i} on={set} />
    </>
  );
}
const panels = [Pixels, Window, Filters, Stride, Pooling, Channels, Field, Learn, Architecture];
export function Story({ id }: { id: number }) {
  const Panel = panels[id - 1];
  return (
    <div className="cn-scene not-prose" id={"cnn-" + id} data-figure={id % 2 ? "right" : "left"}>
      <ScrollyStage
        className="cn-story vx-scrolly-act"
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
                FIG. {String(id + 1).padStart(2, "0")}　/　{chapters[id - 1].label}
              </b>
              <div>
                {stories[id - 1].map(([title], i) => (
                  <button key={title} aria-label={title} aria-pressed={step === i} onClick={() => select(i)}>
                    {i ? "B" : "A"}
                  </button>
                ))}
              </div>
            </header>
            <div className="cn-panel" data-scene={step} key={step}>
              <Panel second={step === 1} />
            </div>
          </>
        )}
      />
    </div>
  );
}
export function Lab() {
  const [sample, choose] = useState(0),
    [method, change] = useState(0),
    [mode, pool] = useState(0),
    [stride, set] = useState(1),
    [flip, invert] = useState(false);
  const result = useMemo(() => run(sample, method, mode, stride, flip), [sample, method, mode, stride, flip]);
  const { input, paths, share } = result;
  const m = Math.sqrt(paths[0].feature.length),
    p = Math.sqrt(paths[0].pooled.length);
  return (
    <div id="cnn-10" className="cn-scene not-prose">
      <Workspace id="cnn-lab" title="山脊，还是横线？" className="cn-work">
        <div className="cn-panel">
          <Chart label="输入、横竖特征、池化与方向占比">
            <Raster data={input} x={4} y={51} w={143} />
            <path
              d="M147 121L194 64M147 121L194 179M291 64H331M291 179H331"
              fill="none"
              stroke={blue}
              strokeWidth="2"
            />
            {paths.map(({ feature, pooled, score }, i) => (
              <g key={i}>
                <Raster data={feature.map((v) => pigment(v, !!i))} x={194} y={13 + 115 * i} w={100} />
                <Raster data={pooled.map((v) => pigment(v, !!i))} x={336} y={27 + 115 * i} w={72} />
                <text x="475" y={53 + 115 * i} fill={i ? orange : blue}>
                  {i ? "竖" : "横"} {score.toFixed(1)}
                </text>
                <rect x="427" y={69 + 115 * i} width={100} height={11} fill={ink} opacity=".1" />
                <rect
                  x="427"
                  y={69 + 115 * i}
                  width={share === null ? 0 : 100 * (i ? 1 - share : share)}
                  height={11}
                  fill={i ? orange : blue}
                />
              </g>
            ))}
          </Chart>
          <Stats
            data={[
              ["卷积", m + " × " + m],
              ["汇总前", p + " × " + p],
              ["横边占比", share === null ? "无响应" : (100 * share).toFixed(1) + "%"],
            ]}
          />
          <div className="cn-setup">
            <Choice items={["雪山", "横纹", "竖纹", "棋盘"]} i={sample} on={choose} />
            <Choice items={["Sobel", "Prewitt"]} i={method} on={change} />
            <Choice items={["最大", "平均", "不池化"]} i={mode} on={pool} />
            <Choice items={["步幅 1", "步幅 2"]} i={stride - 1} on={(i) => set(i + 1)} />
          </div>
          <div className="cn-choices">
            <button aria-pressed={flip} onClick={() => invert(!flip)}>
              倒转 180°
            </button>
            <button
              onClick={() => {
                choose(0);
                change(0);
                pool(0);
                set(1);
                invert(false);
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

export function Classifier() {
  const [mode, choose] = useState(0),
    [step, set] = useState(60);
  const history = useMemo(() => orientation(!!mode), [mode]);
  const { up, down, loss } = history[step];
  const x = (t: number) => 133 + (274 * t) / 60;
  const y = (p: number) => 206 - p * 172;
  return (
    <div className="cn-scene cn-train not-prose">
      <div className="cn-panel">
        <Choice items={["全图平均", "上下作差"]} i={mode} on={choose} />
        <Chart label="两张图被判为正放的概率" drag={(u) => set(Math.round(clip((u - 133) / 274) * 60))}>
          <Raster data={mountain} x={5} y={66} w={106} />
          <g transform="rotate(180 482 119)">
            <Raster data={mountain} x={429} y={66} w={106} />
          </g>
          {mode === 1 && <path d="M5 119h106M429 119h106" stroke="white" strokeWidth="3" strokeDasharray="6 3" />}
          <text x="58" y="53" fill={blue}>
            正放图
          </text>
          <text x="482" y="53" fill={orange}>
            倒放图
          </text>
          <text x="270" y="21">
            P(正放)
          </text>
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <path key={v} d={`M133 ${y(v)}h274`} stroke={ink} opacity=".18" />
          ))}
          <path d={`M${x(step)} 34v172`} stroke={ink} opacity=".58" />
          {(["up", "down"] as const).map((key, j) => (
            <g key={key} stroke={j ? orange : blue}>
              <path
                d={
                  "M" +
                  history
                    .slice(0, step + 1)
                    .map((v, t) => [x(t), y(v[key])])
                    .join("L")
                }
                fill="none"
                strokeWidth="4"
                strokeDasharray={j ? "7 5" : undefined}
              />
              <circle
                cx={x(step)}
                cy={y(history[step][key])}
                r={j ? 5 : 8}
                fill={j ? orange : blue}
                stroke={paper}
                strokeWidth="2"
              />
            </g>
          ))}
          <text x="133" y="232">
            0
          </text>
          <text x="407" y="232">
            60
          </text>
        </Chart>
        <Stats
          data={[
            ["正放图 · 正放", (100 * up).toFixed(1) + "%"],
            ["倒放图 · 正放", (100 * down).toFixed(1) + "%"],
            ["交叉熵", loss],
          ]}
        />
        <Slider layout="inline" label="训练步数" min={0} max={60} step={1} value={step} onChange={set} />
      </div>
    </div>
  );
}
