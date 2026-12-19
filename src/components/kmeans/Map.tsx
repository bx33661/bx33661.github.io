import { useRef, type PointerEvent } from "react";
import { cell, colors, d2, hubs, nearest, type Frame, type Point } from "./model";

export const letter = (i: number) => String.fromCharCode(65 + i);
function cap({ x, y }: Point) {
  return { x: Math.min(582, Math.max(18, x)), y: Math.min(342, Math.max(18, y)) };
}
function position(e: PointerEvent<SVGSVGElement>) {
  const matrix = e.currentTarget.getScreenCTM()!;
  return cap(new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()));
}
export function MapView({
  points,
  state,
  move,
  add,
  paths = [],
  lines = false,
  cells = true,
  hero = false,
  probe = -1,
  inspect,
  terrain = false,
}: {
  points: Point[];
  state: Frame;
  move?: (i: number, p: Point) => void;
  add?: (p: Point) => void;
  paths?: Frame[];
  lines?: boolean;
  cells?: boolean;
  hero?: boolean;
  probe?: number;
  inspect?: (index: number) => void;
  terrain?: boolean;
}) {
  const drag = useRef(-1);
  const { centers: c, labels } = state;
  const focus = points[probe];
  return (
    <svg
      className={"km-map" + (hero ? " km-atlas" : "")}
      viewBox="0 0 600 360"
      data-inspect={!!inspect}
      aria-label={
        inspect ? "点按地图选择最近的住户，也可以用住户编号滑杆。" : "样本、质心与最近区域。可移动的质心也支持方向键。"
      }
      onClick={
        inspect
          ? (e) => {
              const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
              inspect(nearest(p, points));
            }
          : undefined
      }
      onPointerDown={(e) => {
        if (!move && !add) return;
        const p = position(e),
          i = nearest(p, c);
        if (move && d2(p, c[i]) < 26 ** 2) {
          drag.current = i;
          e.currentTarget.setPointerCapture(e.pointerId);
        } else add?.(p);
      }}
      onPointerMove={(e) => {
        if (drag.current >= 0 && e.currentTarget.hasPointerCapture(e.pointerId)) move?.(drag.current, position(e));
      }}
      onLostPointerCapture={() => {
        drag.current = -1;
      }}
    >
      {cells &&
        c.map((_, i) => (
          <polygon
            key={i}
            points={cell(c, i)}
            fill={colors[i]}
            fillOpacity={hero ? 0.14 : 0.1}
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity=".35"
            strokeDasharray="4 4"
          />
        ))}
      {terrain &&
        hubs.map((h, i) => (
          <g
            key={i}
            transform={`translate(${h.x} ${h.y}) rotate(${i === 0 ? -23 : 17})`}
            fill="none"
            stroke="currentColor"
            opacity=".16"
          >
            {Array.from({ length: 13 }, (_, j) => (
              <ellipse key={j} rx={28 + j * 11} ry={15 + j * 6.8} transform={`rotate(${j * 0.9})`} />
            ))}
          </g>
        ))}
      {lines &&
        points.map((p, i) => (
          <line
            key={i}
            x1={p.x}
            y1={p.y}
            x2={c[labels[i]].x}
            y2={c[labels[i]].y}
            stroke={colors[labels[i]]}
            strokeWidth="1.25"
            opacity=".41"
          />
        ))}
      {paths.length > 1 &&
        c.map((_, i) => (
          <g key={i} stroke={colors[i]} strokeWidth="2" fill="var(--km-paper)">
            <polyline
              points={paths.map((f) => f.centers[i].x + "," + f.centers[i].y).join(" ")}
              fill="none"
              strokeWidth="3"
            />
            {paths.map((f, j) => (
              <circle key={j} cx={f.centers[i].x} cy={f.centers[i].y} r="4" />
            ))}
          </g>
        ))}
      {points.map(({ x, y }, i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={points.length <= 10 ? 9 : hero ? 4.9 : 4.3}
          stroke="var(--km-paper)"
          strokeWidth="1.3"
          fill={colors[labels[i]]}
        />
      ))}
      {focus && (
        <g>
          {c.map((v, i) => (
            <line
              key={i}
              x1={focus.x}
              y1={focus.y}
              x2={v.x}
              y2={v.y}
              stroke={colors[i]}
              strokeWidth={i === labels[probe] ? 3.5 : 2}
              strokeDasharray={i === labels[probe] ? "none" : "6 4"}
            />
          ))}
          <circle cx={focus.x} cy={focus.y} r="10" stroke="currentColor" strokeWidth="2" fill={colors[labels[probe]]} />
        </g>
      )}
      {c.map((v, i) => (
        <g
          key={i}
          transform={`translate(${v.x} ${v.y})`}
          className={move ? "km-drag" : "km-pin"}
          tabIndex={move ? 0 : undefined}
          role={move ? "group" : undefined}
          aria-label={"中心 " + letter(i) + "，" + state.count[i] + " 个点"}
          onKeyDown={(e) => {
            if (!move || !["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.key)) return;
            e.preventDefault();
            move(
              i,
              cap({
                x: v.x + (e.key === "ArrowLeft" ? -6 : e.key === "ArrowRight" ? 6 : 0),
                y: v.y + (e.key === "ArrowUp" ? -6 : e.key === "ArrowDown" ? 6 : 0),
              }),
            );
          }}
        >
          <circle r="23" fill="transparent" stroke={colors[i]} strokeWidth="1.5" strokeDasharray="2 4" />
          <circle r="16" stroke="var(--km-paper)" strokeWidth="3" fill={colors[i]} />
          <text y="5.5" textAnchor="middle">
            {letter(i)}
          </text>
        </g>
      ))}
      {inspect && focus && (
        <g fill="none" pointerEvents="none">
          <circle cx={focus.x} cy={focus.y} r="14" stroke="var(--km-paper)" strokeWidth="6" />
          <circle cx={focus.x} cy={focus.y} r="14" stroke="var(--km-ink)" strokeWidth="2.4" />
        </g>
      )}
      {hero && (
        <g className="km-scale">
          <path d="M26 325v6h60v-6 M562 55V23l-6 11 6-4 6 4-6-11" stroke="currentColor" fill="none" strokeWidth="1.5" />
          <text x="28" y="316">
            1 km
          </text>
          <text x="579" y="36">
            N
          </text>
        </g>
      )}
    </svg>
  );
}
