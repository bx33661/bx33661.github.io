import { useState } from "react";
import type { train } from "./tiles";
export const windows = [
  ["雪峰", 10, 4],
  ["天空", 3, 1],
  ["日轮", 17, 5],
  ["湖面", 21, 13],
] as const;
const num = (v: number) => v.toFixed(2);
function Patch({
  values,
  label,
  heat,
  index,
  pick,
}: {
  values: number[];
  label: string;
  heat?: boolean;
  index: number;
  pick?: (j: number) => void;
}) {
  return (
    <div>
      <div className="pc-patch">
        {values.map((v, i) => {
          const style = {
            background: heat ? "hsl(22 95% " + Math.min(82, 8 + v * 1.1) + "%)" : "hsl(235 10% " + v / 2.55 + "%)",
          };
          return pick ? (
            <button
              key={i}
              style={style}
              aria-label={"第 " + (Math.floor(i / 8) + 1) + " 行，第 " + ((i % 8) + 1) + " 列"}
              aria-pressed={index === i}
              tabIndex={i === index ? 0 : -1}
              onKeyDown={(e) => {
                const delta = ({ ArrowLeft: -1, ArrowRight: 1, ArrowDown: 8, ArrowUp: -8 } as Record<string, number>)[
                  e.key
                ];
                if (!delta) return;
                e.preventDefault();
                const next = Math.min(63, Math.max(0, i + delta));
                pick(next);
                (e.currentTarget.parentElement?.children[next] as HTMLElement)?.focus();
              }}
              onClick={() => pick(i)}
            />
          ) : (
            <i key={i} style={style} data-mark={index === i} />
          );
        })}
      </div>
      <div className="pc-read">
        {label}
        <b>{num(values[index])}</b>
      </div>
    </div>
  );
}
export default function Microscope({
  data,
  k,
  set,
  tile,
  choose,
}: {
  data: ReturnType<typeof train>;
  k: number;
  set: (n: number) => void;
  tile: number;
  choose: (i: number) => void;
}) {
  const [j, pick] = useState(27);
  const [name, x, y] = windows[tile],
    block = data.inspect(y * 32 + x, k);
  const [rank, focus] = useState(0);
  const delta = block.weights[rank] * data.basis[rank][j];
  return (
    <section className="pc-micro">
      <header>
        <div>
          <small>05B　/　PIXEL INSPECTOR</small>
          <h3>拆开一个 8 × 8 图块</h3>
        </div>
        <div className="pc-buttons">
          {windows.map(([title], i) => (
            <button key={title} aria-pressed={i === tile} onClick={() => choose(i)}>
              {title}
            </button>
          ))}
        </div>
      </header>
      <div className="pc-microwork">
        <div>
          <div className="pc-patches">
            <Patch label="原值" values={block.source} index={j} pick={pick} />
            <Patch label="重建" values={block.output} index={j} />
            <Patch label="绝对误差" values={block.errors} index={j} heat />
          </div>
          <div className="pc-read">
            <span>{name} · 整块 RMSE</span>
            <b>{num(block.rmse)}</b>
          </div>
          <div className="pc-pickers">
            <label>
              行
              <select
                aria-label="像素行"
                value={Math.floor(j / 8)}
                onChange={(e) => pick(8 * Number(e.target.value) + (j % 8))}
              >
                {Array.from({ length: 8 }, (_, v) => (
                  <option key={v} value={v}>
                    {v + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              列
              <select
                aria-label="像素列"
                value={j % 8}
                onChange={(e) => pick(8 * Math.floor(j / 8) + Number(e.target.value))}
              >
                {Array.from({ length: 8 }, (_, v) => (
                  <option key={v} value={v}>
                    {v + 1}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                pick(27);
                focus(0);
                choose(0);
                set(8);
              }}
            >
              复位 ↺
            </button>
          </div>
          <p>点左图换像素。三张图的方框指向同一位置；右图越亮，误差越大。数值取自上色和裁剪之前。</p>
        </div>
        <div>
          <div className="pc-read">
            第 {Math.floor(j / 8) + 1} 行，第 {(j % 8) + 1} 列 <b>均值 {num(data.mean[j])}</b>
          </div>
          <div className="pc-coefs">
            {block.weights.slice(0, 8).map((v, i) => (
              <button key={i} aria-pressed={rank === i} data-muted={i >= k} onClick={() => focus(i)}>
                <span>PC{i + 1}</span>
                {num(v)}
              </button>
            ))}
          </div>
          <label className="pc-range">
            检查主轴
            <input type="range" min="1" max="64" value={rank + 1} onChange={(e) => focus(+e.target.value - 1)} />
            <b>PC{rank + 1}</b>
          </label>
          <div className="pc-math">
            <span>图块得分 × 轴上该像素的权重</span>
            <strong>
              {num(block.weights[rank])} × {data.basis[rank][j].toFixed(5)} ≈ {num(delta)}
            </strong>
            <span>
              {rank >= k ? "这项还没有加入重建。" : "这项已计入。"}均值 + 前 {k} 项 ≈ {num(block.output[j])}
            </span>
          </div>
          <div className="pc-buttons">
            <button onClick={() => set(rank)}>只留前 {rank} 项</button>
            <button onClick={() => set(rank + 1)}>加上 PC{rank + 1}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
