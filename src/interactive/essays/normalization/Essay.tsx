import { useState, type PointerEvent } from "react";
import { EssayHero, Slider } from "@kit";
import { experiment, modes, seq, avg, type Mode } from "./model";
import "../art-plate.css";
import "./normalization.css";

export const chapters = [
  ["同批", "M3 9h26M3 23h26M7 6v6M15 6v6M23 6v6M11 20v6M19 20v6"],
  ["尺度", "M3 16h26M10 9l-7 7 7 7M22 9l7 7-7 7M16 4v24"],
  ["切片", "M2 10l14-7 14 7-14 7zM2 16l14 7 14-7M2 22l14 7 14-7"],
  ["推理", "M3 26V5M3 26h26M4 23C10 23 7 7 28 7M4 15h24"],
  ["仿射", "M3 24h11L28 5M14 28V4M3 15H28"],
  ["反传", "M29 16H4l7-7M4 16l7 7M26 6Q14 6 14 16Q14 26 26 26"],
  ["词向量", "M3 6h26M3 16h26M3 26h26M9 3v6M22 13v6M15 23v6"],
  ["实验室", "M11 4h10M13 4v9L4 28h24L19 13V4M9 20h14"],
].map(([label, icon], i) => ({ label, icon, href: "#norm-" + (i + 1), num: "0" + (i + 1), primary: i === 7 }));
export const fmt = (x: number) => String(+x.toFixed(3)).replace("-", "−");
const ink = "var(--ik-ink)",
  blue = "var(--ik-accent)",
  orange = "var(--ik-accent-2)";
const path = (dots: number[][]) => "M" + dots.join("L") + "Z";
function Cubes({ mode, shift, t, angle }: { mode: Mode; shift: number; t: number; angle: number }) {
  const { cells, values, z, mu, scale } = experiment(mode, shift);
  const rad = (angle * Math.PI) / 180,
    co = 52 * Math.cos(rad),
    si = 52 * Math.sin(rad);
  const project = (b: number, c: number, s: number) => [
    213 + co * (b - 1.5) + si * (s - 2.5),
    196 + 0.47 * (si * (b - 1.5) - co * (s - 2.5)) + c * 46 - 69,
  ];
  const nodes = cells.map(({ b, c, s, x, active }, i) => ({
    b,
    c,
    s,
    i,
    active,
    value: x + (active ? t * ((x - mu) / scale - x) : 0),
  }));
  // When cutting vertically, render the selected plane over the translucent context.
  const coords = nodes.sort((u, v) => Number(u.active) - Number(v.active) || v.c - u.c || u.b - v.b || v.s - u.s);
  const probe = project(0, 0, 0);
  return (
    <>
      <defs>
        <radialGradient id="nm-halo">
          <stop stopColor="#053361" stopOpacity=".36" />
          <stop offset="1" stopColor="#0e456c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="nm-glass" x2="0.9" y2="1">
          <stop stopColor="white" stopOpacity=".56" />
          <stop offset=".8" stopColor="white" stopOpacity=".02" />
        </linearGradient>
      </defs>
      <ellipse cx="211" cy="354" rx="208" ry="58" fill="url(#nm-halo)" />
      {seq(16).map((i) => (
        <path
          key={i}
          d={`M10 ${320 + i * 4}Q235 ${385 - i * 5} 433 ${285 + i * 4}`}
          stroke={blue}
          opacity=".1"
          fill="none"
        />
      ))}
      {coords.map(({ b, c, s, active, value, i }) => {
        const h = 0.453;
        const a = project(b - h, c, s - h),
          r = project(b + h, c, s - h),
          d = project(b + h, c, s + h),
          l = project(b - h, c, s + h);
        const base = ([x, y]: number[]) => [x, y + 37];
        const top = path([a, r, d, l]);
        const u = Math.max(0, Math.min(1, active ? (value + 3) / (21 - 15 * t) : (value + 6) / 32));
        const color = !i
          ? "#ff6525"
          : active
            ? `hsl(${194 - u * 40} 85% ${33 + 32 * u}%)`
            : `hsl(${218 - u * 20} 56% ${29 + 46 * u}%)`;
        return (
          <g
            key={i}
            fill={color}
            opacity={active || mode === "BN" ? 1 : 0.24}
            stroke="#ebffff"
            strokeWidth={active ? 1.15 : 0.45}
            strokeOpacity={active ? 0.96 : 0.46}
            strokeLinejoin="round"
          >
            <path d={path([a, r, base(r), base(a)])} />
            <path d={path([a, r, base(r), base(a)])} fill="#031534" opacity={i ? 0.34 : 0.12} />
            <path d={path([r, d, base(d), base(r)])} />
            <path d={path([r, d, base(d), base(r)])} fill="#021438" opacity={i ? 0.52 : 0.32} />
            <path d={top} />
            <path d={top} fill="url(#nm-glass)" />
            {!i && <circle cx={probe[0]} cy={probe[1]} r="6" fill="white" stroke="#f85517" strokeWidth="2" />}
          </g>
        );
      })}
      <path d={`M${probe}v-31l-17 -17H13`} stroke="#ff6a2c" fill="none" strokeWidth="1.8" />
      <text x="14" y={probe[1] - 57} fill={orange} fontWeight="bold" fontSize="20">
        x = 6
      </text>
      <text x="208" y="412" textAnchor="middle" fill={ink} fontSize="16">
        N × C × HW　 4 × 4 × 6
      </text>
      <Distribution values={values} z={z} t={t} />
    </>
  );
}
function Distribution({ values, z, t }: { values: number[]; z: number[]; t: number }) {
  const x = (v: number) => 450 + (v + 6) * 8.9;
  const data = values.map((v, i) => v + t * (z[i] - v));
  const line = (vs: number[]) =>
    "M" +
    seq(131)
      .map((i) => {
        const p = i / 5 - 6;
        return [x(p).toFixed(2), (255 - 136 * avg(vs.map((v) => Math.exp(-0.5 * ((p - v) / 1.24) ** 2)))).toFixed(2)];
      })
      .join("L");
  return (
    <g>
      <defs>
        <linearGradient id="nm-area" x2="0" y2="1">
          <stop stopColor="#00bfac" stopOpacity=".68" />
          <stop offset="1" stopColor="#00bfac" stopOpacity=".05" />
        </linearGradient>
      </defs>
      <text x="450" y="75" fill={blue} fontSize="17">
        同组分布 · {values.length} 个值
      </text>
      <text x="450" y="124" fill={ink} fontSize="38" fontFamily="Georgia,serif" fontStyle="italic">
        z = {fmt(z[0])}
      </text>
      <path d={line(data) + "V255H450Z"} fill="url(#nm-area)" />
      <path d={line(values)} stroke={ink} strokeWidth="1.5" strokeDasharray="4 4" opacity=".6" fill="none" />
      <path d={line(data)} fill="none" stroke={blue} strokeWidth="3" />
      <path d="M450 255h232" stroke={ink} opacity=".45" />
      {[-5, 0, 5, 10, 15, 20].map((v) => (
        <text key={v} x={x(v)} y="282" fontSize="16" fill={ink} textAnchor="middle">
          {v}
        </text>
      ))}
      {data.map((v, i) => (
        <path key={i} d={`M${x(v)} 249v12`} stroke={blue} strokeWidth="2" />
      ))}
      <path d={`M${x(data[0])} 155V255`} stroke={orange} strokeDasharray="4 3" strokeWidth="2" />
      <circle cx={x(data[0])} cy="255" r="6" fill="#ff6424" stroke="white" strokeWidth="2" />
      <text x="450" y="332" fill={ink} fontSize="18">
        μ = {fmt(avg(values))}
      </text>
      <text x="450" y="359" fill={orange} fontSize="17">
        ●　当前 {fmt(data[0])}
      </text>
    </g>
  );
}
export function Hero() {
  const [angle, turn] = useState(39),
    [mode, set] = useState<Mode>("BN"),
    [shift, swap] = useState(0),
    [t, slide] = useState(1);
  function move(e: PointerEvent<SVGSVGElement>) {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    turn(Math.round(18 + Math.min(1, Math.max(0, (e.clientX - left) / (0.65 * width))) * 47));
  }
  return (
    <EssayHero
      className="art-plate nm-hero"
      figureLabel="FIG. 01　/　统计切片"
      figureMeta={mode + "　·　" + (shift ? "同伴 +8" : "原始批次")}
      chapters={chapters}
      visual={
        <svg
          viewBox="0 0 700 432"
          className="nm-circuit"
          role="slider"
          aria-label="横拖旋转张量"
          tabIndex={0}
          aria-valuemin={18}
          aria-valuemax={65}
          aria-valuenow={angle}
          onPointerDown={move}
          onPointerMove={move}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              turn(Math.min(65, Math.max(18, angle + (e.key === "ArrowLeft" ? -3 : 3))));
            }
          }}
        >
          <Cubes mode={mode} shift={shift} angle={angle} t={t} />
        </svg>
      }
      legend={
        <>
          <span>横拖旋转 · {angle}°</span>
          <span>虚线 原值　实线 当前</span>
          <button aria-pressed={!!shift} onClick={() => swap(shift ? 0 : 8)}>
            {shift ? "换回同伴" : "更换同伴"}
          </button>
        </>
      }
      controls={
        <>
          <Slider
            layout="inline"
            className="plate-slider"
            label="归一化"
            min={0}
            max={1}
            step={0.01}
            value={t}
            onChange={slide}
            format={(v) => Math.round(v * 100) + "%"}
          />
          <div className="plate-options">
            {modes.map((m) => (
              <button aria-pressed={m === mode} key={m} onClick={() => set(m)}>
                {m}
              </button>
            ))}
            <button
              onClick={() => {
                slide(1);
                set("BN");
                turn(39);
                swap(0);
              }}
            >
              复位
            </button>
          </div>
        </>
      }
    />
  );
}
