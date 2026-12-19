import { useState } from "react";
import { colors, d2, solve, start, trialSeries } from "./model";
import { town, Range, cost } from "./Lab";
import { letter, MapView } from "./Map";

const frames = solve(town, start);
const switches = frames[2].labels.flatMap((v, i) => (v !== frames[0].labels[i] ? [i] : []));
export function Audit() {
  const [phase, show] = useState(1),
    [home, pick] = useState(switches[0]);
  const current = frames[phase],
    p = town[home];
  const assigned = current.labels[home],
    winner = phase === 0 ? assigned : frames[2].labels[home];
  const prices = current.centers.map((c) => d2(c, p) / 3600);
  const saving = prices[frames[0].labels[home]] - prices[winner];
  const next = switches.find((i) => i > home) ?? switches[0];
  return (
    <section id="km-audit" className="km km-audit not-prose">
      <header>
        <div>
          <small>03B　/　TRACE A SAMPLE</small>
          <h3>追踪一户人家的账单</h3>
        </div>
        <div className="km-row">
          {["① 初次分组", "② 搬站", "③ 换站"].map((s, i) => (
            <button key={s} aria-pressed={i === phase} onClick={() => show(i)}>
              {s}
            </button>
          ))}
        </div>
      </header>
      <div className="km-ledger">
        <div>
          <MapView state={current} points={town} cells={phase !== 1} probe={home} inspect={pick} />
          <Range label="住户编号" value={home + 1} min={1} max={town.length} set={(n) => pick(n - 1)} />
          <div className="km-row">
            <button onClick={() => pick(next)}>下一户换站者 →</button>
            <button
              onClick={() => {
                pick(6);
                show(1);
              }}
            >
              回到 7 号
            </button>
          </div>
        </div>
        <div>
          <div className="km-status">
            <small>住户 #{home + 1}</small>
            <span>
              坐标 ({cost(p.x / 60)}, {cost(p.y / 60)}) km
            </span>
          </div>
          <div className="km-ledger-table">
            <div>
              <span>站点</span>
              <span>距离 km</span>
              <span>平方 km²</span>
              <span>分配</span>
            </div>
            {prices.map((v, i) => (
              <div key={i} data-chosen={i === assigned}>
                <strong>
                  <i style={{ background: colors[i] }} />
                  {letter(i)}
                </strong>
                <span>{Math.sqrt(v).toFixed(3)}</span>
                <span>{v.toFixed(3)}</span>
                <span>{i === assigned ? "当前" : i === winner ? "最近" : "—"}</span>
              </div>
            ))}
          </div>
          <p aria-live="polite">
            {!phase
              ? "从三个平方距离里挑最小的。这一户先归 " + letter(assigned) + " 站。"
              : !saving
                ? "新站址没有改变这户的最近站。试试「下一户换站者」。"
                : phase === 1
                  ? "仍归 " + letter(assigned) + " 站，但 " + letter(winner) + " 已经更近。现在只许搬站，不许换组。"
                  : "从 " +
                    letter(frames[0].labels[home]) +
                    " 换到 " +
                    letter(assigned) +
                    "，这户的贡献减少了 " +
                    saving.toFixed(3) +
                    " km²。"}
          </p>
          <div className="km-totals">
            <span>
              全城 J <b>{cost(current.cost)}</b>
            </span>
            <span>
              换站户数 <b>{phase === 2 ? switches.length : 0}</b>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
const trials = [trialSeries(town, false), trialSeries(town, true)];
const best = Math.min(...trials.flat());
export function Trials() {
  const [n, set] = useState(48);
  const [seed, choose] = useState(2);
  return (
    <section id="km-trials" className="km km-audit not-prose">
      <header>
        <div>
          <small>04B　/　REPEATED STARTS</small>
          <h3>换一批起点，结论还成立吗？</h3>
        </div>
        <div className="km-row">
          {[2, 12, 48].map((i) => (
            <button
              key={i}
              aria-pressed={n === i}
              onClick={() => {
                set(i);
                choose(Math.min(i, seed));
              }}
            >
              前 {i} 次
            </button>
          ))}
        </div>
      </header>
      <div className="km-trialgrid">
        {trials.map((row, j) => {
          const vals = row.slice(0, n);
          const misses = vals.flatMap((v, i) => (v - best > 1e-6 ? [i + 1] : []));
          return (
            <div key={j}>
              <div className="km-status">
                <strong>{j ? "K-means++" : "随机选点"}</strong>
                <b>
                  {n - misses.length} / {n} 次命中
                </b>
              </div>
              <div className="km-tiles">
                {row.map((v, i) => (
                  <button
                    key={i}
                    disabled={i >= n}
                    tabIndex={-1}
                    aria-label={(j ? "K-means++" : "随机选点") + " · 种子 " + (i + 1)}
                    aria-pressed={seed === i + 1}
                    onClick={() => choose(i + 1)}
                    data-hit={i >= n ? "off" : v - best < 1e-6 ? "yes" : "no"}
                    title={"种子 " + (i + 1) + " · J = " + cost(v)}
                  />
                ))}
              </div>
              <div className="km-status">
                平均终值 <b>{cost(vals.reduce((a, b) => a + b) / n)}</b>
              </div>
              <p>未命中的种子：{misses.join("、") || "无"}</p>
            </div>
          );
        })}
      </div>
      <div className="km-replay">
        <Range label="对照种子" min={1} max={n} value={seed} set={choose} />
        <div aria-live="polite">
          随机 <b>{cost(trials[0][seed - 1])}</b>　K-means++ <b>{cost(trials[1][seed - 1])}</b>
        </div>
      </div>
      <div className="km-key">
        每行 12 个种子，按编号排列。实心为命中最低观测值 {cost(best)}，斜纹为未命中，空格为未纳入。
      </div>
    </section>
  );
}
