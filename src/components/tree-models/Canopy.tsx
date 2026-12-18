import { useState } from "react";
import { random } from "./model";

// A radial binary tree, drawn from root to leaf. Keep the construction deterministic
// for Astro's static page and the hydrated figure. Units are in the SVG viewBox.
const R = [0, 68, 134, 189, 229, 260, 287];
const round = (n: number) => Math.round(n * 10) / 10;
function polar(turn: number, r: number) {
  const angle = (turn - 0.5) * 2.2;
  return [round(300 + Math.sin(angle) * r), round(337 - Math.cos(angle) * r)];
}
function arc(r: number) {
  return "M" + polar(0, r) + " A" + r + " " + r + " 0 0 1 " + polar(1, r);
}
function build() {
  const rng = random(217);
  return R.flatMap((radius, level) =>
    Array.from({ length: 2 ** level }, (_, i) => {
      const u = (i + 0.5) / 2 ** level;
      const parent = (Math.floor(i / 2) + 0.5) / 2 ** (level - 1);
      const r = radius + (level > 3 ? (rng() - 0.5) * 16 : 0);
      const [x, y] = polar(u, r);
      const ink = u < 0.24 ? "#258580" : u < 0.52 ? "#148362" : u < 0.78 ? "#4c986a" : "#979b4a";
      return { level, i, u, x, y, ink, r, parent };
    }),
  );
}
const nodes = build();
const twigs = nodes.slice(1).map((n) => {
  const parent = nodes[Math.floor((2 ** n.level + n.i) / 2) - 1];
  const half = (n.r - parent.r) * 0.5;
  const path =
    "M" +
    [parent.x, parent.y] +
    " C" +
    polar(n.parent, parent.r + half) +
    " " +
    polar(n.u, n.r - half * 0.68) +
    " " +
    [n.x, n.y];
  return { ...n, path };
});
const leaves = twigs.filter((n) => n.level === 6);
const plume = Array.from({ length: 4 }, (_, i) => {
  const rng = random(i + 312);
  return Array.from({ length: 9 }, (_, j) => {
    const a = (rng() - 0.5) * 1.6,
      l = 5 + rng() * 20;
    return (
      <circle
        key={j}
        cx={round(Math.sin(a) * l * 0.6)}
        cy={round(-Math.cos(a) * l)}
        r={round(0.75 + rng() * 2.25)}
        opacity={round(0.3 + rng() * 0.65)}
      />
    );
  });
});
export default function Canopy() {
  const [selected, setSelected] = useState(43);
  const selectedNodes = twigs.filter((n) => n.i === selected >> (6 - n.level));
  const tip = leaves[selected];
  const route = selected.toString(2).padStart(6, "0").split("").join(" → ");
  const [inspecting, inspect] = useState(false);
  return (
    <div className="tm-canopy" data-pagefind-ignore="">
      <svg viewBox="0 0 600 414" aria-hidden="true" className="tm-engraving">
        <defs>
          {plume.map((dots, i) => (
            <g key={i} id={"tm-bud-" + i}>
              {dots}
            </g>
          ))}
          <linearGradient id="tm-land">
            <stop stopColor="currentColor" stopOpacity="0" />
            <stop offset=".5" stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="currentColor" strokeWidth=".8" opacity=".24">
          {[106, 170, 222, 265, 315, 325].map((r) => (
            <path key={r} d={arc(r)} strokeDasharray={r < 300 ? "2 5" : undefined} />
          ))}
          {Array.from({ length: 129 }, (_, i) => (
            <path key={i} d={"M" + polar(i / 128, 315) + " L" + polar(i / 128, i % 8 ? 319 : 325)} />
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((u) => (
            <path key={u} d={"M300 337 L" + polar(u, 325)} strokeDasharray="3 7" />
          ))}
        </g>
        <g fill="none" stroke="url(#tm-land)" strokeWidth=".85">
          {Array.from({ length: 18 }, (_, i) => (
            <path
              key={i}
              opacity={0.48 - i * 0.019}
              d={
                "M8 " +
                (333 + i * 1.6) +
                " C144 " +
                (296 + i * 4) +
                " 170 " +
                (376 - i * 0.1) +
                " 300 " +
                (337 + i * 0.75) +
                " S449 " +
                (367 + i * 2.6) +
                " 592 " +
                (310 + i * 2.9)
              }
            />
          ))}
        </g>
        <g fill="none" strokeLinecap="round" className="tm-boughs">
          {twigs.map((n, i) => (
            <path
              key={i}
              d={n.path}
              pathLength={1}
              style={{ animationDelay: n.level * 65 + "ms" }}
              stroke={n.level < 4 ? "currentColor" : n.ink}
              strokeWidth={[0, 6, 4, 2.7, 1.9, 1.5, 1.1][n.level]}
            />
          ))}
          {selectedNodes.map((n) => (
            <path key={n.level} d={n.path} className="tm-route" strokeWidth={Math.max(2.5, 7 - n.level)} />
          ))}
        </g>
        {twigs.map((n, i) => {
          const lit = selectedNodes.includes(n);
          return (
            <g
              key={i}
              transform={"translate(" + n.x + " " + n.y + ")"}
              fill={lit ? "var(--tm-sun)" : n.level < 4 ? "currentColor" : n.ink}
            >
              {n.level === 6 && (
                <use href={"#tm-bud-" + (i % 4)} transform={"rotate(" + round((n.u - 0.5) * 126) + ")"} />
              )}
              <circle
                r={lit ? 6.7 : n.level < 4 ? 5.5 : 3.8}
                stroke="var(--tm-page)"
                strokeWidth={n.level < 4 ? 2 : 1.1}
              />
            </g>
          );
        })}
        <circle cx="300" cy="337" r="10" stroke="var(--tm-page)" strokeWidth="3" fill="var(--tm-sun)" />
        <circle
          key={selected}
          className="tm-target"
          cx={tip.x}
          cy={tip.y}
          r="13"
          stroke="var(--tm-sun)"
          fill="none"
          strokeWidth="1.5"
        />
        <g className="tm-inscription" textAnchor="middle">
          <text x="300" y="396">
            {inspecting ? "第 " + (selected + 1) + " 片叶　 /　 " + route : "6 层分裂　 /　 64 片叶子　 ·　 滑动探索"}
          </text>
          <text x="70" y="297">
            0
          </text>
          <text x="530" y="297">
            1
          </text>
        </g>
      </svg>
      <input
        aria-label="选择示意树的叶子，查看从根到叶的路径"
        type="range"
        min="0"
        max="63"
        value={selected}
        aria-valuetext={"第 " + (selected + 1) + " 片叶，路径 " + route}
        onFocus={() => inspect(true)}
        onBlur={() => inspect(false)}
        onPointerEnter={() => inspect(true)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") inspect(false);
        }}
        onChange={(e) => {
          inspect(true);
          setSelected(+e.target.value);
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const rect = e.currentTarget.getBoundingClientRect();
          const dx = e.clientX - rect.left - rect.width / 2;
          const dy = (rect.width * 337) / 600 - e.clientY + rect.top;
          if (dy <= 0 || Math.hypot(dx, dy) < rect.width * 0.08) return;
          const u = Math.atan2(dx, dy) / 2.2 + 0.5;
          setSelected(Math.max(0, Math.min(63, Math.floor(u * 64))));
        }}
      />
    </div>
  );
}

// Seven miniature diagrams double as chapter marks in the instrument headers.
const marks = [
  "M16 6V13M5 19V13H27V19M5 22V25M27 22V25",
  "M3 7Q10 24 29 24M3 6Q15 32 29 6",
  "M7 12L2 21H12L7 12M25 12L20 21H30L25 12M16 4L10 15H22L16 4M16 15V27M7 21V25M25 21V25",
  "M3 26H10V20H17V13H24V6H29M4 17L13 8M6 8H13V15",
  "M4 7H9L22 16H28M4 25H9L22 16M4 16H22",
  "M4 25V10M16 25V5M28 25V14M4 18H10V23M16 11H21V16M28 19H23V25",
  "M4 8H28M4 16H28M4 24H28",
  "M11 4H21M13 4V13L5 26Q5 28 8 28H24Q27 28 27 26L19 13V4M9 20H23",
];
const pins = [
  [
    [16, 6],
    [5, 23],
    [27, 23],
  ],
  [[16, 18]],
  [],
  [[24, 6]],
  [
    [5, 7],
    [5, 16],
    [5, 25],
    [27, 16],
  ],
  [
    [4, 10],
    [16, 5],
    [28, 14],
  ],
  [
    [10, 8],
    [21, 16],
    [14, 24],
  ],
  [[14, 23]],
];
export function Mark({ id }: { id: number }) {
  return (
    <svg
      className="tm-mark"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={marks[id - 1]} />
      {pins[id - 1].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.8" fill={i ? "var(--tm-paper)" : "var(--tm-sun)"} />
      ))}
    </svg>
  );
}
