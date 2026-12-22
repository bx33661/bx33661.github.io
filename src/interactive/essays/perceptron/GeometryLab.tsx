import { useId, useMemo, useState } from "react";
import {
  Annotation,
  DragHandle,
  FigureFrame,
  FormulaLine,
  GridAxes,
  MathLabel,
  ReadoutList,
  SignedMeter,
  Slider,
  SplitStage,
  SvgStage,
  clamp,
  createPlot,
  svgNumber,
} from "@kit";
import { clipHyperplaneToBox, projectToHyperplane, score, signedDistance, weightNorm } from "./model";
import "./perceptron.css";

const DOMAIN: readonly [number, number] = [-3.2, 3.2];

export default function GeometryLab() {
  const [w1, setW1] = useState(1.2);
  const [w2, setW2] = useState(0.9);
  const [b, setB] = useState(-0.6);
  const [px, setPx] = useState(1.5);
  const [py, setPy] = useState(1.2);
  const [dragging, setDragging] = useState<"w" | "x" | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const h = useMemo(() => ({ w1, w2, b }), [w1, w2, b]);
  const plot = useMemo(
    () =>
      createPlot({
        width: 480,
        height: 368,
        pad: { top: 22, right: 24, bottom: 32, left: 36 },
        xDomain: DOMAIN,
        yDomain: DOMAIN,
      }),
    [],
  );

  const z = score(h, px, py);
  const norm = weightNorm(h);
  const dist = signedDistance(h, px, py);
  const foot = projectToHyperplane(h, px, py);
  const originFoot = projectToHyperplane(h, 0, 0);
  const clipped = useMemo(() => clipHyperplaneToBox(h, DOMAIN, DOMAIN), [h]);

  const origin = plot.toScreen(0, 0);
  const wTip = plot.toScreen(w1, w2);
  const probe = plot.toScreen(px, py);
  const footScreen = plot.toScreen(foot.x, foot.y);
  const originFootScreen = plot.toScreen(originFoot.x, originFoot.y);

  const posPolyStr = clipped.positivePoly
    .map((p) => {
      const s = plot.toScreen(p.x, p.y);
      return `${svgNumber(s.x)},${svgNumber(s.y)}`;
    })
    .join(" ");

  function scaleAll(factor: number) {
    const nextW1 = clamp(w1 * factor, -2.8, 2.8);
    const nextW2 = clamp(w2 * factor, -2.8, 2.8);
    const nextB = clamp(b * factor, -3.5, 3.5);
    if (Math.hypot(nextW1, nextW2) < 0.25) return;
    setW1(Number(nextW1.toFixed(2)));
    setW2(Number(nextW2.toFixed(2)));
    setB(Number(nextB.toFixed(2)));
  }

  function resetAll() {
    setW1(1.2);
    setW2(0.9);
    setB(-0.6);
    setPx(1.5);
    setPy(1.2);
  }

  // Midpoint for distance annotation
  const midX = (probe.x + footScreen.x) / 2;
  const midY = (probe.y + footScreen.y) / 2;

  return (
    <FigureFrame
      id="perc-geometry"
      className="essay-perc"
      number="FIG. 02 · 超平面几何与尺度不变性"
      title="拖动法向量 w 或探测点 x，观察函数间隔与几何距离的差别"
      caption="实线是分界超平面 wᵀx + b = 0，法向量 w 始终垂直于分界线并指向 +1 半空间。尝试点击「同乘 2×」：原始打分 z 会立刻翻倍，但分界线与真实几何距离 d 纹丝不动。"
    >
      <SplitStage
        ratio="wide"
        media={
          <SvgStage
            width={480}
            height={368}
            label="超平面、法向量与探测点垂直距离交互图"
            onDragStart={(pt) => {
              const dw = Math.hypot(pt.x - wTip.x, pt.y - wTip.y);
              const dx = Math.hypot(pt.x - probe.x, pt.y - probe.y);
              const target = dw <= dx ? "w" : "x";
              setDragging(target);
              const d = plot.toData(pt.x, pt.y);
              if (target === "w") {
                const nx = clamp(Number(d.x.toFixed(2)), -2.6, 2.6);
                const ny = clamp(Number(d.y.toFixed(2)), -2.6, 2.6);
                if (Math.hypot(nx, ny) >= 0.25) {
                  setW1(nx);
                  setW2(ny);
                }
              } else {
                setPx(clamp(Number(d.x.toFixed(2)), -2.8, 2.8));
                setPy(clamp(Number(d.y.toFixed(2)), -2.8, 2.8));
              }
            }}
            onDrag={(pt) => {
              if (!dragging) return;
              const d = plot.toData(pt.x, pt.y);
              if (dragging === "w") {
                const nx = clamp(Number(d.x.toFixed(2)), -2.6, 2.6);
                const ny = clamp(Number(d.y.toFixed(2)), -2.6, 2.6);
                if (Math.hypot(nx, ny) >= 0.25) {
                  setW1(nx);
                  setW2(ny);
                }
              } else {
                setPx(clamp(Number(d.x.toFixed(2)), -2.8, 2.8));
                setPy(clamp(Number(d.y.toFixed(2)), -2.8, 2.8));
              }
            }}
            onDragEnd={() => setDragging(null)}
          >
            <defs>
              <marker
                id={`${uid}-warrow`}
                viewBox="0 0 10 10"
                refX="7.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M1 1.5L8.8 5L1 8.5Z" fill="var(--ik-accent)" />
              </marker>
              <clipPath id={`${uid}-clip`}>
                <rect x={plot.pad.left} y={plot.pad.top} width={plot.innerWidth} height={plot.innerHeight} />
              </clipPath>
            </defs>

            <GridAxes plot={plot} xLabel="x₁" yLabel="x₂" />

            <g clipPath={`url(#${uid}-clip)`}>
              {/* Positive half-space */}
              {posPolyStr && <polygon points={posPolyStr} fill="var(--ik-accent)" fillOpacity="0.1" />}

              {/* Decision hyperplane */}
              {clipped.line && (
                <line
                  x1={svgNumber(plot.toScreen(clipped.line[0].x, clipped.line[0].y).x)}
                  y1={svgNumber(plot.toScreen(clipped.line[0].x, clipped.line[0].y).y)}
                  x2={svgNumber(plot.toScreen(clipped.line[1].x, clipped.line[1].y).x)}
                  y2={svgNumber(plot.toScreen(clipped.line[1].x, clipped.line[1].y).y)}
                  stroke="var(--ik-accent)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {/* Origin offset projection */}
              <line
                x1={svgNumber(origin.x)}
                y1={svgNumber(origin.y)}
                x2={svgNumber(originFootScreen.x)}
                y2={svgNumber(originFootScreen.y)}
                stroke="var(--ik-ink-muted)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />

              {/* Orthogonal drop from probe x to hyperplane */}
              <line
                x1={svgNumber(probe.x)}
                y1={svgNumber(probe.y)}
                x2={svgNumber(footScreen.x)}
                y2={svgNumber(footScreen.y)}
                stroke={z >= 0 ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              <circle
                cx={svgNumber(footScreen.x)}
                cy={svgNumber(footScreen.y)}
                r="3.8"
                fill="var(--ik-paper)"
                stroke={z >= 0 ? "var(--ik-accent)" : "var(--ik-accent-2)"}
                strokeWidth="2"
              />

              {/* Normal vector w arrow */}
              <line
                x1={svgNumber(origin.x)}
                y1={svgNumber(origin.y)}
                x2={svgNumber(wTip.x)}
                y2={svgNumber(wTip.y)}
                stroke="var(--ik-accent)"
                strokeWidth="2.6"
                strokeLinecap="round"
                markerEnd={`url(#${uid}-warrow)`}
              />

              {Math.hypot(probe.x - footScreen.x, probe.y - footScreen.y) > 22 && (
                <Annotation
                  x={svgNumber(midX + 12)}
                  y={svgNumber(midY - 10)}
                  target={{ x: svgNumber(midX), y: svgNumber(midY) }}
                >
                  {`d = ${dist >= 0 ? "+" : ""}${dist.toFixed(2)}`}
                </Annotation>
              )}

              <MathLabel x={svgNumber(wTip.x + 12)} y={svgNumber(wTip.y - 10)} size={12}>
                w
              </MathLabel>
              <MathLabel x={svgNumber(probe.x + 12)} y={svgNumber(probe.y - 10)} size={12}>
                x
              </MathLabel>
            </g>

            {/* Draggable handle for normal vector w */}
            <DragHandle
              x={wTip.x}
              y={wTip.y}
              label="法向量 w 末端"
              color="var(--ik-accent)"
              active={dragging === "w"}
              axis={{ min: -2.6, max: 2.6, value: w1 }}
              valueText={`(${w1.toFixed(2)}, ${w2.toFixed(2)})`}
              onNudge={(dx, dy) => {
                const nx = clamp(Number((w1 + dx * 0.1).toFixed(2)), -2.6, 2.6);
                const ny = clamp(Number((w2 + dy * 0.1).toFixed(2)), -2.6, 2.6);
                if (Math.hypot(nx, ny) >= 0.25) {
                  setW1(nx);
                  setW2(ny);
                }
              }}
            />

            {/* Draggable handle for probe point x */}
            <DragHandle
              x={probe.x}
              y={probe.y}
              label="探测点 x"
              color="var(--ik-accent-2)"
              active={dragging === "x"}
              axis={{ min: -2.8, max: 2.8, value: px }}
              valueText={`(${px.toFixed(2)}, ${py.toFixed(2)})`}
              onNudge={(dx, dy) => {
                setPx(clamp(Number((px + dx * 0.1).toFixed(2)), -2.8, 2.8));
                setPy(clamp(Number((py + dy * 0.1).toFixed(2)), -2.8, 2.8));
              }}
            />
          </SvgStage>
        }
        controls={
          <>
            <h3 className="perc-panel-h3">法向量、偏置与尺度</h3>
            <Slider
              label="偏置 b（平移超平面）"
              value={b}
              min={-3}
              max={3}
              step={0.1}
              defaultValue={-0.6}
              format={(v) => (v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1))}
              onChange={setB}
            />
            <div className="perc-preset-row" role="group" aria-label="验证尺度不变性">
              <button type="button" className="ik-btn" onClick={() => scaleAll(2)}>
                同乘 2×（w, b 翻倍）
              </button>
              <button type="button" className="ik-btn" onClick={() => scaleAll(0.5)}>
                同乘 0.5×
              </button>
              <button type="button" className="ik-btn" onClick={resetAll}>
                复位
              </button>
            </div>
            <FormulaLine
              label="线性打分 z = w₁x₁ + w₂x₂ + b"
              parts={[
                { value: w1.toFixed(2), tone: "accent" },
                "·",
                { value: px.toFixed(2), tone: "accent2" },
                " + ",
                { value: w2.toFixed(2), tone: "accent" },
                "·",
                { value: py.toFixed(2), tone: "accent2" },
                b >= 0 ? " + " : " − ",
                { value: Math.abs(b).toFixed(2) },
                " = ",
                { value: `${z >= 0 ? "+" : ""}${z.toFixed(2)}`, tone: z >= 0 ? "accent" : "accent2" },
              ]}
            />
            <SignedMeter label="几何距离 d = z / ‖w‖" value={dist} max={3} />
            <ReadoutList
              items={[
                { label: "法向量模长 ‖w‖", value: norm.toFixed(2) },
                { label: "函数间隔 z", value: `${z >= 0 ? "+" : ""}${z.toFixed(2)}` },
                { label: "几何距离 d", value: `${dist >= 0 ? "+" : ""}${dist.toFixed(2)}`, dotColor: z >= 0 ? "var(--ik-accent)" : "var(--ik-accent-2)" },
                { label: "判定类别 sign(z)", value: z >= 0 ? "+1（正半空间）" : "−1（负半空间）" },
              ]}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
