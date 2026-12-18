import { useEffect, useRef, useState } from "react";
import { predict, train, type Model, type Row, type Tree } from "./model";

export const blue = "var(--tm-blue)",
  red = "var(--tm-red)",
  gold = "var(--tm-gold)",
  green = "var(--tm-green)",
  purple = "var(--tm-purple)";
export const names = ["面积", "房龄", "地铁"];
export const fmt = (value: number) => value.toFixed(1);
export function Slider({
  name,
  value,
  min = 1,
  max,
  step = 1,
  onChange,
  unit = "",
}: {
  name: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (n: number) => void;
}) {
  // Keep server-rendered values readable; enable editing when this island is ready.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <label className="tm-slider">
      <span>{name}</span>
      {ready ? (
        <input
          aria-label={name}
          type="range"
          style={{ backgroundSize: ((value - min) / (max - min)) * 100 + "% 100%" }}
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(+e.target.value)}
        />
      ) : (
        <span aria-hidden="true" />
      )}
      <b>
        {value}
        {unit}
      </b>
    </label>
  );
}
export function Buttons({
  labels,
  value,
  onChange,
}: {
  labels: string[];
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="tm-row tm-choice">
      {labels.map((v, i) => (
        <button key={v} aria-pressed={i === value} onClick={() => onChange(i)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function usePlayer(start: number, max: number, delay = 600) {
  const [k, setK] = useState(start),
    [playing, play] = useState(false);
  const seek = (n: number) => {
    play(false);
    setK(n);
  };
  useEffect(() => {
    if (!playing || k >= max) return;
    const id = setTimeout(() => setK(k + 1), delay);
    return () => clearTimeout(id);
  }, [k, playing, delay, max]);
  return {
    k,
    seek,
    controls: (
      <div className="tm-row tm-player">
        <button disabled={!k} onClick={() => seek(k - 1)}>
          上一步
        </button>
        <button
          className="tm-primary"
          onClick={() => {
            if (k === max) setK(0);
            play(k === max || !playing);
          }}
        >
          {playing && k < max ? "暂停" : "▶ 播放"}
        </button>
        <button disabled={k === max} onClick={() => seek(k + 1)}>
          下一步
        </button>
        <button onClick={() => seek(0)}>重置</button>
      </div>
    ),
  };
}

const X = (n: number) => 38 + (n - 40) * 4.25;
const Y = (n: number) => 204 - n * 0.47;
const area = Array.from({ length: 201 }, (_, i) => 40 + i / 2);
export function FitPlot({
  fn,
  rows = train,
  curves = [],
  selected = -1,
  onSelect,
  cut,
  onCut,
  color = blue,
  errors = false,
  previous,
  onTerm,
  focus,
}: {
  fn: Model;
  rows?: Row[];
  curves?: Model[];
  selected?: number;
  onSelect?: (i: number) => void;
  cut?: number;
  onCut?: (n: number) => void;
  color?: string;
  errors?: boolean;
  previous?: Model;
  onTerm?: (index: number) => void;
  focus?: number;
}) {
  // The plot can change aspect ratio inside the sticky stage. Counter-scale
  // the axis type and markers only, keeping the data in the same coordinates.
  const plot = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const sx = width / 480,
        sy = height / 235;
      const scale = Math.max(0.8, Math.min(1.08, sx));
      el.style.setProperty("--tm-correct", "scale(" + scale / sx + "," + scale / sy + ")");
    });
    resize.observe(el);
    return () => resize.disconnect();
  }, []);
  const [hover, point] = useState(-1);
  const item = rows[hover];
  const shape = path(fn);
  // Draw the staircase with horizontal/vertical segments; hold the other features fixed.
  function path(f: Model) {
    let last = NaN,
      d = "";
    for (const a of area) {
      const y = Y(f([a, 8, 400])).toFixed(2);
      if (+y !== last) {
        d += d ? "H" + X(a) + "V" + y : "M38 " + y;
        last = +y;
      }
    }
    return d + "H463";
  }
  function move(el: SVGSVGElement, clientX: number) {
    const matrix = el.getScreenCTM();
    if (!matrix) return;
    const x = (clientX - matrix.e) / matrix.a;
    onCut?.(Math.min(135, Math.max(43, Math.round((x - 38) / 4.25 + 40))));
  }
  return (
    <svg
      ref={plot}
      onPointerLeave={() => point(-1)}
      viewBox="0 0 480 235"
      preserveAspectRatio="none"
      className="tm-plot tm-fit"
      style={{ touchAction: onCut ? "pan-y" : undefined }}
      aria-label="横轴面积（平方米），纵轴房价（万元），点为样本，阶梯线为预测"
      role="img"
      onPointerDown={(e) => {
        if (onCut) {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e.currentTarget, e.clientX);
        }
      }}
      onPointerMove={(e) => {
        if (onCut && e.currentTarget.hasPointerCapture(e.pointerId)) move(e.currentTarget, e.clientX);
      }}
    >
      <path d={shape + "V204H38Z"} fill={color} opacity=".068" />
      {cut != null && (
        <g>
          <rect x="38" y="16" width={X(cut) - 38} height="188" fill={green} opacity=".065" />
          <rect x={X(cut)} y="16" width={463 - X(cut)} height="188" fill={gold} opacity=".065" />
        </g>
      )}
      <path d="M38 16V204H463" stroke="var(--tm-line)" fill="none" />
      {[0, 100, 200, 300, 400].map((n) => (
        <g key={n}>
          <path d={"M38 " + Y(n) + "h425"} stroke="var(--tm-line)" strokeDasharray="2 4" />
          <text x="31" y={Y(n) + 4} textAnchor="end">
            {n}
          </text>
        </g>
      ))}
      {[40, 60, 80, 100, 120, 140].map((n) => (
        <text key={n} x={X(n)} y="225" textAnchor="middle">
          {n}
        </text>
      ))}
      {curves.map((f, i) => (
        <path
          key={i}
          d={path(f)}
          stroke={blue}
          opacity={Math.max(0.045, 0.42 / Math.sqrt(curves.length))}
          strokeWidth="1.4"
          fill="none"
        />
      ))}
      {previous && (
        <path
          d={path(previous)}
          stroke={gold}
          strokeDasharray="5 4"
          strokeWidth={focus === 1 ? 5 : 2}
          style={{ cursor: onTerm ? "pointer" : undefined }}
          onClick={() => onTerm?.(1)}
          fill="none"
        />
      )}
      {errors &&
        rows.map(({ x, y }, i) => (
          <line
            key={i}
            x1={X(x[0])}
            x2={X(x[0])}
            y1={Y(y)}
            y2={Y(fn(x))}
            stroke={red}
            strokeWidth="1.5"
            opacity=".72"
          />
        ))}
      <path
        d={shape}
        stroke={color}
        strokeWidth={focus === 0 ? 4.8 : 2.6}
        style={{ cursor: onTerm ? "pointer" : undefined }}
        onClick={() => onTerm?.(0)}
        strokeLinejoin="round"
        fill="none"
      />
      {rows.map(({ x, y }, i) => (
        <circle
          key={i}
          cx={X(x[0])}
          cy={Y(y)}
          onPointerEnter={() => {
            if (!onCut) point(i);
          }}
          className="tm-dot"
          onPointerLeave={() => point(-1)}
          r={i === selected || i === hover ? 6.6 : 4.1}
          fill={i === selected ? gold : green}
          stroke="var(--tm-paper)"
          strokeWidth="1.25"
          style={{ cursor: onSelect ? "pointer" : "crosshair" }}
          onClick={() => onSelect?.(i)}
        />
      ))}
      {item && !onCut && (
        <g
          pointerEvents="none"
          transform={
            "translate(" +
            Math.min(315, Math.max(48, X(item.x[0]) - 60)) +
            " " +
            (Y(item.y) < 90 ? Y(item.y) + 33 : Y(item.y) - 56) +
            ")"
          }
        >
          <g className="tm-tooltip">
            <rect width="122" height="28" rx="6" fill="var(--tm-ink)" />
            <text x="61" y="19" style={{ fill: "var(--tm-paper)", fontSize: 13, fontWeight: 600 }} textAnchor="middle">
              {item.x[0] + "㎡ · " + item.y + " 万"}
            </text>
          </g>
        </g>
      )}
      {cut != null && (
        <g style={{ cursor: "ew-resize" }}>
          <path stroke={gold} strokeWidth="2" strokeDasharray="5 3" d={"M" + X(cut) + " 12V204"} />
          <g transform={"translate(" + X(cut) + " 107)"}>
            <rect
              x="-13"
              y="-10"
              width="26"
              height="20"
              rx="7"
              stroke="var(--tm-paper)"
              strokeWidth="1.4"
              fill={gold}
            />
            <path
              d="M-4 -3L-7 0 -4 3 M4 -3L7 0 4 3"
              strokeLinecap="round"
              stroke="var(--tm-paper)"
              fill="none"
              strokeWidth="1.6"
            />
          </g>
        </g>
      )}
    </svg>
  );
}

export function Lines({ series, index, label }: { series: number[][]; index: number; label: string }) {
  const max = Math.max(1, ...series.flat()),
    x = (i: number) => 22 + (432 * i) / Math.max(1, series[0].length - 1),
    y = (v: number) => 88 - (72 * v) / max;
  return (
    <svg viewBox="0 0 480 102" className="tm-plot tm-lines" role="img" aria-label={label}>
      <path d="M22 10V88H456 M22 50H456" stroke="var(--tm-line)" fill="none" strokeDasharray="3 4" />
      <polygon
        points={"22,88 " + series[0].map((v, i) => x(i) + "," + y(v)).join(" ") + " 454,88"}
        fill={blue}
        opacity=".085"
      />
      <path d={"M" + x(index) + " 8V90"} stroke={gold} strokeDasharray="4 3" />
      {series.map((s, j) => (
        <g key={j}>
          <polyline
            points={s.map((v, i) => x(i) + "," + y(v)).join(" ")}
            fill="none"
            stroke={j ? red : blue}
            strokeWidth="2.5"
            strokeDasharray={j ? "6 3" : undefined}
          />
          <circle cx={x(index)} cy={y(s[index])} fill={j ? red : blue} r="9" opacity=".16" />
          <circle
            cx={x(index)}
            cy={y(s[index])}
            fill={j ? red : blue}
            stroke="var(--tm-paper)"
            strokeWidth="1.3"
            r="4.5"
          />
        </g>
      ))}
    </svg>
  );
}

export function Branches({ tree, row, limit = 2 }: { tree: Tree; row?: Row; limit?: number }) {
  function draw(t: Tree, depth: number, x: number, span: number, active: boolean): React.ReactNode {
    const y = 20 + depth * 49,
      s = t.split,
      open = s && depth < limit;
    const label = open ? names[s.feature] + " ≤ " + s.cut : s ? "…" : fmt(t.value);
    const stroke = active ? gold : s ? blue : green,
      w = open ? 100 : 55;
    return (
      <g>
        {open &&
          [s.left, s.right].map((child, i) => {
            const xx = x + ((i ? 1 : -1) * span) / 4,
              on = active && Number(row!.x[s.feature] > s.cut) === i;
            return (
              <g key={i}>
                <path
                  d={
                    "M" + x + " " + y + "C" + x + " " + (y + 42) + " " + xx + " " + (y + 7) + " " + xx + " " + (y + 49)
                  }
                  stroke={on ? "var(--tm-sun)" : "var(--tm-muted)"}
                  opacity={on ? 1 : 0.46}
                  fill="none"
                  strokeWidth={on ? 3.4 : 1.4}
                />
                {draw(child, depth + 1, xx, span / 2, on)}
              </g>
            );
          })}
        <rect
          x={x - w / 2}
          y={y - 13}
          width={w}
          height="26"
          rx={open ? 13 : 6}
          fill={active ? gold : open ? "var(--tm-paper)" : "var(--tint)"}
          stroke={active ? gold : "var(--tm-line)"}
          strokeWidth="1.1"
        />
        <text
          x={x}
          y={y + 5}
          textAnchor="middle"
          style={{ fill: active ? "var(--tm-paper)" : stroke, fontWeight: 700 }}
        >
          {label}
        </text>
      </g>
    );
  }
  return (
    <svg
      className="tm-plot"
      role="img"
      aria-label={"决策树，条件成立向左，否则向右。" + (row ? "选中房源预测 " + fmt(predict(tree, row.x)) : "")}
      viewBox={"0 0 480 " + (41 + 49 * limit)}
    >
      {draw(tree, 0, 240, 480, !!row)}
    </svg>
  );
}

// A coarse raster keeps all experiments local even on phones.
export function Boundary({ rows, fn, edit }: { rows: Row[]; fn: Model; edit?: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    const grid = new Uint8Array(80 * 80);
    c.setTransform(2, 0, 0, 2, 0, 0);
    for (let i = 0; i < 80; i++)
      for (let j = 0; j < 80; j++) {
        const a = fn([(i + 0.5) / 80, (j + 0.5) / 80]) >= 0.5;
        grid[i * 80 + j] = Number(a);
        c.fillStyle = a ? "#ffe1b3" : "#c8e1ff";
        c.fillRect(i * 6, j * 6, 6, 6);
      }
    c.beginPath();
    for (let i = 1; i < 10; i++) {
      c.moveTo(i * 48, 0);
      c.lineTo(i * 48, 480);
      c.moveTo(0, i * 48);
      c.lineTo(480, i * 48);
    }
    c.lineWidth = 0.9;
    c.strokeStyle = "rgba(255,255,255,.68)";
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 80; i++)
      for (let j = 0; j < 80; j++) {
        const b = i * 80 + j;
        if (i && grid[b] !== grid[b - 80]) {
          c.moveTo(6 * i, 6 * j);
          c.lineTo(6 * i, 6 * j + 6);
        }
        if (j && grid[b] !== grid[b - 1]) {
          c.moveTo(6 * i, 6 * j);
          c.lineTo(6 * i + 6, 6 * j);
        }
      }
    c.lineWidth = 2;
    c.strokeStyle = "#435770";
    c.stroke();
    for (const p of rows) {
      c.beginPath();
      const x = p.x[0] * 480,
        y = p.x[1] * 480;
      if (p.y) c.rect(x - 5, y - 5, 10, 10);
      else c.arc(x, y, 6, 0, 2 * Math.PI);
      c.fillStyle = p.y ? "#aa4604" : "#1555a0";
      c.fill();
      c.strokeStyle = "#fff";
      c.lineWidth = 1.5;
      c.stroke();
    }
  }, [fn, rows]);
  return (
    <canvas
      width="960"
      height="960"
      className="tm-boundary"
      data-editable={!!edit}
      ref={ref}
      aria-label="蓝色圆点与橙色方块为训练样本，背景是模型的分类区域"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        edit?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      }}
    />
  );
}
