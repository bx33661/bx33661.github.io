import { useMemo, useState } from "react";
import {
  DragHandle,
  FigureFrame,
  FormulaLine,
  Slider,
  SplitStage,
  SvgStage,
  createPlot,
  snap,
} from "@kit";
import { covFromCorr, eigenEllipse, gaussianPdf2d, mahalanobisSq } from "./model";
import "./gmm.css";

const CONTOUR_MULTS = [3, 2, 1.5, 1, 0.5] as const;

export default function EllipseLab() {
  const [sx, setSx] = useState(1.6);
  const [sy, setSy] = useState(0.7);
  const [rho, setRho] = useState(0.65);
  const [pt, setPt] = useState({ x: 1.5, y: 0.8 });

  const plot = useMemo(
    () =>
      createPlot({
        width: 460,
        height: 350,
        pad: 28,
        xDomain: [-4, 4],
        yDomain: [-3, 3],
      }),
    [],
  );

  const cov = useMemo(() => covFromCorr(sx, sy, rho), [sx, sy, rho]);
  const eig = useMemo(() => eigenEllipse(cov), [cov]);
  const dEuclid = Math.hypot(pt.x, pt.y);
  const dMahalSq = mahalanobisSq(pt.x, pt.y, 0, 0, cov);
  const dMahal = Math.sqrt(dMahalSq);
  const pdf = gaussianPdf2d(pt.x, pt.y, { weight: 1, mx: 0, my: 0, cov });

  const origin = plot.toScreen(0, 0);
  const ptScreen = plot.toScreen(pt.x, pt.y);
  const pxPerX = plot.innerWidth / 8;
  const pxPerY = plot.innerHeight / 6;

  // Principal eigenvector endpoints for subtle v1/v2 labels
  const rad = (eig.angleDeg * Math.PI) / 180;
  const v1End = plot.toScreen(Math.cos(rad) * eig.rx * 2.15, Math.sin(rad) * eig.rx * 2.15);
  const v2End = plot.toScreen(-Math.sin(rad) * eig.ry * 2.15, Math.cos(rad) * eig.ry * 2.15);

  const isCircle = Math.abs(sx - sy) < 0.05 && Math.abs(rho) < 0.05;
  const isPosCorr = Math.abs(sx - 1.6) < 0.05 && Math.abs(sy - 0.7) < 0.05 && Math.abs(rho - 0.65) < 0.05;
  const isNegCorr = Math.abs(sx - 1.6) < 0.05 && Math.abs(sy - 0.7) < 0.05 && Math.abs(rho + 0.65) < 0.05;

  return (
    <div className="essay-gmm">
      <FigureFrame id="gmm-ellipse" variant="bare">
        <SplitStage
          media={
            <SvgStage
              width={plot.width}
              height={plot.height}
              label="二维高斯等密度椭圆与欧氏圆对比实验"
              onDrag={(screenPt) => {
                const d = plot.toData(screenPt.x, screenPt.y);
                setPt(plot.clampData(snap(d.x, 0.1), snap(d.y, 0.1)));
              }}
            >
              <defs>
                <clipPath id="gmm-ell-clip">
                  <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
                </clipPath>
              </defs>

              {/* Delicate drafting coordinate hairlines */}
              <g stroke="var(--ik-ink)" opacity="0.09" strokeWidth="1">
                {[-3, -2, -1, 1, 2, 3].map((x) => (
                  <line
                    key={`gx-${x}`}
                    x1={plot.x.to(x)}
                    y1={plot.pad.top}
                    x2={plot.x.to(x)}
                    y2={plot.height - plot.pad.bottom}
                  />
                ))}
                {[-2, -1, 1, 2].map((y) => (
                  <line
                    key={`gy-${y}`}
                    x1={plot.pad.left}
                    y1={plot.y.to(y)}
                    x2={plot.width - plot.pad.right}
                    y2={plot.y.to(y)}
                  />
                ))}
              </g>
              <g stroke="var(--ik-ink)" opacity="0.26" strokeWidth="1">
                <line x1={plot.pad.left} y1={origin.y} x2={plot.width - plot.pad.right} y2={origin.y} />
                <line x1={origin.x} y1={plot.pad.top} x2={origin.x} y2={plot.height - plot.pad.bottom} />
              </g>

              <g clipPath="url(#gmm-ell-clip)">
                {/* Euclidean reference circle through dragged point */}
                <ellipse
                  cx={origin.x}
                  cy={origin.y}
                  rx={dEuclid * pxPerX}
                  ry={dEuclid * pxPerY}
                  fill="none"
                  stroke="var(--ik-data-2)"
                  strokeWidth="1.45"
                  strokeDasharray="4 4"
                  opacity="0.78"
                />

                {/* 5 concentric Gaussian contours */}
                {CONTOUR_MULTS.map((mult) => (
                  <ellipse
                    key={mult}
                    cx={origin.x}
                    cy={origin.y}
                    rx={eig.rx * mult * pxPerX}
                    ry={eig.ry * mult * pxPerY}
                    transform={`rotate(${-eig.angleDeg} ${origin.x} ${origin.y})`}
                    fill={mult <= 2 ? "var(--ik-accent)" : "none"}
                    fillOpacity={mult === 0.5 ? 0.12 : mult === 1 ? 0.1 : mult === 1.5 ? 0.05 : mult === 2 ? 0.03 : 0}
                    stroke="var(--ik-accent)"
                    strokeWidth={mult === 1 ? 2.1 : mult === 2 ? 1.2 : 0.85}
                    strokeDasharray={mult >= 2 ? "3 4" : undefined}
                    opacity={mult === 1 ? 0.96 : mult === 2 ? 0.65 : mult === 0.5 ? 0.48 : 0.36}
                  />
                ))}

                {/* Principal eigenvector axes v1 & v2 */}
                <g transform={`rotate(${-eig.angleDeg} ${origin.x} ${origin.y})`} stroke="var(--ik-accent)" opacity="0.52">
                  <line
                    x1={origin.x - eig.rx * 2.15 * pxPerX}
                    y1={origin.y}
                    x2={origin.x + eig.rx * 2.15 * pxPerX}
                    y2={origin.y}
                    strokeWidth="1.15"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={origin.x}
                    y1={origin.y - eig.ry * 2.15 * pxPerY}
                    x2={origin.x}
                    y2={origin.y + eig.ry * 2.15 * pxPerY}
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                </g>

                {/* Radial vector from origin to dragged point */}
                <line
                  x1={origin.x}
                  y1={origin.y}
                  x2={ptScreen.x}
                  y2={ptScreen.y}
                  stroke="var(--ik-data-2)"
                  strokeWidth="1.4"
                  opacity="0.72"
                />

                {/* Principal axis tip labels */}
                <text
                  x={Math.max(36, Math.min(plot.width - 36, v1End.x))}
                  y={Math.max(36, Math.min(plot.height - 32, v1End.y - 6))}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="var(--ik-font-mono)"
                  fill="var(--ik-accent)"
                  opacity="0.85"
                >
                  v₁
                </text>
                <text
                  x={Math.max(36, Math.min(plot.width - 36, v2End.x))}
                  y={Math.max(36, Math.min(plot.height - 32, v2End.y - 6))}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="var(--ik-font-mono)"
                  fill="var(--ik-accent)"
                  opacity="0.75"
                >
                  v₂
                </text>

                <circle cx={origin.x} cy={origin.y} r="3.2" fill="var(--ik-paper)" stroke="var(--ik-accent)" strokeWidth="1.6" />
              </g>

              {/* Precision corner monospace stamps (PCA-inspired) */}
              <g fontFamily="var(--ik-font-mono)" fontSize="11.5" fontWeight="600" fill="var(--ik-ink-muted)">
                <text x="16" y="21">
                  Σ → d_M
                </text>
                <text x={plot.width - 16} y="21" textAnchor="end">
                  θ {eig.angleDeg.toFixed(1)}°
                </text>
                <text x="16" y={plot.height - 10}>
                  μ = (0, 0)
                </text>
                <text x={plot.width - 16} y={plot.height - 10} textAnchor="end" fill="var(--ik-accent)">
                  p(x) = {pdf.toFixed(4)}
                </text>
              </g>

              <DragHandle
                x={ptScreen.x}
                y={ptScreen.y}
                label="观测点坐标"
                stepX={0.2}
                stepY={0.2}
                dropTo={{ x: origin.x, y: origin.y }}
                valueText={`x1=${pt.x.toFixed(1)}, x2=${pt.y.toFixed(1)}`}
                onNudge={(dx, dy) => setPt((prev) => plot.clampData(snap(prev.x + dx, 0.1), snap(prev.y + dy, 0.1)))}
              />
            </SvgStage>
          }
          controls={
            <>
              <span className="ik-kicker">01 / COVARIANCE</span>
              <div className="ik-focal">
                <span className="ik-focal-val">{dMahal.toFixed(2)}σ</span>
                <span className="ik-focal-sub">马氏距离 · 欧氏 {dEuclid.toFixed(2)}</span>
              </div>
              <p className="ik-note">
                {dMahal < dEuclid
                  ? `该点落在主轴延伸方向：欧氏距离 ${dEuclid.toFixed(2)}，按椭圆尺度折算的马氏距离仅 ${dMahal.toFixed(2)}σ。`
                  : `该点偏离主轴方向：虽然欧氏距离只有 ${dEuclid.toFixed(2)}，马氏距离已被放大到 ${dMahal.toFixed(2)}σ。`}
              </p>
              <div className="gmm-preset-row" role="group" aria-label="协方差预设">
                <button
                  type="button"
                  className="ik-segmented-btn"
                  aria-pressed={isCircle}
                  onClick={() => {
                    setSx(1.1);
                    setSy(1.1);
                    setRho(0);
                  }}
                >
                  正圆 ρ=0
                </button>
                <button
                  type="button"
                  className="ik-segmented-btn"
                  aria-pressed={isPosCorr}
                  onClick={() => {
                    setSx(1.6);
                    setSy(0.7);
                    setRho(0.65);
                  }}
                >
                  斜向正相关
                </button>
                <button
                  type="button"
                  className="ik-segmented-btn"
                  aria-pressed={isNegCorr}
                  onClick={() => {
                    setSx(1.6);
                    setSy(0.7);
                    setRho(-0.65);
                  }}
                >
                  斜向负相关
                </button>
              </div>
              <Slider
                layout="inline"
                label="横向 σ₁"
                value={sx}
                defaultValue={1.6}
                min={0.4}
                max={2.2}
                step={0.1}
                format={(v) => v.toFixed(1)}
                onChange={setSx}
              />
              <Slider
                layout="inline"
                label="纵向 σ₂"
                value={sy}
                defaultValue={0.7}
                min={0.4}
                max={2.0}
                step={0.1}
                format={(v) => v.toFixed(1)}
                onChange={setSy}
              />
              <Slider
                layout="inline"
                label="相关 ρ"
                value={rho}
                defaultValue={0.65}
                min={-0.85}
                max={0.85}
                step={0.05}
                format={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
                onChange={setRho}
              />
              <FormulaLine
                parts={[
                  "Σ = [",
                  { value: cov.xx.toFixed(2), tone: "accent" },
                  ", ",
                  { value: cov.xy.toFixed(2), tone: cov.xy < 0 ? "accent2" : "accent" },
                  " ; ",
                  { value: cov.xy.toFixed(2), tone: cov.xy < 0 ? "accent2" : "accent" },
                  ", ",
                  { value: cov.yy.toFixed(2), tone: "accent" },
                  "]",
                ]}
              />
            </>
          }
        />
      </FigureFrame>
    </div>
  );
}
