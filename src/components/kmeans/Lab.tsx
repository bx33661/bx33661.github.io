import { useState, useEffect, useMemo } from "react";
import { MapView, letter } from "./Map";
import { initialize, samples, start, solve, patterns, colors, type Point, type Frame } from "./model";
import Workspace from "../interactive/Workspace";
export const town = samples();
export const cost = (n: number) => n.toFixed(2);
export function Counts({ f }: { f: Frame }) {
  return (
    <div className="km-count">
      {f.count.map((n, i) => (
        <span key={i}>
          <i style={{ background: colors[i] }} />
          {letter(i)}　{n || "空簇"}
        </span>
      ))}
    </div>
  );
}
export function Plot({
  values,
  chosen,
  change,
  elbow = false,
}: {
  values: number[];
  chosen: number;
  change: (i: number) => void;
  elbow?: boolean;
}) {
  const max = Math.max(...values, 1);
  const x = (i: number) => 28 + (460 * i) / Math.max(1, values.length - 1);
  const y = (v: number) => 140 - (v / max) * 118;
  return (
    <div className="km-plot">
      <svg viewBox="0 0 520 176" aria-label={elbow ? "不同 K 的最佳观测误差" : "每个半步的误差"}>
        {[22, 81, 140].map((v) => (
          <path key={v} d={`M28 ${v}H488`} stroke="currentColor" opacity=".18" strokeDasharray="3 4" />
        ))}
        <polygon
          points={"28,140 " + values.map((v, i) => x(i) + "," + y(v)).join(" ") + " 488,140"}
          fill="var(--km-accent)"
          opacity=".08"
        />
        <polyline
          points={values.map((v, i) => x(i) + "," + y(v)).join(" ")}
          stroke="var(--km-accent)"
          strokeWidth="2.8"
          fill="none"
        />
        {values.map((v, i) => (
          <g key={i} onClick={() => change(i)} style={{ cursor: "pointer" }}>
            <circle
              cx={x(i)}
              cy={y(v)}
              r={i === chosen ? 7 : 4}
              fill={i === chosen ? "#e86329" : "var(--km-accent)"}
              stroke="var(--km-paper)"
              strokeWidth="1.5"
            />
            <circle cx={x(i)} cy={y(v)} r="14" fill="transparent" />
            {(elbow || i === 0 || i === values.length - 1) && (
              <text x={x(i)} y="164" textAnchor="middle">
                {i + Number(elbow)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
export function Range({
  label,
  value,
  min,
  max,
  set,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  set: (v: number) => void;
}) {
  return (
    <label className="km-slider">
      {label}
      <input type="range" value={value} min={min} max={max} onChange={(e) => set(+e.target.value)} />
      <b>{value}</b>
    </label>
  );
}
export function Run({ lab = false, initial = 0 }: { lab?: boolean; initial?: number }) {
  const [kind, setKind] = useState(0),
    [points, setPoints] = useState(town),
    [centers, setCenters] = useState(start),
    [seed, setSeed] = useState(2);
  const [plus, setPlus] = useState(true),
    [step, setStep] = useState(initial),
    [play, setPlay] = useState(false),
    [links, toggle] = useState(!lab),
    [adding, pen] = useState(false);
  const [manual, custom] = useState(true);
  const [message, notify] = useState(""),
    [fallback, setFallback] = useState("");
  useEffect(() => {
    if (!lab) return;
    const raw = new URLSearchParams(location.search).get("km");
    if (!raw || raw.length > 7200) return;
    try {
      const { kind, centers, extra, step, links, seed, plus, manual } = JSON.parse(raw);
      const valid = (p: Point) =>
        p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 600 && p.y >= 0 && p.y <= 360;
      if (
        !Number.isInteger(kind) ||
        kind < 0 ||
        kind >= patterns.length ||
        !Array.isArray(centers) ||
        centers.length < 1 ||
        centers.length > 8 ||
        !centers.every(valid) ||
        !Array.isArray(extra) ||
        extra.length > 96 ||
        !extra.every(valid) ||
        !Number.isInteger(step) ||
        step < 0 ||
        !Number.isSafeInteger(seed)
      )
        return;
      const points = [...samples(kind), ...extra];
      setKind(kind);
      setPoints(points);
      setCenters(centers);
      setSeed(seed);
      setPlus(!!plus);
      custom(!!manual);
      setStep(Math.min(step, solve(points, centers).length - 1));
      toggle(!!links);
      notify("已还原分享的实验。");
    } catch {
      notify("链接中的配置无效，已使用默认地图。");
    }
  }, [lab]);
  async function share() {
    const url = new URL(location.href);
    url.searchParams.set(
      "km",
      JSON.stringify({ kind, centers, extra: points.slice(144), step, links, seed, plus, manual }),
    );
    url.hash = "km-lab";
    try {
      await navigator.clipboard.writeText(url.href);
      setFallback("");
      notify("已复制当前实验链接。");
    } catch {
      setFallback(url.href);
      notify("请复制下方链接。");
    }
  }
  const frames = useMemo(() => solve(points, centers), [points, centers]);
  const last = frames.length - 1,
    f = frames[step],
    k = centers.length;
  const stable = step === last && f.labels.every((v, i) => v === frames[last - 1].labels[i]);
  function seek(i: number) {
    setPlay(false);
    setFallback("");
    notify("");
    setStep(i);
  }
  function restart(data: Point[], c: Point[], manual = true) {
    custom(manual);
    notify("");
    setFallback("");
    seek(0);
    setPoints(data);
    setCenters(c);
  }
  function seedWith(n: number, p = plus, s = seed, data = points) {
    setPlus(p);
    setSeed(s);
    restart(data, initialize(data, n, s, p), false);
  }
  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => {
      if (step + 1 >= last) setPlay(false);
      setStep(Math.min(last, step + 1));
    }, 750);
    return () => clearTimeout(t);
  }, [play, step, last]);
  const previous = frames[Math.max(0, step - 1)];
  const reassigned = f.labels.filter((v, i) => v !== previous.labels[i]).length;
  const row = (
    <>
      <div className="km-status">
        <b>{stable ? "分组稳定" : step === last ? "达到上限" : step % 2 ? "更新中心" : "分配样本"}</b>
        <span>J = {cost(f.cost)} km²</span>
      </div>
      <MapView
        state={f}
        points={points}
        paths={frames.slice(0, step + 1)}
        lines={links}
        cells={step % 2 === 0}
        move={
          lab
            ? (i, p) =>
                restart(
                  points,
                  f.centers.map((v, j) => (i === j ? p : v)),
                )
            : undefined
        }
        add={lab && adding && points.length < 240 ? (p) => restart([...points, p], f.centers) : undefined}
      />
      <Counts f={f} />
      <div className="km-delta">
        <span>
          {step ? "第 " + Math.ceil(step / 2) + " 轮" : "初始分配"}　
          {step % 2 ? "分组固定" : step ? reassigned + " 户换站" : points.length + " 户"}
        </span>
        <span>{step ? "J 减少 " + (previous.cost - f.cost).toFixed(3) : "J / km²"}</span>
      </div>
      <Range label="半步" value={step} min={0} max={last} set={seek} />
      <div className="km-row">
        <button disabled={!step} onClick={() => seek(step - 1)}>
          上一步
        </button>
        <button
          className="km-main"
          onClick={() => {
            if (step === last) setStep(0);
            setPlay(!play);
          }}
        >
          {play ? "暂停" : step === last ? "重播" : "播放"}
        </button>
        <button disabled={step === last} onClick={() => seek(step + 1)}>
          下一步
        </button>
        <button onClick={() => seek(0)}>回起点</button>
        <button aria-pressed={links} onClick={() => toggle(!links)}>
          连线
        </button>
      </div>
    </>
  );
  if (!lab) return row;
  return (
    <section className="km km-lab not-prose">
      <Workspace id="km-lab" title="07　/　K-MEANS LAB">
        <div className="km-labgrid">
          <div>{row}</div>
          <div className="km-console">
            <strong>样本分布</strong>
            <div className="km-row">
              {patterns.map((v, i) => (
                <button
                  key={v}
                  aria-pressed={i === kind}
                  onClick={() => {
                    setKind(i);
                    seedWith(i === 1 || i === 2 ? 2 : 3, plus, seed, samples(i));
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            <Range label="簇数 K" min={1} max={8} value={k} set={(n) => seedWith(n)} />
            <div className="km-row">
              {["随机", "K-means++"].map((v, i) => (
                <button key={v} aria-pressed={!manual && plus === !!i} onClick={() => seedWith(k, !!i)}>
                  {v}
                </button>
              ))}
              <button onClick={() => seedWith(k, plus, seed + 1)}>换一组起点</button>
              <small>{manual ? "自定站址" : "种子 " + seed}</small>
            </div>
            <div className="km-row">
              <button aria-pressed={adding} onClick={() => pen(!adding)}>
                点按添样本
              </button>
              <button disabled={points.length === 144} onClick={() => restart(points.slice(0, -1), centers)}>
                撤销添点
              </button>
              <button
                onClick={() => {
                  setKind(0);
                  setSeed(2);
                  setPlus(true);
                  pen(false);
                  toggle(false);
                  restart(town, start);
                }}
              >
                重置
              </button>
            </div>
            <p>
              {points.length} / 240　·　{adding ? "点击地图添加，拖动字母改起点" : "拖动字母可自定起点"}
              。改动会重新计算轨迹。
            </p>
            <div className="km-status">
              <b>平方误差 / 半步</b>
              <span>终值 {cost(frames[last].cost)}</span>
            </div>
            <Plot values={frames.map((v) => v.cost)} chosen={step} change={seek} />
            <div className="km-row">
              <button onClick={share}>分享实验 ↗</button>
              <span role="status">{message}</span>
            </div>
            {fallback && (
              <input
                style={{ width: "100%" }}
                aria-label="实验链接"
                readOnly
                value={fallback}
                onFocus={(e) => e.target.select()}
              />
            )}
          </div>
        </div>
      </Workspace>
    </section>
  );
}
