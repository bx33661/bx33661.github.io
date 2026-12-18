import { useState } from "react";
import { avg, fit, mse, predict, train, weight, type Row } from "./model";
import { blue, Buttons, FitPlot, fmt, gold, green, Slider, usePlayer } from "./Charts";

function Bins() {
  const [bins, set] = useState(8);
  const bin = (x: number) => Math.floor(((x - 40) * bins) / 100);
  const data = train.map((p) => ({ x: [bin(p.x[0])], y: p.y }));
  const tree = fit(data, { depth: 2 });
  const fn = (x: number[]) => predict(tree, [bin(x[0])]);
  const counts = Array.from({ length: bins }, (_, i) => data.filter((r) => r.x[0] === i).length);
  return (
    <>
      <FitPlot fn={fn} />
      <div className="tm-hist">
        {counts.map((n, i) => (
          <span key={i} style={{ height: (n / Math.max(...counts)) * 90 + "%" }}>
            {n}
          </span>
        ))}
      </div>
      <Slider name="等宽桶数" min={2} max={16} value={bins} onChange={set} />
      <p>
        根节点候选 {bins - 1} 个 · 深度上限 2 · MSE <b>{fmt(mse(train, fn))}</b>
      </p>
    </>
  );
}

// Isolate the scheduling policy: use the same squared error and candidate thresholds.
type Node = { id: number; rows: Row[]; cut?: number };
function candidate(node: Node, cut: number) {
  const a = node.rows.filter((p) => p.x[0] <= cut),
    b = node.rows.slice(a.length);
  const gain =
    a.length && b.length
      ? ((a.length * b.length) / node.rows.length) * (avg(a.map((r) => r.y)) - avg(b.map((r) => r.y))) ** 2
      : 0;
  return { node, cut, gain, a, b };
}
const cuts = train.slice(1).map((p) => p.x[0] - 1);
function schedule(mode: number, steps: number) {
  const nodes: Node[] = [{ id: 1, rows: train }];
  for (let k = 0; k < steps; k++) {
    const leaves = nodes.filter((n) => n.cut == null);
    let picks = leaves
      .map((n) => cuts.map((c) => candidate(n, c)).sort((a, b) => b.gain - a.gain)[0])
      .filter((p) => p.gain > 0);
    if (mode === 1) picks = picks.sort((a, b) => b.gain - a.gain).slice(0, 1);
    if (mode === 2) {
      const total = (cut: number) => leaves.reduce((s, n) => s + candidate(n, cut).gain, 0);
      const cut = [...cuts].sort((a, b) => total(b) - total(a))[0];
      picks = leaves.map((n) => candidate(n, cut));
    }
    for (const { node, cut, a, b } of picks) {
      node.cut = cut;
      nodes.push({ id: node.id * 2, rows: a }, { id: node.id * 2 + 1, rows: b });
    }
  }
  return nodes;
}
const stages = [0, 1, 2].map((m) => [0, 1, 2, 3].map((k) => schedule(m, k)));
function Mini({ mode, k }: { mode: number; k: number }) {
  const nodes = stages[mode][k];
  const x = (id: number) => {
    const n = 2 ** Math.floor(Math.log2(id));
    return (320 * (id - n + 0.5)) / n;
  };
  const y = (id: number) => 20 + Math.floor(Math.log2(id)) * 43;
  return (
    <div>
      <strong>{["按层 · Depth-wise", "逐叶 · Leaf-wise", "对称 · Symmetric"][mode]}</strong>
      <svg className="tm-plot" viewBox="0 0 320 169" role="img" aria-label={"第 " + k + " 步，内部节点标注分裂面积"}>
        {nodes.slice(1).map(({ id }) => (
          <path
            key={id}
            d={
              "M" +
              x(id >> 1) +
              " " +
              y(id >> 1) +
              "C" +
              x(id >> 1) +
              " " +
              (y(id) - 12) +
              " " +
              x(id) +
              " " +
              (y(id >> 1) + 12) +
              " " +
              x(id) +
              " " +
              y(id)
            }
            stroke="var(--tm-muted)"
            opacity=".65"
            fill="none"
            strokeWidth="1.8"
          />
        ))}
        {nodes.map(({ id, cut, rows }) => (
          <g className="tm-node" key={id} transform={"translate(" + x(id) + " " + y(id) + ")"}>
            <circle
              r={cut ? 16 : 7}
              fill={cut ? "var(--tm-ink)" : rows.length ? green : "var(--reading-border)"}
              stroke="var(--tm-paper)"
            />
            {cut && (
              <text y="5" style={{ fill: "var(--tm-paper)", fontWeight: 700 }} textAnchor="middle">
                {cut}
              </text>
            )}
            <title>{rows.length + " 套房源"}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}
function Policies({ step }: { step: number }) {
  const { k, controls } = usePlayer(step === 1 ? 1 : 3, 3, 950);
  const [mode, set] = useState(step - 1);
  const nodes = stages[mode][k];
  return (
    <>
      <Buttons labels={["XGBoost", "LightGBM", "CatBoost"]} value={mode} onChange={set} />
      <div className="tm-mini">
        {[0, 1, 2].map((i) => (
          <div key={i} data-active={i === mode}>
            <Mini mode={i} k={k} />
          </div>
        ))}
      </div>
      {controls}
      <p>
        第 {k} 步 · {nodes.filter((n) => !n.cut).length} 个叶位 ·{" "}
        {["同层各找各的阈值", "每步只分一个叶子", "整层用同一个阈值，灰点为空叶"][mode]}
      </p>
      <p>
        分裂面积（㎡）：
        {nodes
          .filter((n) => n.cut)
          .map((n) => n.cut)
          .join(" / ") || "尚未分裂"}
      </p>
    </>
  );
}
function Ordered() {
  const [k, set] = useState(3);
  const prices = [115, 135, 110, 216, 140];
  const history = prices.slice(0, k - 1);
  return (
    <>
      <p>同一小区的成交顺序 · 万元</p>
      <div className="tm-row">
        {prices.map((v, i) => (
          <button key={i} onClick={() => set(i + 1)} aria-pressed={i + 1 === k}>
            {i + 1 < k ? v : i + 1 === k ? "？" : "···"}
          </button>
        ))}
      </div>
      <Slider name="当前记录" value={k} max={5} onChange={set} />
      <p>
        前 {k - 1} 条 + 一条 150 万先验 → <b>{fmt(avg([...history, 150]))} 万</b>
      </p>
      <p>若把当前成交价 {prices[k - 1]} 万也算进去，特征就提前看到了自己的答案。</p>
    </>
  );
}
export function Growth({ step }: { step: number }) {
  return step === 0 ? <Bins /> : step === 4 ? <Ordered /> : <Policies step={step} />;
}
export function Penalty({ step }: { step: number }) {
  const [a, setA] = useState([0, 2, 2][step]),
    [l, setL] = useState(step === 2 ? 1 : 0);
  return (
    <>
      <p>四个叶子 · 横条长度表示修正量（万）</p>
      {[8, 3, 1, -0.5].map((v, i) => {
        const w = weight(v, 1, a, l);
        return (
          <div key={v} className="tm-weight">
            <span>
              叶 {i + 1}　{v}
            </span>
            <div>
              {[v, w].map((n, j) => (
                <i
                  key={j}
                  style={{
                    left: 15 + Math.min(0, n) * 10 + "%",
                    width: Math.abs(n) * 10 + "%",
                    background: j ? gold : blue,
                  }}
                />
              ))}
            </div>
            <b>{fmt(w)}</b>
          </div>
        );
      })}
      <Slider name="L1 · α" value={a} min={0} step={0.5} max={8} onChange={setA} />
      <Slider name="L2 · λ" value={l} min={0} step={0.5} max={8} onChange={setL} />
      <p>
        蓝：原始　橙：正则后　<b>{[8, 3, 1, -0.5].filter((v) => Math.abs(v) <= a).length} 个归零</b>
      </p>
      <button
        onClick={() => {
          setA(0);
          setL(0);
        }}
      >
        移除惩罚
      </button>
    </>
  );
}
