import { useState, type PointerEvent } from "react";
import { reference, score, sigmoid } from "../logistic/model";

const initial = [6, 4];
// Map both 0–10 readings to the clear part of the star chart. Extend the
// hit area so the marker remains easy to pick up at the ends of both scales.
const field = { x: 289, y: 102, width: 304, height: 121 };
const pad = 38;
const tick = (n: number) => Math.max(0, Math.min(10, Math.round(n * 100) / 10));

function Dome() {
  return (
    <g stroke="#102d52" strokeWidth="1.3" strokeLinejoin="round">
      <defs>
        <linearGradient id="plaster">
          <stop stopColor="#f2e3be" />
          <stop offset=".35" stopColor="#f9f5e0" />
          <stop offset=".36" stopColor="#a6bdd2" />
          <stop offset=".8" stopColor="#5982a8" />
          <stop offset="1" stopColor="#284870" />
        </linearGradient>
        <clipPath id="shutter">
          <path d="M488 312a66 66 0 0 1 132 0Z" />
        </clipPath>
      </defs>
      <path d="M429 392h240l-14-9H446Z" fill="#0e2447" />
      <path d="M451 383v-37h52v37Z" fill="#ebdfbe" />
      <path d="M442 348l16-14h41v14Z" fill="#284870" />
      <path d="M448 346h45" stroke="#add0e1" />
      <path d="M620 352h28l10 9v23h-52v-32Z" fill="#416287" />
      <path d="M612 361h48l-11-10h-37Z" fill="#142e53" />
      <path d="M492 315h124v68H492Z" fill="url(#plaster)" />
      <path d="M492 318h124v10H492Z" fill="#122f51" />
      <path d="M492 327h25l-13 56h-12Z" fill="#b4c0c1" stroke="none" />
      <path d="M488 312a66 66 0 0 1 132 0Z" fill="url(#plaster)" />
      <g clipPath="url(#shutter)">
        {[14, 33, 50, 60].map((rx) => (
          <ellipse key={rx} cx="554" cy="312" rx={rx} ry="66" fill="none" strokeWidth=".75" opacity=".58" />
        ))}
        <path d="M485 301H623M485 280H623M485 259H623" opacity=".35" strokeWidth=".7" />
        <g transform="skewX(-14)">
          <rect className="dome-gap" x="603" y="242" width="37" height="72" fill="#071a38" />
          <path className="dome-panel" d="M601 241h5v74h-5Z" fill="#efce99" />
          <path d="M639 241h5v74h-5Z" fill="#8aa3bd" />
        </g>
      </g>
      <path d="M485 309h138v8H485ZM487 379h134v6H487Z" fill="#153258" />
      <path d="M487 312h134M489 381h130" stroke="#a2beda" strokeWidth="1" />
      <path d="M483 311v-12h142v12M483 304h142" fill="none" />
      {Array.from({ length: 19 }, (_, i) => (
        <path key={i} d={`M${484 + i * 7.8} 299v11`} strokeWidth=".9" />
      ))}
      {[458, 471, 500, 515, 534, 556, 577, 596, 609, 630, 644].map((x) => (
        <g key={x} transform={`translate(${x} ${x < 490 || x > 620 ? 364 : 341})`}>
          <rect x="-3" y="-3" width="9" height="15" fill="#16375f" />
          <path d="M0 0v8m3-8v8" stroke={x % 3 ? "#ffcb75" : "#829fc2"} strokeWidth="2" />
        </g>
      ))}
      <path d="M545 380v-20h15v20M483 336V309M625 348V309" fill="#153258" />
      <path d="M449 385h201M435 390h185" stroke="#698eb9" />
    </g>
  );
}

export default function Observatory({ href, lab }: { href: string; lab: string }) {
  const [point, move] = useState(initial);
  const [cut, setCut] = useState(50);
  const [x, y] = point;
  const p = sigmoid(score(reference, x, y));
  const open = p >= cut / 100;
  const sx = field.x + (field.width * x) / 10,
    sy = field.y + field.height * (1 - y / 10);
  function probe(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const read = (ratio: number, size: number) => tick((ratio * (size + 2 * pad) - pad) / size);
    move([
      read((e.clientX - rect.left) / rect.width, field.width),
      read((rect.bottom - e.clientY) / rect.height, field.height),
    ]);
  }
  return (
    <div className="ie-lab ie-sky" data-open={open}>
      <div className="ie-notes">
        <div className="ie-mark">
          逻辑回归
          <i />
          LOGISTIC REGRESSION
        </div>
        <h2>今晚，要打开穹顶吗？</h2>
        <p className="sky-result" aria-live="polite">
          看见星团的概率为 <b>{(p * 100).toFixed(1)}%</b>，<strong>{open ? "建议开顶" : "暂不开顶"}</strong>。
        </p>
        <div className="sky-console">
          <label>
            开顶阈值
            <input
              type="range"
              min="5"
              max="95"
              value={cut}
              aria-valuetext={cut + "%"}
              onChange={(e) => setCut(+e.target.value)}
              style={{ backgroundSize: ((cut - 5) / 90) * 100 + "% 3px, 100% 3px" }}
            />
            <b>{cut}%</b>
          </label>
          <button
            title="复位"
            aria-label="复位观测条件和阈值"
            onClick={() => {
              setCut(50);
              move(initial);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 4v6h6M4 10a8 8 0 1 1 1 7" />
            </svg>
          </button>
        </div>
        <details className="sky-input">
          <summary>拖动星标，或手动调整观测条件</summary>
          {["晴空度", "稳定度"].map((label, i) => (
            <label key={label}>
              {label}
              <input
                type="range"
                min="0"
                max="10"
                step=".1"
                value={point[i]}
                onChange={(e) => move(i ? [x, +e.target.value] : [+e.target.value, y])}
              />
              <b>{point[i].toFixed(1)}</b>
            </label>
          ))}
        </details>
        <div className="ie-controls">
          <a href={href}>
            读懂逻辑回归 <span>↗</span>
          </a>
          <a href={lab}>
            进入实验室 <span>→</span>
          </a>
        </div>
      </div>
      <div className="ie-scene">
        <img src="/images/observatory.webp" alt="" width="1640" height="1025" fetchPriority="high" draggable="false" />
        <svg
          viewBox="0 0 800 500"
          role="img"
          aria-label={`拖动星标改变晴空度和稳定度。晴空度 ${x}，稳定度 ${y}，穹顶${open ? "开启" : "关闭"}。`}
        >
          <defs>
            <radialGradient id="starlight">
              <stop stopColor="#ffcc75" />
              <stop offset="1" stopColor="#ffca77" stopOpacity="0" />
            </radialGradient>
          </defs>
          <Dome />
          <g className="ie-beam">
            <path d={`M555 248L${sx - 13} ${sy}h26Z`} fill="#ffe7a6" opacity=".3" />
            <path d={`M555 248L${sx} ${sy}`} stroke="#ffdd90" strokeWidth="1.5" strokeDasharray="4 4" />
          </g>
          <g transform={`translate(${sx} ${sy})`}>
            <circle r="45" fill="url(#starlight)" opacity=".85" />
            <circle r="23" stroke="#ffe5a7" strokeWidth="1.25" fill="none" />
            <path d="M0 -31v13m0 36v13M-31 0h13m36 0h13" stroke="#fff" strokeWidth="1.5" />
            <path d="M0-16Q2-2 15 0Q2 2 0 16Q-2 2-15 0Q-2-2 0-16" fill="white" stroke="#ffda80" />
          </g>
          <rect
            x={field.x - pad}
            y={field.y - pad}
            width={field.width + pad * 2}
            height={field.height + pad * 2}
            className="star-field"
            fill="transparent"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              probe(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) probe(e);
            }}
          />
        </svg>
      </div>
    </div>
  );
}
