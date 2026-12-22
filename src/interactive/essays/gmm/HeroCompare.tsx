import { useMemo, useState } from "react";
import {
  EssayHero,
  Slider,
  SvgStage,
  clamp,
  createPlot,
  lerp,
  svgNumber,
  useSpring,
  type EssayHeroChapter,
} from "@kit";
import { BAY_POINTS, FITTED_GMM_3, eigenEllipse, logLikelihood, responsibilities, runKMeans } from "./model";
import "./gmm.css";
import "../art-plate.css";

const X_DOMAIN: readonly [number, number] = [-5.45, 5.45];
const Y_DOMAIN: readonly [number, number] = [-3.65, 4.05];
const DEFAULT_PROBE = { x: 0.2, y: 0.2 };

const HERO_HEX = ["#e36025", "#008691", "#7252c6"] as const;
const HERO_RGB = [
  [227, 96, 37],
  [0, 134, 145],
  [114, 82, 198],
] as const;
const membership = BAY_POINTS.map((pt) => responsibilities(pt.x, pt.y, FITTED_GMM_3));
const currents = ["暖流", "寒流", "漩涡"];
const CHAPTERS: ReadonlyArray<EssayHeroChapter> = [
  {
    num: "01",
    label: "协方差椭圆",
    href: "#gmm-ellipse",
    icon: "M6 21c3-9 13-13 18-7 5 6-1 14-10 13-5-.6-9-2-8-6ZM10 22L22 10",
  },
  {
    num: "02",
    label: "软归属 E 步",
    href: "#gmm-soft",
    icon: "M5 25V13M13 25V7M21 25V17M27 25H3",
  },
  {
    num: "03",
    label: "M 步更新",
    href: "#03用软归属更新椭圆m-步的加权平均",
    icon: "M6 16a10 10 0 0 1 17-7M26 16a10 10 0 0 1-17 7M23 5v4h-4M9 27v-4h4",
  },
  {
    num: "04",
    label: "对数似然",
    href: "#04em-为什么不会越走越差",
    icon: "M4 26C9 12 16 8 28 7M4 26H28",
  },
  {
    num: "05",
    label: "奇异性与 BIC",
    href: "#gmm-pitfalls",
    icon: "M4 24L11 14L17 20L27 7M24 7h3v3",
  },
  {
    num: "06",
    label: "EM 实验室",
    href: "#gmm-lab",
    icon: "M11 4H21M13 4V13L5 26Q5 28 7 28H25Q27 28 27 26L19 13V4M10 19H22",
    primary: true,
  },
];

function blendRgb(weights: readonly number[]): string {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < weights.length; i += 1) {
    const c = HERO_RGB[i % HERO_RGB.length];
    r += weights[i] * c[0];
    g += weights[i] * c[1];
    b += weights[i] * c[2];
  }
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

export default function HeroCompare() {
  const [morphPct, setMorphPct] = useState(100);
  const [probe, setProbe] = useState(DEFAULT_PROBE);

  const smoothMorph = useSpring(morphPct, { stiffness: 180, damping: 24, precision: 0.05 });
  const t = clamp(smoothMorph / 100, 0, 1);
  const km = useMemo(() => runKMeans(BAY_POINTS, 3, 20), []);
  const gmmLL = useMemo(() => logLikelihood(BAY_POINTS, FITTED_GMM_3), []);
  const plot = useMemo(
    () =>
      createPlot({
        width: 640,
        height: 420,
        pad: { top: 215, right: 20, bottom: 15, left: 20 },
        xDomain: X_DOMAIN,
        yDomain: Y_DOMAIN,
      }),
    [],
  );

  const pxPerX = plot.innerWidth / (X_DOMAIN[1] - X_DOMAIN[0]);
  const pxPerY = plot.innerHeight / (Y_DOMAIN[1] - Y_DOMAIN[0]);

  const probeGamma = useMemo(() => {
    const soft = responsibilities(probe.x, probe.y, FITTED_GMM_3);
    let best = 0;
    let bestD = Infinity;
    km.centers.forEach((c, idx) => {
      const d = (probe.x - c.x) ** 2 + (probe.y - c.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    });
    return soft.map((s, idx) => lerp(idx === best ? 1 : 0, s, t));
  }, [probe, km, t]);

  const clusterShapes = useMemo(() => {
    return FITTED_GMM_3.map((comp, idx) => {
      const eig = eigenEllipse(comp.cov);
      const kmCenter = km.centers[idx] ?? { x: comp.mx, y: comp.my };
      const circleR = idx === 2 ? 0.68 : 1.02;
      const mx = lerp(kmCenter.x, comp.mx, t);
      const my = lerp(kmCenter.y, comp.my, t);
      const rx = svgNumber(lerp(circleR, eig.rx, t));
      const ry = svgNumber(lerp(circleR, eig.ry, t));
      const angleDeg = svgNumber(lerp(0, eig.angleDeg, t));
      const point = plot.toScreen(mx, my);
      const center = { x: svgNumber(point.x), y: svgNumber(point.y) };
      return { idx, rx, ry, angleDeg, center, color: HERO_HEX[idx] };
    });
  }, [km, plot, t]);

  // Each pairwise bisector stops where the third centre becomes closer.
  const dividers = useMemo(
    () =>
      km.centers.map((a, i) => {
        const b = km.centers[(i + 1) % 3],
          c = km.centers[(i + 2) % 3];
        const mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        const dx = -(b.y - a.y),
          dy = b.x - a.x;
        const dot = dx * (c.x - a.x) + dy * (c.y - a.y);
        const start = ((mx - c.x) ** 2 + (my - c.y) ** 2 - (mx - a.x) ** 2 - (my - a.y) ** 2) / (2 * dot);
        const from = plot.toScreen(mx + dx * start, my + dy * start);
        const end = start - (Math.sign(dot) * 12) / Math.hypot(dx, dy);
        const to = plot.toScreen(mx + dx * end, my + dy * end);
        return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
      }),
    [km, plot],
  );

  // A horizontal slice through a unit-height Gaussian has radius √(-2 log h).
  // Apply the same covariance transform to the peak and its footprint below.
  const peaks = useMemo(
    () =>
      [2, 0, 1].map((i) => {
        const c = clusterShapes[i];
        const radians = (-c.angleDeg * Math.PI) / 180;
        const a = Math.cos(radians) * c.rx;
        const b = -Math.sin(radians) * c.ry;
        const spread = Math.hypot(a, b);
        const shear = ((c.rx * c.rx - c.ry * c.ry) * Math.sin(radians) * Math.cos(radians)) / (spread * spread);
        const height = 134;
        const labelX = i === 0 ? -100 : 102;
        const labelY = i === 2 ? 14 : 26;
        return (
          <g key={i} transform={`translate(${c.center.x} ${c.center.y - 110})`}>
            <path d="M0 0V104" stroke={c.color} strokeDasharray="4 4" strokeWidth="1.6" />
            <g transform={`matrix(${pxPerX * spread} ${pxPerY * spread * shear} 0 1 0 0)`}>
              {Array.from({ length: 53 }, (_, j) => {
                const h = Math.sin(((j + 4) * Math.PI) / 114) ** 2;
                const r = Math.sqrt(-2 * Math.log(h));
                const hue = [12 + 30 * h, 214 - 52 * h, 245 - 33 * h][i];
                const slice = { rx: r, ry: (pxPerY * c.rx * c.ry * r) / spread, cy: -height * h };
                return (
                  <g key={j} opacity={Math.min(1, 0.09 + j * 0.1)}>
                    <ellipse {...slice} fill={`hsl(${hue} 83% ${30 + 50 * h}%)`} />{" "}
                    <ellipse
                      {...slice}
                      fill="url(#bay-light)"
                      stroke={j % 2 ? "#fff" : "none"}
                      strokeOpacity=".53"
                      strokeWidth=".9"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}
            </g>
            <g transform={`translate(0 ${-height})`}>
              <path
                d={`M0 0 l${labelX * 0.32} ${labelY} H${labelX * 0.8}`}
                stroke={c.color}
                strokeWidth="1.45"
                fill="none"
              />
              <circle r="5" stroke="white" strokeWidth="2.5" fill={c.color} />
              <text
                x={labelX}
                y={labelY + 6}
                textAnchor="middle"
                fill="var(--ik-ink)"
                fontFamily="Georgia,serif"
                fontSize="23"
                fontStyle="italic"
                fontWeight="bold"
              >
                {["μ₁", "μ₂", "μ₃"][i]}
              </text>
            </g>
          </g>
        );
      }),
    [clusterShapes, pxPerX, pxPerY],
  );

  const probeScreen = plot.toScreen(probe.x, probe.y);

  return (
    <EssayHero
      id="gmm-hero"
      className="essay-gmm essay-gmm-hero art-plate"
      figureLabel="FIG. 01　/　高斯分量"
      figureMeta={`N = ${BAY_POINTS.length}　/　K = 3`}
      visual={
        <SvgStage
          width={plot.width}
          height={plot.height}
          label="120 个海洋浮标的矢量高斯椭圆与 K-means 正圆对比图，拖动准星可探测软归属概率"
          onDrag={(screenPt) => {
            const d = plot.toData(screenPt.x, screenPt.y);
            setProbe(plot.clampData(d.x, d.y));
          }}
        >
          <defs>
            <linearGradient id="bay-light">
              <stop stopColor="#091638" stopOpacity=".22" />
              <stop offset=".32" stopColor="#fffde2" stopOpacity=".22" />
              <stop offset=".52" stopColor="#fff" stopOpacity="0" />
              <stop offset=".87" stopColor="#091638" stopOpacity=".3" />
              <stop offset="1" stopColor="#144174" stopOpacity=".12" />
            </linearGradient>
            <radialGradient id="bay-falloff">
              <stop offset=".42" stopColor="white" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="bay-field" maskUnits="userSpaceOnUse" x="0" y="180" width="640" height="240">
              <ellipse cx="320" cy="304" rx="320" ry="116" fill="url(#bay-falloff)" />
            </mask>
            <pattern id="bay-grid" width={pxPerX} height={pxPerY} patternUnits="userSpaceOnUse">
              <path d={`M0 ${pxPerY}V0H${pxPerX}`} stroke="currentColor" opacity=".42" fill="none" />
            </pattern>
            {HERO_HEX.map((color, i) => (
              <radialGradient id={`bay-plume-${i}`} key={color}>
                <stop stopColor={color} stopOpacity=".85" />
                <stop offset=".48" stopColor={color} stopOpacity=".35" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          <g mask="url(#bay-field)">
            <rect y="180" width="640" height="240" fill="url(#bay-grid)" />
            {clusterShapes.map((c) => (
              <g
                key={c.idx}
                transform={`translate(${c.center.x} ${c.center.y}) scale(${pxPerX} ${pxPerY}) rotate(${-c.angleDeg}) scale(${c.rx} ${c.ry})`}
              >
                <circle r="2.85" fill={`url(#bay-plume-${c.idx})`} />
                {Array.from({ length: 14 }, (_, j) => (
                  <circle
                    key={j}
                    r={0.28 + j * 0.18}
                    stroke={c.color}
                    vectorEffect="non-scaling-stroke"
                    fill="none"
                    strokeWidth={j === 4 ? 1.6 : 0.8}
                    opacity={j === 4 ? 0.94 : 0.54 - j * 0.034}
                  />
                ))}
              </g>
            ))}
            {t < 1 &&
              dividers.map((line, i) => (
                <line
                  key={i}
                  {...line}
                  stroke="var(--ik-ink)"
                  strokeWidth="1.8"
                  strokeDasharray="7 6"
                  opacity={1 - t}
                />
              ))}
          </g>
          {peaks}
          {BAY_POINTS.map((pt, i) => {
            const s = plot.toScreen(pt.x, pt.y);
            const weights = membership[i].map((v, k) => lerp(k === km.labels[i] ? 1 : 0, v, t));
            return (
              <circle
                key={i}
                cx={svgNumber(s.x)}
                cy={svgNumber(s.y)}
                r="3.7"
                stroke="#fff"
                strokeWidth="1.3"
                fill={blendRgb(weights)}
              />
            );
          })}
          {clusterShapes.map((c) => (
            <g key={c.idx} transform={`translate(${c.center.x} ${c.center.y})`}>
              <circle r="8" fill="#072439" stroke={c.color} strokeWidth="1.6" />
              <path d="M0-5 1.3-1.3 5 0 1.3 1.3 0 5 -1.3 1.3 -5 0 -1.3 -1.3Z" fill="#fff" />
            </g>
          ))}
          <g transform={`translate(${probeScreen.x} ${probeScreen.y})`} pointerEvents="none" stroke="white">
            <circle r="15" fill="#06213b" fillOpacity=".9" strokeWidth="1.5" />
            <circle r="4.5" fill="#fff" />
            <path d="M-22 0h13m18 0h13M0-22v13M0 9v13" strokeWidth="2" />
          </g>
        </SvgStage>
      }
      legend={
        <>
          {currents.map((name, i) => (
            <span key={name}>
              <i style={{ background: HERO_HEX[i] }} />
              {name} <b>{(probeGamma[i] * 100).toFixed(1)}%</b>
            </span>
          ))}
          <span className="plate-detail">
            {morphPct === 100 ? `L = ${gmmLL.toFixed(1)}` : `N = ${BAY_POINTS.length}`}
          </span>
        </>
      }
      controls={
        <>
          <Slider
            className="plate-slider"
            layout="inline"
            label="椭圆拟合"
            min={0}
            max={100}
            unit="%"
            value={morphPct}
            onChange={setMorphPct}
          />
          <div className="plate-options" role="group" aria-label="快捷切换模型">
            <button type="button" aria-pressed={morphPct === 0} onClick={() => setMorphPct(0)}>
              正圆
            </button>
            <button type="button" aria-pressed={morphPct === 100} onClick={() => setMorphPct(100)}>
              椭圆
            </button>
            <button
              type="button"
              onClick={() => {
                setMorphPct(100);
                setProbe(DEFAULT_PROBE);
              }}
              aria-label="复位准星和椭圆拟合"
            >
              复位 ↺
            </button>
          </div>
        </>
      }
      chapters={CHAPTERS}
    />
  );
}
