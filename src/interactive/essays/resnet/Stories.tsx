import { useRef, useMemo, useState, type ReactNode, type PointerEvent } from "react";
import { ScrollyStage, Slider, Workspace, useAnimationLoop } from "@kit";

import { axes, projection, trace, train, validation } from "./model";
import { chapters, fmt, scrub } from "./Essay";

const stories = [
  [
    [
      "只加深，不加捷径",
      "先看橙线。同一种接法从 18 层加到 34 层，验证错误率上升了 0.60 个百分点。点一下「34 层」，固定深度，看两种接法之间的距离。",
    ],
    [
      "同样多的参数",
      "蓝线是带捷径的网络。固定在 34 层，两个端点相差 3.51 个百分点。回到 18 层，差距只剩 0.06。这里比较的是两组实测结果，线段只连接端点。",
    ],
  ],
  [
    [
      "试着什么都不改",
      "竖虚线是参数 a。输入取 1，希望输出还是 1。把虚线拖到 0，蓝线已经到谷底，橙线离最低点还差整整一个单位。",
    ],
    [
      "如果只要保留八成",
      "目标改成 0.8。蓝色谷底移到 −0.2，橙色谷底移到 0.8。拖动虚线验证两边的最低损失。两条抛物线有一样的开口。",
    ],
  ],
  [
    [
      "一份梯度，两条回路",
      "从右往左读。下游给出 2，加号把同一个 2 传给两边。上路原样返回，下路乘以 a。向左拖动，看看抵消从哪里开始。",
    ],
    [
      "把总梯度调成零",
      "现在 a = −1。下路带回 −2，正好抵消上路的 2。再向左拖一点，让负贡献更大。总梯度改变方向，捷径却一直亮着。",
    ],
  ],
  [
    [
      "八次乘法之后",
      "从左向右读回传次数，第一对圆点都从 1 出发。橙色折线每一步都换向。蓝线始终在零线上方，但也没有保住原来的高度。",
    ],
    [
      "每步多传一成",
      "把系数换成 0.1，蓝线持续上扬。向右拖到 16 个块，检查最后一个蓝点；再把系数调成 0，比较两条路径何时变平。",
    ],
  ],
  [
    [
      "同一个圆，两种命运",
      "虚线是长度为 1 的所有方向。每过一块，水平分量乘 1.12，竖直分量乘 0.88。把块数从 1 拉到 8，圆会变成怎样的椭圆？",
    ],
    [
      "把方向转九十度",
      "八块以后，橙点落在短轴。拖动角度滑杆，把它送回长轴。两个初始梯度长度相同，回传后却相差将近七倍。",
    ],
  ],
  [
    [
      "空间减半还不够",
      "沿宽和高每隔一个位置取一次值，56 变成 28。先保留 64 个通道。目标有 128 个通道，这两叠特征还不能相加。",
    ],
    [
      "用投影补齐通道",
      "换成 128 个卷积核，每个核读入 64 个数，输出一个数。两叠形状终于吻合。继续拉高输出通道，看看权重数和乘加量如何改变。",
    ],
  ],
  [
    [
      "加完再截断",
      "把分支固定为零。横轴是输入，纵轴是整个块的输出。把输入拖到 −3，橙线停在零上。这个位置的输入梯度也为零。",
    ],
    [
      "让加号成为出口",
      "把激活移进分支，捷径保持直连。蓝线在负半轴也能传值。来回越过原点，对照同一个负输入，会发现改变的是整个块的函数。",
    ],
  ],
];

const blue = "var(--ik-accent)",
  red = "var(--ik-accent-2)",
  ink = "var(--ik-ink)";
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const show = (n: number) => (n === 0 ? "0" : Math.abs(n) < 0.0001 ? n.toExponential(2) : String(Number(n.toFixed(4))));
const line = (pts: number[][]) => pts.map((p) => p.join(",")).join(" ");
function Dot({ x, y, c = blue }: { x: number; y: number; c?: string }) {
  return <circle cx={x} cy={y} r="7" stroke="var(--ik-paper)" strokeWidth="3" fill={c} />;
}
function Chart({ label, children, drag }: { label: string; children: ReactNode; drag?: (t: number) => void }) {
  function slide(e: PointerEvent<SVGSVGElement>) {
    if (drag) scrub(e, (t) => drag(Math.max(0, Math.min(1, (600 * t - 60) / 480))));
  }
  return (
    <svg
      viewBox="0 0 600 300"
      role="img"
      aria-label={label}
      className="rn-chart"
      data-drag={!!drag}
      onPointerDown={slide}
      onPointerMove={slide}
    >
      <g fontFamily="var(--ik-font-mono)" fontSize="18" fontWeight="550" textAnchor="middle" fill={ink}>
        {children}
      </g>
    </svg>
  );
}
function Grid({ labels }: { labels: string[] }) {
  return (
    <>
      {labels.map((label, i) => {
        const y = 246 - (210 * i) / (labels.length - 1);
        return (
          <g key={label}>
            <path d={`M60 ${y}H540`} stroke="currentColor" opacity={label === "0" ? 0.42 : 0.14} />
            <text fontSize="16" x="50" y={y + 5} textAnchor="end">
              {label}
            </text>
          </g>
        );
      })}
    </>
  );
}
function Readings({ data }: { data: [string, string][] }) {
  return (
    <div className="rn-stats">
      {data.map(([k, v]) => (
        <span key={k}>
          {k}
          <b>{v}</b>
        </span>
      ))}
    </div>
  );
}
function Paper({ second }: { second: boolean }) {
  const [deep, setDeep] = useState(second);
  const row = validation[Number(deep)];
  const y = (v: number) => 246 - (v - 24) * 42;
  return (
    <>
      <Chart label="18 层与 34 层的验证错误率" drag={(t) => setDeep(t > 0.5)}>
        <Grid labels={["24%", "25%", "26%", "27%", "28%", "29%"]} />
        <path d={`M${deep ? 455 : 145} 30V253`} stroke={ink} strokeDasharray="4 5" />
        {(["plain", "skip"] as const).map((key, i) => {
          const c = i ? blue : red;
          return (
            <g key={key} fill={c}>
              <path d={`M145 ${y(validation[0][key])}L455 ${y(validation[1][key])}`} stroke={c} strokeWidth="4" />
              {validation.map((d, j) => (
                <g key={d.depth}>
                  <Dot x={145 + 310 * j} y={y(d[key])} c={c} />
                  <text x={145 + 310 * j} y={y(d[key]) + (i ? 30 : -15)}>
                    {d[key]}%
                  </text>
                </g>
              ))}
              <text x="300" y={i ? 188 : 48}>
                {i ? "ResNet" : "普通网络"}
              </text>
            </g>
          );
        })}
        <text x="145" y="284">
          18 层
        </text>
        <text x="455" y="284">
          34 层
        </text>
      </Chart>
      <Readings
        data={[
          ["残差网络", row.skip + "%"],
          ["普通网络", row.plain + "%"],
          ["相差 / 百分点", (row.plain - row.skip).toFixed(2)],
        ]}
      />
      <div className="rn-choices">
        {validation.map((d, i) => (
          <button key={i} aria-pressed={i === Number(deep)} onClick={() => setDeep(!!i)}>
            {d.depth} 层
          </button>
        ))}
      </div>
    </>
  );
}

function Fit({ second }: { second: boolean }) {
  const [a, set] = useState(0),
    target = second ? 0.8 : 1;
  const loss = (w: number, s: number) => (w + s - target) ** 2 / 2;
  const y = (l: number) => 246 - 105 * l;
  return (
    <>
      <Chart label="同一目标下的两条损失抛物线" drag={(t) => set(Math.round(40 * t - 20) / 20)}>
        <Grid labels={["0", "0.5", "1", "1.5", "2"]} />
        {[0, 1].map((s) => (
          <g key={s}>
            <polyline
              points={line(seq(101).map((i) => [60 + 4.8 * i, y(loss(i / 50 - 1, s))]))}
              stroke={s ? blue : red}
              fill="none"
              strokeWidth="4"
            />
            <Dot x={300 + 240 * a} y={y(loss(a, s))} c={s ? blue : red} />
          </g>
        ))}
        <path d={`M${300 + 240 * a} 27V253`} stroke={ink} strokeWidth="1.5" strokeDasharray="5 5" />
        {[-1, -0.5, 0, 0.5, 1].map((t) => (
          <text key={t} x={300 + 240 * t} y="277">
            {fmt(t)}
          </text>
        ))}
        <text x="410" y="29">
          目标 = {target}
        </text>
      </Chart>
      <Readings
        data={[
          ["残差损失", show(loss(a, 1))],
          ["普通损失", show(loss(a, 0))],
          ["最优 a · 残差", fmt(target - 1)],
        ]}
      />
      <Slider label="系数 a" min={-1} max={1} step={0.05} layout="inline" format={fmt} value={a} onChange={set} />
    </>
  );
}

function Reverse({ second }: { second: boolean }) {
  const [a, set] = useState(second ? -1 : -0.2);
  const result = 2 + 2 * a;
  return (
    <>
      <Chart label="分支贡献与直接梯度汇合" drag={(t) => set(Math.round(t * 40 - 30) / 20)}>
        {[-1, 1].map((sign) => {
          const top = sign < 0;
          const d = `M504 141C415 141 451 ${141 + sign * 88} 361 ${141 + sign * 88}H239C149 ${141 + sign * 88} 185 141 96 141`;
          const c = top ? blue : red;
          return (
            <g key={sign} fill={c}>
              <path
                d={d}
                fill="none"
                stroke={c}
                strokeWidth={top ? 10 : 2 + Math.abs(a) * 8}
                strokeLinecap="round"
                opacity={top ? 1 : 0.85}
              />
              <path d={`M257 ${141 + sign * 88}l22 -13v26Z`} />
              <text x="300" y={top ? 29 : 270}>
                {top ? "捷径  × 1" : "分支  × " + fmt(a)}
              </text>
              <text x="142" y={top ? 62 : 234}>
                {top ? "+2" : fmt(2 * a)}
              </text>
            </g>
          );
        })}
        <g fontSize="24">
          <text x="545" y="149">
            ← 2
          </text>
          <text x="295" y="149">
            2 + ({fmt(2 * a)}) = {fmt(result)}
          </text>
        </g>
        <circle cx="96" cy="141" r="22" fill={ink} />
        <text x="96" y="149" fill="var(--ik-paper)" fontSize="26">
          +
        </text>
        <path d="M68 141H18l14-9M18 141l14 9" fill="none" stroke={ink} strokeWidth="3" />
      </Chart>
      <Readings
        data={[
          ["直接贡献", "2"],
          ["分支贡献", fmt(2 * a)],
          ["输入梯度", fmt(result)],
        ]}
      />
      <Slider
        label="局部导数 a"
        layout="inline"
        min={-1.5}
        max={0.5}
        step={0.05}
        value={a}
        format={fmt}
        onChange={set}
      />
    </>
  );
}

function Chain({ second }: { second: boolean }) {
  const [n, setN] = useState(8),
    [a, setA] = useState(second ? 0.1 : -0.2);
  const curves = [trace(a, n, true), trace(a, n, false)];
  const peak = Math.max(...curves.flat().map(Math.abs));
  const x = (i: number) => 60 + (480 * i) / n;
  return (
    <>
      <Chart label="梯度随回传块数的变化，零线下方为负" drag={(t) => setN(1 + Math.round(15 * t))}>
        <Grid labels={[fmt(-peak), "0", fmt(peak)]} />
        {curves.map((s, k) => {
          const pts = s.map((v, i) => [x(i), 141 - (105 * v) / peak]);
          const c = k ? red : blue;
          return (
            <g key={k}>
              <polyline points={line(pts)} stroke={c} strokeWidth="3.5" fill="none" />
              {pts.map(([cx, cy], i) => (
                <Dot key={i} x={cx} y={cy} c={c} />
              ))}
            </g>
          );
        })}
        {seq(n + 1).map((i) => (
          <text key={i} fontSize="16" x={x(i)} y="278">
            {i}
          </text>
        ))}
      </Chart>
      <Readings
        data={[
          ["接通捷径", show(curves[0][n])],
          ["断开捷径", show(curves[1][n])],
          ["回传次数", String(n)],
        ]}
      />
      <Slider label="块数" layout="inline" min={1} max={16} value={n} onChange={setN} />
      <Slider label="系数 a" layout="inline" min={-1} max={0.1} step={0.05} value={a} onChange={setA} format={fmt} />
    </>
  );
}

function Directions({ second }: { second: boolean }) {
  const [n, setN] = useState(second ? 8 : 1),
    [angle, set] = useState(second ? 90 : 0);
  const { x, y, u, v, length } = axes(n, angle);
  return (
    <>
      <Chart label="圆沿两条轴被拉伸和压缩" drag={(t) => set(Math.round(t * 180))}>
        <g transform="translate(300 150)">
          <path d="M-251 0H251M0 -133V133" stroke={ink} opacity=".4" />
          <circle r="95" fill="none" stroke={ink} strokeWidth="1.5" strokeDasharray="4 5" />
          {seq(n).map((i) => (
            <ellipse
              key={i}
              rx={95 * 1.12 ** (i + 1)}
              ry={95 * 0.88 ** (i + 1)}
              stroke={blue}
              fill={blue}
              fillOpacity=".045"
              opacity={i === n - 1 ? 1 : 0.36}
              strokeWidth={i === n - 1 ? 3 : 1}
            />
          ))}
          <path d={`M0 0L${95 * x} ${-95 * y}`} stroke={red} strokeWidth="4" />
          <Dot x={95 * x} y={-95 * y} c={red} />
          <text x="220" y="30">
            1.12ⁿ
          </text>
          <text x="48" y="-118">
            0.88ⁿ
          </text>
        </g>
      </Chart>
      <Readings
        data={[
          ["长半轴", show(u)],
          ["短半轴", show(v)],
          ["梯度长度", show(length)],
        ]}
      />
      <Slider label="块数" min={1} max={8} layout="inline" value={n} onChange={setN} />
      <Slider label="角度" min={0} max={180} unit="°" layout="inline" value={angle} onChange={set} />
    </>
  );
}

function Shape({ second }: { second: boolean }) {
  const [channels, set] = useState(second ? 128 : 64);
  const { weights, macs } = projection(channels);
  return (
    <>
      <Chart label="投影捷径与分支的通道和空间尺寸" drag={(t) => set(32 + Math.round(5 * t) * 32)}>
        {[
          [110, 64, 56],
          [329, channels, 28],
          [512, 128, 28],
        ].map(([x, c, size], i) => {
          const w = size === 56 ? 112 : 76;
          return (
            <g key={i} transform={`translate(${x} 145)`}>
              {seq(c / 8).map((j) => (
                <g key={j} transform={`translate(${(j - c / 16) * 4} ${(j - c / 16) * 1.7}) skewY(-23)`}>
                  <rect
                    x={-w / 2}
                    y={-w / 2}
                    width={w}
                    height={w}
                    fill={i === 2 ? red : blue}
                    stroke="var(--ik-paper)"
                    strokeWidth="1"
                    fillOpacity=".88"
                  />
                  {seq(7).map((k) => (
                    <path
                      key={k}
                      d={`M${-w / 2 + ((k + 1) * w) / 8} ${-w / 2}v${w}M${-w / 2} ${-w / 2 + ((k + 1) * w) / 8}h${w}`}
                      stroke="#e0ffff"
                      opacity=".4"
                    />
                  ))}
                </g>
              ))}
              <text y="-112">{["输入", "投影", "分支"][i]}</text>
              <text y="120">
                {size}² × {c}
              </text>
            </g>
          );
        })}
        <text x="216" y="151" fontSize="25">
          →
        </text>
        <text x="423" y="151" fontSize="30">
          {channels === 128 ? "+" : "≠"}
        </text>
      </Chart>
      <Readings
        data={[
          ["投影权重", String(weights)],
          ["乘加 / M", (macs / 1e6).toFixed(2)],
          ["逐元素相加", channels === 128 ? "可相加" : "不匹配"],
        ]}
      />
      <Slider label="输出通道" min={32} max={192} step={32} layout="inline" value={channels} onChange={set} />
    </>
  );
}

function Gate({ second }: { second: boolean }) {
  const [x, set] = useState(-3);
  return (
    <>
      <Chart label="分支为零时，加法后 ReLU 与预激活的输出" drag={(t) => set(Math.round(t * 80 - 40) / 10)}>
        <path d="M60 150H540M300 16V280" stroke={ink} opacity=".5" />
        <path d="M60 270L540 30" stroke={blue} strokeWidth={second ? 6 : 2} opacity={second ? 1 : 0.35} />
        <path
          d="M60 150H300L540 30"
          fill="none"
          stroke={red}
          strokeDasharray={second ? "6 5" : undefined}
          strokeWidth={second ? 2 : 6}
        />
        <path d={`M${300 + 60 * x} 25V275`} stroke={ink} strokeDasharray="5 4" />
        <Dot x={300 + 60 * x} y={150 - 30 * (second ? x : Math.max(0, x))} c={second ? blue : red} />
        <text x="150" y="54">
          {second ? "y = x" : "y = ReLU(x)"}
        </text>
        <text x="490" y="179">
          输入 x
        </text>
      </Chart>
      <Readings
        data={[
          ["预激活输出", fmt(x)],
          ["后激活输出", fmt(Math.max(0, x))],
          ["当前导数", second ? "1" : x === 0 ? "不可导" : x < 0 ? "0" : "1"],
        ]}
      />
      <Slider label="输入 x" layout="inline" min={-4} max={4} step={0.1} value={x} onChange={set} format={fmt} />
    </>
  );
}

const panels = [Paper, Fit, Reverse, Chain, Directions, Shape, Gate];

export function Story({ id }: { id: number }) {
  const Panel = panels[id - 1];
  return (
    <div className="rn-scene not-prose" id={"rn-" + id} data-figure={id % 2 ? "right" : "left"}>
      <ScrollyStage
        className="rn-story vx-scrolly-act"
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
            <div className="rn-panel" data-scene={step} key={step}>
              <Panel second={step === 1} />
            </div>
          </>
        )}
      />
    </div>
  );
}

export function Lab() {
  const [n, setN] = useState(8),
    [matched, match] = useState(false),
    [step, seek] = useState(0),
    [playing, play] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const runs = useMemo(() => [true, false].map((skip) => train(n, skip, matched, 0.04)), [n, matched]);
  const y = (v: number) => 246 - (210 * (Math.max(-12, Math.log10(v)) + 12)) / 13;
  function jump(i: number) {
    play(false);
    seek(i);
  }
  useAnimationLoop(
    (dt) => {
      elapsed.current += dt;
      if (elapsed.current < 0.085) return;
      elapsed.current = 0;
      if (step >= 79) jump(80);
      else seek(step + 1);
    },
    { rootRef: ref, playing },
  );
  return (
    <div className="rn-scene not-prose" id="rn-8" ref={ref}>
      <Workspace title="控制变量 · 拟合 y = 0.8x" id="rn-lab" className="rn-work">
        <div className="rn-panel">
          <div className="rn-choices">
            {["相同权重", "相同映射"].map((title, i) => (
              <button
                key={i}
                aria-pressed={matched === !!i}
                onClick={() => {
                  match(!!i);
                  jump(0);
                }}
              >
                {title}
              </button>
            ))}
          </div>
          <Chart label="损失曲线，纵轴按十倍刻度，横轴为训练步数" drag={(t) => jump(Math.round(t * 80))}>
            {[-12, -9, -6, -3, 0].map((k) => (
              <g key={k}>
                <path d={`M60 ${y(10 ** k)}H540`} stroke={ink} opacity=".17" />
                <text x="30" y={y(10 ** k) + 5} fontSize="15">
                  1e{k}
                </text>
              </g>
            ))}
            {seq(5).map((i) => (
              <text key={i} x={60 + i * 120} y="278">
                {i * 20}
              </text>
            ))}
            <text x="300" y="22">
              损失 L　/　更新次数
            </text>
            {runs.map((s, i) => {
              const c = i ? red : blue;
              return (
                <g key={i}>
                  <polyline
                    fill="none"
                    stroke={c}
                    strokeOpacity=".23"
                    strokeWidth="3"
                    points={line(s.map((v, j) => [60 + 6 * j, y(v.loss)]))}
                  />
                  <polyline
                    fill="none"
                    stroke={c}
                    strokeWidth="4"
                    strokeDasharray={i ? "8 5" : undefined}
                    points={line(s.slice(0, step + 1).map((v, j) => [60 + 6 * j, y(v.loss)]))}
                  />
                  <Dot x={60 + step * 6} y={y(s[step].loss)} c={c} />
                </g>
              );
            })}
          </Chart>
          <Readings
            data={[
              ["残差损失", show(runs[0][step].loss)],
              ["普通损失", show(runs[1][step].loss)],
              ["更新次数", String(step)],
            ]}
          />
          <Slider
            label="网络深度"
            min={1}
            max={16}
            value={n}
            layout="inline"
            onChange={(v) => {
              setN(v);
              jump(0);
            }}
          />
          <Slider label="训练回放" min={0} max={80} value={step} layout="inline" onChange={jump} />
          <div className="rn-choices">
            <button onClick={() => jump(0)}>复位</button>
            <button onClick={() => jump(Math.min(step + 1, 80))} disabled={step === 80}>
              下一步
            </button>
            <button
              className="rn-toggle"
              onClick={() => {
                if (step === 80) seek(0);
                play(!playing);
              }}
            >
              {playing ? "暂停" : step === 80 ? "重播" : "播放"}
            </button>
          </div>
        </div>
      </Workspace>
    </div>
  );
}
