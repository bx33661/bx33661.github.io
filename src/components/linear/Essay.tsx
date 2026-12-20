import { useState } from "react";
import { range, twins, line, twinFit, orthogonal, prepare } from "./model";
import { Slider, Choices, Meter, Paper, fmt } from "./Controls";
import Cover from "./Cover";
import Lab from "./Lab";
import "./linear-essay.css";

function Least() {
  const [w, slope] = useState(2),
    [c, center] = useState(60),
    [sample, select] = useState(2);
  const f = line(w, c),
    r = f.rows[sample];
  const x = (t: number) => 300 + (t - 23) * 72,
    y = (q: number) => 325 - (q - 20) * 4.15;
  return (
    <>
      <div>
        <svg className="lr-chart" viewBox="0 0 600 365" aria-label="气温与销量散点，竖线为残差">
          <Paper />
          {[20, 40, 60, 80].map((v) => (
            <text key={v} x="31" y={y(v) - 5}>
              {v}
            </text>
          ))}
          <path d="M30 325H570" stroke="currentColor" opacity=".5" />
          <path
            d={`M${x(19.9)} ${y(c - 3.1 * w)}L${x(26.1)} ${y(c + 3.1 * w)}`}
            stroke="var(--lr-sea)"
            strokeWidth="3.2"
          />
          {f.rows.map((v, i) => (
            <g key={i} onClick={() => select(i)} style={{ cursor: "pointer" }}>
              <rect
                x={x(v.x) - 27}
                width="54"
                y="34"
                height="286"
                fill="currentColor"
                opacity={i === sample ? 0.06 : 0}
              />
              <text x={x(v.x)} y="351" textAnchor="middle">
                {v.x}°
              </text>
              <path
                d={`M${x(v.x)} ${y(v.y)}V${y(v.prediction)}`}
                stroke="var(--lr-red)"
                strokeWidth={sample === i ? 5 : 2.5}
              />
              <circle
                cx={x(v.x)}
                cy={y(v.y)}
                r={sample === i ? 10 : 7}
                fill="var(--lr-red)"
                stroke="var(--lr-bg)"
                strokeWidth="2"
              />
              <rect x={x(v.x) - 5} y={y(v.prediction) - 5} width="10" height="10" fill="var(--lr-sea)" />
            </g>
          ))}
          <text x="565" y="28" textAnchor="end">
            销量 / 杯
          </text>
        </svg>
        <div className="lr-options">
          {f.rows.map((v, i) => (
            <button key={i} onClick={() => select(i)} aria-pressed={i === sample}>
              {v.x}° · {v.y} 杯
            </button>
          ))}
        </div>
      </div>
      <div className="lr-tools">
        <small>01 / RESIDUALS</small>
        <div className="lr-number">RSS　{fmt(f.rss, 1)}</div>
        <Slider name="斜率 w" value={w} min={0} max={8} step={0.1} set={slope} />
        <Slider name="23°C 时的预测" value={c} min={45} max={65} set={center} />
        <div className="lr-options">
          <button
            onClick={() => {
              slope(4.6);
              center(55);
            }}
          >
            最小二乘解
          </button>
          <button
            onClick={() => {
              slope(0);
              center(55);
            }}
          >
            只猜均值
          </button>
          <button
            onClick={() => {
              slope(2);
              center(60);
              select(2);
            }}
          >
            复位 ↺
          </button>
        </div>
        <div className="lr-note" aria-live="polite">
          {r.x}° 这天，残差 = {r.y} − {fmt(r.prediction, 1)} = {fmt(r.error, 1)}
          <br />
          这一项贡献 {fmt(r.error ** 2)} 杯²，占总量 {fmt((100 * r.error ** 2) / f.rss, 1)}%。
        </div>
      </div>
    </>
  );
}
function Twins() {
  const [change, set] = useState(0);
  const f = twinFit(change);
  return (
    <>
      <div className="lr-table">
        <div>
          <span>天</span>
          <span>A / °C</span>
          <span>B / °C</span>
          <span>销量</span>
          <span>拟合</span>
        </div>
        {twins.map(({ x, y }, i) => (
          <div key={i} data-focus={i === 3}>
            <span>0{i + 1}</span>
            <span>{fmt(x[0], 1)}</span>
            <span>{fmt(x[1], 1)}</span>
            <span>{y + (i === 3 ? change : 0)}</span>
            <span>{fmt(f.prediction(x[0], x[1]), 1)}</span>
          </div>
        ))}
      </div>
      <div className="lr-tools">
        <small>02 / TWO SENSORS</small>
        <Slider
          name="第 4 天销量"
          min={40}
          max={64}
          value={change + 56}
          set={(n) => set(n - 56)}
          display={change + 56 + " 杯"}
        />
        <Choices
          options={["原始 56", "改成 48", "改成 40"]}
          index={[0, -8, -16].indexOf(change)}
          set={(i) => set(-8 * i)}
        />
        {f.coef.map((v, i) => (
          <Meter key={i} name={"系数 " + "AB"[i]} value={v} max={18} />
        ))}
        <div className="lr-read">
          两支都读 24°C<b>{fmt(f.prediction(24, 24))} 杯</b>
        </div>
        <div className="lr-read">
          A 读 25°C，B 读 23°C<b>{fmt(f.prediction(25, 23))} 杯</b>
        </div>
        <p>只改一条记录。观察两根色条是一起动，还是往反方向动。</p>
      </div>
    </>
  );
}
const penalties = [0, 0.002, 0.005, 0.01, 0.02, 0.04, 0.08, 0.12, 0.18, 0.32, 0.6, 1, 2, 4, 7, 12, 20, 40, 100];
function Ridge() {
  const [index, set] = useState(8),
    [change, shift] = useState(0);
  const lambda = penalties[index],
    f = twinFit(change, lambda);
  const x = (i: number) => 76 + i * 27,
    y = (v: number) => 294 - v * 2.45;
  return (
    <>
      <div>
        <svg viewBox="0 0 600 362" className="lr-chart" aria-label="两个主方向的保留比例">
          <Paper />
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <text textAnchor="end" x="65" y={y(v) + 5}>
                {v}%
              </text>
              <path d={`M76 ${y(v)}H562`} stroke="currentColor" opacity=".22" strokeDasharray="3 4" />
            </g>
          ))}
          <line x1={x(index)} x2={x(index)} y1="35" y2="305" stroke="currentColor" strokeDasharray="4 4" />
          {[7, 0.02].map((s, j) => (
            <g key={j} stroke={j ? "var(--lr-red)" : "var(--lr-sea)"}>
              <polyline
                fill="none"
                strokeWidth="3.6"
                points={penalties.map((v, i) => x(i) + "," + y((100 * s) / (s + v))).join(" ")}
              />
              <circle cx={x(index)} cy={y((100 * s) / (s + lambda))} r="8" fill="var(--lr-bg)" strokeWidth="4" />
            </g>
          ))}
          {[0, 4, 8, 11, 14, 18].map((i) => (
            <text key={i} x={x(i)} y="332" textAnchor="middle">
              {penalties[i]}
            </text>
          ))}
        </svg>
        <Slider name="惩罚 λ" max={penalties.length - 1} value={index} set={set} display={String(lambda)} />
      </div>
      <div className="lr-tools">
        <small>03 / RIDGE　·　方向保留率</small>
        <Choices
          options={["OLS", "λ = 0.02", "λ = 0.18", "λ = 7"]}
          index={[0, 4, 8, 14].indexOf(index)}
          set={(i) => set([0, 4, 8, 14][i])}
        />
        <div className="lr-read">
          <span className="lr-common">共同升温</span>
          <b>{fmt(700 / (7 + lambda), 1)}%</b>
        </div>
        <div className="lr-read">
          <span className="lr-diff">读数分歧</span>
          <b>{fmt(2 / (0.02 + lambda), 1)}%</b>
        </div>
        {f.coef.map((v, i) => (
          <Meter key={i} name={"系数 " + "AB"[i]} value={v} max={13} />
        ))}
        <div className="lr-read">
          训练 RMSE<b>{fmt(f.rmse)} 杯</b>
        </div>
        <div className="lr-read">
          A = 25，B = 23<b>{fmt(f.prediction(25, 23))} 杯</b>
        </div>
        <Choices options={["第 4 天卖 56 杯", "换成 48 杯"]} index={change === 0 ? 0 : 1} set={(i) => shift(-8 * i)} />
      </div>
    </>
  );
}
function Geometry() {
  const [mode, choose] = useState(1),
    [lambda, set] = useState(1.5);
  const [a, b] = orthogonal(lambda, mode),
    r = Math.hypot(a, b),
    t = a + b;
  const x = (v: number) => 267 + 43 * v,
    y = (v: number) => 257 - 43 * v;
  const radius = 43 * Math.hypot(4 - a, 1.5 - b);
  return (
    <>
      <div>
        <svg viewBox="0 0 560 510" className="lr-chart lr-geo" aria-label="正交特征下的损失等高线和约束边界">
          <g stroke="currentColor" opacity=".12">
            {range(9).map((i) => (
              <path key={i} d={`M${x(i - 4)} 24V485 M22 ${y(i - 4)}H538`} />
            ))}
          </g>
          <path d="M22 257H539M267 24V485" stroke="currentColor" opacity=".55" />
          <g fill="var(--lr-sea)" fillOpacity=".13" stroke="var(--lr-sea)" strokeWidth="2.5">
            {mode ? (
              <polygon
                points={[
                  [t, 0],
                  [0, t],
                  [-t, 0],
                  [0, -t],
                ]
                  .map(([u, v]) => [x(u), y(v)].join(","))
                  .join(" ")}
              />
            ) : (
              <circle cx={x(0)} cy={y(0)} r={r * 43} />
            )}
          </g>
          {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((v) => (
            <circle key={v} cx={x(4)} cy={y(1.5)} r={43 * v} fill="none" stroke="var(--lr-red)" opacity=".23" />
          ))}
          <circle cx={x(4)} cy={y(1.5)} r={radius} fill="none" stroke="var(--lr-red)" strokeWidth="2.4" />
          <path d={`M${x(4)} ${y(1.5)}L${x(a)} ${y(b)}`} stroke="currentColor" strokeDasharray="5 4" />
          <circle r="6" cx={x(4)} cy={y(1.5)} fill="var(--lr-red)" />
          <text x={x(4)} y={y(1.5) - 17} textAnchor="middle">
            OLS
          </text>
          <circle cx={x(a)} cy={y(b)} r="9" stroke="var(--lr-bg)" strokeWidth="3" fill="var(--lr-sea)" />
          <text x="514" y="246">
            w₁
          </text>
          <text x="278" y="36">
            w₂
          </text>
          <text x="243" y="281">
            0
          </text>
        </svg>
      </div>
      <div className="lr-tools">
        <small>04 / CONSTRAINTS</small>
        <Choices options={["Ridge · 圆", "Lasso · 菱形"]} index={mode} set={choose} />
        <Slider name="惩罚 λ" max={4.5} step={0.05} value={lambda} set={set} />
        <Choices
          options={["1.45", "1.50", "1.55", "4.00"]}
          index={[1.45, 1.5, 1.55, 4].indexOf(lambda)}
          set={(i) => set([1.45, 1.5, 1.55, 4][i])}
        />
        <Meter name="w₁" value={a} max={4} />
        <Meter name="w₂" value={b} max={4} />
        <div className="lr-read">
          {mode ? "L₁ 预算" : "L₂ 半径"}
          <b>{fmt(mode ? t : r)}</b>
        </div>
        <div className="lr-note">
          {!lambda
            ? "没有惩罚。两种解都停在原来的最小二乘点。"
            : !mode
              ? "圆的边界光滑，两个系数同比缩小。"
              : !a
                ? "预算为零，只剩下截距。"
                : !b
                  ? "接触点停在横轴尖角，第二个系数恰好为零。"
                  : "接触点还在斜边上，两个系数都保留。"}
        </div>
      </div>
    </>
  );
}
function Units() {
  const [unit, set] = useState(0),
    [std, scale] = useState(0),
    [mode, choose] = useState(0);
  const fits = [1, 10].map((q) => {
    const f = prepare(
      twins.map((r) => ({ x: [r.x[0], r.x[1] * q], y: r.y })),
      !!std,
    ).solve(0.18, mode / 2);
    return { a: f.coef[0], b: f.coef[1] * q, pred: f.predict([25, 23 * q]) };
  });
  const f = fits[unit];
  return (
    <>
      <div>
        <small>05 / UNIT CHECK</small>
        <div className="lr-number">{fmt(f.pred)} 杯</div>
        <p>同一天，A 读 25°C，B 读 23°C。图中系数都已折算回每升高 1°C 的效应。</p>
        <Meter name="温度 A" value={f.a} max={8} />
        <Meter name="温度 B" value={f.b} max={8} />
        <div className="lr-read">
          两种记法的预测差<b>{fmt(Math.abs(fits[0].pred - fits[1].pred))} 杯</b>
        </div>
      </div>
      <div className="lr-tools">
        <b>只换 B 的记录单位</b>
        <Choices options={["摄氏度 · 23", "十分之一度 · 230"]} index={unit} set={set} />
        <b>拟合前处理</b>
        <Choices options={["只中心化", "按列标准化"]} index={std} set={scale} />
        <b>模型 · λ 固定为 0.18</b>
        <Choices options={["Ridge", "弹性网", "Lasso"]} index={mode} set={choose} />
        <p>{std ? "单位变化在除以标准差时被抵消了。" : "切换 B 的单位，观察同一温度下预测会变多少。"}</p>
      </div>
    </>
  );
}
const views = [Cover, Least, Twins, Ridge, Geometry, Units, Lab];
export default function Essay({ id }: { id: number }) {
  const View = views[id];
  return id === 0 ? (
    <Cover />
  ) : id === 6 ? (
    <Lab />
  ) : (
    <section id={"lr-" + id} className="lr lr-panel lr-grid not-prose">
      <View />
    </section>
  );
}
