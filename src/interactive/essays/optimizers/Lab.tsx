import { useId } from "react";
import {
  Experiment,
  FigureFrame,
  Slider,
  Observation,
  useExperiment,
  type ExperimentSpec,
  type ExperimentMetric,
} from "@kit";
import { train, methods, type Method } from "./model";
import { blue, orange, fmt, Lines } from "./Charts";

type Inputs = { k: number; degrees: number; step: number; a: Method; b: Method; alpha: number; beta: number };
const defaults: Inputs = { k: 16, degrees: 0, step: 40, a: "SGD", b: "Adam", alpha: 0.1, beta: 0.1 };
function bound(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(n)));
}
const spec: ExperimentSpec<Inputs> = {
  id: "opt-lab",
  revision: 1,
  defaults,
  normalize: (i) => ({
    k: bound(i.k, 1, 32),
    degrees: bound(i.degrees, 0, 90),
    step: bound(i.step, 0, 80),
    a: methods.includes(i.a) ? i.a : defaults.a,
    b: methods.includes(i.b) ? i.b : defaults.b,
    alpha: bound(i.alpha * 100, 1, 30) / 100,
    beta: bound(i.beta * 100, 1, 30) / 100,
  }),
};
function race(i: Inputs, side: "a" | "b") {
  return train(i, i[side], side === "a" ? i.alpha : i.beta, 80);
}
type Run = ReturnType<typeof race>;
function current(trace: Run, step: number) {
  return trace[Math.min(step, trace.length - 1)];
}
const metrics: ExperimentMetric<Inputs>[] = [
  { label: "角度", value: (i) => i.degrees },
  { label: "步数", value: (i) => i.step },
  ...(["a", "b"] as const).map((side) => ({
    label: side === "a" ? "甲 · 损失" : "乙 · 损失",
    value: (i: Inputs) => current(race(i, side), i.step).loss,
    format: (n: number | string) => fmt(+n, 5),
  })),
];
const scale = (v: number) => +(180 + v * 52).toFixed(3);

function Basin({ i, traces }: { i: Inputs; traces: Run[] }) {
  const id = "contour" + useId().replace(/\W/g, "");
  return (
    <svg
      className="op-basin"
      viewBox="0 0 360 360"
      role="img"
      aria-label={`旋转 ${i.degrees} 度的等高线，横轴 x，纵轴 y，虚线甲，实线乙。`}
    >
      <defs>
        <pattern width="52" height="52" patternUnits="userSpaceOnUse" id={id} x="24" y="24">
          <path d="M0 52V0H52" stroke="#addeff" strokeOpacity=".25" fill="none" />
        </pattern>
      </defs>
      <rect width="360" height="360" fill="#0d264b" />
      <g transform={`translate(180 180) rotate(${-i.degrees})`}>
        {Array.from({ length: 32 }, (_, j) => {
          const r = 19 * (32 - j);
          return (
            <ellipse
              key={j}
              rx={r}
              ry={r / Math.sqrt(i.k)}
              fill="#36b2ce"
              fillOpacity=".026"
              stroke="#89dcff"
              strokeOpacity={j % 4 === 0 ? 0.56 : 0.26}
              strokeWidth={j % 4 === 0 ? 1.1 : 0.65}
            />
          );
        })}
      </g>
      <rect width="360" height="360" fill={`url(#${id})`} />
      <path d="M0 180H360M180 0V360" stroke="#e3f6ff" opacity=".54" strokeDasharray="3 4" />
      <g fontFamily="Georgia" fontStyle="italic" fontSize="18" fill="white">
        <text x="341" y="172">
          x
        </text>
        <text x="189" y="20">
          y
        </text>
      </g>
      <circle
        r="4"
        cx={scale(traces[0][0].x)}
        cy={scale(-traces[0][0].y)}
        fill="#fff"
        stroke="#0d264b"
        strokeWidth="2"
      />
      <circle r="7" cx="180" cy="180" fill="none" stroke="#fff" opacity=".8" />
      {traces.map((trace, j) => {
        const color = j ? "#ffb154" : "#f3fffe";
        const end = current(trace, i.step);
        return (
          <g key={j}>
            <path
              d={
                "M" +
                trace
                  .slice(0, i.step + 1)
                  .map((p) => scale(p.x) + "," + scale(-p.y))
                  .join("L")
              }
              fill="none"
              stroke={color}
              strokeWidth="2.7"
              strokeDasharray={j ? undefined : "5 4"}
              strokeLinejoin="round"
            />
            <g
              transform={`translate(${scale(end.x)} ${scale(-end.y)})`}
              stroke={color}
              fill="#0c274d"
              strokeWidth="2.8"
            >
              {j ? <circle r="4.8" /> : <rect x="-7" y="-7" width="14" height="14" />}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
export default function Lab() {
  const book = useExperiment(spec);
  const { current: i, patch } = book;
  const traces = [race(i, "a"), race(i, "b")];
  const losses = traces.map((trace) => trace.map((p) => p.loss)) as [number[], number[]];
  const max = Math.max(2, 2 * Math.ceil(Math.log10(Math.max(...losses.flat())) / 2));
  return (
    <section className="ik-scope" id={spec.id}>
      <Experiment session={book} metrics={metrics}>
        <FigureFrame
          className="op"
          number="06 / ROTATION LAB"
          title="把整座山和起点一起转动"
          caption="每格 1 个参数单位。右图（小屏下图）横轴为步数，纵轴为对数刻度损失，低于 10⁻⁸ 贴底。曲线给出完整试跑，光标和等高线图只读到所选步。"
        >
          <div className="op-actions">
            <button type="button" onClick={() => patch(defaults)}>
              原始坐标
            </button>
            <button type="button" onClick={() => patch({ ...defaults, degrees: 45 })}>
              旋转 45°
            </button>
            <button type="button" onClick={() => patch({ ...defaults, k: 20, alpha: 0.11 })}>
              越过稳定边界
            </button>
          </div>
          <div className="op-pair">
            <Basin i={i} traces={traces} />
            <div>
              <Lines
                lines={losses}
                seek={(step) => patch({ step }, "step")}
                names={["甲 · " + i.a, "乙 · " + i.b]}
                at={i.step}
                min={-8}
                max={max}
                log
                length={81}
                label="当前两组方法的损失随步数变化"
              />
              <Slider label="更新步数" min={0} max={80} value={i.step} onChange={(step) => patch({ step }, "step")} />
            </div>
          </div>
          <div className="op-controls">
            {(["a", "b"] as const).map((side, j) => {
              const lr = j ? "beta" : "alpha";
              const end = current(traces[j], i.step);
              const name = j ? "乙" : "甲";
              const best = traces[j].slice(0, i.step + 1).reduce((a, b) => (b.loss < a.loss ? b : a));
              return (
                <div className="op-run" key={side} style={{ borderColor: j ? orange : blue }}>
                  <label>
                    {name}
                    <select
                      aria-label={name + "优化器"}
                      value={i[side]}
                      onChange={(e) => patch({ [side]: e.target.value })}
                    >
                      {methods.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <output>
                    损失 <b>{fmt(end.loss, 6)}</b>
                    {end.loss > 1e6
                      ? ` · 第 ${end.t} 步超限停止`
                      : Math.max(Math.abs(end.x), Math.abs(end.y)) > 180 / 52
                        ? " · 画面外"
                        : ""}
                  </output>
                  <span className="op-best">
                    迄今最低 · 第 {best.t} 步　{fmt(best.loss, 6)}
                  </span>
                  <Slider
                    label={name + "学习率"}
                    min={0.01}
                    max={0.3}
                    step={0.01}
                    value={i[lr]}
                    onChange={(v) => patch({ [lr]: v }, lr)}
                  />
                </div>
              );
            })}
            <Slider label="曲率比 κ" min={1} max={32} value={i.k} onChange={(k) => patch({ k }, "k")} />
            <Slider
              label="旋转角度"
              min={0}
              max={90}
              unit="°"
              value={i.degrees}
              onChange={(degrees) => patch({ degrees }, "angle")}
            />
          </div>
          <Observation label="稳定性">
            纯 SGD 的学习率需小于 2/κ ≈ {fmt(2 / i.k, 5)}。
            {i.a === "SGD" && i.alpha * i.k >= 2 ? "甲在陡轴上不再收缩。" : ""}
            {i.b === "SGD" && i.beta * i.k >= 2 ? "乙在陡轴上不再收缩。" : ""}任一路损失超过
            10⁶，只停止该路并保留末次读数。
          </Observation>
        </FigureFrame>
      </Experiment>
    </section>
  );
}
