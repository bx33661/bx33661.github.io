import { useRef, type PointerEvent } from "react";
import { axis, dot, range, wrap, rad, type Model } from "./model";

export const pct = (v: number) => (100 * v).toFixed(1) + "%";
export function Angle({ angle, set }: { angle: number; set: (a: number) => void }) {
  return (
    <label className="pc-range">
      投影角度
      <input
        aria-label="投影角度"
        type="range"
        min="0"
        max="180"
        step="0.1"
        value={angle}
        onChange={(e) => set(+e.target.value)}
      />
      <b>{angle.toFixed(1)}°</b>
    </label>
  );
}
export function Diagram({
  f,
  angle,
  set,
  hero = false,
  fold = 0,
  single = false,
  classes = false,
  add,
}: {
  f: Model;
  angle: number;
  set?: (a: number) => void;
  hero?: boolean;
  fold?: number;
  single?: boolean;
  classes?: boolean;
  add?: (x: number, y: number) => void;
}) {
  const u = axis(angle),
    drag = useRef(-1);
  const pts = single ? [{ x: 3, y: 4 }] : f.points;
  const scale = 161 / Math.max(5, ...pts.map((p) => Math.hypot(p.x, p.y)));
  const data = pts.map((p) => {
    const t = dot(p, u) * scale;
    return { x: p.x * scale, y: -p.y * scale, t, a: t * u.x, b: -t * u.y };
  });
  const hits = (e: PointerEvent<SVGSVGElement>) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    const x = p.x - 320,
      y = 206 - p.y;
    if (add) {
      if (Math.hypot(x, y) <= 177) add(x / scale + f.mean.x, y / scale + f.mean.y);
    } else if (set && Math.hypot(x, y) > 5) set(Math.round(wrap(Math.atan2(y, x) / rad) * 100) / 100);
  };
  const ticks = hero ? 90 : 36;
  return (
    <svg
      className={"pc-scope" + (hero ? " pc-hero" : "")}
      aria-label={add ? "在圆内点按添加样本" : set ? "投影仪，可用下方滑杆调节方向" : "不同量纲下的第一主轴"}
      viewBox="0 0 640 426"
      data-fixed={!set && !add}
      onPointerDown={(e) => {
        if (!set && !add) return;
        drag.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        hits(e);
      }}
      onPointerMove={(e) => {
        if (!add && drag.current === e.pointerId) hits(e);
      }}
      onLostPointerCapture={() => (drag.current = -1)}
    >
      <g transform="translate(320 206)">
        <g stroke="currentColor" fill="none">
          {range(15).map((i) => (
            <path
              key={i}
              d={`M${(i - 7) * 40} -180v360${i % 2 === 0 ? ` M-280 ${(i - 7) * 20}h560` : ""}`}
              opacity=".085"
            />
          ))}
          <path d="M-280 0H280M0 -184V184" opacity=".3" strokeDasharray="4 5" />
          <circle r="184" opacity=".4" />
          <circle r="91" opacity=".22" strokeDasharray="3 5" />
          {range(ticks).map((i) => (
            <path
              key={i}
              d={i % 5 ? "M0 -188v4" : "M0 -194v10"}
              transform={"rotate(" + (i * 360) / ticks + ")"}
              opacity={i % 5 ? 0.34 : 0.86}
            />
          ))}
        </g>
        {!single && hero && (
          <g transform={`rotate(${-f.angle})`} fill="none" stroke="#91caff">
            {range(6).map((i) => (
              <ellipse key={i} rx={40 + i * 28} ry={(40 + i * 28) / 3} opacity={0.28 - 0.03 * i} />
            ))}
          </g>
        )}
        <g
          stroke="var(--pc-ray)"
          strokeWidth={single ? 2 : 1}
          opacity={single ? 1 : 0.48}
          strokeDasharray={single ? "6 5" : "3 3"}
        >
          {data.map(({ x, y, a, b }, i) => (
            <line key={i} x1={x} y1={y} x2={a} y2={b} />
          ))}
        </g>
        <g transform={"rotate(" + -angle + ")"} fill="var(--pc-ray)" stroke="var(--pc-ray)">
          <path d="M-200 0H200" strokeWidth="2.6" />
          <path d="M194 -5L202 0 194 5Z" />
          <circle cx="-184" r="6" strokeWidth="2" fill="var(--pc-deck)" />
          <circle cx="184" r="11" fill="var(--pc-deck)" strokeWidth="2" />
          <circle cx="184" r="4" />
          {data.map(({ t }, i) => (
            <rect
              key={i}
              x={t - (single ? 6 : 2)}
              y={single ? -6 : -3}
              width={single ? 12 : 4}
              height={single ? 12 : 6}
            />
          ))}
        </g>
        {data.map(({ x, y, a, b }, i) => (
          <circle
            key={i}
            cx={x + (a - x) * fold}
            cy={y + (b - y) * fold}
            r={single ? 8 : hero ? 4.5 : 5.4}
            fill={classes && i >= 50 ? "currentColor" : classes && i >= 25 ? "var(--pc-ray)" : "var(--pc-dot)"}
            stroke={hero ? "#e1f4ff" : "var(--pc-deck)"}
            strokeWidth={hero ? 1 : 1.5}
          />
        ))}
        <circle r="4" fill="var(--pc-deck)" stroke="currentColor" strokeWidth="1.8" />
        {single && (
          <text x="115" y="-128" fill="currentColor" fontSize="20">
            (3, 4)
          </text>
        )}
      </g>
      <g fill="currentColor" fontSize="15" letterSpacing="1.5">
        <text x="24" y="34">
          {hero ? "FIG. 01" : single ? "x → z" : "n = " + pts.length}
        </text>
        <text x="616" y="34" textAnchor="end">
          θ {angle.toFixed(1)}°
        </text>
        <text x="24" y="400">
          {hero ? "PROJECTION" : add ? "＋ 添加" : "μ = 0"}
        </text>
        <text x="616" y="400" textAnchor="end" fill="var(--pc-ray)">
          {single ? "z = " + (data[0].t / scale).toFixed(2) : pct(f.variance(angle) / f.total)}
        </text>
      </g>
    </svg>
  );
}

export function Scores({ f, angle }: { f: Model; angle: number }) {
  const u = axis(angle);
  const scores = f.points.slice(0, 50).map((p) => dot(p, u));
  const limit = Math.max(...scores.map(Math.abs));
  return (
    <svg className="pc-ruler" viewBox="0 0 600 90" aria-label="两类样本在同一把尺子上的得分，分行对照">
      <g fill="currentColor">
        <text x="19" y="26">
          上排
        </text>
        <text x="19" y="56">
          下排
        </text>
        <text x="74" y="81">
          −{limit.toFixed(2)}
        </text>
        <text x="326" y="81" textAnchor="middle">
          0
        </text>
        <text x="578" y="81" textAnchor="end">
          +{limit.toFixed(2)}
        </text>
      </g>
      <path d="M74 35H578M326 5V62" stroke="currentColor" opacity=".32" />
      {scores.map((v, i) => {
        const x = 326 + (250 * v) / limit;
        return (
          <path
            key={i}
            d={"M" + x + (i < 25 ? " 40v19" : " 11v19")}
            strokeWidth="3.5"
            stroke={i < 25 ? "var(--pc-dot)" : "var(--pc-ray)"}
          />
        );
      })}
    </svg>
  );
}
