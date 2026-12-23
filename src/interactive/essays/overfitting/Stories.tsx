import { useMemo, useState, type ReactNode } from "react";
import { ScrollyStage, Slider, Workspace } from "@kit";
import {
  fit,
  seq,
  steps,
  buoy,
  ce,
  coastline,
  transects,
  decompose,
  chance,
  holdout,
  metrics,
  type Run,
  type Point,
} from "./model";
import { field } from "./atlas";
import { baseline, chapters, ink, blue, orange, pct, fmt, draw, actual } from "./Essay";
const stories = [
  [
    [
      "一条船，两份记录",
      "左图用原始记录训练。虚线是真岸线，白圈是 A。右图只改正 A 的标签。让两个模型都停在第 23 步，暂时还看不出一座岛。",
    ],
    ["时间放到第 400 步", "左图白圈里有了陆地，右图同一位置仍是海水。把滑杆往回拖，看看哪一刻两份海图开始各执一词。"],
  ],
  [
    ["刚好猜错", "假设脚下是海水。把陆地概率从 51% 调到 60%，按分类对错算，惩罚没有改变。看看红线上那一点。"],
    ["错得非常肯定", "陆地概率升到 99%。还是错一个位置，损失已经超过 4。往回拖到 49%，观察判决和损失是否一起跳变。"],
  ],
  [
    ["沿着两条线下坡", "从左端慢慢往右。蓝色训练线和橙色验证线开始都下降，竖虚线标出验证损失最低的位置。"],
    ["让蓝线继续下降", "注意橙线从哪里开始回头。退到第 132 步，此时训练已全对；再前进，模型还在改变。"],
  ],
  [
    ["只用宽波峰", "把局部响应调到零。左图是模型，右图是真实海岸。主岛位置大致对了，但一些岬角被抹平了。"],
    ["打开细节", "给每个训练点加上一个窄波峰。把局部强度来回调整，读下方两种损失，看模型在哪些地方多画了陆地。"],
  ],
  [
    [
      "十二艘船各画一张图",
      "沿 y = 0 从西往东切开十二张海图。每条细线来自一次重新采样，粗线是平均预测。先看橙线穿过的 −0.3 处。",
    ],
    [
      "继续训练同一批模型",
      "每份训练集保持不变，只把步数拉到 400。再把探针移到 0；对比两个位置，误差的变化方向一样吗？",
    ],
  ],
  [
    ["让输出权重自由长大", "横轴是训练步数。上方曲线是输出权重的长度，下方是浮标 A 的陆地概率。横虚线对应半数门槛。"],
    ["给大权重加价", "让每次更新都带一点收缩。对照浅色的无惩罚轨迹，看 A 最终有没有被划入陆地。再把惩罚推到最大。"],
  ],
  [
    ["一张随机答卷", "每题独立抛硬币，十题中至少答对八题，有多难？每个方格代表一张独立答卷。"],
    [
      "只报道最高分",
      "同样的十道题，换成五十张独立随机答卷。只要有一张达到八分就算成功。哪怕每张都在瞎猜，出现高分也不稀奇。",
    ],
  ],
];
const paper = "var(--ik-paper)";
type Props = { second: boolean };
function Chart({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg
      className="of-chart"
      viewBox="0 0 540 244"
      role="img"
      aria-label={label}
      fontSize="17"
      textAnchor="middle"
      fill={ink}
    >
      {children}
    </svg>
  );
}
function Stats({ data }: { data: [string, number | string][] }) {
  return (
    <div className="of-stats">
      {data.map(([k, v]) => (
        <span key={k}>
          {k}
          <b>{typeof v === "number" ? fmt(v) : v}</b>
        </span>
      ))}
    </div>
  );
}
const xy = ({ x, y }: Point) => [128 + x * 126, 97 + y * 126];
const reference = draw(actual, 0.5, xy);
function MapView({ run, t, truth = false }: { run: Run; t: number; truth?: boolean }) {
  const sample = useMemo(() => field(run, 48), [run]);
  const surface = truth ? actual : sample(t);
  const [x, y] = xy(buoy);
  return (
    <g fillRule="evenodd">
      <rect x="2" y="2.5" width="252" height="189" fill="#103664" />
      {(truth ? [0.5] : [0.025, 0.12, 0.32, 0.5, 0.73, 0.94]).map((v, j) => (
        <path
          key={v}
          d={draw(surface, v, xy)}
          fill={truth ? "#ffc771" : ["#125681", "#108aa5", "#5aced0", "#ffdf92", "#ee9136", "#c34920"][j]}
          stroke="white"
          strokeOpacity=".48"
          strokeWidth=".65"
        />
      ))}
      <path d={reference} stroke="#fff" strokeWidth="1.6" strokeDasharray="4 4" fill="none" />
      <circle cx={x} cy={y} r="9" fill="none" stroke="white" strokeWidth="2" />
      <circle cx={x} cy={y} r="3" fill="white" />
    </g>
  );
}
function Compare({ run, t, truth = false }: { run: Run; t: number; truth?: boolean }) {
  return (
    <Chart label={truth ? "预测与真实海岸对照" : "改正单个标签前后"}>
      <g transform="translate(4 6)">
        <MapView run={run} t={t} />
        <text x="128" y="227">
          {truth ? "模型预测" : "原始记录"}
        </text>
      </g>
      <g transform="translate(280 6)">
        <MapView run={corrected} t={t} truth={truth} />
        <text x="128" y="227">
          {truth ? "真实海岸" : "只改 A"}
        </text>
      </g>
    </Chart>
  );
}
const corrected = fit({ fix: true });
function Label({ second }: Props) {
  const [t, set] = useState(second ? steps : baseline.best);
  return (
    <>
      <Compare run={baseline} t={t} />
      <Stats
        data={[
          ["原始 P(陆)", pct(baseline.frames[t].prob)],
          ["改正 P(陆)", pct(corrected.frames[t].prob)],
          ["原始错题", String(baseline.frames[t].train.wrong)],
        ]}
      />
      <Slider label="训练步数" layout="inline" min={0} max={steps} step={1} value={t} onChange={set} />
    </>
  );
}
function Loss({ second }: Props) {
  const [v, set] = useState(second ? 99 : 51),
    p = v / 100;
  const x = (q: number) => 44 + 460 * q,
    y = (q: number) => 206 + 39 * Math.log1p(-q);
  return (
    <>
      <Chart label="真实为海水的交叉熵">
        <path d="M44 15V206H504M274 15V206" stroke={ink} opacity=".35" fill="none" />
        {[0, 1, 2, 3, 4].map((n) => (
          <text key={n} x="21" y={211 - 39 * n}>
            {n}
          </text>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((n) => (
          <text key={n} x={x(n)} y="234">
            {100 * n}%
          </text>
        ))}
        <path
          d={
            "M" +
            seq(100)
              .map((j) => [x(j / 100), +y(j / 100).toFixed(3)])
              .join("L")
          }
          stroke={orange}
          strokeWidth="4"
          fill="none"
        />
        <path d="M44 206H274V167H504" stroke={blue} strokeDasharray="6 4" strokeWidth="3" fill="none" />
        <text x="148" y="57" fill={orange}>
          实线 · 交叉熵
        </text>
        <text x="148" y="88" fill={blue}>
          虚线 · 错误计数
        </text>
        <path d={`M${x(p)} 14V206`} stroke={ink} opacity=".5" />
        <circle cx={x(p)} cy={+y(p).toFixed(3)} r="7" fill={orange} />
        <circle cx={x(p)} cy={p >= 0.5 ? 167 : 206} r="5" fill={blue} />
      </Chart>
      <Stats
        data={[
          ["分类", v >= 50 ? "陆地" : "海水"],
          ["交叉熵", ce(Math.log(p / (1 - p)), false)],
          ["错误计数", v >= 50 ? "1" : "0"],
        ]}
      />
      <Slider
        layout="inline"
        label="陆地概率"
        min={1}
        max={99}
        step={1}
        value={v}
        onChange={set}
        format={(n) => n + "%"}
      />
    </>
  );
}
const time = (i: number) => 44 + i * 1.15;
function curve(ys: number[], x: (i: number) => number = time) {
  return "M" + ys.map((v, i) => [+x(i).toFixed(2), +v.toFixed(2)]).join("L");
}
function Lines({ run, t }: { run: Run; t: number }) {
  const y = (v: number) => 209 - 245 * v;
  return (
    <Chart label="训练交叉熵和验证交叉熵">
      {[0, 0.2, 0.4, 0.6, 0.8].map((v) => (
        <g key={v}>
          <text x="19" y={y(v) + 5}>
            {v}
          </text>
          <path d={`M44 ${y(v)}h460`} stroke={ink} opacity=".16" />
        </g>
      ))}
      {[0, 100, 200, 300, 400].map((i) => (
        <text key={i} x={time(i)} y="235">
          {i}
        </text>
      ))}
      <path d={`M${time(run.best)} 12V210`} stroke={ink} strokeDasharray="4 4" />
      <path d={`M${time(t)} 12V210`} stroke={ink} />
      {(["train", "valid"] as const).map((k, j) => (
        <g key={k} fill={j ? orange : blue}>
          <path d={curve(run.frames.map((f) => y(f[k].loss)))} fill="none" stroke={j ? orange : blue} strokeWidth="3" />
          <circle cx={time(t)} cy={+y(run.frames[t][k].loss).toFixed(3)} r="6" stroke={paper} strokeWidth="2" />
          <text x={215 + j * 145} y="41">
            {j ? "验证" : "训练"} {fmt(run.frames[t][k].loss)}
          </text>
        </g>
      ))}
    </Chart>
  );
}
function Stop({ second }: Props) {
  const [t, set] = useState(second ? steps : baseline.best),
    f = baseline.frames[t];
  return (
    <>
      <Lines run={baseline} t={t} />
      <Stats
        data={[
          ["训练错题", f.train.wrong + "/64"],
          ["验证错题", f.valid.wrong + "/160"],
          ["损失差", f.valid.loss - f.train.loss],
        ]}
      />
      <Slider layout="inline" label="训练步数" min={0} max={400} step={1} value={t} onChange={set} />
    </>
  );
}
function Width({ second }: Props) {
  const [local, set] = useState(second ? 2 : 0);
  const run = useMemo(() => fit({ local }), [local]),
    f = run.frames[steps];
  return (
    <>
      <Compare truth run={run} t={steps} />
      <Stats
        data={[
          ["训练损失", f.train.loss],
          ["验证损失", f.valid.loss],
          ["激活单元", local ? "84" : "20"],
        ]}
      />
      <Slider layout="inline" label="局部强度" min={0} max={2} step={0.25} value={local} onChange={set} />
    </>
  );
}
function Spread({ second }: Props) {
  const lines = useMemo(transects, []),
    [i, set] = useState(28);
  const series = lines.map((row) => row[+second]),
    x = (j: number) => 40 + 5.8 * j,
    y = (p: number) => 202 - 172 * p;
  const average = seq(81).map((j) => series.reduce((s, row) => s + row[j], 0) / series.length);
  const at = i / 40 - 1,
    target = Number(coastline({ x: at, y: 0 })),
    { bias2, variance, mse } = decompose(
      series.map((row) => row[i]),
      target,
    );
  return (
    <>
      <Chart label="沿同一纬线，十二次采样预测陆地概率">
        <path d="M40 30V202H504" stroke={ink} fill="none" opacity=".4" />
        {series.map((row, k) => (
          <path key={k} d={curve(row.map(y), x)} fill="none" stroke={blue} strokeWidth="1.5" opacity=".35" />
        ))}
        <path d={curve(average.map(y), x)} fill="none" stroke={blue} strokeWidth="4" />
        <path d={`M${x(i)} 24V207`} stroke={orange} strokeWidth="2" />
        <circle cx={x(i)} cy={+y(average[i]).toFixed(3)} r="6" fill={orange} />
        <text x="17" y="36">
          1
        </text>
        <text x="17" y="207">
          0
        </text>
        {[0, 20, 40, 60, 80].map((j) => (
          <text key={j} x={x(j)} y="232">
            {j / 40 - 1}
          </text>
        ))}
        <text x="415" y="19" fill={orange}>
          真值 {target} · {second ? 400 : 23} 步
        </text>
      </Chart>
      <Stats
        data={[
          ["偏差²", bias2],
          ["方差", variance],
          ["均方误差", mse],
        ]}
      />
      <Slider
        layout="inline"
        label="经度 x"
        min={0}
        max={80}
        step={1}
        value={i}
        onChange={set}
        format={() => fmt(at)}
      />
    </>
  );
}
const penalties = [0, 0.0001, 0.0003, 0.001, 0.003, 0.01, 0.03, 0.1];
function Shrink({ second }: Props) {
  const [i, set] = useState(second ? 5 : 0),
    r = useMemo(() => fit({ lambda: penalties[i] }), [i]);
  const size = (run: Run) => run.frames.map((f) => Math.hypot(...f.w.slice(1)));
  const top = Math.max(...size(baseline));
  return (
    <>
      <Chart label="输出层权重长度和浮标概率">
        <path d="M44 110H504M44 169H504" stroke={ink} opacity=".48" strokeDasharray="4 5" />
        {[baseline, r].map((run, k) => (
          <g key={k} opacity={k ? 1 : 0.22} strokeWidth="3" fill="none">
            <path d={curve(size(run).map((v) => 110 - (95 * v) / top))} stroke={blue} />
            <path d={curve(run.frames.map((f) => 212 - 86 * f.prob))} stroke={orange} />
          </g>
        ))}
        <text x="140" y="29" fill={blue}>
          权重长度
        </text>
        <text x="138" y="145" fill={orange}>
          P(陆地)
        </text>
        <text x="23" y="175">
          0.5
        </text>
        {[0, 100, 200, 300, 400].map((n) => (
          <text key={n} x={time(n)} y="237">
            {n}
          </text>
        ))}
      </Chart>
      <Stats
        data={[
          ["权重长度", size(r)[steps]],
          ["A 的概率", pct(r.frames[steps].prob)],
          ["验证损失", r.frames[steps].valid.loss],
        ]}
      />
      <Slider
        label="惩罚 λ"
        layout="inline"
        min={0}
        max={7}
        step={1}
        value={i}
        onChange={set}
        format={() => String(penalties[i])}
      />
    </>
  );
}
function Select({ second }: Props) {
  const [k, set] = useState(second ? 50 : 1);
  return (
    <>
      <Chart label="随机猜测出现高分的概率">
        {seq(50).map((i) => (
          <rect
            key={i}
            x={12 + 26 * (i % 10)}
            y={48 + 30 * Math.floor(i / 10)}
            width="20"
            height="24"
            rx="3"
            fill={blue}
            opacity={i < k ? 0.89 : 0.1}
          />
        ))}
        <circle cx="410" cy="121" r="89" fill="none" stroke={ink} opacity=".09" strokeWidth="19" />
        <circle
          cx="410"
          cy="121"
          r="89"
          fill="none"
          stroke={orange}
          strokeWidth="19"
          pathLength="100"
          strokeDasharray={100 * chance(k) + " 100"}
          transform="rotate(-90 410 121)"
        />
        <text x="410" y="119" fontSize="28" fontWeight="bold">
          {pct(chance(k))}
        </text>
        <text x="410" y="149">
          至少一份
        </text>
      </Chart>
      <Stats
        data={[
          ["独立答卷", String(k)],
          ["至少一份 ≥8", pct(chance(k))],
          ["单份 ≥8", pct(chance(1))],
        ]}
      />
      <Slider layout="inline" label="答卷数" min={1} max={50} step={1} value={k} onChange={set} />
    </>
  );
}
const panels = [Label, Loss, Stop, Width, Spread, Shrink, Select];
export function Story({ id }: { id: number }) {
  const Panel = panels[id - 1];
  return (
    <div className="of-scene not-prose" id={"of-" + id} data-figure={id % 2 ? "right" : "left"}>
      <ScrollyStage
        className="of-story vx-scrolly-act"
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
            <div className="of-panel" data-scene={step} key={step}>
              <Panel second={step === 1} />
            </div>
          </>
        )}
      />
    </div>
  );
}
export function Lab() {
  const [lambda, penalize] = useState(0),
    [local, weight] = useState(2),
    [t, set] = useState(steps),
    [clean, fix] = useState(false),
    [locked, open] = useState(false);
  const run = useMemo(() => fit({ lambda: penalties[lambda], local, fix: clean }), [lambda, local, clean]);
  const f = run.frames[t],
    test = locked
      ? metrics(
          holdout.map((p) => run.score(p, t)),
          holdout,
        )
      : null;
  return (
    <div className="of-scene not-prose" id="of-8">
      <Workspace id="of-lab" title="最后一次出航" className="of-work">
        <div className="of-panel">
          <div className="of-pair">
            <svg role="img" aria-label="选定模型的俯视图" viewBox="0 0 256 194">
              <MapView run={run} t={t} />
            </svg>
            <Lines run={run} t={t} />
          </div>
          <Stats
            data={[
              ["训练损失", f.train.loss],
              ["验证损失", f.valid.loss],
              ["测试损失", test ? test.loss : "未揭晓"],
            ]}
          />
          <Slider
            layout="inline"
            label="训练步数"
            min={0}
            max={steps}
            step={1}
            value={t}
            onChange={set}
            disabled={locked}
          />
          <Slider
            layout="inline"
            label="局部强度"
            min={0}
            max={2}
            step={0.25}
            value={local}
            onChange={weight}
            disabled={locked}
          />
          <Slider
            layout="inline"
            label="惩罚 λ"
            min={0}
            max={7}
            step={1}
            value={lambda}
            onChange={penalize}
            format={() => String(penalties[lambda])}
            disabled={locked}
          />
          <div className="of-choices">
            <button disabled={locked} aria-pressed={clean} onClick={() => fix(!clean)}>
              {clean ? "还原 A" : "纠正 A"}
            </button>
            <button disabled={locked} onClick={() => set(run.best)}>
              早停 · {run.best}
            </button>
            <button disabled={locked} className="of-toggle" onClick={() => open(true)}>
              揭晓测试
            </button>
            <button
              onClick={() => {
                open(false);
                penalize(0);
                weight(2);
                fix(false);
                set(steps);
              }}
            >
              复位
            </button>
          </div>
          {test && (
            <p className="of-result" role="status">
              480 个新位置中，答错 {test.wrong} 个。复位后仍是同一份测试集。
            </p>
          )}
        </div>
      </Workspace>
    </div>
  );
}
