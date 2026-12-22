import { memo, useId } from "react";
import { heroSGD, heroAdam } from "./model";
import { pathAt, xAt, yAt } from "./cover";

// Three print plates: sky, folded mountain faces, and contour engraving.
// Fixed geometry: pointer movement only redraws the two measurement traces.
const ridges = [
  "M-5 84 32 91 55 82 72 88 119 71 146 76 203 64 218 71 242 67 262 79 312 84 360 74 391 79 418 64 436 68 456 62 499 73 560 53 595 63 645 42",
  "M-5 82 41 77 80 92 127 83 181 98 211 90 244 97 277 89 315 104 355 92 374 96 409 82 430 85 470 73 483 77 521 65 561 88 609 70 645 78",
  "M-5 51 36 68 50 66 96 94 128 101 163 120 205 106 223 110 262 127 294 121 326 133 395 105 410 106 452 89 502 99 555 79 586 85 645 57",
  "M-5 98 58 115 93 110 135 139 168 144 229 171 282 152 344 155 413 125 440 127 513 102 546 112 593 95 645 90",
  "M-5 99 44 126 108 143 157 176 206 185 274 208 301 196 361 177 424 174 490 158 549 129 574 130 645 98",
];
const inks = ["#ec9873", "#bc7575", "#755f80", "#395685", "#163968"];
const Landscape = memo(function Landscape({ uid }: { uid: string }) {
  const ref = (name: string) => `url(#${uid}${name})`;
  return (
    <>
      <defs>
        <linearGradient id={uid + "sky"} x2="0" y2="1">
          <stop stopColor="#f8d3ad" />
          <stop offset=".23" stopColor="#ffe9b5" />
          <stop offset=".44" stopColor="#ff9763" />
        </linearGradient>
        <linearGradient id={uid + "sun"} x2="0" y2="1">
          <stop stopColor="#f43b19" />
          <stop offset="1" stopColor="#ffab47" />
        </linearGradient>
        <linearGradient id={uid + "ink"} x2=".18" y2="1">
          <stop stopColor="#144a83" />
          <stop offset=".64" stopColor="#0c2655" />
          <stop offset="1" stopColor="#081a39" />
        </linearGradient>
        <pattern id={uid + "hatch"} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(31)">
          <path d="M0 0V4" stroke="#ffddbc" strokeWidth="1.2" />
        </pattern>
        <pattern id={uid + "lines"} width="3" height="3" patternUnits="userSpaceOnUse">
          <path d="M0 0H3" stroke="#a34524" strokeWidth=".7" />
        </pattern>
      </defs>
      <rect width="640" height="400" fill={ref("sky")} />
      <circle cx="420" cy="78" r="57" fill={ref("sun")} />
      <circle cx="420" cy="78" r="57" fill={ref("lines")} opacity=".6" />
      <g fill="none" stroke="#fff3cc" opacity=".92">
        {[67, 75, 85, 98].map((r) => (
          <circle key={r} cx="420" cy="78" r={r} strokeWidth=".8" />
        ))}
        <path d="M316 53h72m-120 4h139m49-17h130m-94-4h58M10 37h180m-85 4h122" />
      </g>
      <path
        d="M224 37q6-2 10 3 0-6 8-9m11 14q4-1 7 2 1-4 5-6m-64-14q3-1 6 2 1-3 5-5"
        stroke="#763f3b"
        strokeWidth="1.6"
        fill="none"
      />
      {ridges.map((d, i) => (
        <g key={i}>
          <path d={d + "V400H-5Z"} fill={i === 4 ? ref("ink") : inks[i]} />
          <path d={d} stroke="#ffdaa6" fill="none" strokeOpacity=".6" />
          <path d={d + "V400H-5Z"} fill={ref("hatch")} opacity={i === 4 ? 0.07 : 0.32} />
          {i === 2 && (
            <path
              d="M50 66 91 114 68 94 54 91 41 78 16 79ZM452 89 431 115 410 106ZM555 79 532 109 522 104 494 110Z"
              fill="#ffbc87"
              opacity=".85"
            />
          )}
        </g>
      ))}
      <g fill="none" strokeWidth=".9">
        {Array.from({ length: 40 }, (_, i) => (
          <path
            key={i}
            d={`M-15 ${104 + i * 8}C160 ${172 + 6 * i} 211 ${216 + i * 6} 321 ${190 + i * 6}S490 ${173 + 6 * i} 655 ${94 + i * 9}`}
            stroke={i % 5 === 0 ? "#89dfea" : "#6ab8e7"}
            opacity={i % 5 === 0 ? 0.4 : 0.23}
          />
        ))}
      </g>
      <g stroke="#c9e5fc" fill="none">
        {[0, 4, 8, 12, 16].map((i) => (
          <path key={i} d={`M${xAt(i)} 155V360`} strokeDasharray="2 5" opacity=".5" />
        ))}
        {[0, -0.5, -1].map((n) => (
          <path key={n} d={`M52 ${yAt(n)}H597`} strokeDasharray={n === 0 ? "" : "2 5"} opacity=".47" />
        ))}
      </g>
    </>
  );
});
export default function RangePlate({ step = 16, small = false }: { step?: number; small?: boolean }) {
  const uid = "ridge" + useId().replace(/\W/g, "");
  return (
    <svg
      viewBox="0 0 640 400"
      width="100%"
      style={{ display: "block" }}
      role="img"
      aria-label={`横轴更新步数，纵轴参数 θ。第 ${step} 步，SGD 为 ${heroSGD[step].toFixed(3)}，Adam 为 ${heroAdam[step].toFixed(3)}。${step <= 8 ? "两条线重合。" : ""}`}
    >
      <Landscape uid={uid} />
      {!small && step > 0 && step < 16 && (
        <path d={`M${xAt(step)} 152V356`} stroke="#ffebc8" opacity=".8" strokeWidth="1.5" strokeDasharray="3 4" />
      )}
      {!small && (
        <g fontSize="18" fill="#e6f2ff" fontFamily="var(--ik-font-mono)" textAnchor="middle">
          {[0, 4, 8, 12, 16].map((t) => (
            <text key={t} x={xAt(t)} y="380">
              {t}
            </text>
          ))}
          {[0, -0.5, -1].map((n) => (
            <text key={n} x="28" y={yAt(n) + 6}>
              {n === -0.5 ? "−0.5" : n}
            </text>
          ))}
          <text x="27" y="125" fontStyle="italic" fontFamily="Georgia" fontSize="24">
            θ
          </text>
          <text x="617" y="380" fontStyle="italic" fontFamily="Georgia" fontSize="22">
            t
          </text>
        </g>
      )}
      {(
        [
          ["adam", heroAdam, "#ffb44c"],
          ["sgd", heroSGD, "#f1fafa"],
        ] as const
      ).map(([key, vs, color]) => {
        const d = pathAt(vs, step);
        const sgd = key === "sgd";
        return (
          <g key={key}>
            {!small && (
              <path
                d={pathAt(vs, 16)}
                stroke={color}
                opacity=".33"
                strokeWidth="2.2"
                fill="none"
                strokeDasharray="2 5"
              />
            )}
            <path
              d={d}
              data-trail={key}
              stroke="#071935"
              strokeWidth={sgd ? 5 : 10}
              opacity=".6"
              fill="none"
              strokeLinejoin="round"
              strokeDasharray={sgd ? "8 6" : undefined}
            />
            <path
              d={d}
              data-trail={key}
              stroke={color}
              strokeWidth={sgd ? 3 : 6}
              strokeDasharray={sgd ? "8 6" : undefined}
              fill="none"
              strokeLinejoin="round"
            />
            <g transform={`translate(${xAt(step)} ${yAt(vs[step])})`} data-pin={key}>
              {sgd ? (
                <path d="M0-8 8 0 0 8-8 0Z" fill={color} stroke="#122442" strokeWidth="2" />
              ) : (
                <>
                  <circle r="17" fill="none" stroke={color} strokeWidth="1.5" />
                  <circle r="11" fill={color} stroke="#162743" strokeWidth="2.5" />
                </>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
