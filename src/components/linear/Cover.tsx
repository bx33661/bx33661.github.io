import { useState, type PointerEvent } from "react";
import { range, twinFit } from "./model";
import { Slider, fmt } from "./Controls";
const names = ["最小二乘", "共线性", "岭回归", "Lasso", "量纲", "实验室"];
const icons = [
  "M3 26L28 6M8 11h2v2H8zM19 21h2v2H19zM25 14h2v2H25z",
  "M4 24L27 5M5 28L28 9",
  "M4 4V28H28M7 7Q10 22 27 23M7 10Q12 16 27 16",
  "M16 2L30 16 16 30 2 16ZM16 9V23M9 16H23",
  "M3 8H29M3 16H29M3 24H29M10 4V12M21 12V20M13 20V28",
  "M11 4H21M13 4V13L5 26Q5 28 7 28H25Q27 28 27 26L19 13V4M10 19H22",
];
const fits = [0, 0.004, 0.01, 0.02, 0.035, 0.06, 0.1, 0.18, 0.5, 2].map((l) => twinFit(0, l));
const x = (v: number) => 320 + 131 * v,
  y = (v: number) => 209 - (v - 56) * 7;
const at = (i: number, d: number) => fits[i].prediction(24 + d / 2, 24 - d / 2);
export default function Cover() {
  const [diff, set] = useState(1.4);
  function move(e: PointerEvent<SVGSVGElement>) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    set(Math.max(-2, Math.min(2, Math.round(((p.x - 320) / 131) * 10) / 10)));
  }
  return (
    <div className="lr lr-intro not-prose">
      <div className="lr-glass">
        <div className="lr-instrument">
          <svg
            viewBox="0 0 640 428"
            aria-label="温差与销量预测，横向拖动游标"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              move(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
            }}
          >
            <defs>
              <linearGradient id="lr-sweep" x1="0" x2="1">
                <stop stopColor="#ff9959" stopOpacity=".32" />
                <stop offset=".5" stopColor="#ee647a" stopOpacity="0" />
                <stop offset="1" stopColor="#ffb878" stopOpacity=".39" />
              </linearGradient>
            </defs>
            <g fill="#ffeddc" fontSize="15" letterSpacing="1.5">
              <text x="26" y="34">
                FIG. 01　/　ΔT
              </text>
              <text x="612" y="34" textAnchor="end">
                A {fmt(24 + diff / 2, 2)}°　B {fmt(24 - diff / 2, 2)}°
              </text>
            </g>
            <g stroke="#ecd5cd" strokeWidth=".8">
              {range(41).map((i) => (
                <path key={i} opacity={i % 5 ? 0.09 : 0.32} d={`M${x(i / 10 - 2)} 57V361`} />
              ))}
              {range(21).map((i) => (
                <path key={i} opacity={i % 5 ? 0.1 : 0.3} d={`M58 ${y(36 + 2 * i)}H582`} />
              ))}
            </g>
            <path d="M294 57H346V361H294Z" fill="#f9c3a0" opacity=".11" />
            <path d="M58 349L582 69 582 195 58 223Z" fill="url(#lr-sweep)" />
            {range(81).map((i) => (
              <path key={i} stroke="#f1d7cb" opacity=".6" d={`M${x(-2 + i / 20)} 361v${i % 5 ? 4 : 8}`} />
            ))}
            {fits.map((_, i) => (
              <line
                key={i}
                x1="58"
                y1={y(at(i, -2))}
                x2="582"
                y2={y(at(i, 2))}
                stroke={i === 7 ? "#6bf1d7" : i === 0 ? "#ffc087" : "#ffdfbc"}
                opacity={i === 0 || i === 7 ? 1 : 0.38}
                strokeWidth={i === 0 || i === 7 ? 3.7 : 1.15}
              />
            ))}
            <g fill="#ffdec8" fontSize="15">
              {[36, 46, 56, 66, 76].map((n) => (
                <text key={n} textAnchor="end" x="44" y={y(n) + 5}>
                  {n}
                </text>
              ))}
              {[-2, -1, 0, 1, 2].map((d) => (
                <text key={d} textAnchor="middle" x={x(d)} y="392">
                  {d > 0 ? "+" : ""}
                  {d}°
                </text>
              ))}
            </g>
            <path d={`M${x(diff)} 52 V365`} stroke="white" strokeDasharray="4 4" strokeWidth="1.8" />
            {[0, 7].map((i) => (
              <g key={i} transform={`translate(${x(diff)},${y(at(i, diff))})`} fill={i ? "#6bf1d7" : "#ffc087"}>
                <circle r="16" opacity=".26" />
                <circle r="7" stroke="#fff" strokeWidth="2" />
              </g>
            ))}
            <path d={`M${x(diff)} 57l-6 -9h12Z`} fill="white" />
          </svg>
          <div className="lr-strip">
            <span>
              最小二乘 <b>{fmt(at(0, diff), 1)}</b> 杯
            </span>
            <span>
              岭回归 <b>{fmt(at(7, diff), 1)}</b> 杯
            </span>
          </div>
        </div>
        <Slider name="温差 A − B" value={diff} min={-2} max={2} step={0.1} set={set} display={fmt(diff, 1) + " °C"} />
      </div>
      <nav aria-label="实验导航">
        {names.map((name, i) => (
          <a key={name} href={"#lr-" + (i === 5 ? "lab" : i + 1)}>
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <path d={icons[i]} />
            </svg>
            <span>
              <small>0{i + 1} </small>
              {name}
            </span>
          </a>
        ))}
      </nav>
    </div>
  );
}
