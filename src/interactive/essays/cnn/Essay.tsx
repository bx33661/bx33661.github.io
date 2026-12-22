import { useState, useMemo, useRef, type PointerEvent } from "react";
import { EssayHero, Slider, useAnimationLoop } from "@kit";
import { run, range, pigment, clip, type RGB } from "./model";
import "../art-plate.css";
import "./cnn.css";

export const chapters = [
  ["像素", "M4 4H28V28H4ZM12 4V28M20 4V28M4 12H28M4 20H28"],
  ["滑窗", "M3 3H21V21H3ZM12 12H29V29H12Z"],
  ["滤镜", "M4 25L11 8L19 21L27 5M4 29H28"],
  ["步幅", "M3 6H29M3 26H29M3 16H28L22 10M28 16L22 22M4 13V19"],
  ["池化", "M3 5H29L19 18V27H13V18Z"],
  ["通道", "M16 3L30 10L16 17L2 10ZM2 16L16 23L30 16M2 22L16 29L30 22"],
  ["感受野", "M2 16Q16 -3 30 16Q16 35 2 16ZM21 16A5 5 0 1 1 11 16A5 5 0 1 1 21 16"],
  ["反传", "M3 13L11 5M3 13L11 21M3 13H21C31 13 31 28 20 28H13"],
  ["架构", "M3 13H10V26H3ZM13 8H20V26H13ZM23 3H30V26H23Z"],
  ["实验室", "M11 4H21M13 4V12L4 28H28L19 12V4M9 20H23"],
].map(([label, icon], i) => ({
  num: String(i + 1).padStart(2, "0"),
  label,
  icon,
  href: "#cnn-" + (i + 1),
  primary: i === 9,
}));

// Encode a square 24-bit bitmap. Same pixels before and after hydration.
function bitmap(data: RGB[]) {
  const n = Math.sqrt(data.length),
    row = Math.ceil((n * 3) / 4) * 4;
  const buf = new Uint8Array(54 + n * row),
    v = new DataView(buf.buffer);
  buf.set([66, 77]);
  for (const [offset, value] of [
    [2, buf.length],
    [10, 54],
    [14, 40],
    [18, n],
    [22, n],
    [26, 1],
    [28, 24],
  ])
    v.setUint32(offset, value, true);
  data.forEach(([r, g, b], i) => {
    const j = 54 + (n - 1 - Math.floor(i / n)) * row + 3 * (i % n);
    buf[j] = clip(b, 255);
    buf[j + 1] = clip(g, 255);
    buf[j + 2] = clip(r, 255);
  });
  let raw = "";
  for (let i = 0; i < buf.length; i += 4096) raw += String.fromCharCode(...buf.subarray(i, i + 4096));
  return "data:image/bmp;base64," + btoa(raw);
}
export function Raster({ data, x = 0, y = 0, w }: { data: RGB[]; x?: number; y?: number; w: number }) {
  const href = useMemo(() => bitmap(data), [data]);
  return <image x={x} y={y} width={w} height={w} href={href} style={{ imageRendering: "pixelated" }} />;
}
const result = run();
const texture = result.paths.map(({ feature, pooled }, i) =>
  [feature, pooled].map((arr) => arr.map((v) => pigment(v, !!i))),
);
const ink = "var(--ik-ink)",
  blue = "var(--ik-accent)";
export function Hero() {
  const [angle, rotate] = useState(32),
    [gap, spread] = useState(68),
    [filter, pick] = useState(0);
  const [scan, play] = useState(false),
    [index, seek] = useState(0);
  const ref = useRef<SVGSVGElement>(null),
    elapsed = useRef(0);
  useAnimationLoop(
    (dt) => {
      elapsed.current += dt;
      if (elapsed.current > 0.095) {
        elapsed.current = 0;
        seek((i) => (i + 1) % 47);
      }
    },
    { rootRef: ref, playing: scan },
  );
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    rotate(Math.round(6 + clip((e.clientX - left) / width) * 40));
  };
  const a = Math.sin((angle * Math.PI) / 180) * 0.63,
    b = Math.cos((angle * Math.PI) / 180);
  const s = gap / 100;
  const planes = [
    [16, 270],
    [220 + 54 * s, 191],
    [232 + 160 * s, 191],
    [425 + 66 * s, 115],
    [440 + 105 * s, 115],
  ];
  const pos = (n: number, u: number, v: number) => {
    const [x, w] = planes[n];
    return [x + w * b * u, 203 + (v - 0.5) * w + (0.5 - u) * a * w];
  };
  const px = 2 * ((index + 28) % 47),
    py = 2 * (20 + Math.floor(index / 7));
  const focus = (n: number) =>
    n === 0
      ? pos(0, (px + 1.5) / 96, (py + 1.5) / 96)
      : n < 3
        ? pos(n, (px + 0.5) / 94, (py + 0.5) / 94)
        : pos(n, (px + 1) / 94, (py + 1) / 94);
  const path = (n: number, m: number) => "M" + focus(n) + "L" + focus(m);
  const colors = ["#00acb2", "#f26a2b"];
  const order = [1 - filter, filter];
  return (
    <EssayHero
      className="art-plate cn-hero"
      chapters={chapters}
      figureLabel="FIG. 01　/　山与卷积"
      figureMeta={filter ? "SOBEL　·　X" : "SOBEL　·　Y"}
      visual={
        <svg
          viewBox="0 0 710 415"
          ref={ref}
          role="slider"
          tabIndex={0}
          aria-label="横拖旋转图层"
          aria-valuenow={angle}
          aria-valuemin={6}
          aria-valuemax={46}
          className="cn-circuit"
          onPointerDown={move}
          onPointerMove={move}
          onKeyDown={(e) => {
            if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
              e.preventDefault();
              rotate(Math.max(6, Math.min(46, angle + (e.key === "ArrowRight" ? 2 : -2))));
            }
          }}
        >
          <defs>
            <linearGradient id="cn-beam">
              <stop stopColor="#ffac32" stopOpacity=".12" />
              <stop offset="1" stopColor="#ff7115" stopOpacity=".56" />
            </linearGradient>
            <filter id="cn-haze" x="-50%" y="-200%" width="200%" height="500%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
          </defs>
          {range(18).map((i) => (
            <path
              key={i}
              d={`M8 ${350 + i * 3} Q350 ${260 + i * 4} 698 ${312 + i * 3}`}
              fill="none"
              stroke={blue}
              opacity=".085"
            />
          ))}
          {planes.map(([x, w], i) => {
            const j = order[(i - 1) % 2],
              c = i === 0 ? "#174164" : colors[j],
              data = i === 0 ? result.input : texture[j][i < 3 ? 0 : 1];
            const [, top] = pos(i, 0, 0);
            return (
              <g key={i}>
                <ellipse
                  cx={x + w * b * 0.53}
                  cy={219 + w * 0.64}
                  rx={w * b * 0.48}
                  ry={7}
                  fill="#042e52"
                  opacity=".26"
                  filter="url(#cn-haze)"
                />
                <g transform={`translate(${x} ${top})`}>
                  <path d={`M0 ${w}l10 4l${w * b} ${-a * w}v${-w}l-10 -4Z`} fill={c} />
                  <path d={`M0 ${w}l10 4l${w * b} ${-a * w}l-10 -4Z`} fill="#071e38" opacity=".68" />
                  <g transform={`matrix(${b} ${-a} 0 1 0 0)`}>
                    <Raster data={data} w={w} />
                    <path stroke="#fff" opacity=".28" fill="none" d={`M0 0H${w}V${w}H0Z`} />
                    {range(15).map((t) => (
                      <path
                        key={t}
                        d={`M${(w * (t + 1)) / 16} 0v${w}M0 ${(w * (t + 1)) / 16}h${w}`}
                        stroke="white"
                        opacity=".14"
                        strokeWidth=".65"
                      />
                    ))}
                    {i === 0 && (
                      <g transform={`translate(${(px * w) / 96} ${(py * w) / 96})`}>
                        <rect x="-10" y="-10" width="29" height="29" fill="#ffd05544" stroke="#fff" strokeWidth="1.6" />
                        <rect width="8.44" height="8.44" fill="#ff441f" stroke="white" strokeWidth="2" />
                      </g>
                    )}
                  </g>
                </g>
              </g>
            );
          })}
          <path
            d={`M${pos(0, (px - 3.5) / 96, (py - 3.5) / 96)} L${focus(2)} L${pos(0, (px + 6.5) / 96, (py + 6.5) / 96)}Z`}
            fill="url(#cn-beam)"
            stroke="#ffd770"
            strokeWidth="1.4"
          />
          <path d={path(2, 4)} stroke="white" opacity=".95" strokeWidth="1.6" strokeDasharray="5 4" />
          {[2, 4].map((i) => (
            <circle key={i} cx={focus(i)[0]} cy={focus(i)[1]} r="5" fill="#fb592a" stroke="white" strokeWidth="2" />
          ))}
          {order.map((j, i) => {
            const y = 128 + 150 * i,
              x = planes[i + 3][0] + 115 * b + 10;
            return (
              <g key={j}>
                {range(13).map((t) => (
                  <path
                    key={t}
                    d={`M${x} ${147 - 57 * a + t * 9} C${x + 42} ${147 - 57 * a + t * 9} 625 ${y} 678 ${y}`}
                    stroke={colors[j]}
                    fill="none"
                    opacity=".6"
                  />
                ))}
                <circle cx="678" cy={y} r="9" fill={colors[j]} stroke="white" strokeWidth="2" />
                <text textAnchor="end" x="700" y={y + (i ? 38 : -26)} fill={ink} fontSize="18" fontWeight="bold">
                  {j ? "竖" : "横"} {result.paths[j].score.toFixed(1)}
                </text>
              </g>
            );
          })}
          <g fontSize="17" fontWeight="600" fill={ink} textAnchor="middle">
            {[
              [0, "RGB · 96²"],
              [1, "卷积 · 94²"],
              [3, "池化 · 47²"],
            ].map(([n, label]) => {
              const [x, y] = pos(Number(n), 0.5, 1);
              return (
                <g key={n}>
                  <path d={`M${x} ${y + 8}v30`} stroke={blue} />
                  <text x={x} y={y + 57}>
                    {label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      }
      legend={
        <>
          <span>横拖旋转 · {angle}°</span>
          <b>横边占比　{((result.share ?? 0) * 100).toFixed(1)}%</b>
        </>
      }
      controls={
        <>
          <Slider
            layout="inline"
            className="plate-slider"
            label="层间距"
            value={gap}
            onChange={spread}
            min={0}
            max={100}
            step={1}
            format={(v) => v + "%"}
          />
          <div className="plate-options">
            {["横边", "竖边"].map((t, i) => (
              <button key={t} aria-pressed={filter === i} onClick={() => pick(i)}>
                {t}
              </button>
            ))}
            <button onClick={() => play(!scan)}>{scan ? "暂停" : "扫描"}</button>
            <button
              onClick={() => {
                rotate(32);
                spread(68);
                seek(0);
                play(false);
                pick(0);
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
