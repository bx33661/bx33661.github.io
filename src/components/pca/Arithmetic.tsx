import { useState } from "react";
import { example, reconstruct, type Point } from "./model";
const pair = (p: Point) => "(" + +p.x.toFixed(2) + ", " + +p.y.toFixed(2) + ")";
const rows = example.points.map(({ x, y }) => ({ x: x + example.mean.x, y: y + example.mean.y }));
const labels = "ABCD";
export default function Arithmetic() {
  const [index, pick] = useState(0),
    [k, set] = useState(1);
  const f = reconstruct(rows[index], k);
  return (
    <section className="pc pc-panel pc-arithmetic not-prose" id="pc-arithmetic">
      <header>
        <div>
          <small>02B　/　WORKED EXAMPLE</small>
          <h3>四个样本，两根新坐标轴</h3>
        </div>
        <div className="pc-buttons">
          {[0, 1, 2].map((n, i) => (
            <button key={n} aria-pressed={n === k} onClick={() => set(n)}>
              {["只记均值", "保留 PC1", "两轴都留"][i]}
            </button>
          ))}
        </div>
      </header>
      <div className="pc-grid">
        <div>
          <div className="pc-samples">
            <div>
              <span>样本</span>
              <span>原坐标</span>
              <span>减均值</span>
              <span>PC1</span>
              <span>PC2</span>
            </div>
            {rows.map((p, i) => {
              const r = reconstruct(p, k);
              return (
                <button key={i} aria-pressed={i === index} onClick={() => pick(i)}>
                  <b>{labels[i]}</b>
                  <span>{pair(p)}</span>
                  <span>{pair(r.centered)}</span>
                  {r.scores.map((v, j) => (
                    <span key={j} style={{ textDecoration: j >= k ? "line-through" : "none" }}>
                      {v.toFixed(2)}
                    </span>
                  ))}
                </button>
              );
            })}
          </div>
          <div className="pc-read">
            样本 {labels[index]} 的重建坐标<b>{pair(f.point)}</b>
          </div>
          <div className="pc-read">
            这个点的平方误差<b>{+f.error.toFixed(2)}</b>
          </div>
          <p>点选一行，查看对应的投影。划掉的分数不参与重建。试试 A 和 B，为什么只保留 PC1 时两者重合？</p>
        </div>
        <svg className="pc-scope" viewBox="0 0 400 324" aria-label="以均值为原点，实心圆为原始点，方块为重建点">
          <g transform="translate(200 162)">
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d={`M-152 ${(i - 4) * 32}h304M${(i - 4) * 32} -132v264`}
                stroke="currentColor"
                opacity=".1"
              />
            ))}
            <path d="M-128 128L128 -128" stroke="var(--pc-dot)" strokeWidth="2" />
            <path d="M-128 -128L128 128" stroke="var(--pc-ray)" strokeDasharray="6 4" strokeWidth="2" />
            <g fill="currentColor" fontSize="15">
              <text x="131" y="-124">
                PC1
              </text>
              <text x="131" y="133">
                PC2
              </text>
              <text x="9" y="-1">
                μ
              </text>
            </g>
            {rows.map((p, i) => {
              const { centered, point } = reconstruct(p, k);
              const x = centered.x * 32,
                y = -centered.y * 32,
                a = (point.x - example.mean.x) * 32,
                b = (example.mean.y - point.y) * 32;
              return (
                <g key={i} opacity={index === i ? 1 : 0.46}>
                  <line x1={x} y1={y} x2={a} y2={b} stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" />
                  <circle cx={x} cy={y} r="7" fill="var(--pc-dot)" />
                  <rect x={a - 5} y={b - 5} width="10" height="10" fill="var(--pc-ray)" stroke="var(--pc-deck)" />
                  <text x={x + 11} y={y + 5} fill="currentColor" fontSize="16">
                    {labels[i]}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </section>
  );
}
