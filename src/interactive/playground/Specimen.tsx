/** Miniature plates, not screenshots. They scale with the reader's theme. */
const dot = (cx: number, cy: number, r = 3) => (
  <circle cx={cx} cy={cy} r={r} fill="var(--pg-red)" stroke="var(--ik-paper)" strokeWidth="1" />
);
const axis = <path d="M6 42H66" opacity=".45" />;
const blue = "currentColor";

function ink(id: string) {
  switch (id) {
    case "learning":
      return (
        <>
          <circle cx="36" cy="26" r="22" fill={blue} fillOpacity=".08" />
          {[6, 10, 14, 18].map((r) => (
            <circle key={r} cx="36" cy="26" r={r} opacity=".32" />
          ))}
          <path d="M36 26 52 11M36 26H58" />
          {dot(52, 11)}
        </>
      );
    case "marks":
      return (
        <>
          {axis}
          <path d="M5 42C26 42 19 12 33 12S40 42 65 42" fill={blue} fillOpacity=".12" />
          <circle cx="47" cy="18" r="12" fill="var(--ik-bg)" />
          <path d="m56 27 8 9M40 8l14 19" />
          {dot(47, 18)}
        </>
      );
    case "demo-lab":
      return (
        <>
          <rect x="15" y="5" width="42" height="42" opacity=".45" />
          <circle cx="36" cy="26" r="21" />
          {Array.from({ length: 36 }, (_, i) => {
            const x = ((i * 13) % 37) - 18,
              y = ((i * i * 11 + i * 7) % 41) - 20;
            return (
              <circle
                key={i}
                cx={36 + x}
                cy={26 + y}
                r="1.2"
                fill={x * x + y * y > 441 ? "var(--pg-red)" : blue}
                stroke="none"
              />
            );
          })}
        </>
      );
    case "controls":
      return (
        <>
          <path d="M5 26H67" strokeDasharray="2 3" opacity=".55" />
          {[0, 1, 2, 3, 4].map((j) => (
            <path
              key={j}
              d="M5 26q8-35 16 0t16 0t16 0t15 0"
              transform={`translate(0 ${j * 4.55}) scale(1 ${1 - j * 0.175})`}
              opacity={1 - j * 0.17}
            />
          ))}
          {dot(45, 8.5)}
        </>
      );
    case "plot-2d":
    case "lab":
      return (
        <>
          <path d="M6 26H66M36 4V48" opacity=".38" />
          <path d="M9 43 63 9M49 18V42H9" strokeDasharray="3 4" opacity=".6" />
          <path d="M9 43 63 9" />
          {dot(49, 18)}
        </>
      );
    case "matrix":
      return (
        <g fill={blue} stroke="none">
          {Array.from({ length: 16 }, (_, i) => (
            <rect
              key={i}
              x={15 + (i % 4) * 11}
              y={5 + Math.floor(i / 4) * 11}
              rx="1.7"
              width="9"
              height="9"
              opacity={
                [0.98, 0.12, 0.12, 0.12, 0.44, 0.75, 0.12, 0.12, 0.63, 0.26, 0.52, 0.12, 0.28, 0.76, 0.45, 0.9][i]
              }
            />
          ))}
        </g>
      );
    case "ribbons":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i} stroke={i === 1 ? "var(--pg-sea)" : blue}>
              {[0, 1, 2, 3].map((j) => (
                <path
                  key={j}
                  opacity={1 - j * 0.15}
                  d={`M${10 + i * 20 + j * 3} 7C${10 + i * 20 + j * 3} 34 ${50 - i * 20 + j * 3} 17 ${50 - i * 20 + j * 3} 45`}
                />
              ))}
            </g>
          ))}
        </>
      );
    case "motion":
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M36 ${7 + 5 * i}a${27 - i * 5} ${19 - i * 5} 0 0 0 0 ${38 - 10 * i}`} />
          ))}
          <path d="M36 4V48" />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x="40"
              y={9 + i * 9}
              width={i === 1 || i === 2 ? 22 : 14}
              height="7"
              stroke="none"
              fill={blue}
              opacity={i === 1 || i === 2 ? 0.46 : 0.25}
            />
          ))}
          {dot(36, 26)}
        </>
      );
    case "scrolly":
      return (
        <>
          {[0, 1].map((i) => (
            <g key={i}>
              {[0, 1, 2].map((j) => (
                <path key={j} d={`M12 ${15 + i * 22}L36 ${7 + j * 19}L60 26`} opacity=".51" />
              ))}
              <circle cx="12" cy={15 + i * 22} r="4.5" fill="var(--ik-paper)" />
            </g>
          ))}
          {[7, 26, 45].map((y) => (
            <circle key={y} cx="36" cy={y} r="4.5" fill="var(--ik-paper)" />
          ))}
          {dot(60, 26, 6)}
        </>
      );
    case "canvas":
      return (
        <g transform="rotate(-32 36 26)">
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx={40 - i} cy="26" rx={5 + 5 * i} ry={2 + 3.6 * i} />
          ))}
          {dot(22, 33)}
        </g>
      );
    case "blocks":
      return (
        <>
          {axis}
          {[21, 13, 30, 10, 18].map((h, i) => (
            <rect
              key={i}
              fill={blue}
              opacity={i === 2 ? 1 : 0.48}
              stroke="none"
              rx="2"
              x={10 + 11 * i}
              width="8"
              y={41 - h}
              height={h}
            />
          ))}
        </>
      );
    case "editorial":
      return (
        <>
          <path d="M14 12H58M14 22H58M14 32H34M14 42H40" opacity=".7" />
          <path d="m44 36 5 5 11-14" strokeWidth="3" />
        </>
      );
    case "store":
      return (
        <>
          {axis}
          {[5, 9, 17, 28, 34, 28, 17, 9, 5].map((h, i) => (
            <rect
              key={i}
              fill={blue}
              opacity={0.17 + h / 42}
              stroke="none"
              x={10 + 6 * i}
              width="4"
              y={42 - h}
              height={h}
              rx="1.5"
            />
          ))}
        </>
      );
    case "package":
      return <path d="m36 4 21 11v22L36 48 15 37V15Zm0 44V26L15 15m21 11 21-11M25 10l21 11v10" />;
  }
}
export function Specimen({ id }: { id: string }) {
  return (
    <svg
      className="pg-specimen"
      aria-hidden="true"
      viewBox="0 0 72 52"
      width="56"
      height="42"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ink(id)}
    </svg>
  );
}

const symbols = {
  code: "m5 6-4 4 4 4m10-8 4 4-4 4m-3-11-4 14",
  eye: "M1 10Q10-3 19 10Q10 23 1 10ZM13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  copy: "M7 7H18V18H7ZM3 13H2V2H13V3",
  right: "m7.5 4 6 6-6 6",
  left: "m12.5 4-6 6 6 6",
  jump: "M4 16 16 4M5 4H16V15",
  down: "M10 3V17m-6-6 6 6 6-6",
  up: "M10 17V3M4 9l6-6 6 6",
  search: "M14.5 8.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM13 13l5 5",
};
export function SymbolIcon({ name }: { name: keyof typeof symbols }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width="16"
      height="16"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={symbols[name]} />
    </svg>
  );
}
