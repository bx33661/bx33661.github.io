import { useMemo, useState } from "react";
import Workspace from "../interactive/Workspace";
import { featureNames, train, simulate, validate, lambdas } from "./model";
import { fmt, Choices, Slider } from "./Controls";

function exportTraining() {
  const csv = [
    ["day", "fold", "temp_A", "temp_B", "weekend", "wind", "counter", "light", "sales"],
    ...train.map((r, i) => [i + 1, (i % 5) + 1, ...r.x, r.y]),
  ]
    .map((row) => row.join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "cold-drinks-training.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const colors = ["#c84d32", "#118681", "#8e67c5", "#c0841c", "#3773b6", "#b34c82"];
type Path = ReturnType<typeof validate>;
function Traces({ path, index, choose }: { path: Path; index: number; choose?: (i: number) => void }) {
  const [fold, show] = useState(0);
  const [expanded, expand] = useState(false);
  const [view, set] = useState(0),
    [highlight, focus] = useState(-1);
  const rows =
    view === 0
      ? [path.map((q) => q.train), path.map((q) => q.cv)]
      : featureNames.map((_, j) => path.map((q) => q.weights[j]));
  const values = rows.flat();
  const floor = Math.floor(Math.min(...values)),
    max = Math.ceil(Math.max(...values));
  const x = (i: number) => 46 + 38 * i,
    y = (v: number) => 284 - ((v - floor) * 244) / (max - floor);
  const best = path.reduce((a, b) => (a.cv <= b.cv ? a : b));
  return (
    <div className="lr-traces">
      <Choices options={["误差曲线", "系数路径"]} set={set} index={view} />
      <svg
        viewBox="-22 0 632 348"
        className="lr-chart"
        aria-label={view ? "回归系数随惩罚强度变化" : "训练、五折验证 RMSE 随惩罚强度变化"}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((p) => {
          const v = floor + p * (max - floor);
          return (
            <g key={p}>
              <path d={`M46 ${y(v)}h532`} stroke="currentColor" strokeDasharray="4 4" opacity=".3" />
              <text x="38" y={y(v) + 5} textAnchor="end">
                {fmt(v, 1)}
              </text>
            </g>
          );
        })}
        {view !== 0 && <path d={`M46 ${y(0)}h532`} stroke="currentColor" opacity=".45" />}
        {[0, 2, 5, 8, 11, 14].map((i) => (
          <text key={i} x={x(i)} y="318" textAnchor="middle">
            {lambdas[i]}
          </text>
        ))}
        <path d={`M${x(index)} 27V288`} stroke="currentColor" strokeDasharray="4 3" />
        {!view && (
          <circle
            cx={x(path.indexOf(best))}
            cy={y(best.cv)}
            r="11"
            fill="none"
            stroke="var(--lr-red)"
            strokeWidth="2"
          />
        )}
        {rows.map((row, j) => {
          const color = view ? colors[j] : j ? "var(--lr-red)" : "var(--lr-sea)";
          return (
            <g key={j} opacity={view && highlight !== -1 && highlight !== j ? 0.18 : 1}>
              <polyline
                points={row.map((v, i) => x(i) + "," + y(v)).join(" ")}
                fill="none"
                stroke={color}
                strokeWidth="3.3"
              />
              {row.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r={i === index ? 6.7 : 3.5}
                  fill={color}
                  stroke="var(--lr-bg)"
                  strokeWidth="1.3"
                />
              ))}
            </g>
          );
        })}
        {choose &&
          path.map((q, i) => (
            <rect
              key={q.lambda}
              x={x(i) - 19}
              y="20"
              width="38"
              height="300"
              fill="transparent"
              style={{ cursor: "pointer" }}
              onClick={() => choose(i)}
            />
          ))}
      </svg>
      {view ? (
        <div className="lr-pathkeys">
          {featureNames.map((v, i) => (
            <button key={i} aria-pressed={highlight === i} onClick={() => focus(i === highlight ? -1 : i)}>
              <i style={{ background: colors[i] }} />
              {v} <b>{fmt(path[index].weights[i])}</b>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="lr-options">
            <span className="lr-common">训练 RMSE</span>
            <span className="lr-diff">五折 RMSE</span>
            <span>◎ 验证最低点</span>
          </div>
          <div className="lr-folds">
            {path[index].errors.map((e, i) => (
              <button
                key={i}
                aria-pressed={fold === i}
                onClick={() => {
                  show(i);
                  expand(true);
                }}
              >
                折 {i + 1}
                <b>{fmt(Math.sqrt(e))}</b>
              </button>
            ))}
          </div>
          <button
            className="lr-foldswitch"
            aria-expanded={expanded}
            aria-controls="lr-day-log"
            onClick={() => expand(!expanded)}
          >
            {expanded ? "收起" : "展开"}折 {fold + 1} 的 6 条预测 {expanded ? "−" : "+"}
          </button>
          <div className="lr-holdout" id="lr-day-log" data-open={expanded}>
            <div>
              <span>日期</span>
              <span>实际</span>
              <span>预测</span>
              <span>残差 / 杯</span>
            </div>
            {path[index].predictions[fold].map((pred, i) => {
              const day = i * 5 + fold,
                actual = train[day].y,
                error = actual - pred;
              return (
                <div key={i}>
                  <span>#{day + 1}</span>
                  <span>{actual}</span>
                  <span>{fmt(pred)}</span>
                  <span style={{ color: error > 0 ? "var(--lr-red)" : "var(--lr-sea)" }}>
                    {error > 0 ? "+" : ""}
                    {fmt(error)}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p>
        横轴按 λ 候选值依次排列，数值间隔不相等。
        {view
          ? "点击特征名突出一条路径。系数以拟合时的单位显示。"
          : "点折号查看 6 个留出预测。红线合并五折的全部残差后计算 RMSE。"}
      </p>
    </div>
  );
}
export default function Lab() {
  const [mode, set] = useState(0),
    [std, scale] = useState(1),
    [index, select] = useState(0);
  const [round, reset] = useState(0);
  const [result, reveal] = useState<number | null>(null);
  const locked = result !== null;
  const path = useMemo(() => validate(train, mode / 2, !!std), [mode, std]);
  const best = path.reduce((a, b) => (a.cv <= b.cv ? a : b));
  const q = path[index];
  return (
    <section className="lr lr-panel not-prose">
      <Workspace id="lr-lab" title="06　/　MODEL SELECTION">
        <div className="lr-grid">
          <Traces key={round} path={path} index={index} choose={locked ? undefined : select} />
          <div className="lr-tools">
            <small>30 DAYS　/　5 FOLDS</small>
            <Choices options={["Ridge", "弹性网", "Lasso"]} index={mode} set={set} disabled={locked} />
            <Choices options={["只中心化", "折内标准化"]} index={std} set={scale} disabled={locked} />
            <Slider
              name="惩罚 λ"
              max={lambdas.length - 1}
              value={index}
              set={select}
              display={String(q.lambda)}
              disabled={locked}
            />
            <div className="lr-read">
              训练 RMSE<b>{fmt(q.train, 3)} 杯</b>
            </div>
            <div className="lr-read">
              五折 RMSE<b>{fmt(q.cv, 3)} 杯</b>
            </div>
            <div className="lr-read">
              非零系数<b>{q.weights.filter((w) => Math.abs(w) > 1e-7).length} / 6</b>
            </div>
            <div className="lr-options">
              <button onClick={() => select(path.indexOf(best))} disabled={locked}>
                取验证最优
              </button>
              <button
                className="lr-primary"
                disabled={locked}
                onClick={() => reveal(Math.sqrt(q.model.mse(simulate(91, 120))))}
              >
                锁定并测试
              </button>
            </div>
            <div className="lr-note" role="status">
              {locked ? (
                <>
                  独立 120 天 · RMSE <b>{fmt(result, 3)} 杯</b>
                  <br />
                  选择已锁定。重置后仍是同一批测试数据，仅供练习。
                </>
              ) : (
                "先用验证误差选择 λ，锁定后再看独立测试结果。"
              )}
            </div>
            <div className="lr-options">
              <button onClick={exportTraining}>导出训练集 CSV</button>
              <button
                className="lr-reset"
                onClick={() => {
                  reset(round + 1);
                  reveal(null);
                  set(0);
                  scale(1);
                  select(0);
                }}
              >
                重置实验 ↺
              </button>
            </div>
          </div>
        </div>
      </Workspace>
    </section>
  );
}
