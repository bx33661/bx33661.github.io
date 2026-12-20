import { useState } from "react";
import { useReadingStep } from "../interactive/useReadingStep";
import { Choices, Slider, fmt } from "../linear/Controls";
import { loss, seq, sigmoid } from "./model";
import "./score.css";

const titles = ["赔率", "概率", "损失"];
const ticks = [
  ["e⁻⁶", "e⁻³", "1", "e³", "e⁶"],
  ["0", "25%", "50%", "75%", "1"],
  ["0", "1.5", "3", "4.5", "6"],
];
const x = (z: number) => 62 + (z + 6) * 38;
// The odds plot uses a log axis: log(exp(z)) = z. The loss axis has
// a little headroom above 6 so the extreme points stay inside the plot.
function y(step: number, z: number, h: number) {
  const value = step === 0 ? (z + 6) / 12 : step === 1 ? sigmoid(z) : loss(z, h) / 6;
  return 238 - value * 204;
}
const line = (step: number, h: number) =>
  seq(121)
    .map((i) => {
      const z = i / 10 - 6;
      return (i ? "L" : "M") + x(z) + " " + y(step, z, h);
    })
    .join(" ");
function Graph({ step, z, hit, reading }: { step: number; z: number; hit: number; reading: string }) {
  const cx = x(z),
    cy = y(step, z, hit),
    path = line(step, hit);
  const label = ["赔率 · 对数刻度", "星团可见概率", "单夜对数损失"][step];
  return (
    <svg viewBox="0 0 548 278" role="img" aria-label={label + "，分数 " + fmt(z, 1) + "，" + reading}>
      <defs>
        <linearGradient id="lo-fill" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--ir-tint)" stopOpacity=".21" />
          <stop offset="1" stopColor="var(--ir-tint)" stopOpacity=".018" />
        </linearGradient>
      </defs>
      {seq(13).map((i) => (
        <path key={i} d={`M${x(i - 6)} 34V238`} opacity={i === 6 ? 0.28 : 0.09} stroke="currentColor" />
      ))}
      {ticks[step].map((n, i) => (
        <g key={i}>
          <path d={`M62 ${238 - i * 51}H518`} stroke="currentColor" opacity={i === 0 ? 0.32 : 0.14} />
          <text x="49" y={244 - i * 51} textAnchor="end">
            {n}
          </text>
        </g>
      ))}
      {[-6, -3, 0, 3, 6].map((n) => (
        <text key={n} x={x(n)} y="265" textAnchor="middle">
          {n}
        </text>
      ))}
      <text x="537" y="265" fontStyle="italic">
        z
      </text>
      <g key={step} className="ls-trace">
        <path fill="url(#lo-fill)" d={path + "V238H62Z"} />
        {step === 2 && (
          <path
            stroke="currentColor"
            opacity=".45"
            strokeWidth="2"
            strokeDasharray="5 6"
            fill="none"
            d={line(step, 1 - hit)}
          />
        )}
        <path stroke="var(--ir-tint)" strokeWidth="4" fill="none" d={path} />
      </g>
      <path stroke="var(--lr-red)" strokeDasharray="4 5" strokeWidth="1.8" fill="none" d={`M62 ${cy}H${cx}V238`} />
      <circle cx={cx} cy={cy} r="17" fill="var(--lr-red)" opacity=".12" />
      <circle cx={cx} cy={cy} r="7.5" stroke="var(--lr-bg)" strokeWidth="3" fill="var(--lr-red)" />
    </svg>
  );
}

export default function Score() {
  const { root, step, select } = useReadingStep();
  const [z, set] = useState(0.3);
  const [hit, change] = useState(1);
  const p = sigmoid(z),
    odds = fmt(Math.exp(z), 3),
    prob = fmt(100 * p, 1) + "%",
    cost = fmt(loss(z, hit), 4);
  const readings = [odds + " : 1", prob, cost];
  function preset(s: number, n: number) {
    select(s);
    set(n);
  }
  return (
    <section id="lo-1" className="lr lo ls-story not-prose" ref={root} aria-label="概率实验：从赔率到损失">
      <div className="ls-pin" data-reading-chart="">
        <div className="ls-sheet">
          <div className="ls-tabs" role="group" aria-label="切换图形">
            {titles.map((t, i) => (
              <button key={t} aria-pressed={i === step} onClick={() => select(i)}>
                <span>0{i + 1}</span>
                {t}
              </button>
            ))}
          </div>
          <div className="ls-output" aria-live="polite" aria-atomic="true">
            <span>{["赔率 · 对数刻度", "星团可见概率", "单夜对数损失"][step]}</span>
            <b>{readings[step]}</b>
          </div>
          <Graph step={step} z={z} hit={hit} reading={readings[step]} />
          <Slider name="分数 z" value={z} min={-6} max={6} step={0.1} set={set} display={fmt(z, 1)} />
          <div className="ls-bottom">
            <span>实际结果</span>
            <Choices
              index={hit}
              options={["实际不可见", "实际可见"]}
              set={(h) => {
                change(h);
                select(2);
              }}
            />
            <button
              onClick={() => {
                set(0.3);
                change(1);
              }}
            >
              复位
            </button>
          </div>
        </div>
      </div>
      <div className="ls-steps">
        <div data-reading-step="" aria-current={step === 0 ? "step" : undefined}>
          <small>01　/　ODDS</small>
          <h4>分数相加，赔率相乘</h4>
          <p>
            把横轴上的分数从 0 推到 1，再推到 2。每走一格，赔率都变成原来的 <i>e</i>{" "}
            倍。纵轴用了对数刻度，所以相同的倍率看起来是一样长的一段。
          </p>
          <div className="ls-math">
            <i>e</i>
            <sup>{fmt(z, 1)}</sup> ≈ <b>{odds}</b>
          </div>
          <div className="ls-presets">
            {[0, 1, 2].map((n) => (
              <button key={n} aria-pressed={z === n} onClick={() => preset(0, n)}>
                z = {n}
              </button>
            ))}
          </div>
        </div>
        <div data-reading-step="" aria-current={step === 1 ? "step" : undefined}>
          <small>02　/　PROBABILITY</small>
          <h4>同样走一格，概率呢？</h4>
          <p>横轴没变，纵轴换成了概率。试试从 0 到 1，再从 5 到 6。曲线越靠近两端，分数的变化越难撬动概率。</p>
          <div className="ls-math">
            σ({fmt(z, 1)}) = 1 / (1 + <i>e</i>
            <sup>{fmt(-z, 1)}</sup>) ≈ <b>{prob}</b>
          </div>
          <div className="ls-presets">
            {[0, 1, 5, 6].map((n) => (
              <button key={n} aria-pressed={z === n} onClick={() => preset(1, n)}>
                z = {n}
              </button>
            ))}
          </div>
        </div>
        <div data-reading-step="" aria-current={step === 2 ? "step" : undefined}>
          <small>03　/　LOG LOSS</small>
          <h4>猜错的代价有多大？</h4>
          <p>
            试着把分数设为 6，再切换实际结果。实线是当前结果的损失，虚线是相反结果的损失。分数为 {fmt(z, 1)}{" "}
            时，可见概率是 {prob}。
          </p>
          <div className="ls-math">
            −ln({hit ? "p" : "1 − p"}) ≈ <b>{cost}</b>
          </div>
          <p>
            实际{hit ? "可见" : "不可见"}（<i>h</i> = {hit}），损失对分数的导数 <i>p − h</i> ≈ <b>{fmt(p - hit, 4)}</b>
            。{hit ? "它是负数，增大分数能减小损失。" : "它是正数，减小分数能减小损失。"}
          </p>
          <div className="ls-presets">
            <button onClick={() => preset(2, 6)}>z = 6</button>
            <button
              onClick={() => {
                select(2);
                change(1 - hit);
              }}
            >
              换成{hit ? "不可见" : "可见"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
