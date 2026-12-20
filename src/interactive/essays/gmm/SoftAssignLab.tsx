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
import {
  CLUSTER_LABELS,
  WORKED_COMPONENTS,
  WORKED_POINT,
  eigenEllipse,
  gaussianPdf2d,
  responsibilities,
} from "./model";
import "./gmm.css";

const NAMEPLATE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-18, 22],
  [22, -16],
  [0, -24],
];

export default function SoftAssignLab() {
  const [pt, setPt] = useState<{ x: number; y: number }>({ x: WORKED_POINT.x, y: WORKED_POINT.y });
  const [w0, setW0] = useState(0.5);

  const plot = useMemo(
    () =>
      createPlot({
        width: 450,
        height: 330,
        pad: 26,
        xDomain: [-4.2, 4.2],
        yDomain: [-2.8, 3.6],
      }),
    [],
  );

  const components = useMemo(() => {
    const rest = 1 - w0;
    const w1 = rest * 0.7;
    const w2 = rest * 0.3;
    return [
      { ...WORKED_COMPONENTS[0], weight: w0 },
      { ...WORKED_COMPONENTS[1], weight: w1 },
      { ...WORKED_COMPONENTS[2], weight: w2 },
    ];
  }, [w0]);

  const pdfs = useMemo(() => components.map((c) => gaussianPdf2d(pt.x, pt.y, c)), [components, pt]);
  const weighted = useMemo(() => components.map((c, i) => c.weight * pdfs[i]), [components, pdfs]);
  const gammas = useMemo(() => responsibilities(pt.x, pt.y, components), [components, pt]);
  const denom = weighted.reduce((a, b) => a + b, 0);

  const ptScreen = plot.toScreen(pt.x, pt.y);
  const pxPerX = plot.innerWidth / 8.4;
  const pxPerY = plot.innerHeight / 6.4;

  return (
    <div className="essay-gmm">
      <FigureFrame id="gmm-soft" variant="slim" number="FIG. 02 / E-STEP" title="软归属 · 贝叶斯后验">
        <SplitStage
          media={
            <SvgStage
              width={plot.width}
              height={plot.height}
              label="三个高斯分量的等密度椭圆、概率拉力连线与可拖拽探测点"
              onDrag={(screenPt) => {
                const d = plot.toData(screenPt.x, screenPt.y);
                setPt(plot.clampData(snap(d.x, 0.1), snap(d.y, 0.1)));
              }}
            >
              {/* Subtle coordinate crosshairs */}
              <g stroke="var(--ik-ink)" opacity="0.1" strokeWidth="1">
                {[-2, 0, 2].map((x) => (
                  <line
                    key={`gx-${x}`}
                    x1={plot.x.to(x)}
                    y1={plot.pad.top}
                    x2={plot.x.to(x)}
                    y2={plot.height - plot.pad.bottom}
                  />
                ))}
                {[-2, 0, 2].map((y) => (
                  <line
                    key={`gy-${y}`}
                    x1={plot.pad.left}
                    y1={plot.y.to(y)}
                    x2={plot.width - plot.pad.right}
                    y2={plot.y.to(y)}
                  />
                ))}
              </g>

              {/* Ellipses & direct cluster nameplates */}
              {components.map((comp, idx) => {
                const c = plot.toScreen(comp.mx, comp.my);
                const eig = eigenEllipse(comp.cov);
                const color = `var(--ik-data-${idx + 1})`;
                const [ox, oy] = NAMEPLATE_OFFSETS[idx];
                return (
                  <g key={idx}>
                    {[2, 1].map((mult) => (
                      <ellipse
                        key={mult}
                        cx={c.x}
                        cy={c.y}
                        rx={eig.rx * mult * pxPerX}
                        ry={eig.ry * mult * pxPerY}
                        transform={`rotate(${-eig.angleDeg} ${c.x} ${c.y})`}
                        fill={color}
                        fillOpacity={mult === 1 ? 0.14 : 0.04}
                        stroke={color}
                        strokeWidth={mult === 1 ? 2 : 1.1}
                        strokeDasharray={mult === 2 ? "4 4" : undefined}
                      />
                    ))}
                    {/* Live probability tug-of-war sightline */}
                    <line
                      x1={ptScreen.x}
                      y1={ptScreen.y}
                      x2={c.x}
                      y2={c.y}
                      stroke={color}
                      strokeWidth={0.8 + gammas[idx] * 3.2}
                      strokeDasharray={gammas[idx] < 0.15 ? "3 4" : undefined}
                      opacity={0.18 + gammas[idx] * 0.78}
                    />
                    <circle cx={c.x} cy={c.y} r="4.5" fill={color} stroke="var(--ik-paper)" strokeWidth="1.8" />
                    <text
                      x={c.x + ox}
                      y={c.y + oy}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill={color}
                    >
                      {CLUSTER_LABELS[idx]}
                    </text>
                  </g>
                );
              })}

              {/* Corner coordinate stamp */}
              <text
                x={plot.width - 14}
                y={plot.height - 10}
                textAnchor="end"
                fontSize="11.5"
                fontFamily="var(--ik-font-mono)"
                fontWeight="600"
                fill="var(--ik-ink-muted)"
              >
                x = ({pt.x.toFixed(1)}, {pt.y.toFixed(1)})
              </text>

              <DragHandle
                x={ptScreen.x}
                y={ptScreen.y}
                label="待判定浮标位置"
                stepX={0.2}
                stepY={0.2}
                valueText={`x1=${pt.x.toFixed(1)}, x2=${pt.y.toFixed(1)}`}
                onNudge={(dx, dy) => setPt((prev) => plot.clampData(snap(prev.x + dx, 0.1), snap(prev.y + dy, 0.1)))}
              />
            </SvgStage>
          }
          controls={
            <>
              <h3 className="gmm-panel-h3">浮标属于哪股洋流？</h3>
              <p className="ik-note">
                拖动画布里的准星穿过交界带，或调节先验权重 π₁，看三条拉力的粗细如何重新分配。
              </p>

              <div className="ik-weight-bars" role="group" aria-label="当前浮标的后验责任度分布">
                {CLUSTER_LABELS.map((name, i) => (
                  <div className="ik-weight-row" key={name}>
                    <span>{name}</span>
                    <div className="ik-weight-track">
                      <i
                        className="ik-weight-fill"
                        style={{
                          width: `${(gammas[i] * 100).toFixed(1)}%`,
                          background: `var(--ik-data-${i + 1})`,
                        }}
                      />
                    </div>
                    <output style={{ color: `var(--ik-data-${i + 1})` }}>{(gammas[i] * 100).toFixed(1)}%</output>
                  </div>
                ))}
              </div>

              <Slider
                layout="inline"
                label="暖流先验 π₁"
                value={w0}
                defaultValue={0.5}
                min={0.1}
                max={0.85}
                step={0.05}
                format={(v) => v.toFixed(2)}
                onChange={setW0}
              />

              <FormulaLine
                parts={[
                  "γ₁ = (",
                  { value: w0.toFixed(2), tone: "accent" },
                  " × ",
                  { value: pdfs[0].toFixed(4) },
                  ") / ",
                  { value: denom.toFixed(4) },
                  " = ",
                  { value: `${(gammas[0] * 100).toFixed(1)}%`, tone: "accent" },
                ]}
              />

              <div>
                <button
                  type="button"
                  className="ik-btn"
                  onClick={() => {
                    setPt({ x: WORKED_POINT.x, y: WORKED_POINT.y });
                    setW0(0.5);
                  }}
                >
                  回到例点 (0.2, 0.2)
                </button>
              </div>
            </>
          }
        />
      </FigureFrame>
    </div>
  );
}
