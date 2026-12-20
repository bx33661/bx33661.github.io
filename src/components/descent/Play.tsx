import { useEffect, useState, useMemo } from "react";
import { fields, methods, simulate, type XY, type Method, type Run, regression, samples } from "./math";
import Terrain, { amber } from "./Terrain";

export function usePlay(max: number, start = 0, delay = 155) {
  const [step, set] = useState(start),
    [play, toggle] = useState(false);
  useEffect(() => {
    if (!play || step >= max) return;
    const id = setTimeout(() => set(step + 1), delay);
    return () => clearTimeout(id);
  }, [max, step, play, delay]);
  function jump(n: number) {
    toggle(false);
    set(Math.max(0, Math.min(n, max)));
  }
  function begin() {
    if (step >= max) set(0);
    toggle(!play || step >= max);
  }
  function restart() {
    set(0);
    toggle(true);
  }
  const playing = play && step < max;
  const player = (
    <div className="gd-player">
      <button disabled={!step} onClick={() => jump(step - 1)}>
        上一步
      </button>
      <button className="gd-main" onClick={begin}>
        {playing ? "暂停" : step >= max ? "↻ 重播" : "▶ 播放"}
      </button>
      <button disabled={step >= max} onClick={() => jump(step + 1)}>
        下一步
      </button>
      <button onClick={() => jump(0)}>归零</button>
    </div>
  );
  return { step: Math.min(step, max), jump, begin, playing, restart, player };
}
export function Choices({ names, index, select }: { names: string[]; index: number; select: (i: number) => void }) {
  return (
    <div className="gd-choices">
      {names.map((n, i) => (
        <button key={n} aria-pressed={index === i} onClick={() => select(i)}>
          {n}
        </button>
      ))}
    </div>
  );
}
// Input elements may acquire inline styles before a lazy island hydrates.
// Keep labels and values readable while the controls load.
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}
export function Dial({
  name,
  min = 0,
  max,
  value,
  delta = 1,
  change,
}: {
  name: string;
  min?: number;
  max: number;
  value: number;
  delta?: number;
  change: (n: number) => void;
}) {
  const ready = useReady();
  return (
    <label className="gd-dial">
      <span>{name}</span>
      {ready ? (
        <input
          type="range"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--gd-blue) " +
              ((value - min) / (max - min)) * 100 +
              "%, var(--gd-line) 0)",
          }}
          aria-label={name}
          min={min}
          max={max}
          step={delta}
          value={value}
          onChange={(e) => change(+e.target.value)}
        />
      ) : (
        <span aria-hidden="true" />
      )}
      <b>{value}</b>
    </label>
  );
}
export const num = (x: number) =>
  Math.abs(x) >= 1000 || (Math.abs(x) < 0.001 && x !== 0) ? x.toExponential(1) : x.toFixed(3);
function Readout({ data }: { data: [string, string][] }) {
  return (
    <div className="gd-values">
      {data.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
const px = (x: number) => 36 + 101 * (x + 2),
  py = (y: number) => 122 - 43 * y;
export function Fit({ second }: { second: boolean }) {
  const [w, slope] = useState(second ? 0.8 : -0.25),
    [b, offset] = useState(second ? 0.65 : 0.35);
  const { loss, grad } = regression(w, b);
  return (
    <>
      <svg
        className="gd-chart"
        viewBox="0 -18 480 286"
        role="img"
        aria-label="样本与预测直线，橙色竖线是每个样本的误差"
      >
        <text x="35" y="-3">
          价格 y
        </text>
        <text x="441" y="260" textAnchor="end">
          面积 x
        </text>
        <text x="441" y="-3" textAnchor="end" className="gd-math">
          ŷ = {w.toFixed(2)}x {b < 0 ? "−" : "+"} {Math.abs(b).toFixed(2)}
        </text>
        <defs>
          <clipPath id="gd-frame">
            <rect x="34" y="10" width="408" height="218" />
          </clipPath>
        </defs>
        {[-2, -1, 0, 1, 2].map((i) => (
          <g key={i}>
            <path
              d={"M36 " + py(i) + "H440M" + px(i) + " 12V228"}
              stroke="currentColor"
              opacity={i ? 0.11 : 0.32}
              fill="none"
            />
            <text x={px(i)} y="244" textAnchor="middle">
              {i}
            </text>
            <text textAnchor="end" x="26" y={py(i) + 4}>
              {i}
            </text>
          </g>
        ))}
        <g clipPath="url(#gd-frame)">
          {samples.map(([x, y]) => (
            <line
              key={x}
              x1={px(x)}
              y1={py(y)}
              x2={px(x)}
              y2={py(w * x + b)}
              stroke={amber}
              strokeWidth="1.65"
              strokeDasharray="4 2"
            />
          ))}
          <line
            x1={px(-2)}
            y1={py(b - 2 * w)}
            x2={px(2)}
            y2={py(b + 2 * w)}
            stroke="var(--gd-blue)"
            strokeWidth="2.1"
          />
          {samples.map(([x, y]) => (
            <circle
              key={x}
              cx={px(x)}
              cy={py(y)}
              fill="var(--gd-ink)"
              stroke="var(--gd-card)"
              strokeWidth="1.5"
              r="4.2"
            />
          ))}
        </g>
      </svg>
      <Readout
        data={[
          ["损失 L", num(loss)],
          ["∂L / ∂w", num(grad[0])],
          ["∂L / ∂b", num(grad[1])],
        ]}
      />
      <Dial name="斜率 w" value={w} min={-2} max={2} delta={0.01} change={slope} />
      <Dial name="截距 b" value={b} min={-2} max={2} delta={0.01} change={offset} />
      <div className="gd-row">
        <button
          className="gd-main"
          onClick={() => {
            slope(+Math.min(2, Math.max(-2, w - 0.3 * grad[0])).toFixed(2));
            offset(+Math.min(2, Math.max(-2, b - 0.3 * grad[1])).toFixed(2));
          }}
        >
          更新一次
        </button>
        <button
          onClick={() => {
            slope(second ? 0.8 : -0.25);
            offset(second ? 0.65 : 0.35);
          }}
        >
          重置
        </button>
        <span>η = 0.30</span>
      </div>
    </>
  );
}
export function Tangent({ rateMode, second }: { rateMode: boolean; second: boolean }) {
  const [start, place] = useState(second && !rateMode ? -1.25 : 1.5);
  const [rate, setRate] = useState(second && rateMode ? 1.6 : 0.4);
  const all = Array.from({ length: 17 }, (_, i) => start * (1 - rate) ** i);
  const max = Math.min(
    16,
    all.findIndex((x) => Math.abs(x) > 2.2) < 0 ? 16 : all.findIndex((x) => Math.abs(x) > 2.2) - 1,
  );
  const { step, player, jump } = usePlay(max, rateMode ? Math.min(max, 3) : 0, 550);
  const u = all[step],
    loss = (u * u) / 2;
  const x = (v: number) => 240 + 93 * v,
    y = (v: number) => 222 - 80 * v;
  const nextU = u - rate * u;
  const fillId = rateMode ? "gd-steps-fill" : "gd-slope-fill";
  const offset = u > 0 ? -0.56 : 0.56;
  const shape = Array.from({ length: 101 }, (_, i) => {
    const t = (i - 50) * 0.045;
    return x(t) + "," + y((t * t) / 2);
  }).join(" ");
  return (
    <>
      <svg className="gd-chart" viewBox="0 -18 480 286" role="img" aria-label="碗形损失函数，直线斜率为当前导数。">
        <text x="34" y="-3" className="gd-math">
          L(u) = ½u²
        </text>
        <text x="446" y="-3" textAnchor="end" className="gd-math">
          {rateMode ? "η = " + rate.toFixed(2) : "L′(u) = " + num(u)}
        </text>
        <text x="455" y="244" className="gd-math">
          u
        </text>
        <defs>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--gd-blue)" stopOpacity=".05" />
            <stop offset=".56" stopColor="var(--gd-blue)" stopOpacity=".12" />
            <stop offset="1" stopColor="var(--gd-blue)" stopOpacity=".26" />
          </linearGradient>
          <clipPath id={rateMode ? "gd-steps" : "gd-slope"}>
            <rect x="30" y="15" width="423" height="209" />
          </clipPath>
        </defs>
        {[0, 0.5, 1, 1.5, 2].map((t) => (
          <g key={t}>
            <path stroke="currentColor" opacity=".14" d={"M32 " + y(t) + "H455"} />
            <text x="9" y={y(t) + 4}>
              {t}
            </text>
          </g>
        ))}
        {[-2, -1, 0, 1, 2].map((t) => (
          <text key={t} x={x(t)} y={244} textAnchor="middle">
            {t}
          </text>
        ))}
        <path d="M240 15V222" stroke="currentColor" opacity=".4" strokeDasharray="3 5" />
        <g clipPath={"url(#" + (rateMode ? "gd-steps" : "gd-slope") + ")"}>
          <polygon points={shape + " 450,224 30,224"} fill={"url(#" + fillId + ")"} />
          {Array.from({ length: 10 }, (_, i) => (
            <polyline
              key={i}
              points={shape}
              stroke="var(--gd-blue)"
              opacity=".14"
              fill="none"
              transform={"translate(0 " + 11 * (i + 1) + ")"}
            />
          ))}
          <polyline points={shape} stroke="var(--gd-blue)" strokeWidth={2.8} fill="none" />
          {!rateMode && (
            <path
              d={`M${x(u)} ${y(loss)} H${x(u + offset)} V${y(loss + offset * u)}Z`}
              stroke="var(--gd-amber)"
              strokeDasharray="4 3"
              fill={amber}
              fillOpacity=".17"
            />
          )}
          {rateMode ? (
            <polyline
              points={all
                .slice(0, step + 1)
                .map((v) => x(v) + "," + y((v * v) / 2))
                .join(" ")}
              stroke={amber}
              fill="none"
              strokeWidth={2.2}
            />
          ) : (
            <line
              x1={x(u - 0.86)}
              y1={y(loss - 0.86 * u)}
              x2={x(u + 0.86)}
              y2={y(loss + 0.86 * u)}
              stroke={amber}
              strokeWidth="2.3"
            />
          )}
        </g>
        <line x1={x(u)} x2={x(u)} y1={y(loss)} y2="222" stroke={amber} strokeDasharray="3 4" />
        {Math.abs(u - nextU) > 0.09 && Math.abs(nextU) < 2.22 && (
          <g stroke="var(--gd-amber)" strokeWidth="1.7" fill="none">
            <path
              d={`M${x(u)} 214H${x(nextU)}m${Math.sign(u - nextU) * 6} -4L${x(nextU)} 214l${Math.sign(u - nextU) * 6} 4`}
            />
            <circle cx={x(nextU)} cy={y((nextU * nextU) / 2)} r="4" fill="var(--gd-card)" />
            <path d={`M${x(nextU)} ${y((nextU * nextU) / 2)}V214`} strokeDasharray="2 4" opacity=".66" />
          </g>
        )}
        <circle cx={x(u)} cy={y(loss)} r={12} fill={amber} opacity=".22" />
        {rateMode &&
          all.slice(0, step).map((v, i) => {
            const next = all[i + 1],
              distance = Math.abs(v - next);
            if (distance < 0.28) return null;
            const dx = x(next) - x(v),
              dy = y((next * next) / 2) - y((v * v) / 2);
            return (
              <path
                key={i}
                transform={
                  "translate(" +
                  (x(v) + dx * 0.56) +
                  " " +
                  (y((v * v) / 2) + dy * 0.56) +
                  ") rotate(" +
                  (Math.atan2(dy, dx) * 180) / Math.PI +
                  ")"
                }
                fill={amber}
                d="M5 0L-4 -4V4Z"
              />
            );
          })}
        {all.slice(0, step + 1).map((v, i) => (
          <circle
            key={i}
            cx={x(v)}
            cy={y((v * v) / 2)}
            r={i === step ? 5.5 : 3.6}
            stroke="var(--gd-card)"
            strokeWidth={2}
            fill={amber}
          />
        ))}
      </svg>
      <Readout
        data={[
          [rateMode ? "当前 u" : "导数 L′", num(u)],
          ["损失 L", num(loss)],
          ["下一步 Δu", num(-rate * u)],
        ]}
      />
      {!rateMode ? (
        <Dial
          name="位置 u"
          min={-1.8}
          max={1.8}
          delta={0.05}
          value={start}
          change={(v) => {
            place(v);
            jump(0);
          }}
        />
      ) : (
        <>
          <Dial
            name="学习率 η"
            min={0.05}
            max={2.3}
            delta={0.05}
            value={rate}
            change={(v) => {
              setRate(v);
              jump(0);
            }}
          />
          <Choices
            names={["缓慢", "一步到达", "振荡", "越走越远"]}
            index={[0.1, 1, 1.6, 2.1].indexOf(rate)}
            select={(i) => {
              setRate([0.1, 1, 1.6, 2.1][i]);
              jump(0);
            }}
          />
        </>
      )}
      {player}
      <div className="gd-equation">
        <span>
          u<sub>{step + 1}</sub> = (1 − η) u<sub>{step}</sub>
        </span>
        <span>
          (1 − {rate}) × {u < 0 ? "(" + num(u) + ")" : num(u)} ≈ <b>{num(nextU)}</b>
        </span>
        {step === max && max < 16 && <span>下一步越出图窗，停止绘制。</span>}
      </div>
    </>
  );
}
export const palette = [amber, "#bd4274", "#3679cf", "#249775", "#815bc1", "#d69b19"];
const fieldOrder = ["valley", "bowl", "banana", "four", "saddle", "peaks", "fit"];
export function Explorer({ act, second = false, arena = false }: { act: number; second?: boolean; arena?: boolean }) {
  const ready = useReady();
  const sample = act === 6;
  const initial = act === 2 || sample ? "fit" : act === 8 ? (second ? "four" : "saddle") : "valley";
  const [land, setLand] = useState<string>(initial);
  const field = fields[land];
  const initialPoint: XY = arena && field === fields.saddle ? [0.8, 0.04] : field.start;
  const [flat, plane] = useState(arena || sample || (act === 2 && second) || (act === 4 && !second));
  // Changing the viewing angle must not restart a numerical experiment.
  useEffect(() => {
    if (act === 2 || act === 4) plane(act === 2 ? second : !second);
  }, [act, second]);
  const [origin, place] = useState<XY>(field.start);
  const [rate, setRate] = useState(field.rate);
  const [batch, setBatch] = useState(second ? 4 : 1);
  const [method, select] = useState<Method>(sample ? "SGD" : act === 7 ? (second ? "Adam" : "Momentum") : "GD");
  const [solo, isolate] = useState(false);
  const max = arena ? 120 : 60;
  const { step, jump, player } = usePlay(
    max,
    arena ? 15 : act === 2 || act === 4 || act === 8 ? 0 : second ? 12 : 5,
    arena ? 105 : 195,
  );
  const list = useMemo(
    () =>
      arena
        ? [...methods]
        : sample
          ? (["GD", "SGD"] as Method[])
          : act === 7
            ? (["GD", method].filter((v, i, a) => a.indexOf(v) === i) as Method[])
            : [method],
    [method, arena, sample, act],
  );
  const runs = useMemo(
    () => list.map((m) => simulate(field, origin, rate, m, max, batch)),
    [list, field, rate, origin, max, batch],
  );
  const upper = useMemo(
    () => (arena ? 2 * Math.ceil(Math.log10(Math.max(1, ...runs.flatMap((r) => r.losses))) / 2) : 0),
    [arena, runs],
  );
  const index = list.indexOf(method),
    current = runs[index],
    last = Math.min(step, current.points.length - 1);
  const [x, y] = current.points[last];
  const stopped = (r: Run) => r.escaped && step >= r.points.length;
  function reset(p: XY) {
    place(p);
    jump(0);
  }
  const next = current.points[step + 1];
  const paths = runs
    .map((run, i) => ({
      points: run.points.slice(0, step + 1),
      color: list.length === 1 ? amber : palette[methods.indexOf(list[i])],
      active: i === index,
    }))
    .filter((t) => !solo || t.active);
  return (
    <>
      <div className="gd-toolbar">
        <span>{!arena ? field.title : "同一起点 · " + max + " 步"}</span>
        <button className="gd-origin" onClick={() => reset(initialPoint)}>
          初始位置
        </button>
        <Choices names={["三维", "等高线"]} index={+flat} select={(v) => plane(!!v)} />
      </div>
      <div className="gd-deck">
        <div>
          <Terrain
            atlas
            forecast={act === 4 ? next : undefined}
            field={field}
            trails={paths}
            flat={flat}
            choose={reset}
          />
          <p className="gd-hint">
            {stopped(current) ? (
              method + " 已越界，保留最后一个可见点"
            ) : (
              <>
                {list.length > 1 && !arena && <>橙色 GD / {method} · </>}
                {flat ? "点图改起点" : "拖动旋转 · 点图改起点"}
              </>
            )}
            {field.log ? " · 对数高度" : ""}
          </p>
        </div>
        <div className="gd-controls">
          {arena && (
            <label className="gd-select">
              地形
              <select
                value={land}
                onChange={(e) => {
                  const key = e.target.value,
                    f = fields[key];
                  setLand(key);
                  setRate(f.rate);
                  reset(f === fields.saddle ? [0.8, 0.04] : f.start);
                }}
              >
                {fieldOrder.map((k) => (
                  <option key={k} value={k}>
                    {fields[k].title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {arena && (
            <div className="gd-ranking">
              <div className="gd-tablehead">
                <span>算法</span>
                <span>最低损失</span>
                <span>当前损失</span>
              </div>
              {list.map((m, i) => {
                const r = runs[i],
                  value = r.losses[Math.min(step, r.losses.length - 1)];
                return (
                  <button key={m} aria-pressed={m === method} onClick={() => select(m)}>
                    <i style={{ background: palette[i] }} />
                    <span className="gd-method">
                      {m}
                      <Trace losses={r.losses} color={palette[i]} upper={upper} step={step} max={max} />
                    </span>
                    <span>{num(Math.min(...r.losses.slice(0, step + 1)))}</span>
                    <b>{stopped(r) ? "越界" : num(value)}</b>
                  </button>
                );
              })}
              <label>
                {ready && <input type="checkbox" checked={solo} onChange={() => isolate(!solo)} />}
                只看选中的轨迹
              </label>
            </div>
          )}
          {!arena && (
            <Readout
              data={[
                [land === "fit" ? "斜率 w" : "位置 x", num(x)],
                [land === "fit" ? "截距 b" : "位置 y", num(y)],
                [stopped(current) ? "已越界" : "损失 L", num(current.losses[last])],
              ]}
            />
          )}
          {act === 4 && (
            <div className="gd-equation">
              <span>
                θ<sub>{step + 1}</sub> = θ<sub>{step}</sub> − η ∇L
              </span>
              {next ? (
                <span>
                  下一步{" "}
                  <b>
                    ({num(next[0])}, {num(next[1])})
                  </b>
                </span>
              ) : (
                <span>{current.escaped ? "下一步越界" : "演示结束"}</span>
              )}
            </div>
          )}
          {sample && (
            <Choices
              names={["单样本", "4 个样本", "全量"]}
              index={method === "GD" ? 2 : batch === 1 ? 0 : 1}
              select={(i) => {
                setBatch(i === 1 ? 4 : 1);
                select(i === 2 ? "GD" : "SGD");
              }}
            />
          )}
          {act === 7 && (
            <Choices
              names={["Momentum", "AdaGrad", "RMSProp", "Adam"]}
              index={methods.indexOf(method) - 2}
              select={(i) => select(methods[i + 2])}
            />
          )}
          {act === 8 && (
            <button onClick={() => reset(second ? [-origin[0], -origin[1]] : [0, 0.04])}>
              {second ? "换到对侧起点" : "轻推 0.04"}
            </button>
          )}
          {act !== 2 && (
            <Dial
              name="学习率 η"
              min={0.01}
              max={0.6}
              delta={land === "peaks" ? 0.001 : 0.01}
              value={rate}
              change={setRate}
            />
          )}
          <Dial name="训练步数" value={step} max={max} change={jump} />
          {player}
        </div>
      </div>
      {arena && (
        <Convergence upper={upper} runs={runs} selected={index} step={step} max={max} jump={jump} solo={solo} />
      )}
    </>
  );
}

// Small multiples and the main chart share the same log scale, including
// the 1e-8 display floor. A diverging run ends at its last valid sample.
const logHeight = (value: number, upper: number) => (Math.log10(Math.max(value, 1e-8)) + 8) / (upper + 8);
function Trace({
  losses,
  color,
  upper,
  step,
  max,
}: {
  losses: number[];
  color: string;
  upper: number;
  step: number;
  max: number;
}) {
  const points = useMemo(
    () => losses.map((v, i) => [(2 + (96 * i) / max).toFixed(2), (22 - 20 * logHeight(v, upper)).toFixed(2)]),
    [losses, max, upper],
  );
  const marker = points[step];
  return (
    <svg
      className="gd-trace"
      aria-hidden="true"
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      fill="none"
      stroke={color}
      strokeLinejoin="round"
      strokeWidth="1.5"
    >
      <polyline points={points.join(" ")} opacity=".38" strokeDasharray="2 2" />
      <polyline points={points.slice(0, step + 1).join(" ")} />
      {marker && <circle cx={marker[0]} cy={marker[1]} r="1.7" fill={color} />}
    </svg>
  );
}
function Convergence({
  upper,
  runs,
  selected,
  step,
  max,
  jump,
  solo,
}: {
  upper: number;
  runs: Run[];
  selected: number;
  step: number;
  max: number;
  jump: (n: number) => void;
  solo: boolean;
}) {
  const ticks = Array.from({ length: 5 + upper / 2 }, (_, i) => upper - i * 2);
  const [width, setWidth] = useState(980);
  useEffect(() => {
    const resize = () => setWidth(innerWidth < 600 ? 390 : innerWidth < 975 ? 710 : 980);
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const left = width === 390 ? 40 : 56,
    right = width - 18,
    bottom = 190;
  const x = (i: number) => left + ((right - left) * i) / max;
  const y = (value: number) => bottom - logHeight(value, upper) * (bottom - 14);
  const scrub = (clientX: number, el: SVGSVGElement) => {
    const box = el.getBoundingClientRect();
    jump(Math.round(((((clientX - box.left) * width) / box.width - left) * max) / (right - left)));
  };
  return (
    <div className="gd-convergence">
      <div>
        <strong>损失随迭代次数的变化</strong>
        <span>t = {step}　·　拖动定位</span>
      </div>
      <svg
        viewBox={"0 0 " + width + " 222"}
        preserveAspectRatio="none"
        role="img"
        aria-label="六种优化方法的损失曲线，可使用训练步数滑块定位"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          scrub(e.clientX, e.currentTarget);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e.clientX, e.currentTarget);
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <path d={"M" + left + " " + y(10 ** t) + "H" + right} stroke="var(--gd-line)" />
            <text x={left - 11} y={y(10 ** t) + 4} textAnchor="end">
              10
              <tspan dy="-5" fontSize="75%">
                {String(t).replace("-", "−")}
              </tspan>
            </text>
          </g>
        ))}
        {[0, 20, 40, 60, 80, 100, 120].map((t) => (
          <g key={t}>
            <path d={"M" + x(t) + " 14V190"} stroke="var(--gd-line)" />
            <text x={x(t)} y="214" textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        <path d={"M" + x(step) + " 9V194"} stroke="var(--gd-ink)" strokeDasharray="4 3" />
        {runs
          .map((run, i) => ({ run, i }))
          .sort((a, b) => Number(a.i === selected) - Number(b.i === selected))
          .map(({ run, i }) => {
            if (solo && selected !== i) return null;
            const color = palette[i],
              active = i === selected;
            const path = run.losses.map((v, t) => x(t).toFixed(2) + "," + y(v).toFixed(2));
            return (
              <g key={i} stroke={color} fill="none" strokeWidth={active ? 2.5 : 1.55} opacity={active ? 1 : 0.8}>
                <polyline points={path.join(" ")} strokeDasharray="3 3" opacity=".54" />
                <polyline points={path.slice(0, step + 1).join(" ")} />
                {step < path.length && (
                  <circle
                    cx={x(step)}
                    cy={y(run.losses[step])}
                    r={active ? 5 : 3.4}
                    fill={color}
                    stroke="var(--gd-card)"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}
      </svg>
      <p>横轴：迭代步 t　　纵轴：损失 L（对数刻度）　　实线为已完成的更新，虚线为后续轨迹。</p>
    </div>
  );
}
