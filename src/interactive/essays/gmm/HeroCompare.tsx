import { useMemo, useState } from "react";
import { EssayHero, SvgStage, clamp, createPlot, lerp, svgNumber, useSpring, type EssayHeroChapter } from "@kit";
import {
  BAY_POINTS,
  FITTED_GMM_3,
  eigenEllipse,
  logLikelihood,
  responsibilities,
  runKMeans,
} from "./model";
import "./gmm.css";

const X_DOMAIN: readonly [number, number] = [-5.2, 5.2];
const Y_DOMAIN: readonly [number, number] = [-3.4, 3.6];
const DEFAULT_PROBE = { x: 0.2, y: 0.2 };

const HERO_HEX = ["#7bf2e4", "#ffb082", "#a5b8ff"] as const;
const HERO_RGB: ReadonlyArray<readonly [number, number, number]> = [
  [123, 242, 228],
  [255, 176, 130],
  [165, 184, 255],
];
const CONTOUR_RINGS = [2.5, 2.0, 1.5, 1.0, 0.5] as const;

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
  const isoLL = useMemo(() => {
    const isoComps = km.centers.map((c, idx) => ({
      weight: km.labels.filter((l) => l === idx).length / BAY_POINTS.length,
      mx: c.x,
      my: c.y,
      cov: { xx: 1.05, xy: 0, yy: 1.05 },
    }));
    return logLikelihood(BAY_POINTS, isoComps);
  }, [km]);

  const plot = useMemo(
    () =>
      createPlot({
        width: 640,
        height: 338,
        pad: { top: 14, right: 22, bottom: 26, left: 36 },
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

  const bisectorLine = useMemo(() => {
    const a = km.centers[0];
    const b = km.centers[1];
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const nx = -dy;
    const ny = dx;
    const len = Math.hypot(nx, ny) || 1;
    const ux = (nx / len) * 6;
    const uy = (ny / len) * 6;
    const p1 = plot.toScreen(midX - ux, midY - uy);
    const p2 = plot.toScreen(midX + ux, midY + uy);
    return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
  }, [km, plot]);

  const probeScreen = plot.toScreen(probe.x, probe.y);
  const currentLL = lerp(isoLL, gmmLL, t);

  return (
    <EssayHero
      id="gmm-hero"
      className="essay-gmm essay-gmm-hero"
      figureLabel="FIG. 01 / BAY CURRENTS"
      figureMeta={`N = 120 · ${morphPct < 25 ? "K-MEANS 正圆" : "GMM 椭圆"}`}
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
            <clipPath id="gmm-hero-clip">
              <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} rx="4" />
            </clipPath>
            {HERO_HEX.map((hex, i) => (
              <radialGradient key={i} id={`gmm-glow-${i}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={hex} stopOpacity="0.32" />
                <stop offset="56%" stopColor={hex} stopOpacity="0.1" />
                <stop offset="100%" stopColor={hex} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>

          {/* Subtle nautical grid */}
          <g stroke="#caefff" opacity="0.11" strokeWidth="1">
            {[-4, -2, 0, 2, 4].map((x) => {
              const sx = plot.x.to(x);
              return <line key={`gx-${x}`} x1={sx} y1={plot.pad.top} x2={sx} y2={plot.height - plot.pad.bottom} />;
            })}
            {[-2, 0, 2].map((y) => {
              const sy = plot.y.to(y);
              return <line key={`gy-${y}`} x1={plot.pad.left} y1={sy} x2={plot.width - plot.pad.right} y2={sy} />;
            })}
          </g>

          {/* Coordinate ticks */}
          <g fill="#bfe7f5" opacity="0.55" fontSize="11" fontFamily="var(--ik-font-mono)">
            {[-4, -2, 0, 2, 4].map((x) => (
              <text key={`tx-${x}`} x={plot.x.to(x)} y={plot.height - 8} textAnchor="middle">
                {x > 0 ? `+${x}` : x}
              </text>
            ))}
            {[-2, 0, 2].map((y) => (
              <text key={`ty-${y}`} x={plot.pad.left - 8} y={plot.y.to(y) + 4} textAnchor="end">
                {y > 0 ? `+${y}` : y}
              </text>
            ))}
          </g>

          {/* Subtle nautical north compass & log-likelihood corner stamp */}
          <g fill="#bfe7f5" stroke="#bfe7f5" opacity="0.58" fontFamily="var(--ik-font-mono)" fontSize="11">
            <path d={`M${plot.width - 36} 44V24m-4 6 4-6 4 6`} fill="none" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
            <text x={plot.width - 36} y={56} textAnchor="middle" stroke="none">
              N
            </text>
            <text
              x={plot.width - plot.pad.right - 6}
              y={plot.height - plot.pad.bottom - 8}
              textAnchor="end"
              stroke="none"
              fill="#9adce6"
              opacity="0.88"
            >
              L = {currentLL.toFixed(1)}
            </text>
          </g>

          <g clipPath="url(#gmm-hero-clip)">
            {/* Soft bioluminescent radial glows */}
            {clusterShapes.map((c) => (
              <ellipse
                key={`glow-${c.idx}`}
                cx={c.center.x}
                cy={c.center.y}
                rx={c.rx * 2.6 * pxPerX}
                ry={c.ry * 2.6 * pxPerY}
                transform={`rotate(${-c.angleDeg} ${c.center.x} ${c.center.y})`}
                fill={`url(#gmm-glow-${c.idx})`}
              />
            ))}

            {/* K-means straight Voronoi separator */}
            {t < 0.94 && (
              <line
                x1={bisectorLine.x1}
                y1={bisectorLine.y1}
                x2={bisectorLine.x2}
                y2={bisectorLine.y2}
                stroke="#ffe192"
                strokeWidth="1.75"
                strokeDasharray="6 5"
                opacity={(1 - t) * 0.88}
              />
            )}

            {/* 5-ring topographic bathymetric contours + faint principal axes */}
            {clusterShapes.map((c) => (
              <g key={`ell-${c.idx}`}>
                <line
                  x1={c.center.x - c.rx * 2 * pxPerX}
                  y1={c.center.y}
                  x2={c.center.x + c.rx * 2 * pxPerX}
                  y2={c.center.y}
                  transform={`rotate(${-c.angleDeg} ${c.center.x} ${c.center.y})`}
                  stroke={c.color}
                  strokeWidth="0.9"
                  strokeDasharray="2 4"
                  opacity="0.28"
                />
                {CONTOUR_RINGS.map((mult) => (
                  <ellipse
                    key={mult}
                    cx={c.center.x}
                    cy={c.center.y}
                    rx={c.rx * mult * pxPerX}
                    ry={c.ry * mult * pxPerY}
                    transform={`rotate(${-c.angleDeg} ${c.center.x} ${c.center.y})`}
                    fill={mult === 1 ? c.color : "none"}
                    fillOpacity={mult === 1 ? 0.08 : 0}
                    stroke={c.color}
                    strokeWidth={mult === 1 ? 1.9 : mult === 2 ? 1.15 : 0.75}
                    strokeDasharray={mult >= 2 ? "4 4" : undefined}
                    opacity={mult === 1 ? 0.92 : mult === 1.5 ? 0.45 : mult === 0.5 ? 0.42 : mult === 2 ? 0.46 : 0.22}
                  />
                ))}
              </g>
            ))}

            {/* 120 jewel-sharp drifting buoys */}
            {BAY_POINTS.map((pt, i) => {
              const s = plot.toScreen(pt.x, pt.y);
              const soft = responsibilities(pt.x, pt.y, FITTED_GMM_3);
              const hardIdx = km.labels[i];
              const blended = soft.map((val, k) => lerp(k === hardIdx ? 1 : 0, val, t));
              return (
                <circle
                  key={i}
                  cx={svgNumber(s.x)}
                  cy={svgNumber(s.y)}
                  r="3.2"
                  fill={blendRgb(blended)}
                  stroke="#091529"
                  strokeWidth="0.8"
                  fillOpacity="0.94"
                />
              );
            })}

            {/* Cluster centers */}
            {clusterShapes.map((c) => (
              <g key={`ctr-${c.idx}`} transform={`translate(${c.center.x} ${c.center.y})`}>
                <circle r="7.5" fill={c.color} fillOpacity="0.2" />
                <circle r="3.9" fill={c.color} stroke="#ffffff" strokeWidth="1.6" />
              </g>
            ))}

            {/* Luminous interactive probe crosshair */}
            <g pointerEvents="none">
              <line
                x1={probeScreen.x}
                y1={plot.pad.top}
                x2={probeScreen.x}
                y2={plot.height - plot.pad.bottom}
                stroke="#ffffff"
                strokeWidth="1"
                strokeDasharray="3 4"
                opacity="0.4"
              />
              <line
                x1={plot.pad.left}
                y1={probeScreen.y}
                x2={plot.width - plot.pad.right}
                y2={probeScreen.y}
                stroke="#ffffff"
                strokeWidth="1"
                strokeDasharray="3 4"
                opacity="0.4"
              />
              <circle cx={probeScreen.x} cy={probeScreen.y} r="13" fill="#ffe192" fillOpacity="0.22" />
              <circle cx={probeScreen.x} cy={probeScreen.y} r="5" fill="#ffffff" stroke="#091529" strokeWidth="2" />
            </g>
          </g>
        </SvgStage>
      }
      legend={
        <>
          <span className="gmm-legend-item">
            <i className="gmm-legend-dot" style={{ background: HERO_HEX[0] }} />
            暖流带
          </span>
          <span className="gmm-legend-item">
            <i className="gmm-legend-dot" style={{ background: HERO_HEX[1] }} />
            寒流带
          </span>
          <span className="gmm-legend-item">
            <i className="gmm-legend-dot" style={{ background: HERO_HEX[2] }} />
            港湾漩涡
          </span>
          <span className="gmm-legend-item" style={{ opacity: t < 0.9 ? 0.95 : 0.45 }}>
            <i className="gmm-legend-dash" />
            K-means 切线
          </span>
        </>
      }
      controls={
        <div className="gmm-hero-bar">
          <span className="gmm-hero-readout">
            暖流 <b>{(probeGamma[0] * 100).toFixed(1)}%</b> · 寒流{" "}
            <b className="gmm-c2">{(probeGamma[1] * 100).toFixed(1)}%</b>
          </span>
          <label className="gmm-hero-slider">
            <span>椭圆拟合</span>
            <input
              type="range"
              aria-label="在 K-means 正圆与 GMM 椭圆之间平滑切换"
              min={0}
              max={100}
              step={1}
              value={morphPct}
              onChange={(e) => setMorphPct(Number(e.target.value))}
            />
            <output>{morphPct}%</output>
          </label>
          <div className="gmm-hero-presets" role="group" aria-label="快捷切换模型">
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
        </div>
      }
      chapters={CHAPTERS}
    />
  );
}
