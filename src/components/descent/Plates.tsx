import { useId } from "react";

// Miniatures echo the marks used in their corresponding diagrams.
const marks = [
  [
    "M3 31L53 7M12 9V25M28 10V19M42 28V12",
    "M9 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0M25 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0M39 28a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  ],
  [
    "M3 23Q10 14 19 19T32 9Q37 -2 53 15L34 31Q27 37 3 23ZM13 26Q25 26 27 19T38 5M23 31Q30 30 33 22T46 9",
    "M18 18L31 26L45 23",
  ],
  ["M4 5Q28 59 52 5", "M24 32L53 7M38 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0"],
  ["M4 18a24 14 0 1 0 48 0a24 14 0 1 0-48 0M13 18a15 8 0 1 0 30 0a15 8 0 1 0-30 0", "M12 8L19 25L23 14L28 18"],
  ["M4 4Q28 61 52 4", "M6 8L46 14L14 21L37 26L24 31"],
  ["M2 30L54 5", "M3 27L10 24L14 28L22 15L26 21L34 10L41 17L52 6"],
  ["M4 10Q24 7 33 22T52 28M4 6Q28 7 29 18T52 32", "M4 5Q18 5 24 24T52 30"],
  ["M3 5Q18 34 53 18M3 19Q38 6 53 33M3 5V19M53 18V33", "M12 29Q27 5 43 8"],
  ["M5 3V32H54M10 7Q23 32 52 26M10 7L18 20L26 13L35 21L52 23", "M10 7C26 7 25 28 52 29"],
];
export function Glyph({ index }: { index: number }) {
  return (
    <svg
      className="gd-glyph"
      viewBox="0 0 56 36"
      fill="none"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={marks[index][0]} stroke="currentColor" />
      <path d={marks[index][1]} stroke="var(--gd-amber)" strokeWidth="2.2" />
    </svg>
  );
}

export function Isolines() {
  return (
    <svg
      className="gd-isolines"
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 32 }, (_, i) => (
        <path
          key={i}
          opacity={i % 5 ? 0.32 : 0.65}
          d={`M${-40 + i * 18} -15 C${65 + i * 8} 60 ${-20 + i * 9} 145 ${153 + i * 8} 141 S ${430 + i * 5} ${136 + i * 10} ${423 + i * 6} ${236 + i * 8} S ${342 + i * 20} 366 ${470 + i * 18} 540`}
        />
      ))}
    </svg>
  );
}

// A loss profile doubles as a scrubber. All positions are actual GD steps.
export function Profile({ losses, step, jump }: { losses: number[]; step: number; jump: (n: number) => void }) {
  const id = useId();
  const max = Math.max(...losses),
    min = Math.min(...losses);
  const x = (i: number) => 3 + (174 * i) / Math.max(1, losses.length - 1);
  const y = (v: number) => +(28 - (23 * (v - min)) / (max - min || 1)).toFixed(3);
  const path = losses.map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v)).join("");
  return (
    <label className="gd-profile" title="拖动损失曲线，回看任意一步">
      <svg aria-hidden="true" viewBox="0 0 180 34" preserveAspectRatio="none">
        <defs>
          <clipPath id={id}>
            <rect width={x(step)} height="34" />
          </clipPath>
        </defs>
        <path d={path + "V32H3Z"} opacity=".1" fill="currentColor" />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".5" />
        <path d={path} fill="none" stroke="var(--gd-amber)" strokeWidth="2" clipPath={"url(#" + id + ")"} />
        <path d={"M" + x(step) + " 1V33"} stroke="var(--gd-amber)" strokeDasharray="2 2" />
        <circle cx={x(step)} cy={y(losses[step])} fill="var(--gd-amber)" r="3.3" />
      </svg>
      <input
        type="range"
        aria-label="回看下降轨迹"
        min={0}
        max={losses.length - 1}
        value={step}
        onChange={(e) => jump(+e.target.value)}
        aria-valuetext={"第 " + step + " 步，损失 " + losses[step].toFixed(3)}
      />
    </label>
  );
}
