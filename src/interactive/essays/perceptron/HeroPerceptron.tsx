import { useId, useMemo, useRef, useState } from "react";
import {
  EssayHero,
  Slider,
  SvgStage,
  clamp,
  createPlot,
  lerp,
  svgNumber,
  useAnimationLoop,
  useSpring,
  type EssayHeroChapter,
} from "@kit";
import { HERO_POINTS, HERO_TRACE, clipHyperplaneToBox, isMisclassified, weightNorm, type Hyperplane } from "./model";
import "./perceptron.css";
import "../art-plate.css";

const X_DOMAIN: readonly [number, number] = [-4.5, 4.5];
const halfHeight = (X_DOMAIN[1] * 380) / 640;
const Y_DOMAIN: readonly [number, number] = [-halfHeight, halfHeight];
const MAX_STEP = HERO_TRACE.steps.length - 1;

const CHAPTERS: ReadonlyArray<EssayHeroChapter> = [
  {
    num: "01",
    label: "超平面几何",
    href: "#perc-geometry",
    icon: "M5 26L27 6M16 16L24 24M24 19v5h-5",
  },
  {
    num: "02",
    label: "纠错与预测",
    href: "#perc-update",
    icon: "M6 22L16 12L26 16M16 12L14 5M26 16L22 22",
  },
  {
    num: "03",
    label: "Novikoff 定理",
    href: "#perc-novikoff",
    icon: "M4 26L28 7M4 26C10 15 18 11 28 10M4 26H28",
  },
  {
    num: "04",
    label: "对偶与 Gram",
    href: "#perc-dual",
    icon: "M5 5h9v9H5zM18 5h9v9h-9zM5 18h9v9H5zM18 18h9v9h-9z",
  },
  {
    num: "05",
    label: "XOR 与破壁",
    href: "#perc-xor",
    icon: "M7 7l18 18M25 7L7 25M7 7h.1M25 25h.1",
  },
  {
    num: "06",
    label: "感知机实验室",
    href: "#perc-lab",
    icon: "M11 4H21M13 4V13L5 26Q5 28 7 28H25Q27 28 27 26L19 13V4M10 19H22",
    primary: true,
  },
];

function interpHyperplane(stepFloat: number): Hyperplane {
  const clamped = clamp(stepFloat, 0, MAX_STEP);
  const lo = Math.floor(clamped);
  const hi = Math.min(MAX_STEP, lo + 1);
  const t = clamped - lo;
  const a = HERO_TRACE.steps[lo].w;
  const b = HERO_TRACE.steps[hi].w;
  return {
    w1: lerp(a.w1, b.w1, t),
    w2: lerp(a.w2, b.w2, t),
    b: lerp(a.b, b.b, t),
  };
}

export default function HeroPerceptron() {
  const [step, setStep] = useState(MAX_STEP);
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const accumRef = useRef(0);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const smoothStep = useSpring(step, { stiffness: 190, damping: 25, precision: 0.01 });
  const currentSnap = HERO_TRACE.steps[step];
  const interpW = useMemo(() => interpHyperplane(smoothStep), [smoothStep]);

  const plot = useMemo(
    () =>
      createPlot({
        width: 640,
        height: 380,
        pad: 0,
        xDomain: X_DOMAIN,
        yDomain: Y_DOMAIN,
      }),
    [],
  );

  useAnimationLoop(
    (dt) => {
      accumRef.current += dt;
      if (accumRef.current >= 0.72) {
        accumRef.current = 0;
        setStep((prev) => {
          if (prev >= MAX_STEP) {
            setPlaying(false);
            return MAX_STEP;
          }
          return prev + 1;
        });
      }
    },
    { playing, rootRef },
  );

  const clipped = useMemo(() => clipHyperplaneToBox(interpW, X_DOMAIN, Y_DOMAIN), [interpW]);
  const prevClipped = useMemo(
    () => (step > 0 ? clipHyperplaneToBox(currentSnap.prevW, X_DOMAIN, Y_DOMAIN) : null),
    [step, currentSnap.prevW],
  );

  // Use equal scales so the weight vector is visibly perpendicular to the separator.
  const angle = svgNumber((Math.atan2(-interpW.w2, interpW.w1) * 180) / Math.PI);
  const offset = svgNumber(((-interpW.b / (weightNorm(interpW) || 1)) * plot.innerWidth) / (X_DOMAIN[1] - X_DOMAIN[0]));
  function selectStep(next: number) {
    setPlaying(false);
    accumRef.current = 0;
    setStep(clamp(next, 0, MAX_STEP));
  }

  function togglePlay() {
    if (!playing && step >= MAX_STEP) {
      setStep(0);
    }
    accumRef.current = 0;
    setPlaying((p) => !p);
  }

  // Oblique projection keeps the samples upright, while the separating plane turns in depth.
  const projection = [0.91, -0.18, 0.47, 0.65, 320, 220] as const;
  function project(x: number, y: number) {
    const [a, b, c, d, tx, ty] = projection;
    return { x: svgNumber(tx + a * (x - 320) + c * (y - 190)), y: svgNumber(ty + b * (x - 320) + d * (y - 190)) };
  }
  const wall = clipped.line?.map(({ x, y }) => project(plot.x.to(x), plot.y.to(y)));
  const rise = wall ? Math.min(105, wall[0].y - 12, wall[1].y - 12) : 0;
  const radians = (angle * Math.PI) / 180;
  const normal = project(320 + 79 * Math.cos(radians), 190 + 79 * Math.sin(radians));
  const visual = (
    <SvgStage
      width={640}
      height={420}
      label={`感知机的分类边界，蓝球为正类，橘色方块为负类。第 ${step} 步，误分 ${currentSnap.mistakes} 个样本。`}
    >
      <defs>
        <radialGradient id={`${uid}-edge`}>
          <stop offset=".45" stopColor="white" />
          <stop offset=".83" stopColor="white" stopOpacity=".65" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`${uid}-fade`} maskUnits="userSpaceOnUse" x="0" y="0" width="640" height="420">
          <ellipse cx="320" cy="217" rx="315" ry="202" fill={`url(#${uid}-edge)`} />
        </mask>
        <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2=".35" y2="1">
          <stop stopColor="#39c3ce" stopOpacity=".35" />
          <stop offset=".48" stopColor="#86eee1" stopOpacity=".68" />
          <stop offset="1" stopColor="#0963a2" stopOpacity=".85" />
        </linearGradient>
        <radialGradient id={`${uid}-ball`} cx=".28" cy=".22" r=".86">
          <stop stopColor="#d8ffff" />
          <stop offset=".16" stopColor="#7cbbff" />
          <stop offset=".48" stopColor="#165bed" />
          <stop offset=".85" stopColor="#10287d" />
          <stop offset="1" stopColor="#497bf1" />
        </radialGradient>
        <pattern id={`${uid}-grid`} width="35.5556" height="35.5556" patternUnits="userSpaceOnUse" x="0" y="12.222">
          <path d="M0 35.56V0H35.56" fill="none" stroke="var(--ik-ink)" strokeOpacity=".38" />
          <circle r="1.9" fill="var(--ik-ink)" opacity=".36" />
        </pattern>
        <pattern id={`${uid}-dot`} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1" fill="#15375e" opacity=".23" />
        </pattern>
        <filter id={`${uid}-shadow`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <g mask={`url(#${uid}-fade)`}>
        <g transform={`matrix(${projection.join(" ")}) translate(-320 -190)`}>
          <rect x="-180" y="-310" width="1000" height="1000" fill="#f58b40" opacity=".19" />
          <rect
            transform={`translate(320 190) rotate(${angle}) translate(${offset} 0)`}
            y="-500"
            width="1000"
            height="1000"
            fill="#598fee"
            fillOpacity=".42"
          />
          <rect x="-180" y="-310" width="1000" height="1000" fill={`url(#${uid}-grid)`} />
          <g fill="none" stroke="var(--ik-ink)" opacity=".5">
            <circle cx="320" cy="190" r="128" strokeDasharray="1 4" strokeWidth="6" />
            <circle cx="320" cy="190" r="142" />
            <circle cx="320" cy="190" r="198" strokeDasharray="3 7" />
            <path d="M-20 190H650M320 -70V470" strokeWidth="1.5" />
          </g>
          {prevClipped?.line && (
            <path
              d={plot.pathFromPoints(prevClipped.line)}
              stroke="var(--ik-ink)"
              strokeWidth="2.2"
              strokeDasharray="7 5"
              opacity=".76"
            />
          )}
          {wall && (
            <g transform={`translate(320 190) rotate(${angle}) translate(${offset} 0)`}>
              <rect x="-60" y="-440" width="60" height="880" fill={`url(#${uid}-dot)`} />
              <path d="M0-440V440" stroke="#164679" strokeWidth="4" />
              <path d="M0-14H14V0" fill="none" stroke="#132748" strokeWidth="2" />
            </g>
          )}
        </g>
      </g>
      {wall && (
        <g>
          <path
            d={`M${wall[0].x} ${wall[0].y} v-${rise} L${wall[1].x} ${wall[1].y - rise}v${rise}Z`}
            stroke="#117b9c"
            strokeWidth="1.4"
            fill={`url(#${uid}-glass)`}
          />
          {Array.from({ length: 11 }, (_, i) => (
            <path
              key={i}
              stroke="#e4fffd"
              strokeWidth=".9"
              opacity=".58"
              d={`M${wall[0].x} ${wall[0].y - (rise * i) / 11} L${wall[1].x} ${wall[1].y - (rise * i) / 11}`}
            />
          ))}
          <path
            d={`M${wall[0].x} ${wall[0].y - rise} L${wall[1].x} ${wall[1].y - rise}`}
            stroke="var(--ik-accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}
      <g fill="var(--ik-ink)" fontFamily="Georgia,serif" fontSize="21" fontWeight="bold" fontStyle="italic">
        <text x="602" y="155">
          x₁
        </text>
        <text x="206" y="66">
          x₂
        </text>
        <g transform={`translate(320 220) rotate(${(Math.atan2(normal.y - 220, normal.x - 320) * 180) / Math.PI})`}>
          <path d="M0 0H46" stroke="#fff8dd" strokeWidth="8" strokeLinecap="round" />
          <path d="M0 0H46" stroke="#f98c17" strokeWidth="4" />
          <path d="M60 0 41-8 44 0 41 8Z" stroke="#bf5305" fill="#ffb126" strokeWidth="1.6" strokeLinejoin="round" />
          <circle r="6" fill="#ffe397" stroke="#b4510d" strokeWidth="2.5" />
        </g>
        <text x={310 + (normal.x - 320) * 0.4} y={208 + (normal.y - 220) * 0.4} textAnchor="middle">
          w
        </text>
      </g>
      {HERO_POINTS.map((pt, i) => {
        const { x, y } = project(plot.x.to(pt.x), plot.y.to(pt.y));
        const wrong = isMisclassified(currentSnap.w, pt);
        return (
          <g key={pt.id} transform={`translate(${x} ${y - 10})`}>
            <ellipse
              cx="6"
              cy="13"
              rx="18"
              ry="9"
              fill="#10132d"
              opacity=".37"
              transform="rotate(22)"
              filter={`url(#${uid}-shadow)`}
            />
            {pt.label === 1 ? (
              <circle r="15" fill={`url(#${uid}-ball)`} />
            ) : (
              <g strokeLinejoin="round">
                <path d="M-13-7 0-15 13-7V8L0 16 -13 8Z" fill="#a33017" />
                <path d="M-13-7 0-15 13-7 0 1Z" fill="#ff9762" />
                <path d="M-13-7 0 1V16L-13 8Z" fill="#fc521c" />
                <path d="M-13-7 0 1 13-7M0 1V16" fill="none" stroke="#ffce85" />
              </g>
            )}
            {wrong && <circle r="18" stroke="#c41237" strokeWidth="2.7" fill="none" />}
            {i === currentSnap.activeIndex && !currentSnap.converged && (
              <circle r="22" fill="none" stroke="#122345" strokeDasharray="4 4" strokeWidth="2" />
            )}
          </g>
        );
      })}
    </SvgStage>
  );
  const legend = (
    <>
      <span>
        <i style={{ background: "#2456cf" }} />
        正类 +1
      </span>
      <span>
        <i style={{ background: "#f26320", borderRadius: 2 }} />
        负类 −1
      </span>
      <span className="plate-detail">
        w = ({currentSnap.w.w1.toFixed(2)}, {currentSnap.w.w2.toFixed(2)}) · b = {currentSnap.w.b.toFixed(2)}
      </span>
      <span>
        误分{" "}
        <b>
          {currentSnap.mistakes} / {HERO_POINTS.length}
        </b>
      </span>
    </>
  );
  const controls = (
    <>
      <Slider
        className="plate-slider"
        layout="inline"
        label="更新步数"
        min={0}
        max={MAX_STEP}
        format={(v) => (v === 0 ? "初始态" : `第 ${v} 步`)}
        value={step}
        onChange={selectStep}
      />
      <div className="plate-options" role="group" aria-label="快速跳转到关键步骤">
        <button type="button" aria-pressed={step === 0} onClick={() => selectStep(0)}>
          起点
        </button>
        <button type="button" aria-pressed={step === 1} onClick={() => selectStep(1)}>
          首次纠偏
        </button>
        <button type="button" aria-pressed={step === MAX_STEP} onClick={() => selectStep(MAX_STEP)}>
          收敛解
        </button>
        <button type="button" aria-pressed={playing} onClick={togglePlay}>
          {playing ? "暂停" : "播放"}
        </button>
      </div>
    </>
  );

  return (
    <div ref={rootRef}>
      <EssayHero
        className="essay-perceptron-hero essay-perc art-plate"
        figureLabel="FIG. 01　/　决策边界"
        figureMeta={`STEP ${String(step).padStart(2, "0")}　/　${MAX_STEP}`}
        visual={visual}
        legend={legend}
        controls={controls}
        chapters={CHAPTERS}
      />
    </div>
  );
}
