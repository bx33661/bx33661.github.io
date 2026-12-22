import { useState, type PointerEvent } from "react";
import { EssayHero, Slider, useReducedMotion } from "@kit";
import { block } from "./model";
import "../art-plate.css";
import "./resnet.css";

export const chapters = [
  ["深度退化", "M4 26V5M4 26H28M7 10Q10 26 28 21M7 6Q11 18 28 14"],
  ["残差目标", "M3 20H29M6 20C6 0 26 0 26 20M23 17V23"],
  ["反向传播", "M28 16H4L11 9M4 16L11 23M18 16Q26 16 26 6"],
  ["梯度接力", "M4 26V6M10 23V9M16 20V12M22 18V14M28 17V15"],
  ["方向与尺度", "M2 16H30M16 4V28M3 16a13 7 0 1 0 26 0a13 7 0 1 0-26 0"],
  ["投影捷径", "M4 5H16V27H4ZM21 10H28V22H21Z"],
  ["预激活", "M3 24H13L28 6M13 28V4"],
  ["训练实验室", "M12 4H20M14 4V12L5 27H27L18 12V4M10 20H22"],
].map(([label, icon], i) => ({ num: "0" + (i + 1), label, icon, href: "#rn-" + (i + 1), primary: i === 7 }));

export const fmt = (v: number) => Number(v.toFixed(2)).toString().replace("-", "−");

export function scrub(e: PointerEvent<SVGSVGElement>, change: (ratio: number) => void) {
  const svg = e.currentTarget;
  if (e.type === "pointerdown") svg.setPointerCapture(e.pointerId);
  if (!svg.hasPointerCapture(e.pointerId)) return;
  const bounds = svg.getBoundingClientRect();
  change(Math.min(1, Math.max(0, (e.clientX - bounds.left) / bounds.width)));
}

// Isometric sections of one unit-peak feature field. Only its amplitude varies.
const slices = Array.from({ length: 49 }, (_, i) => {
  const z = (i + 1) / 50;
  const r = Math.sqrt(-Math.log(z) / 4);
  return { z, r };
});
const peakHeight = (value: number) => 87 * Math.sqrt(Math.abs(value) / 5);
function Field({ x, y, value }: { x: number; y: number; value: number }) {
  const h = peakHeight(value);
  const warm = value < 0;
  const edge = warm ? "#a64025" : "#075177";
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-109 7L0 61L109 7V22L0 76L-109 22Z" fill="var(--ik-ink)" opacity=".12" filter="url(#rn-shadow)" />
      <path d="M-108 0L0 52L108 0V17L0 69L-108 17Z" fill={edge} />
      <path d="M0 52L108 0V17L0 69Z" fill="#00142f" opacity=".45" />
      {[5, 10, 15].map((d) => (
        <path key={d} d={`M-108 ${d}l108 52 108-52`} stroke="#96edff" strokeOpacity=".32" fill="none" />
      ))}
      <path d="M-108 0L0-52L108 0L0 52Z" fill={warm ? "#f8dbbc" : "#94d5df"} stroke={edge} />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M${-108 + 6.75 * (i + 1)} ${-3.25 * (i + 1)}l108 52M${108 - 6.75 * (i + 1)} ${-3.25 * (i + 1)}l-108 52`}
          stroke={edge}
          opacity=".38"
          strokeWidth=".65"
        />
      ))}
      {value !== 0 &&
        slices.map(({ z, r }, i) => {
          const rx = r * 74,
            ry = r * 35;
          return (
            <g key={i} transform={`translate(0 ${-h * z})`}>
              <ellipse rx={rx} ry={ry} fill={`hsl(${warm ? 8 + z * 36 : 219 - 62 * z} 78% ${28 + z * 48}%)`} />
              <ellipse
                rx={rx}
                ry={ry}
                fill="url(#rn-silk)"
                stroke="#fff"
                strokeWidth={i % 3 === 1 ? 0.85 : 0}
                strokeOpacity=".65"
              />
            </g>
          );
        })}
      <path d={`M0 ${-h}v-14`} stroke={edge} strokeWidth="1.8" />
      <circle cy={-h} r="5" fill={warm ? "#cc3914" : "#056c87"} stroke="white" strokeWidth="2" />
    </g>
  );
}

export function Hero() {
  const [a, setA] = useState(-0.2);
  const [skip, setSkip] = useState(true);
  const reduced = useReducedMotion();
  const { residual, output } = block(5, a, skip);
  const slide = (e: PointerEvent<SVGSVGElement>) => scrub(e, (t) => setA((Math.round(t * 40) - 20) / 20));
  const bypass = "M114 142C120 -11 463 -11 501 107";
  const route = "M105 225C165 328 226 313 316 313S486 311 501 107";
  return (
    <EssayHero
      className="art-plate rn-hero"
      chapters={chapters}
      figureLabel="FIG. 01　/　特征叠加"
      figureMeta={skip ? "y = x + F(x)" : "y = F(x)"}
      visual={
        <svg
          viewBox="0 0 680 422"
          className="rn-circuit"
          role="img"
          aria-label={`横向拖动改变系数，输入 5，分支 ${fmt(residual)}，输出 ${fmt(output)}`}
          onPointerDown={slide}
          onPointerMove={slide}
        >
          <defs>
            <filter id="rn-shadow" x="-50%" y="-100%" width="200%" height="300%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <linearGradient id="rn-silk">
              <stop stopColor="#071735" stopOpacity=".28" />
              <stop offset=".28" stopColor="#fff8c4" stopOpacity=".35" />
              <stop offset=".54" stopColor="#f7ffff" stopOpacity=".05" />
              <stop offset=".88" stopColor="#001943" stopOpacity=".4" />
              <stop offset="1" stopColor="#218694" stopOpacity=".15" />
            </linearGradient>
            <linearGradient id="rn-flow">
              <stop stopColor="#007e9a" />
              <stop offset="1" stopColor="#3552ba" />
            </linearGradient>
          </defs>
          <g fill="none" strokeLinecap="round">
            <g stroke="#ec6724" opacity={skip ? 1 : 0.2}>
              {Array.from({ length: 19 }, (_, i) => (
                <path
                  key={i}
                  d={`M114 142 C${120 + i * 2} ${-33 + i * 3} ${463 - i * 2} ${-33 + i * 3} 501 107`}
                  strokeWidth="1"
                  opacity=".43"
                />
              ))}
              <path d={bypass} strokeWidth="7" strokeDasharray={skip ? undefined : "4 15"} />
            </g>
            <path d={route} stroke="url(#rn-flow)" strokeWidth="7" />
            {Array.from({ length: 13 }, (_, i) => (
              <path
                key={i}
                d={`M105 225C165 ${310 + i * 4} 226 ${295 + i * 4} 316 ${295 + i * 4}S${475 + i * 3} ${290 + i * 4} 501 107`}
                stroke="url(#rn-flow)"
                opacity=".34"
              />
            ))}
            <path
              d={`M501 107L566 ${243 - peakHeight(output)}`}
              stroke="var(--ik-ink)"
              strokeWidth="3"
              strokeDasharray="4 6"
            />
            {!reduced &&
              [bypass, route].map((d, i) =>
                i || skip ? (
                  <circle key={i} r="6" fill="white" stroke={i ? "#08569f" : "#d94814"} strokeWidth="2">
                    <animateMotion path={d} dur="3s" repeatCount="indefinite" />
                  </circle>
                ) : null,
              )}
          </g>
          <Field x={114} y={229} value={5} />
          <Field x={566} y={243} value={output} />
          <Field x={331} y={309} value={residual} />
          <circle cx="501" cy="107" r="20" fill="var(--ik-ink)" stroke="var(--ik-paper)" strokeWidth="3" />
          <path d="M491 107h20M501 97v20" stroke="var(--ik-paper)" strokeWidth="3" />
          <g
            fontSize="25"
            fill="var(--ik-ink)"
            fontFamily="Georgia, serif"
            fontWeight="bold"
            fontStyle="italic"
            textAnchor="middle"
          >
            <text x="105" y="340">
              x = 5
            </text>
            <text x="331" y="410">
              F(x) = {fmt(residual)}
            </text>
            <text x="571" y="352">
              y = {fmt(output)}
            </text>
            <text x="301" y="96" fill="var(--ik-accent-2)">
              {skip ? "+ x" : "× 0"}
            </text>
          </g>
        </svg>
      }
      legend={
        <>
          <span>左右拖动图面 · 调节分支</span>
          <b>
            5 × ({fmt(a)}) = {fmt(residual)}
          </b>
        </>
      }
      controls={
        <>
          <Slider
            className="plate-slider"
            layout="inline"
            label="系数 a"
            min={-1}
            max={1}
            step={0.05}
            value={a}
            format={fmt}
            onChange={setA}
          />
          <div className="plate-options">
            <button type="button" className="rn-toggle" onClick={() => setSkip(!skip)}>
              {skip ? "断开捷径" : "接通捷径"}
            </button>
            <button type="button" onClick={() => setA(0)}>
              分支归零
            </button>
            <button
              type="button"
              onClick={() => {
                setA(-0.2);
                setSkip(true);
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
