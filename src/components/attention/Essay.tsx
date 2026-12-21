import { useEffect, useState, type ReactNode } from "react";
import {
  Experiment,
  MatrixGrid,
  Slider,
  svgNumber,
  useExperiment,
  type ExperimentMetric,
  type ExperimentSpec,
} from "@kit";
import Workspace from "../interactive/Workspace";
import { attend, keys, sequence, words, hues, lane, sensitivity, type Vec, type Settings } from "./model";
import "./essay.css";

const names = ["三次投影", "分数与权重", "向量合成", "因果遮罩", "位置线索", "多头并行", "梯度", "实验室"];
const plates = [
  "Projection",
  "Normalization",
  "Value space",
  "Causal mask",
  "Position",
  "Multi-head",
  "Sensitivity",
  "Workbench",
];
const icons = [
  "M3 16H9L27 5M9 16H27M9 16L27 27",
  "M3 27H29M7 24V17M16 24V5M25 24V12",
  "M3 27L16 4L29 27ZM16 19v8M12 19h8",
  "M4 4V28H28ZM4 20H20M4 12H12M12 12V28M20 20V28",
  "M3 9H29M3 23H29M8 5L4 9L8 13M24 19L28 23L24 27",
  "M3 4C3 22 11 9 11 28M28 4C28 22 21 9 21 28M16 4V28",
  "M3 27C21 27 10 5 29 5M5 29L27 3",
  "M11 4H21M13 4V13L5 27H27L19 13V4M10 20H22",
];
const f = (v: number) => (Math.abs(v) < 0.00005 ? 0 : v).toFixed(4);
const pct = (v: number) => (v * 100).toFixed(1) + "%";
const pair = (v: Vec) => "(" + v.map(f).join(", ") + ")";
type Row = ReturnType<typeof attend>;

function Range({
  name,
  v,
  set,
  min = 0,
  max = 1,
  step = 0.01,
}: {
  name: string;
  v: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Slider
      className="at-range"
      layout="inline"
      label={name}
      value={v}
      min={min}
      max={max}
      step={step}
      format={(n) => n.toFixed(2)}
      onChange={set}
    />
  );
}
function Choice({
  items,
  index,
  set,
  name,
}: {
  items: string[];
  index: number;
  set: (n: number) => void;
  name: string;
}) {
  return (
    <div className="at-choice" role="group" aria-label={name}>
      {items.map((text, i) => (
        <button key={text} aria-pressed={i === index} onClick={() => set(i)}>
          {text}
        </button>
      ))}
    </div>
  );
}
function Weave({ mix }: { mix: number }) {
  const rows = sequence.map((i) => attend(i, { mix }));
  // Stack five incoming ribbons without overlap at each receiving position.
  const streams = rows.flatMap(({ weights }, to) =>
    weights.map((w, i) => {
      const focus = to === 3;
      const width = focus ? 100 : 76;
      const x = lane(i) + (to - 2) * 18;
      const y = lane(to) + width * (weights.slice(0, i).reduce((a, b) => a + b, 0) - 0.5);
      const strand = (t: number) =>
        `M${x + (t - 0.5) * 16} 100 C${x + (t - 0.5) * 16} 199 ${y + t * w * width} 192 ${y + t * w * width} 298`;
      const end = x + 8,
        right = y + w * width;
      return (
        <g key={5 * to + i} opacity={focus ? 1 : 0.36}>
          <path
            d={strand(0) + `H${right} C${right} 192 ${end} 199 ${end} 100 Z`}
            fill={hues[i]}
            opacity={focus ? 0.52 : 0.18}
          />
          {Array.from({ length: focus ? 17 : 6 }, (_, k) => (
            <path
              key={k}
              d={strand(k / (focus ? 16 : 5))}
              stroke={hues[i]}
              opacity={focus ? 0.85 : 0.67}
              strokeWidth={focus ? 1.15 : 0.8}
            />
          ))}
          {focus && <path d={strand(0.5)} className="at-thread" pathLength="100" stroke="white" strokeWidth="2" />}
        </g>
      );
    }),
  );
  return (
    <svg
      className="at-weave"
      viewBox="0 0 640 388"
      fill="none"
      role="img"
      aria-label={"它从五个词读取的权重：" + rows[3].weights.map((v, i) => words[i] + pct(v)).join("，")}
    >
      {sequence.map((i) => (
        <path key={i} d={`M${lane(i)} 15V359`} stroke="currentColor" opacity=".17" strokeDasharray="2 5" />
      ))}
      {streams.slice(0, 15)}
      {streams.slice(20)}
      {streams.slice(15, 20)}
      {sequence.map((i) => (
        <g key={i} transform={`translate(${lane(i)},0)`} textAnchor="middle">
          <text y="38" className="at-word">
            {words[i]}
          </text>
          <text y="74" className="at-num">
            {pct(rows[3].weights[i])}
          </text>
          <path d="M-45 96H45" stroke={hues[i]} strokeWidth="5" strokeLinecap="round" />
          <path
            d={i === 3 ? "M-50 301H50" : "M-38 301H38"}
            stroke={i === 3 ? "#dc602b" : "currentColor"}
            strokeWidth="4"
            strokeLinecap="round"
            opacity={i === 3 ? 1 : 0.38}
          />
          {i === 3 && <path d="M-6 310H6L0 319Z" fill="#dc602b" />}
          <text y="353" className="at-word" opacity={i === 3 ? 1 : 0.52}>
            {words[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}
function Cover() {
  const [mix, set] = useState(0);
  // A deep link may activate a chapter before React hydrates this island.
  // Observe the reader's own menu rather than mutating server-rendered links.
  const [chapter, setChapter] = useState(-1);
  useEffect(() => {
    const menu = document.querySelector(".ir-shell details");
    if (!menu) return;
    const links = Array.from(menu.querySelectorAll("[data-section]"));
    const sync = () => setChapter(links.findIndex((link) => link.hasAttribute("aria-current")));
    const observer = new MutationObserver(sync);
    observer.observe(menu, { attributes: true, attributeFilter: ["aria-current"], subtree: true });
    sync();
    return () => observer.disconnect();
  }, []);
  return (
    <div className="at at-cover not-prose">
      <div className="at-front">
        <div className="at-ruler">
          <span>FIG. 01　 /　SELF-ATTENTION</span>
          <span>Q　·　它</span>
        </div>
        <Weave mix={mix} />
        <Range name="查询偏移 t" v={mix} set={set} />
        <div className="at-ruler">
          <span>白猫　←</span>
          <button onClick={() => set(0.5)}>两边等权</button>
          <span>→　黑猫</span>
        </div>
      </div>
      <nav aria-label="实验导航">
        {names.map((name, i) => (
          <a
            key={name}
            href={"#at-" + (i === 7 ? "lab" : i + 1)}
            aria-current={chapter === i ? "step" : undefined}
            className={i < chapter ? "ir-past" : undefined}
          >
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d={icons[i]} />
            </svg>
            <span>
              <small>0{i + 1}</small>
              {name}
            </span>
          </a>
        ))}
      </nav>
    </div>
  );
}
function Bars({ row, before }: { row: Row; before?: Row }) {
  return (
    <div className="at-bars">
      {row.weights.map((w, i) => (
        <div key={i}>
          <span>{words[row.ids[i]]}</span>
          <div>
            <i style={{ width: pct(w), background: hues[row.ids[i]] }} />
            {before && before.weights[i] > 0 && <i className="at-tick" style={{ left: pct(before.weights[i]) }} />}
          </div>
          <output>{row.logits[i] === -Infinity ? "屏蔽" : pct(w)}</output>
        </div>
      ))}
    </div>
  );
}
function Pair({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="at-pair">
      <div className="at-chart">{left}</div>
      <div className="at-controls">{children}</div>
    </div>
  );
}
function Projection() {
  const [mix, set] = useState(0),
    [key, pick] = useState(0);
  const row = attend(3, { mix }),
    k = keys[key];
  const x = (v: number) => 177 + 59 * v,
    y = (v: number) => 170 - 59 * v;
  return (
    <Pair
      left={
        <svg className="at-plane" viewBox="0 0 360 292" role="img" aria-label="键向量和查询向量的点积">
          {[-2, -1, 0, 1, 2].map((i) => (
            <path key={i} d={`M${x(i)} 30V258 M28 ${y(i)}H330`} stroke="currentColor" opacity={i === 0 ? 0.45 : 0.12} />
          ))}
          <circle cx="177" cy="170" r="118" fill="none" stroke="currentColor" opacity=".2" strokeDasharray="2 5" />
          {keys.map(([a, b], i) => (
            <g key={i} opacity={i === key ? 1 : 0.6}>
              <path d={`M177 170L${x(a)} ${y(b)}`} stroke={hues[i]} strokeWidth={i === key ? 3 : 1.5} />
              <circle cx={x(a)} cy={y(b)} r={i === key ? 6 : 4} fill={hues[i]} />
              <text x={x(a)} y={y(b) + (i === 1 || i === 3 || i === 0 ? 24 : -14)}>
                {words[i]}
              </text>
            </g>
          ))}
          <path
            d={`M177 170L${x(row.q[0])} ${y(row.q[1])}`}
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="5 3"
          />
          <circle cx={x(row.q[0])} cy={y(row.q[1])} r="6" fill="currentColor" />
          <text x={x(row.q[0]) + 14} y={y(row.q[1]) - 8}>
            q
          </text>
        </svg>
      }
    >
      <h3>「它」在找谁？</h3>
      <p>实线是键，虚线是查询。选一个词，观察两个向量的点积。</p>
      <Choice name="选择键" items={words} index={key} set={pick} />
      <Range name="查询偏移 t" v={mix} set={set} />
      <div className="at-math">
        q = {pair(row.q)}
        <br />k = ({k.join(", ")})<br />q · k = {f(row.dots[key])}　→　s = {f(row.scores[key])}
      </div>
    </Pair>
  );
}
function Normalize() {
  const [temp, set] = useState(1),
    [raw, toggle] = useState(0);
  const row = attend(3, { temperature: temp, raw: !!raw });
  const [j, pick] = useState(0);
  const exp = row.logits.map((x) => Math.exp(x));
  const total = exp.reduce((a, b) => a + b, 0);
  return (
    <Pair left={<Bars row={row} />}>
      <h3>同一行，五个竞争者</h3>
      <Choice name="核对分子" items={words} index={j} set={pick} />
      <Choice items={["除以 √2", "原始点积"]} set={toggle} index={raw} name="分数缩放" />
      <Range name="温度 T" min={0.25} max={3} v={temp} set={set} step={0.05} />
      <div className="at-math">
        {words[j]} · exp({f(row.logits[j])}) = {f(exp[j])}
        <br />
        {f(exp[j])} / {f(total)} ≈ {pct(row.weights[j])}
        <br />
        白猫 / 黑猫 = {(row.weights[0] / row.weights[2]).toFixed(2)} 倍
      </div>
      <button
        onClick={() => {
          set(1);
          toggle(0);
          pick(0);
        }}
      >
        恢复标准缩放
      </button>
    </Pair>
  );
}
function Hull({ row }: { row: Row }) {
  const x = (u: number) => 190 + 132 * u,
    y = (v: number) => 260 - (209 * v) / Math.max(row.v[4][1], 2);
  const [a, b] = row.out;
  return (
    <svg className="at-plane" viewBox="0 0 380 306" role="img" aria-label={"值向量的加权平均 " + pair(row.out)}>
      <path
        d={`M58 260L190 ${y(row.v[4][1])}L322 260Z`}
        fill="var(--at-accent)"
        fillOpacity=".09"
        stroke="var(--at-accent)"
        strokeWidth="1.5"
      />
      <path d="M190 32V270 M30 260H350" stroke="currentColor" opacity=".4" />
      <path d={`M190 ${y(b)} H${x(a)} V260`} fill="none" stroke="currentColor" strokeDasharray="3 4" />
      {row.v.map(([u, v], i) => (
        <g key={i}>
          <circle cx={x(u)} cy={y(v)} r="5.5" fill={hues[row.ids[i]]} />
          <text x={x(u) - (i === 1 ? 29 : 0)} y={y(v) + (i === 4 ? -14 : i === 1 ? 5 : 24)}>
            {words[row.ids[i]]}
          </text>
        </g>
      ))}
      <path d={`M190 260 L${x(a)} ${y(b)}`} stroke="#e7622d" strokeWidth="2.6" />
      <circle cx={x(a)} cy={y(b)} r="9" stroke="var(--at-paper)" strokeWidth="3" fill="#e7622d" />
      <text x={x(a) + 14} y={y(b) - 11}>
        o
      </text>
    </svg>
  );
}
function Values() {
  const [speed, set] = useState(2),
    [mix, move] = useState(0);
  const row = attend(3, { speed, mix });
  return (
    <Pair left={<Hull row={row} />}>
      <h3>移动一个值向量</h3>
      <p>橙点是输出。先不动查询，把「跑」的第二个分量从 2 拉到 5。</p>
      <Range name="跑 · 纵坐标" min={2} max={5} step={0.1} v={speed} set={set} />
      <Range name="查询偏移 t" v={mix} set={move} />
      <div className="at-math">
        跑的权重 {pct(row.weights[4])}
        <br />o = {pair(row.out)}
      </div>
    </Pair>
  );
}
function Matrix({ options, pos, set }: { options: Settings; pos: number; set: (i: number) => void }) {
  const matrix = sequence.map((i) => {
    const row = attend(i, options);
    return row.weights.map((weight, j) => (row.logits[j] === -Infinity ? null : weight));
  });
  return (
    <MatrixGrid
      className="at-grid ik-scope"
      label="注意力矩阵，选择查询行"
      rows={words}
      cols={words}
      values={matrix}
      max={1}
      cornerLabel="↓ Q"
      blockedLabel="—"
      activeRow={pos}
      onSelectRow={set}
    />
  );
}
function Mask() {
  const [causal, toggle] = useState(1),
    [pos, set] = useState(3);
  const options = { causal: !!causal };
  return (
    <Pair left={<Matrix options={options} pos={pos} set={set} />}>
      <h3>从哪一行往外看？</h3>
      <p>点选热力图的一行。列是被读取的词，斜纹是遮住的位置。</p>
      <Choice items={["双向", "因果"]} name="可见范围" index={causal} set={toggle} />
      <div className="at-math">
        查询：{words[pos]}　 /　可见 {causal ? pos + 1 : 5} 项<br />o = {pair(attend(pos, options).out)}
      </div>
    </Pair>
  );
}
function Position() {
  const [swap, flip] = useState(0),
    [distance, set] = useState(0);
  const row = attend(3, { swap: !!swap, distance });
  return (
    <Pair left={<Bars row={row} />}>
      <h3>{swap ? "黑猫追白猫" : "白猫追黑猫"}，它跑。</h3>
      <Choice name="词序" items={["原句", "两只猫换位"]} index={swap} set={flip} />
      <Range name="距离惩罚 λ" v={distance} set={set} max={2} step={0.05} />
      <div className="at-math">
        当前位置 o₁ = {f(row.out[0])}
        <br />
        换位之后 o₁ = {f(attend(3, { swap: !swap, distance }).out[0])}
      </div>
    </Pair>
  );
}
function Heads() {
  const [mix, set] = useState(0),
    [mode, choose] = useState(0);
  const a = attend(3, { mix }),
    b = attend(3, { second: true });
  const out: Vec = mode ? [a.out[0], b.out[1]] : [(a.out[0] + b.out[0]) / 2, (a.out[1] + b.out[1]) / 2];
  return (
    <>
      <div className="at-pair">
        {[a, b].map((r, i) => (
          <div key={i} className="at-chart">
            <h3>
              头 {i ? "B" : "A"}　·　{pair(r.out)}
            </h3>
            <Bars row={r} />
          </div>
        ))}
      </div>
      <div className="at-strip">
        <Range name="头 A · 偏移" v={mix} set={set} />
        <Choice name="输出投影" items={["两头平均", "各取一维"]} index={mode} set={choose} />
        <output>y = {pair(out)}</output>
      </div>
    </>
  );
}
function Derivative() {
  const [j, select] = useState(0),
    [bump, set] = useState(0.1);
  const { derivative, actual, estimate } = sensitivity(j, bump);
  const X = (s: number) => svgNumber(186 + s * 74),
    Y = (v: number) => svgNumber(142 - 115 * v);
  return (
    <Pair
      left={
        <svg
          className="at-plane"
          viewBox="0 0 372 290"
          role="img"
          aria-label="分数扰动对第一维输出的影响，实线为重算，虚线为局部线性近似"
        >
          <path d="M38 142H334 M186 18V263" stroke="currentColor" opacity=".4" />
          <polyline
            fill="none"
            stroke="var(--at-accent)"
            strokeWidth="3"
            points={Array.from({ length: 121 }, (_, i) => {
              const d = i / 30 - 2;
              return X(d) + "," + Y(sensitivity(j, d).actual);
            }).join(" ")}
          />
          <path
            d={`M38 ${Y(sensitivity(j, -2).estimate)} L334 ${Y(sensitivity(j, 2).estimate)}`}
            stroke="#d45f2e"
            strokeDasharray="6 4"
            strokeWidth="2"
          />
          <circle cx={X(bump)} cy={Y(estimate)} r="5" fill="#d45f2e" />
          <circle cx={X(bump)} cy={Y(actual)} r="6" fill="var(--at-accent)" />
          <text x="38" y="166">
            −2
          </text>
          <text x="334" y="166">
            +2
          </text>
          <text x="326" y="129">
            Δs
          </text>
          <text x="167" y="25">
            o₁
          </text>
        </svg>
      }
    >
      <h3>改一格分数，重算整行</h3>
      <Choice name="扰动的分数" items={words} index={j} set={select} />
      <Range name="扰动 Δs" v={bump} set={set} min={-2} max={2} step={0.05} />
      <div className="at-math">
        局部斜率 {f(derivative)}
        <br />
        切线估计 {f(estimate)}　实际 {f(actual)}
      </div>
    </Pair>
  );
}
type AttentionInputs = { pos: number; mix: number; temperature: number; mask: number; omit: number };
const attentionSpec: ExperimentSpec<AttentionInputs> = {
  id: "at-lab",
  revision: 1,
  defaults: { pos: 3, mix: 0, temperature: 1, mask: 0, omit: -1 },
  normalize({ pos, mix, temperature, mask, omit }) {
    const bound = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
    const row = bound(Math.round(pos), 0, words.length - 1);
    const causal = mask === 1;
    const col = Math.round(omit);
    const canOmit = col >= 0 && col < words.length && (!causal || (row > 0 && col <= row));
    return {
      pos: row,
      mask: Number(causal),
      omit: canOmit ? col : -1,
      mix: bound(Math.round(mix * 100) / 100, 0, 1),
      temperature: bound(Math.round(temperature * 20) / 20, 0.25, 3),
    };
  },
};
const attentionMetrics: ExperimentMetric<AttentionInputs>[] = [
  { label: "查询词", value: (p) => words[p.pos] },
  { label: "它 · 偏移", value: (p) => p.mix },
  { label: "温度", value: (p) => p.temperature },
  { label: "可见范围", value: (p) => (p.mask ? "因果" : "双向") },
  { label: "屏蔽", value: (p) => words[p.omit] ?? "无" },
  {
    label: "输出向量",
    value: (p) => pair(attend(p.pos, { ...p, causal: !!p.mask }).out),
    raw: (p) => attend(p.pos, { ...p, causal: !!p.mask }).out,
  },
];

function Lab() {
  const session = useExperiment(attentionSpec);
  const { pos, mix, temperature, mask, omit } = session.current;
  const { patch } = session;
  const options = { mix, temperature, causal: !!mask };
  const baseline = attend(pos, options);
  const row = attend(pos, { ...options, omit });
  return (
    <Experiment session={session} metrics={attentionMetrics}>
      <div className="at-lab">
        <div className="at-strip">
          <Range name="它 · 偏移 t" v={mix} set={(v) => patch({ mix: v }, "mix")} />
          <Range
            name="温度 T"
            min={0.25}
            max={3}
            step={0.05}
            v={temperature}
            set={(v) => patch({ temperature: v }, "temperature")}
          />
          <Choice
            items={["双向", "因果"]}
            name="遮罩"
            index={mask}
            set={(i) => {
              patch({ mask: i, omit: -1 });
            }}
          />
          <button onClick={() => patch(attentionSpec.defaults)}>复位</button>
        </div>
        <div className="at-pair">
          <div className="at-chart">
            <h3>原始矩阵　·　点选查询行</h3>
            <Matrix
              options={options}
              pos={pos}
              set={(i) => {
                patch({ pos: i, omit: -1 });
              }}
            />
          </div>
          <div className="at-chart">
            <h3>「{words[pos]}」这一行　·　细线标记原权重</h3>
            <div className="at-weight-scale" aria-hidden="true">
              <span>0</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100%</span>
            </div>
            <Bars row={row} before={baseline} />
          </div>
        </div>
        <div className="at-strip">
          <label>
            仅在本行屏蔽　
            <select value={omit} onChange={(e) => patch({ omit: +e.target.value })}>
              <option value="-1">不屏蔽</option>
              {words.map((w, j) => (
                <option key={j} value={j} disabled={!!mask && (j > pos || pos === 0)}>
                  {w}
                </option>
              ))}
            </select>
          </label>
          <output>原值 {pair(baseline.out)}</output>
          <output aria-live="polite">新值 {pair(row.out)}</output>
        </div>
        <p className="at-explain">
          {omit < 0
            ? mask && !pos
              ? "只剩当前位置，不能再屏蔽。请选择下一行。"
              : "选一个来源，比较屏蔽前后的输出。"
            : "移除「" +
              words[omit] +
              "」的 " +
              pct(baseline.weights[omit]) +
              " 后，其余可见权重都乘以 " +
              (1 / (1 - baseline.weights[omit])).toFixed(3) +
              "。"}
        </p>
      </div>
    </Experiment>
  );
}
const views = [Projection, Normalize, Values, Mask, Position, Heads, Derivative];
export default function Essay({ id = 0 }: { id?: number }) {
  if (!id) return <Cover />;
  if (id === 8)
    return (
      <div className="at at-panel not-prose">
        <Workspace id="at-lab" title="08　/　ATTENTION LAB">
          <Lab />
        </Workspace>
      </div>
    );
  const View = views[id - 1];
  return (
    <section className="at at-panel not-prose" id={"at-" + id}>
      <header>
        <span>
          FIG. 0{id + 1}　/　{plates[id - 1]}
        </span>
        <span>{names[id - 1]}</span>
      </header>
      <View />
    </section>
  );
}
