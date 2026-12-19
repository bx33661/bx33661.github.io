import Workspace from "../interactive/Workspace";
import { parseConfig, type Config } from "./config";
import { Atlas, Story } from "./Atlas";
import { useState, useEffect, useRef } from "react";
import { activate, slope, forward, gradient, update, init, dataset, type Net, type Mode, type Sample } from "./model";
import "./lesson.css";
const blue = "#2476cc",
  orange = "#de6129";
const fmt = (v: number) => v.toFixed(3);
const modes: Mode[] = ["tanh", "ReLU", "Sigmoid", "Linear"];
function Slider({
  name,
  value,
  set,
  max = 3,
  min = -max,
  step = 0.05,
}: {
  name: string;
  value: number;
  set: (n: number) => void;
  max?: number;
  min?: number;
  step?: number;
}) {
  return (
    <label>
      {name}
      <b>{value.toFixed(step === 1 ? 0 : 2)}</b>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} />
    </label>
  );
}
function Plane({
  net,
  mode,
  data,
  add,
}: {
  net: Net;
  mode: Mode;
  data: Sample[];
  add?: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const n = 64;
    const im = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const { p } = forward(net, [((i % n) + 0.5) / 32 - 1, 1 - (Math.floor(i / n) + 0.5) / 32], mode);
      im.data.set([36 + 186 * p, 118 - 21 * p, 204 - 163 * p, Math.abs(p - 0.5) * 330 + 15], 4 * i);
    }
    ctx.putImageData(im, 0, 0);
  }, [net, mode]);
  return (
    <div
      className="nn-plane"
      onClick={
        add
          ? (e) => {
              const r = e.currentTarget.getBoundingClientRect();
              add((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height);
            }
          : undefined
      }
      style={{ cursor: add ? "crosshair" : "default" }}
    >
      <canvas width="64" height="64" ref={ref} />
      <svg viewBox="0 0 320 320" role="img" aria-label="横轴 x₁，纵轴 x₂。蓝点为 0，橙点为 1，底色为预测。">
        <path d="M0 160H320 M160 0V320" stroke="currentColor" opacity=".45" strokeDasharray="3 4" />
        {data.map(([x, y, c], i) => (
          <circle
            key={i}
            cx={160 + 160 * x}
            cy={160 - 160 * y}
            r={data.length > 8 ? 4 : 9}
            fill={c ? orange : blue}
            stroke="white"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  );
}
function Single({ s }: { s: number }) {
  const [a, A] = useState(1),
    [b, B] = useState(-1),
    [c, C] = useState(s ? -0.7 : 0.3);
  const data: Sample[] = [
    [-0.65, -0.65, 0],
    [0.65, 0.65, 0],
    [0.65, -0.65, 1],
    [-0.65, 0.65, 1],
  ];
  const net = [[[a, b, c]]];
  return (
    <div className="nn-pair">
      <Plane mode="Linear" net={net} data={data} />
      <div>
        <strong>判对 {data.filter(([x, y, t]) => Number(a * x + b * y + c >= 0) === t).length} / 4</strong>
        <Slider name="横向权重 w₁" value={a} set={A} />
        <Slider name="纵向权重 w₂" value={b} set={B} />
        <Slider name="偏置 b" value={c} set={C} />蓝 0 · 橙 1　｜　底色代表预测
      </div>
    </div>
  );
}
function Curve({ s }: { s: number }) {
  const [m, M] = useState<Mode>(s ? "tanh" : "ReLU"),
    [x, X] = useState(s ? 3 : 1);
  const y = activate(x, m),
    d = slope(y, m);
  return (
    <>
      <div className="nn-row">
        {modes.map((v) => (
          <button key={v} aria-pressed={v === m} onClick={() => M(v)}>
            {v}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 480 236" aria-label="蓝线为激活函数，橙线为局部切线">
        <path d="M0 125H480 M240 0V236" stroke="currentColor" opacity=".4" />
        <polyline
          points={Array.from({ length: 241 }, (_, i) => i * 2 + "," + (125 - 26 * activate((i - 120) / 30, m))).join(
            " ",
          )}
          fill="none"
          stroke={blue}
          strokeWidth="3"
        />
        <g transform={`translate(${240 + 60 * x} ${125 - 26 * y})`} stroke={orange}>
          <line x1="-86" x2="86" y1={(86 * d * 26) / 60} y2={(-86 * d * 26) / 60} strokeWidth="2" />
          <circle r="5" fill={orange} />
        </g>
        <text x="8" y="144">
          −4
        </text>
        <text x="449" y="144">
          +4
        </text>
      </svg>
      <Slider name="输入 z" value={x} set={X} max={4} />
      输出 {fmt(y)}　·　斜率 {m === "ReLU" && x === 0 ? "不存在，训练取 0" : fmt(d)}
    </>
  );
}
const toy = (w: number) => [
  [
    [w, -0.5, 0],
    [0.5, 0.5, 0],
  ],
  [[1, -1, 0]],
];
const example: Sample[] = [[1, -1, 1]];
function Flow({ s }: { s: number }) {
  const [factor, choose] = useState(0);
  const [w, W] = useState(0.5);
  const net = toy(w),
    { a, p } = forward(net, [1, -1], "tanh");
  const { grad, loss } = gradient(net, example, "tanh");
  const updated = update(net, grad, 0.2);
  const after = gradient(updated, example, "tanh").loss;
  const h = a[1][0],
    g = grad[0][0][0];
  const [applied, apply] = useState(false);
  const show = s === 5 && applied;
  const result = forward(updated, [1, -1], "tanh");
  const values = [[1, -1], show ? result.a[1] : [h, 0], [show ? result.p : p], [show ? after : loss]];
  const y = (l: number, i: number) => (l < 2 ? 102 + i * 124 : 164);
  const hot = [0, 1, 2, 2, 0, 0][s],
    color = s < 3 ? blue : orange;
  const captions = [
    `h₁ = tanh(${fmt(w)} + 0.5) = ${fmt(h)}`,
    `p = σ(h₁ − h₂) = ${fmt(p)}`,
    `L = −ln p = ${fmt(loss)}`,
    `δ = p − 1 = ${fmt(p - 1)}`,
    `∂L/∂w = ${fmt(p - 1)} × 1 × ${fmt(1 - h * h)} × 1 = ${fmt(g)}`,
    `w → ${fmt(updated[0][0][0])}　 L: ${fmt(loss)} → ${fmt(after)}`,
  ];
  return (
    <>
      <svg viewBox="0 0 580 300">
        {values.map((r, l) => (
          <g key={l} transform={`translate(${58 + 154 * l} 0)`}>
            <text y="31" textAnchor="middle">
              {["输入 x", "隐藏 h", "预测 p", "损失 L"][l]}
            </text>
            {r.map((v, i) => (
              <g key={i}>
                {values[l + 1]?.map((_, j) => {
                  const active = s === 4 ? i === 0 && j === 0 : s === 5 || l === hot;
                  const yy = y(l, i),
                    to = y(l + 1, j);
                  return (
                    <g key={j}>
                      <path
                        d={`M35 ${yy} C80 ${yy} 74 ${to} 119 ${to}`}
                        stroke={
                          s === 4 && active && l === [2, 1, 0, 0][factor] ? blue : active ? color : "currentColor"
                        }
                        opacity={active ? 1 : 0.2}
                        strokeWidth={s === 4 && active && l === [2, 1, 0, 0][factor] ? 5 : active ? 3 : 1.5}
                        fill="none"
                        className={active ? "nw-dash" : ""}
                        style={{ animationDirection: s < 3 ? "normal" : "reverse" }}
                      />
                      {active && (
                        <path d={s < 3 ? `M108 ${to - 6}l12 6-12 6Z` : `M46 ${yy - 6}l-12 6 12 6Z`} fill={color} />
                      )}
                    </g>
                  );
                })}
                <circle
                  cy={y(l, i)}
                  r="35"
                  fill={s === 4 && i === 0 && l === [2, 1, 1, 0][factor] ? "#4695df36" : "var(--nn-bg)"}
                  stroke={color}
                  strokeWidth="1.6"
                />
                <circle cy={y(l, i)} r="30" fill={color} opacity={l <= s + 1 ? 0.13 : 0.02} />
                <text y={y(l, i) + 6} textAnchor="middle">
                  {l <= s + 1 ? fmt(v) : "?"}
                </text>
              </g>
            ))}
          </g>
        ))}
        <text x="136" y="87" textAnchor="middle">
          {s === 4 ? fmt(g) : "w"}
        </text>
        <text x="290" y="109">
          {show ? fmt(updated[1][0][0]) : "+1"}
        </text>
        <text x="290" y="235">
          −1
        </text>
        <text x="290" y="284" textAnchor="middle">
          {s < 3
            ? "前向　→　计算预测"
            : s === 5
              ? show
                ? "更新后　·　η = 0.2"
                : "更新前　·　η = 0.2"
              : "←　反向　·　传递梯度"}
        </text>
      </svg>
      {s === 4 ? (
        <div className="ir-formula">
          <div>
            {["p − y", "v₁", "1 − h₁²", "x₁"].map((v, i) => (
              <button
                key={v}
                aria-pressed={factor === i}
                onClick={() => choose(i)}
                onFocus={() => choose(i)}
                onMouseEnter={() => choose(i)}
              >
                {v}
                <span>{fmt([p - 1, 1, 1 - h * h, 1][i])}</span>
              </button>
            ))}
          </div>
          <p aria-live="polite">
            ∂L/∂w = {fmt(g)}　·　
            {
              [
                "预测误差：概率距目标 1 还有多远。",
                "输出权重：隐藏信号传给输出的倍数。",
                "局部斜率：tanh 越平，传回的梯度越弱。",
                "输入值：这条边接收的第一个特征。",
              ][factor]
            }
          </p>
        </div>
      ) : (
        <div className="nn-equation" aria-live="polite">
          {captions[s]}
        </div>
      )}
      {s === 5 ? (
        <div className="nn-row">
          <button className="nn-primary" onClick={() => apply(!show)}>
            {show ? "回看更新前" : "应用这一步"}
          </button>
          第一条边 w = {fmt(show ? updated[0][0][0] : w)}
        </div>
      ) : (
        <>
          <Slider
            name="第一条边 w"
            value={w}
            set={(n) => {
              apply(false);
              W(n);
            }}
            max={2}
          />
          <button
            onClick={() => {
              apply(false);
              W(0.5);
            }}
          >
            恢复初值
          </button>
        </>
      )}
    </>
  );
}
function Loss({ s }: { s: number }) {
  const [p, P] = useState(0.68);
  const loss = (q: number) => -Math.log(s ? 1 - q : q);
  return (
    <>
      <svg viewBox="0 0 520 285">
        {[0, 1, 2, 3, 4].map((v) => (
          <g key={v}>
            <path d={`M40 ${246 - v * 48}H488`} stroke="currentColor" opacity=".13" />
            <text x="12" y={251 - v * 48}>
              {v}
            </text>
          </g>
        ))}
        <polyline
          points={Array.from({ length: 99 }, (_, i) => {
            const q = (i + 1) / 100;
            return 40 + 448 * q + "," + (246 - loss(q) * 48);
          }).join(" ")}
          stroke={s ? blue : orange}
          fill="none"
          strokeWidth="3"
        />
        <path
          d={`M${40 + 448 * p} 246V${246 - loss(p) * 48}H40`}
          stroke="currentColor"
          strokeDasharray="4 5"
          fill="none"
        />
        <circle cx={40 + 448 * p} cy={246 - loss(p) * 48} r="8" fill={s ? blue : orange} />
        <text x="39" y="269">
          0
        </text>
        <text x="250" y="269">
          p
        </text>
        <text x="476" y="269">
          1
        </text>
      </svg>
      <div className="nn-equation">
        {s ? "真值 0　−ln(1 − p)" : "真值 1　−ln p"} = {fmt(loss(p))}
      </div>
      <Slider name="预测橙色的概率 p" min={0.01} max={0.99} step={0.01} value={p} set={P} />
    </>
  );
}
function Branch({ s }: { s: number }) {
  const [u, U] = useState(0.2);
  const sum = 0.3 - (s ? 0.5 * u : 0);
  return (
    <>
      <svg viewBox="0 0 520 290">
        {[0, 1].map((i) => (
          <g key={i} opacity={i && !s ? 0.18 : 1}>
            <path
              d={`M433 ${i ? 220 : 70} C230 ${i ? 220 : 70} 262 145 120 145`}
              stroke={i ? orange : blue}
              className="nw-dash"
              fill="none"
              strokeWidth={i ? 2 + 6 * Math.abs(u) : 5}
            />
            <circle cx="433" cy={i ? 220 : 70} r="34" fill={i ? orange : blue} opacity=".18" />
            <text x="433" y={i ? 226 : 76} textAnchor="middle">
              {i ? fmt(u) : "0.60"}
            </text>
            <text x="254" y={i ? 247 : 57}>
              {i ? "−0.5 × δ₂" : "+0.5 × δ₁"}
            </text>
          </g>
        ))}
        <circle cx="80" cy="145" r="40" stroke="currentColor" fill="none" />
        <text x="80" y="151" textAnchor="middle">
          {fmt(sum)}
        </text>
        <text x="80" y="85" textAnchor="middle">
          ∂L/∂h
        </text>
      </svg>
      <div className="nn-equation">
        0.300 {s ? "− 0.5 × " + fmt(u) : ""} = {fmt(sum)}
      </div>
      {s ? <Slider name="下路梯度 δ₂" min={0} max={1} value={u} set={U} /> : <div>只接通上路　·　δ₁ = 0.60</div>}
    </>
  );
}
function Check({ s }: { s: number }) {
  const [e, E] = useState(s ? -5 : -0.3);
  const eps = 10 ** e;
  const loss = (x: number) => gradient(toy(x), example, "tanh").loss;
  const exact = gradient(toy(0.5), example, "tanh").grad[0][0][0];
  const n = (loss(0.5 + eps) - loss(0.5 - eps)) / (2 * eps);
  const Y = (w: number) => 230 - 300 * (loss(w) - 0.24);
  return (
    <>
      <svg viewBox="0 0 520 280">
        <path d="M30 245H496 M250 26V248" stroke="currentColor" opacity=".25" />
        <polyline
          points={Array.from({ length: 221 }, (_, i) => 2 * i + 30 + "," + Y((i - 110) / 110 + 0.5)).join(" ")}
          stroke={blue}
          strokeWidth="3"
          fill="none"
        />
        <path
          d={`M30 ${Y(0.5) + 300 * exact} L470 ${Y(0.5) - 300 * exact}`}
          stroke="currentColor"
          strokeDasharray="4 4"
        />
        <path
          d={`M30 ${Y(0.5 - eps) + 300 * n * (1 - eps)} L470 ${Y(0.5 + eps) - 300 * n * (1 - eps)}`}
          stroke={orange}
          strokeWidth="2"
        />
        {[-1, 1].map((d) => (
          <circle key={d} r="6" fill={orange} cx={250 + 220 * d * eps} cy={Y(0.5 + d * eps)} />
        ))}
        <text x="250" y="266" textAnchor="middle">
          w = 0.5
        </text>
        <text x="35" y="22">
          L(w)
        </text>
      </svg>
      <Slider name="步距 ε = 10 的幂次" min={-15} max={0} step={0.1} value={e} set={E} />
      <div className="nn-equation">
        反传 {exact.toFixed(7)}　差分 {n.toFixed(7)}
        <br />
        绝对误差 {Math.abs(n - exact).toExponential(2)}
      </div>
    </>
  );
}
function Circuit({ net, mode, x, y }: { net: Net; mode: Mode; x: number; y: number }) {
  const [index, select] = useState(0);
  const { a, p } = forward(net, [x, y], mode);
  const px = (l: number) => 48 + (504 * l) / net.length;
  const py = (l: number, i: number) =>
    166 + (i - (a[l].length - 1) / 2) * Math.min(86, 224 / Math.max(a[l].length - 1, 1));
  const nodes = net.flatMap((layer, l) => layer.map((w, i) => ({ l, i, w })));
  const { l: layer, i: unit, w: weights } = nodes[index] ?? nodes[0];
  return (
    <div className="nn-circuit">
      <svg viewBox="0 0 600 340" aria-label="网络连接。实线蓝色为正权重，虚线橙色为负权重，线宽随绝对值变化。">
        {a.map((_, l) => (
          <text key={l} x={px(l)} y={18} textAnchor="middle">
            {!l ? "INPUT" : l === net.length ? "PREDICT" : "H · " + l}
          </text>
        ))}
        {nodes.map(({ l, i, w }, k) =>
          w.slice(0, -1).map((v, j) => {
            const x0 = px(l),
              x1 = px(l + 1),
              mx = (x0 + x1) / 2;
            return (
              <path
                key={k + "-" + j}
                d={`M${x0} ${py(l, j)} C${mx} ${py(l, j)} ${mx} ${py(l + 1, i)} ${x1} ${py(l + 1, i)}`}
                fill="none"
                stroke={v >= 0 ? blue : orange}
                strokeWidth={Math.min(4, 0.65 + Math.abs(v) * 1.45)}
                strokeDasharray={v < 0 ? "4 3" : undefined}
                opacity={index === k ? 1 : 0.41}
              />
            );
          }),
        )}
        {a.map((r, l) =>
          r.map((v, i) => {
            const k = nodes.findIndex((n) => n.l === l - 1 && n.i === i);
            const radius = l === 0 || l === net.length ? 22 : Math.min(17, 110 / r.length);
            return (
              <g
                key={l + "-" + i}
                transform={`translate(${px(l)} ${py(l, i)})`}
                onClick={() => k >= 0 && select(k)}
                style={{ cursor: k >= 0 ? "pointer" : "default" }}
              >
                <circle r={radius} fill="var(--nn-bg)" stroke={v >= 0 ? blue : orange} strokeWidth="1.6" />
                <circle r={radius - 3} fill={v >= 0 ? blue : orange} opacity={Math.min(0.85, Math.abs(v) * 0.65)} />
                {k === index && <circle r={radius + 4} fill="none" stroke="currentColor" strokeDasharray="2 3" />}
                {(!l || l === net.length) && (
                  <text textAnchor="middle" y={radius + 20}>
                    {fmt(v)}
                  </text>
                )}
              </g>
            );
          }),
        )}
      </svg>
      <label>
        探针
        <select value={index} onChange={(e) => select(+e.target.value)}>
          {nodes.map(({ l, i }, k) => (
            <option key={k} value={k}>
              {l === net.length - 1 ? "输出" : `隐藏 ${l + 1} · 节点 ${i + 1}`}
            </option>
          ))}
        </select>{" "}
        {fmt(a[layer + 1][unit])}
      </label>
      <div className="nn-weights">
        w = [{weights.slice(0, -1).map(fmt).join(", ")}]　b = {fmt(weights[weights.length - 1])}
      </div>
      <div>蓝实线 +　橙虚线 −　｜　P(橙) = {fmt(p)}</div>
    </div>
  );
}
function Lab() {
  const [message, notify] = useState("");
  const [link, setLink] = useState("");
  useEffect(() => {
    const c = parseConfig(new URLSearchParams(location.search).get("network"));
    if (!c) return;
    K(c.kind);
    D(c.depth);
    W(c.width);
    R(c.rate);
    M(c.mode);
    L(c.reg);
    setData([...dataset(c.kind), ...c.extra]);
    N(init(c.depth, c.width));
    notify("已载入分享配置，从第 0 步开始。");
  }, []);
  async function share() {
    const config: Config = { depth, width, rate, kind, mode, reg, extra: data.slice(dataset(kind).length) };
    const url = new URL(location.href);
    url.searchParams.set("network", JSON.stringify(config));
    url.hash = "signal-8";
    try {
      await navigator.clipboard.writeText(url.href);
      notify("已复制配置链接，打开后从第 0 步开始。");
      setLink("");
    } catch {
      setLink(url.href);
      notify("复制下方配置链接，从第 0 步开始。");
    }
  }
  const [depth, D] = useState(2),
    [width, W] = useState(6),
    [mode, M] = useState<Mode>("tanh");
  const [rate, R] = useState(0.2),
    [kind, K] = useState("同心圆"),
    [pen, P] = useState(1),
    [reg, L] = useState(0);
  const [data, setData] = useState(() => dataset(kind));
  const [net, N] = useState(() => init(depth, width));
  const [history, H] = useState<number[]>([]),
    [running, play] = useState(false);
  const { loss, grad } = gradient(net, data, mode, reg);
  const max = Math.max(1, ...history, loss);
  const limit = 3000;
  const [unstable, warn] = useState(false);
  function reset(d = depth, w = width) {
    play(false);
    warn(false);
    H([]);
    N(init(d, w));
  }
  function step() {
    if (history.length >= limit) return;
    const next = update(net, grad, rate);
    if (next.some((layer) => layer.some((w) => w.some((v) => !Number.isFinite(v) || Math.abs(v) > 100)))) {
      play(false);
      warn(true);
      return;
    }
    warn(false);
    N(next);
    H([...history, loss]);
    if (history.length + 1 === limit) play(false);
  }
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(step, 42);
    return () => clearTimeout(timer);
  });
  const accuracy = data.filter(([x, y, c]) => Number(forward(net, [x, y], mode).p >= 0.5) === c).length;
  return (
    <>
      <div className="nn-row">
        {["同心圆", "异或", "双螺旋"].map((v) => (
          <button
            key={v}
            aria-pressed={kind === v}
            onClick={() => {
              K(v);
              setData(dataset(v));
              reset();
            }}
          >
            {v}
          </button>
        ))}
        <label>
          激活
          <select
            value={mode}
            onChange={(e) => {
              M(e.target.value as Mode);
              reset();
            }}
          >
            {modes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          L₂
          <select
            value={reg}
            onChange={(e) => {
              L(+e.target.value);
              reset();
            }}
          >
            {[0, 0.0001, 0.001, 0.01].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="nn-settings">
        <Slider
          name="隐藏层"
          min={1}
          max={3}
          step={1}
          value={depth}
          set={(v) => {
            D(v);
            reset(v);
          }}
        />
        <Slider
          name="每层节点"
          min={2}
          max={10}
          step={1}
          value={width}
          set={(v) => {
            W(v);
            reset(depth, v);
          }}
        />
        <Slider name="学习率" min={0.01} max={0.5} step={0.01} value={rate} set={R} />
      </div>
      <div className="nn-lab">
        <div>
          <Plane
            net={net}
            mode={mode}
            data={data}
            add={(x, y) => {
              if (data.length < 160) {
                setData([...data, [x, y, pen]]);
                reset();
              }
            }}
          />
          <div className="nn-row">
            <button aria-pressed={pen === 0} onClick={() => P(0)}>
              添蓝点
            </button>
            <button aria-pressed={pen === 1} onClick={() => P(1)}>
              添橙点
            </button>
            {data.length} / 160
          </div>
        </div>
        <Circuit
          key={depth + "-" + width}
          net={net}
          mode={mode}
          x={data[data.length - 1][0]}
          y={data[data.length - 1][1]}
        />
      </div>
      <div className="nn-row">
        {unstable && <span role="alert">更新过大，已暂停。请降低学习率或重置权重。</span>}
        <strong>第 {history.length} 步</strong>目标值 {loss.toFixed(4)}　训练准确率{" "}
        {((100 * accuracy) / data.length).toFixed(1)}%
      </div>
      <svg viewBox="0 0 640 76" aria-label="训练目标随更新次数的变化，底线为零">
        <path d="M0 74H640" stroke="currentColor" opacity=".35" />
        <polyline
          points={[...history, loss]
            .map((v, i) => (640 * i) / Math.max(32, history.length) + "," + (74 - (70 * v) / max))
            .join(" ")}
          stroke={blue}
          strokeWidth="2.5"
          fill="none"
        />
      </svg>
      <div className="nn-row">
        <button className="nn-primary" disabled={history.length >= limit} onClick={() => play(!running)}>
          {running ? "暂停" : history.length >= limit ? "已达上限" : "开始训练"}
        </button>
        <button disabled={running || history.length >= limit} onClick={step}>
          单步
        </button>
        <button onClick={() => reset()}>重置权重</button>
        <button
          onClick={() => {
            setData(dataset(kind));
            reset();
          }}
        >
          还原数据
        </button>
        <button onClick={share}>分享配置</button>
      </div>
      <div role="status">{message}</div>
      {link && <input aria-label="配置链接" value={link} readOnly onFocus={(e) => e.target.select()} />}
    </>
  );
}
export default function Lesson({ id }: { id: number }) {
  if (!id) return <Atlas />;
  if (id === 8)
    return (
      <section className="nn nn-4 not-prose">
        <Workspace title="08　/　NEURAL LAB" id="signal-8">
          <Lab />
        </Workspace>
      </section>
    );
  return (
    <Story
      id={id}
      view={(s) => {
        switch (id) {
          case 1:
            return <Single key={s} s={s} />;
          case 2:
            return <Curve key={s} s={s} />;
          case 3:
            return <Flow s={s} />;
          case 4:
            return <Loss key={s} s={s} />;
          case 5:
            return <Flow s={s + 3} />;
          case 6:
            return <Branch s={s} />;
          default:
            return <Check key={s} s={s} />;
        }
      }}
    />
  );
}
