import { useMemo, useState, type ReactNode } from "react";
import { Choices, Slider, fmt } from "../linear/Controls";
import Score from "./Score";
import Workspace from "../interactive/Workspace";
import {
  names,
  bins,
  fit,
  metrics,
  predict,
  quality,
  reference,
  seq,
  sigmoid,
  sweep,
  test,
  tiny,
  train,
  update,
  valid,
  type Forecast,
} from "./model";
const teal = "var(--lr-sea)",
  orange = "var(--lr-red)";
const pct = (x: number | null) => (x === null ? "未定义" : fmt(100 * x, 1) + "%");
function Row({ name, value }: { name: string; value: ReactNode }) {
  return (
    <div className="lr-read">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  );
}
const X = (v: number) => 54 + 420 * v,
  Y = (v: number) => 294 - v * 254;
const d = (points: number[][]) => points.map(([x, y], i) => (i ? "L" : "M") + X(x) + " " + Y(y)).join("");
function Curve({
  title,
  left = "0",
  right = "1",
  top = "1",
  bottom = "0",
  children,
}: {
  title: string;
  left?: string;
  right?: string;
  top?: string;
  bottom?: string;
  children: ReactNode;
}) {
  return (
    <svg className="lr-chart lo-chart" viewBox="0 0 520 345" role="img" aria-label={title}>
      {seq(11).map((i) => (
        <path
          key={i}
          d={`M54 ${Y(i / 10)}H474M${X(i / 10)} 40V294`}
          stroke="currentColor"
          opacity={i % 5 ? 0.07 : 0.24}
        />
      ))}
      <text x="52" y="326">
        {left}
      </text>
      <text x="477" y="326" textAnchor="end">
        {right}
      </text>
      <text x="46" y="48" textAnchor="end">
        {top}
      </text>
      <text x="46" y="298" textAnchor="end">
        {bottom}
      </text>
      <text x="264" y="326" textAnchor="middle">
        {title}
      </text>
      {children}
    </svg>
  );
}
function Mark({ x, y }: { x: number; y: number }) {
  return (
    <g stroke={orange}>
      <path d={`M54 ${Y(y)}H${X(x)}V294`} strokeDasharray="4 5" fill="none" strokeWidth="2" />
      <circle cx={X(x)} cy={Y(y)} r="8" fill={orange} stroke="var(--lr-bg)" strokeWidth="3" />
    </g>
  );
}
function Line({ points, alt = false }: { points: number[][]; alt?: boolean }) {
  return <path d={d(points)} fill="none" stroke={alt ? orange : teal} strokeWidth="3.5" strokeLinejoin="round" />;
}
function Train() {
  const [sep, choose] = useState(0),
    [step, set] = useState(0),
    [l, toggle] = useState(0);
  const nights = tiny(!!sep),
    lambda = l * 0.2,
    w = fit(nights, lambda, step, 1);
  const rows = predict(nights, w),
    { grad, next } = update(nights, w, lambda, 1);
  return (
    <>
      <div>
        <Curve title="晴空度偏移 u" left="−3" right="+3">
          <Line points={seq(121).map((i) => [i / 120, sigmoid(w[1] * (i / 20 - 3))])} />
          {rows.map(({ x, p, hit }) => (
            <g key={x} transform={`translate(${X((x - 2) / 6)},0)`}>
              <path d={`M0 ${Y(hit)}V${Y(p)}`} stroke={orange} strokeWidth="2" strokeDasharray="4 4" />
              <circle cy={Y(hit)} r="7" fill={orange} />
              <circle cy={Y(p)} r="5" fill={teal} />
            </g>
          ))}
        </Curve>
        <div className="lr-table">
          <div>
            <span>u</span>
            <span>标签</span>
            <span>概率</span>
            <span>p − h</span>
            <span>梯度项</span>
          </div>
          {rows.map((r) => (
            <div key={r.x}>
              <span>{r.x - 5}</span>
              <span>{r.hit}</span>
              <span>{fmt(r.p)}</span>
              <span>{fmt(r.p - r.hit)}</span>
              <span>{fmt((r.p - r.hit) * (r.x - 5))}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="lr-tools">
        <Choices
          options={["交错样本", "完全可分"]}
          index={sep}
          set={(i) => {
            choose(i);
            set(0);
          }}
        />
        <Choices
          options={["无惩罚", "L2 · 0.2"]}
          index={l}
          set={(i) => {
            toggle(i);
            set(0);
          }}
        />
        <Slider name="迭代轮次" value={step} max={200} set={set} />
        <Row name="当前斜率 w" value={fmt(w[1], 4)} />
        <Row name="训练目标" value={fmt(quality(rows).ce + (lambda * w[1] ** 2) / 2, 5)} />
        <Row name="平均梯度 + λw" value={fmt(grad[1], 5)} />
        <Row name="下一步 w" value={fmt(next[1], 4)} />
        <div className="lr-options">
          <button className="lr-primary" disabled={step === 200} onClick={() => set(step + 1)}>
            走一步
          </button>
          <button onClick={() => set(200)}>到第 200 步</button>
          <button onClick={() => set(0)}>归零</button>
        </div>
        <div className="lr-note">
          橙点是标签，绿点是预测。表中最后一列为 (p − h)u，先取平均再加惩罚项。切换设置会从零重新训练。
        </div>
      </div>
    </>
  );
}
function Costs() {
  const [fp, F] = useState(3),
    [fn, N] = useState(1),
    [q, Q] = useState(57);
  const t = fp / (fp + fn),
    m = Math.max(fp, fn),
    p = q / 100,
    go = fp * (1 - p),
    stop = fn * p;
  return (
    <>
      <div>
        <Curve title="可见概率 → 期望代价" top={String(m)}>
          <Line
            points={[
              [0, fp / m],
              [1, 0],
            ]}
          />
          <Line
            alt
            points={[
              [0, 0],
              [1, fn / m],
            ]}
          />
          <path d={`M${X(t)} 40V294`} stroke="currentColor" strokeDasharray="5 4" strokeWidth="2" />
          <text textAnchor="middle" x={Math.min(436, Math.max(92, X(t)))} y="31">
            {pct(t)}
          </text>
          <Mark x={p} y={Math.min(go, stop) / m} />
        </Curve>
        <p className="lr-options">
          <span className="lr-common">开顶：{fmt(go)}</span>
          <span className="lr-diff">不开：{fmt(stop)}</span>
        </p>
      </div>
      <div className="lr-tools">
        <Slider name="空开一次" min={1} max={9} value={fp} set={F} />
        <Slider name="错过一次" min={1} max={9} value={fn} set={N} />
        <Slider name="可见概率" max={100} value={q} display={q + "%"} set={Q} />
        <Row name="理论阈值" value={pct(t)} />
        <div className="lr-note">
          {q * (fp + fn) === 100 * fp
            ? "两者期望代价相同，约定开顶。"
            : (p >= t ? "开顶" : "不开顶") + "的期望代价更低，相差 " + fmt(Math.abs(go - stop)) + "。"}{" "}
          这里假设概率可信，正确决策的代价为零。
        </div>
      </div>
    </>
  );
}
const labels = ["成功 TP", "空开 FP", "错过 FN", "关对 TN"];
function Confusion() {
  const [cut, set] = useState(50),
    [group, choose] = useState(1);
  const rows = predict(valid, reference),
    t = cut / 100;
  const m = metrics(rows, t, 3);
  const selected = rows.map(({ p, hit }) => (p >= t ? 0 : 2) + 1 - hit);
  return (
    <>
      <div>
        <div className="lo-nights">
          {rows.map(({ hit, p }, i) => (
            <span
              key={i}
              title={`第 ${i + 1} 夜 · ${pct(p)} · ${hit ? "可见" : "不可见"}`}
              data-hit={hit}
              data-lit={selected[i] === group}
            >
              {hit ? "✦" : "○"}
            </span>
          ))}
        </div>
        <p>80 个模拟夜晚，按记录顺序排列。✦ 实际可见，○ 实际不可见。点选矩阵中的一格，高亮对应夜晚。</p>
      </div>
      <div className="lr-tools">
        <Slider name="开顶阈值" value={cut} max={100} display={cut + "%"} set={set} />
        <div className="lo-matrix">
          {[m.tp, m.fp, m.fn, m.tn].map((n, i) => (
            <button key={i} aria-pressed={i === group} onClick={() => choose(i)}>
              {labels[i]}
              <b>{n}</b>
            </button>
          ))}
        </div>
        <Row name="精确率 / 召回率" value={pct(m.precision) + " / " + pct(m.recall)} />
        <Row name="假阳性率" value={pct(m.fpr)} />
        <Row name="总代价 · 3 FP + FN" value={m.total} />
      </div>
    </>
  );
}
function Calibrate() {
  const [k, set] = useState(1);
  const rows = predict(valid, reference, k),
    q = quality(rows),
    parts = bins(rows);
  return (
    <>
      <div>
        <Curve title="平均预测 → 实际频率">
          <path d="M54 294L474 40" stroke="currentColor" strokeDasharray="6 6" />
          {parts.map(
            ({ n, p, obs }, i) =>
              n > 0 && (
                <g key={i}>
                  <path d={`M${X(p)} ${Y(p)}V${Y(obs)}`} stroke={orange} strokeWidth="3" />
                  <circle cx={X(p)} cy={Y(obs)} r={Math.sqrt(n) * 3} fill={teal} opacity=".82" />
                </g>
              ),
          )}
        </Curve>
        <p>圆面积表示样本数。虚线代表预测和频率一致。橙线是每组的偏差，空组不画。</p>
      </div>
      <div className="lr-tools">
        <Slider name="分数倍率" min={0.5} max={3} step={0.1} value={k} display={fmt(k, 1) + " ×"} set={set} />
        <div className="lo-bins">
          <div>
            <span>区间 %</span>
            <span>夜数</span>
            <span>预测</span>
            <span>实际</span>
          </div>
          {parts.map(({ n, p, obs }, i) => (
            <div key={i}>
              <span>
                {20 * i}–{20 * i + 20}
              </span>
              <span>{n}</span>
              <span>{n ? pct(p) : "—"}</span>
              <span>{n ? pct(obs) : "—"}</span>
            </div>
          ))}
        </div>
        <Row name="ROC AUC" value={fmt(q.auc, 4)} />
        <Row name="Brier 分数" value={fmt(q.brier, 4)} />
        <Row name="平均对数损失" value={fmt(q.ce, 4)} />
      </div>
    </>
  );
}
function download(rows: Forecast[]) {
  const csv = [
    "night,clear,stable,visible,logit,probability",
    ...rows.map((r, i) => [i + 1, r.x, r.y, r.hit, r.z, r.p].join(",")),
  ].join("\n");
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.href = url;
  a.download = "observatory-validation.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const penalties = [0, 0.02, 0.2, 2];
function Lab() {
  const [view, show] = useState(0),
    [cut, set] = useState(50),
    [l, choose] = useState(0),
    [cost, price] = useState(3),
    [locked, lock] = useState(false);
  const w = useMemo(() => fit(train, penalties[l]), [l]);
  const rows = useMemo(() => predict(valid, w), [w]);
  const { curve, best, roc } = useMemo(() => sweep(rows, cost), [rows, cost]);
  const m = curve[cut],
    q = quality(rows);
  const max = Math.max(...curve.map((v) => v.total));
  const final = locked ? metrics(predict(test, w), cut / 100, cost) : null;
  return (
    <div className="lr lo lr-panel not-prose">
      <Workspace id="lo-lab" title="06　/　NIGHT LAB">
        <div className="lr-grid">
          <div>
            <Choices options={["验证代价", "ROC 曲线"]} index={view} set={show} />
            {view ? (
              <Curve title="假阳性率 → 召回率">
                <path d="M54 294L474 40" stroke="currentColor" strokeDasharray="5 6" />
                <Line points={roc.map((r) => [r.fpr, r.recall])} />
                <Mark x={m.fpr} y={m.recall} />
              </Curve>
            ) : (
              <Curve title="阈值 → 验证总代价" top={String(max)}>
                <Line points={curve.map((v) => [v.i / 100, v.total / max])} />
                <circle
                  cx={X(best.i / 100)}
                  cy={Y(best.total / max)}
                  r="12"
                  fill="none"
                  stroke={teal}
                  strokeWidth="2"
                />
                <Mark x={cut / 100} y={m.total / max} />
              </Curve>
            )}
            <p>
              {view
                ? "每个折点对应一组不同的开顶名单。虚线为随机排序的参考线。"
                : "绿圈为网格中代价最低的点，并列选最小阈值。橙点是当前方案。"}{" "}
              验证 AUC：{fmt(q.auc, 4)}。
            </p>
            <details>
              <summary>复核 48 夜拟合参数与 80 夜预测</summary>
              <p>
                截距 {fmt(w[0], 5)}　晴空度 {fmt(w[1], 5)}　稳定度 {fmt(w[2], 5)}。两项读数均减 5，学习率 0.18，整批更新
                400 步。
              </p>
              <button onClick={() => download(rows)}>导出验证集 CSV</button>
            </details>
          </div>
          <div className="lr-tools">
            <small>惩罚系数 λ　/　L2</small>
            <Choices options={penalties.map(String)} set={choose} index={l} disabled={locked} />
            <Slider name="空开代价" min={1} max={9} value={cost} set={price} disabled={locked} />
            <Slider name="开顶阈值" max={100} value={cut} display={cut + "%"} set={set} disabled={locked} />
            <Row name="空开 / 错过" value={m.fp + " / " + m.fn} />
            <Row name="验证代价 · 80 夜" value={m.total + "　(" + fmt(m.total / 80, 3) + " / 夜)"} />
            <div className="lr-options">
              <button disabled={locked} onClick={() => set(best.i)}>
                取验证最优
              </button>
              <button className="lr-primary" disabled={locked} onClick={() => lock(true)}>
                锁定并测试
              </button>
              <button
                onClick={() => {
                  lock(false);
                  show(0);
                  set(50);
                  choose(0);
                  price(3);
                }}
              >
                重置
              </button>
            </div>
            <div role="status" className="lr-note">
              {final ? (
                <>
                  <b>
                    测试代价 · 200 夜：{final.total}（{fmt(final.total / 200, 3)} / 夜）
                  </b>
                  <br />
                  空开 {final.fp} 次，错过 {final.fn} 次。重置不会更换测试集。
                </>
              ) : (
                "错过一次计 1。调好参数后再查看独立测试集，比较每夜代价。"
              )}
            </div>
          </div>
        </div>
      </Workspace>
    </div>
  );
}
const panels = [Score, Train, Costs, Confusion, Calibrate, Lab];
export default function Essay({ id }: { id: number }) {
  const Panel = panels[id - 1];
  if (id === 1 || id === 6) return <Panel />;
  return (
    <section id={"lo-" + id} className="lr lo lr-panel not-prose" aria-label={names[id - 1] + "实验"}>
      <div className="lr-grid">
        <Panel />
      </div>
    </section>
  );
}
