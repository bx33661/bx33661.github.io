import { useState, useMemo, useRef, type PointerEvent } from "react";
import { EssayHero, Slider, useAnimationLoop } from "@kit";
import { fit, buoy, seq, steps, type Point } from "./model";
import { contour, field, shore, type Surface } from "./atlas";
import "../art-plate.css";
import "./overfitting.css";

export const chapters = [
  ["错标", "M3 16h26M16 3v26M24 16a8 8 0 1 1-16 0a8 8 0 1 1 16 0"],
  ["损失", "M4 4v23h24M8 5q0 15 20 16"],
  ["停步", "M3 5Q8 29 29 25M3 5Q9 29 29 9M15 3v26"],
  ["局部性", "M2 26C10 26 11 4 16 4S22 26 30 26M3 26Q16 0 29 26"],
  ["再采样", "M3 24Q16 0 29 24M3 24Q8 5 29 24M3 24Q21 4 29 24"],
  ["正则化", "M4 6h24M8 15h16M12 24h8M16 4v24"],
  ["挑选偏差", "M3 4h26L19 17v9l-6 3V17Z"],
  ["实验室", "M11 4h10M13 4v9L4 28h24L19 13V4M9 20h14"],
].map(([label, icon], i) => ({ label, icon, href: "#of-" + (i + 1), num: "0" + (i + 1), primary: i === 7 }));
export const baseline = fit();
export const actual = shore();
export const fmt = (v: number) => v.toFixed(3);
export const pct = (p: number) => (100 * p).toFixed(1) + "%";
export const ink = "var(--ik-ink)",
  blue = "var(--ik-accent)",
  orange = "var(--ik-accent-2)";
export function draw(surface: Surface, v: number, project: (p: Point) => number[]) {
  return contour(surface, v)
    .map((r) => "M" + r.map((p) => project(p).map((x) => +x.toFixed(1))).join("L") + "Z")
    .join("");
}
const coords = ({ x, y }: Point) => [350 + 227 * x + 143 * y, 250 - 67 * x + 125 * y];
const bands = [
  [0.002, "#134575"],
  [0.007, "#12598d"],
  [0.018, "#116e9d"],
  [0.04, "#0d83ac"],
  [0.08, "#0f9bb5"],
  [0.14, "#18b4bb"],
  [0.22, "#43cace"],
  [0.32, "#74ddce"],
  [0.42, "#aceeda"],
  [0.5, "#ffedb9"],
  [0.6, "#ffd07c"],
  [0.7, "#f8ae55"],
  [0.8, "#ef833b"],
  [0.9, "#d85628"],
  [0.96, "#ad3722"],
  [0.99, "#812538"],
] as const;
function elevation(p: number) {
  return p < 0.5 ? 0 : 8 + 6 * bands.filter(([v]) => v > 0.5 && v <= p).length;
}
function Relief({ surface, truth, points, prob }: { surface: Surface; truth: boolean; points: boolean; prob: number }) {
  const [x, y] = coords(buoy),
    top = y - elevation(prob);
  return (
    <>
      <defs>
        <linearGradient id="of-wall" x2="0.8" y2="1">
          <stop stopColor="#137e92" />
          <stop offset="1" stopColor="#051b3f" />
        </linearGradient>
        <filter id="of-cast" x="-20%" y="-30%" width="150%" height="190%">
          <feGaussianBlur stdDeviation="13" />
        </filter>
        <pattern
          id="of-grid"
          width="57"
          height="38"
          patternUnits="userSpaceOnUse"
          patternTransform="matrix(1 -.295 .753 .659 0 0)"
        >
          <path d="M0 38V0H57" stroke="white" opacity=".38" fill="none" />
        </pattern>
      </defs>
      <path
        d="M31 277L469 148L680 332L241 464Z"
        transform="translate(0 -22)"
        filter="url(#of-cast)"
        fill="#00335e"
        opacity=".35"
      />
      <path d="M15.75 223.25L230.25 410.75L684.25 276.75V304L230.25 438L15.75 250.5Z" fill="url(#of-wall)" />
      <path d="M230.25 410.75L684.25 276.75V304L230.25 438Z" fill="#041d40" opacity=".55" />
      {seq(4).map((i) => (
        <path key={i} d={`M16 ${228 + i * 6}l214.25 187.5 454 -134`} stroke="#64c4da" opacity=".3" fill="none" />
      ))}
      <path d="M15.75 223.25L469.75 89.25L684.25 276.75L230.25 410.75Z" fill="#092e5d" />
      {bands.map(([v, col]) => {
        const d = draw(surface, v, coords),
          z = elevation(v);
        return (
          <g key={v} transform={`translate(0 ${-z})`} fillRule="evenodd">
            {z > 0 && <path d={d} transform="translate(0 6)" fill="#894029" stroke="#78351f" strokeWidth="2" />}
            <path
              d={d}
              fill={col}
              stroke={v === 0.5 ? "#fffaf2" : "#effcfe"}
              strokeOpacity={v === 0.5 ? 1 : 0.5}
              strokeWidth={v === 0.5 ? 2 : 0.74}
            />
          </g>
        );
      })}
      <path d="M15.75 223.25L469.75 89.25L684.25 276.75L230.25 410.75Z" fill="url(#of-grid)" />
      {truth && <path d={draw(actual, 0.5, coords)} stroke="#fff" strokeWidth="5" fill="none" />}
      {truth && (
        <path d={draw(actual, 0.5, coords)} stroke="#102337" strokeWidth="3" fill="none" strokeDasharray="7 5" />
      )}
      {points &&
        baseline.train.slice(1).map((p, i) => {
          const [a, b] = coords(p);
          const index =
            Math.round(((p.y + 0.75) * surface.h) / 1.5) * (surface.w + 1) + Math.round(((p.x + 1) * surface.w) / 2);
          return (
            <circle
              key={i}
              cx={a}
              cy={b - elevation(surface.values[index])}
              r="3.5"
              stroke="white"
              strokeWidth="1.5"
              fill={p.land ? "#e14b19" : "#124377"}
            />
          );
        })}
      <path d={`M${x} ${top}V63L${x + 22} 41H650`} fill="none" stroke="#fa562b" strokeWidth="2.3" />
      <ellipse cx={x} cy={top} rx="23" ry="12" stroke="white" strokeDasharray="4 4" strokeWidth="1.7" fill="none" />
      <circle cx={x} cy={top} r="8" fill="#ff501b" stroke="white" strokeWidth="3.5" />
      <text x={x + 27} y="29" fontSize="18" fill={orange} fontWeight="bold">
        A　/　{pct(prob)}
      </text>
      <g transform="translate(47 93) rotate(-20)" fill={ink}>
        <path d="M0 -27L-10 14L0 7Z" />
        <path d="M0 -27L10 14L0 7Z" opacity=".36" />
        <text x="0" y="-35" fontSize="18" textAnchor="middle">
          N
        </text>
      </g>
    </>
  );
}
export function Hero() {
  const [t, set] = useState(steps),
    [truth, show] = useState(false),
    [dots, mark] = useState(false),
    [play, start] = useState(false);
  const compute = useMemo(() => field(baseline), []);
  const surface = useMemo(() => compute(t), [compute, t]);
  const f = baseline.frames[t];
  const root = useRef<SVGSVGElement>(null),
    delta = useRef(0);
  function seek(k: number) {
    start(false);
    set(k);
  }
  useAnimationLoop(
    (dt) => {
      delta.current += dt;
      if (delta.current < 0.08) return;
      delta.current = 0;
      if (t >= steps - 4) seek(steps);
      else set(t + 4);
    },
    { rootRef: root, playing: play },
  );
  function drag(e: PointerEvent<SVGSVGElement>) {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    seek(Math.round(steps * Math.min(1, Math.max(0, (e.clientX - left) / width))));
  }
  return (
    <EssayHero
      className="art-plate of-hero"
      chapters={chapters}
      figureLabel="FIG. 01　/　虚构海岸"
      figureMeta={"STEP　" + String(t).padStart(3, "0")}
      visual={
        <svg
          className="of-circuit"
          viewBox="0 0 700 465"
          ref={root}
          tabIndex={0}
          role="slider"
          aria-label="横拖海图调整训练步数"
          aria-valuenow={t}
          aria-valuemin={0}
          aria-valuemax={steps}
          onPointerDown={drag}
          onPointerMove={drag}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              seek(Math.max(0, Math.min(steps, t + (e.key === "ArrowLeft" ? -1 : 1))));
            }
          }}
        >
          <Relief surface={surface} truth={truth} points={dots} prob={f.prob} />
          <g fontSize="18" fontWeight="600">
            <text x="87" y="66" fill={blue}>
              训练　{fmt(f.train.loss)}
            </text>
            <text x="87" y="97" fill={orange}>
              验证　{fmt(f.valid.loss)}
            </text>
          </g>
        </svg>
      }
      legend={
        <>
          <span>横拖海图 · 回看训练</span>
          <b>训练答对 {64 - f.train.wrong}/64</b>
        </>
      }
      controls={
        <>
          <Slider
            layout="inline"
            label="步数"
            className="plate-slider"
            min={0}
            max={steps}
            value={t}
            step={1}
            onChange={seek}
          />
          <div className="plate-options">
            <button
              onClick={() => {
                if (t === steps) set(0);
                start(!play);
              }}
            >
              {play ? "暂停" : t === steps ? "重播" : "播放"}
            </button>
            <button onClick={() => seek(baseline.best)}>早停</button>
            <button aria-pressed={dots} onClick={() => mark(!dots)}>
              样本
            </button>
            <button aria-pressed={truth} onClick={() => show(!truth)}>
              真岸线
            </button>
          </div>
        </>
      }
    />
  );
}
