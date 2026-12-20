import { useState, type PointerEvent } from "react";
import { logit, reference, score, seq, sigmoid, train } from "./model";
import "./sky.css";
const X = (x: number) => 56 + 52 * x,
  Y = (y: number) => 351 - y * 29;
const boundary = (z: number, y: number) => X(5 + (z - 0.5 * (y - 5)) / 0.8);
const path = (z: number) => "M" + boundary(z, 0) + " 351 L" + boundary(z, 10) + " 61";
const star = "M0-9 Q1-1 9 0 Q1 1 0 9 Q-1 1-9 0 Q-1-1 0-9Z";
const fix = (n: number) => n.toFixed(1);
export default function Sky({ gallery = false }: { gallery?: boolean }) {
  const [point, move] = useState([6, 4]),
    [cut, set] = useState(50);
  const [x, y] = point,
    z = score(reference, x, y),
    p = sigmoid(z),
    open = p >= cut / 100;
  const id = gallery ? "exhibit" : "forecast";
  const line = logit(cut / 100);
  function probe(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const tick = (n: number) => Math.min(10, Math.max(0, Math.round(10 * n) / 10));
    move([
      tick((((e.clientX - rect.left) * 632) / rect.width - 56) / 52),
      tick((351 - ((e.clientY - rect.top) * 409) / rect.height) / 29),
    ]);
  }
  return (
    <div className="sky">
      <div className="sky-scope">
        <svg
          viewBox="0 0 632 409"
          role="img"
          aria-label="48 个模拟夜晚。横轴晴空度，纵轴稳定度，亮线是开顶边界。拖动十字准星改变今晚的读数。"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            probe(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) probe(e);
          }}
        >
          <defs>
            <clipPath id={id + "-clip"}>
              <rect width="520" height="290" x="56" y="61" />
            </clipPath>
            <linearGradient id={id + "-air"} gradientUnits="userSpaceOnUse" x1="111" y1="321" x2="517" y2="93">
              <stop stopColor="#5d364a" />
              <stop offset=".35" stopColor="#2d294d" />
              <stop offset=".64" stopColor="#143550" />
              <stop offset="1" stopColor="#116776" />
            </linearGradient>
            <linearGradient
              id={id + "-edge"}
              gradientUnits="userSpaceOnUse"
              x1={boundary(line, 5) - 40}
              x2={boundary(line, 5) + 40}
              y1="206"
              y2="206"
              gradientTransform={"rotate(-48.25 " + boundary(line, 5) + " 206)"}
            >
              <stop stopColor="#ffa693" stopOpacity="0" />
              <stop offset=".5" stopColor="#ffe6b2" stopOpacity=".35" />
              <stop offset="1" stopColor="#74edff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g fontSize="16" fill="#cae5ff" letterSpacing="2">
            <text x="55" y="35">
              FIG. 01　/　SKY SURVEY
            </text>
            <text x="577" y="35" textAnchor="end">
              N = 48
            </text>
          </g>
          <g clipPath={"url(#" + id + "-clip)"}>
            <rect width="632" height="400" fill={"url(#" + id + "-air)"} />
            {seq(11).map((i) => (
              <path key={i} d={`M56 ${Y(i)}H576M${X(i)} 61V351`} stroke="#e6faff" opacity={i % 2 ? 0.08 : 0.18} />
            ))}
            {seq(25).map((i) => (
              <path
                key={i}
                d={path((i - 12) / 2)}
                stroke="#bbdbf3"
                opacity={i % 2 ? 0.08 : 0.2}
                strokeDasharray={i % 2 ? "2 5" : ""}
              />
            ))}
            <path d={path(line) + "H576V351Z"} fill="#44f2ff" opacity=".13" />
            <rect width="632" height="400" fill={"url(#" + id + "-edge)"} />
            <path d={path(line)} stroke="#ffe192" strokeWidth="2.4" />
            <path d={`M56 ${Y(y)}H576M${X(x)} 61V351`} stroke="white" strokeDasharray="5 6" strokeOpacity=".8" />
          </g>
          <rect x="56" y="61" width="520" height="290" stroke="#b8e2f4" strokeOpacity=".5" fill="none" />
          {train.map((r, i) => (
            <g key={i} transform={`translate(${X(r.x)} ${Y(r.y)})`}>
              {r.hit ? (
                <>
                  <circle r="10" fill="#65ffff" opacity=".16" />
                  <path fill="#c9ffff" stroke="#7bfff7" d={star} />
                </>
              ) : (
                <circle r="5" fill="#4a293d" stroke="#ffbd95" strokeWidth="2.3" />
              )}
            </g>
          ))}
          <g fill="#c9dbee" fontSize="16" textAnchor="middle">
            {[0, 2, 4, 6, 8, 10].map((i) => (
              <g key={i}>
                <text x={X(i)} y="377">
                  {i}
                </text>
                <text x="34" y={Y(i) + 5}>
                  {i}
                </text>
              </g>
            ))}
            <text x="316" y="400">
              晴空度 →
            </text>
            <text transform="translate(612 206) rotate(-90)">稳定度 →</text>
          </g>
          <g transform={`translate(${X(x)} ${Y(y)})`}>
            <circle r="21" stroke="white" strokeWidth="1.5" fill="#00102b88" />
            <circle r="9" fill="#fff" stroke="#9feaff" strokeWidth="3" />
            <path d="M0-27v12M0 27v-12M-27 0h12M27 0h-12" stroke="white" strokeWidth="2" />
          </g>
        </svg>
        <div className="sky-key">
          <span>✦ 可见</span>
          <span>○ 不可见</span>
          <span>╱ 开顶边界</span>
        </div>
      </div>
      <div className="sky-console">
        <div className="sky-result" aria-live="polite">
          <span>
            今晚 <b>{fix(100 * p)}%</b>
          </span>
          <strong>{open ? "建议开顶" : "暂不开顶"}</strong>
          <button
            type="button"
            onClick={() => {
              move([6, 4]);
              set(50);
            }}
          >
            复位 ↺
          </button>
        </div>
        <label>
          阈值
          <input type="range" min="5" max="95" value={cut} onChange={(e) => set(+e.target.value)} />
          <b>{cut}%</b>
        </label>
      </div>
      <details className="sky-input">
        <summary>
          晴空度 {fix(x)}　稳定度 {fix(y)}　·　精调读数
        </summary>
        {["晴空度", "稳定度"].map((s, i) => (
          <label key={s}>
            {s}
            <input
              type="range"
              min="0"
              max="10"
              step=".1"
              value={point[i]}
              onChange={(e) => move(i ? [x, +e.target.value] : [+e.target.value, y])}
            />
            {fix(point[i])}
          </label>
        ))}
      </details>
    </div>
  );
}
