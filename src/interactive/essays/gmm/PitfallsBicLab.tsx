import { useMemo, useState } from "react";
import {
  BarChart,
  Callout,
  FigureFrame,
  FocalStat,
  ReadoutList,
  Segmented,
  SplitStage,
  SvgStage,
  Toggle,
  createPlot,
  svgNumber,
} from "@kit";
import { BAY_POINTS, eigenEllipse, evaluateModelSelection, type GaussianComponent } from "./model";
import "./gmm.css";

type KChoice = "1" | "2" | "3" | "4" | "5";

const SINGULAR_OUTLIER = { x: -4.2, y: 2.6 };

export default function PitfallsBicLab() {
  const [kStr, setKStr] = useState<KChoice>("3");
  const [collapseDemo, setCollapseDemo] = useState(false);

  const rows = useMemo(() => evaluateModelSelection(BAY_POINTS, [1, 2, 3, 4, 5]), []);
  const selected = rows.find((r) => String(r.k) === kStr) ?? rows[2];
  const bestBic = Math.min(...rows.map((r) => r.bic));

  const plot = useMemo(
    () =>
      createPlot({
        width: 450,
        height: 320,
        pad: 26,
        xDomain: [-5.4, 5.4],
        yDomain: [-3.6, 3.8],
      }),
    [],
  );

  const pxPerX = plot.innerWidth / 10.8;
  const pxPerY = plot.innerHeight / 7.4;

  const displayComponents: GaussianComponent[] = useMemo(() => {
    if (!collapseDemo) return selected.components;
    const kept = selected.components.slice(0, Math.max(1, selected.components.length - 1));
    return [
      ...kept,
      {
        weight: 0.04,
        mx: SINGULAR_OUTLIER.x,
        my: SINGULAR_OUTLIER.y,
        cov: { xx: 0.006, xy: 0, yy: 0.006 },
      },
    ];
  }, [collapseDemo, selected]);

  const outlierScreen = plot.toScreen(SINGULAR_OUTLIER.x, SINGULAR_OUTLIER.y);

  return (
    <div className="essay-gmm">
      <FigureFrame id="gmm-pitfalls" variant="slim" number="FIG. 04 / MODEL SELECTION" title="奇异性与 BIC 选型">
        <SplitStage
          media={
            <SvgStage width={plot.width} height={plot.height} label="不同 K 值下的 GMM 拟合椭圆与奇异性坍缩演示">
              {/* Subtle coordinate crosshairs */}
              <g stroke="var(--ik-ink)" opacity="0.09" strokeWidth="1">
                {[-4, -2, 0, 2, 4].map((x) => (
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

              {BAY_POINTS.map((pt, i) => {
                const s = plot.toScreen(pt.x, pt.y);
                return <circle key={i} cx={svgNumber(s.x)} cy={svgNumber(s.y)} r="2.7" fill="var(--ik-ink-muted)" opacity="0.45" />;
              })}

              {displayComponents.map((comp, idx) => {
                const point = plot.toScreen(comp.mx, comp.my);
                const c = { x: svgNumber(point.x), y: svgNumber(point.y) };
                const eig = eigenEllipse(comp.cov);
                const color =
                  collapseDemo && idx === displayComponents.length - 1
                    ? "var(--ik-data-2)"
                    : `var(--ik-data-${(idx % 6) + 1})`;
                return (
                  <g key={idx}>
                    {[2, 1].map((mult) => (
                      <ellipse
                        key={mult}
                        cx={c.x}
                        cy={c.y}
                        rx={svgNumber(Math.max(3, eig.rx * mult * pxPerX))}
                        ry={svgNumber(Math.max(3, eig.ry * mult * pxPerY))}
                        transform={`rotate(${svgNumber(-eig.angleDeg)} ${c.x} ${c.y})`}
                        fill={color}
                        fillOpacity={mult === 1 ? 0.14 : 0.04}
                        stroke={color}
                        strokeWidth={mult === 1 ? 2 : 1.1}
                        strokeDasharray={mult === 2 ? "4 4" : undefined}
                      />
                    ))}
                  </g>
                );
              })}

              {/* Dramatic singularity target rings + inline SVG annotation */}
              {collapseDemo && (
                <g>
                  <circle
                    cx={outlierScreen.x}
                    cy={outlierScreen.y}
                    r="22"
                    fill="none"
                    stroke="var(--ik-data-2)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    opacity="0.55"
                  />
                  <circle cx={outlierScreen.x} cy={outlierScreen.y} r="12" fill="var(--ik-data-2)" fillOpacity="0.2" />
                  <circle
                    cx={outlierScreen.x}
                    cy={outlierScreen.y}
                    r="4.5"
                    fill="var(--ik-data-2)"
                    stroke="var(--ik-paper)"
                    strokeWidth="1.6"
                  />
                  <text
                    x={outlierScreen.x + 26}
                    y={outlierScreen.y + 4}
                    fontSize="11.5"
                    fontFamily="var(--ik-font-mono)"
                    fontWeight="700"
                    fill="var(--ik-data-2)"
                  >
                    σ → 0 · p → +∞
                  </text>
                </g>
              )}

              {/* Subtle corner stamp */}
              <text
                x={plot.width - 14}
                y={plot.height - 10}
                textAnchor="end"
                fontSize="11.5"
                fontFamily="var(--ik-font-mono)"
                fontWeight="600"
                fill="var(--ik-ink-muted)"
              >
                K = {selected.k} · p = {selected.params}
              </text>
            </SvgStage>
          }
          controls={
            <>
              <FocalStat
                value={collapseDemo ? "奇异坍缩" : selected.bic.toFixed(1)}
                sub={collapseDemo ? "σ → 0 假最优" : selected.k === 3 ? "BIC 最低值" : "BIC（越低越佳）"}
                tone={collapseDemo ? "warn" : "accent"}
              />

              <Segmented<KChoice>
                value={kStr}
                onChange={setKStr}
                options={[
                  { value: "1", label: "K=1" },
                  { value: "2", label: "K=2" },
                  { value: "3", label: "K=3" },
                  { value: "4", label: "K=4" },
                  { value: "5", label: "K=5" },
                ]}
              />

              <BarChart
                height={138}
                min={760}
                max={920}
                format={(v) => v.toFixed(0)}
                label="不同 K 值的 BIC 分数对比（越低越好）"
                items={rows.map((r) => ({
                  id: `bic-${r.k}`,
                  label: `K=${r.k}`,
                  value: r.bic,
                  color: r.bic <= bestBic + 0.01 ? "var(--ik-data-1)" : "var(--ik-data-3)",
                  highlight: String(r.k) === kStr,
                }))}
              />

              <ReadoutList
                items={[
                  {
                    id: "ll",
                    label: "对数似然 L(θ)",
                    value: collapseDemo ? "+∞ (畸变)" : selected.ll.toFixed(1),
                    tone: collapseDemo ? "warn" : "accent",
                  },
                  {
                    id: "params",
                    label: "自由参数 p = 6K − 1",
                    value: String(selected.params),
                  },
                ]}
              />

              <Toggle
                label="关闭协方差正则 εI（演示坍缩）"
                hint="看一个分量如何缩到单个孤立点上把密度拉向无穷大"
                checked={collapseDemo}
                onChange={setCollapseDemo}
              />

              {collapseDemo ? (
                <Callout label="奇异性警告" tone="warn">
                  左上角孤立点被半径趋近 0 的分量单独套住：方差 σ→0 使密度 N(x)→+∞，总似然虚高却彻底过拟合。工程实现必须加对角正则 Σ + εI。
                </Callout>
              ) : (
                <p className="ik-note">
                  {selected.k === 3
                    ? `K = 3 时对数似然已从 -439.5 跃升至 ${selected.ll.toFixed(1)}，BIC 达到最低值 ${selected.bic.toFixed(1)}。继续增加 K 的似然微增抵不过参数惩罚。`
                    : selected.k < 3
                      ? `K = ${selected.k} 欠拟合：无法同时刻画两股倾斜洋流与港湾漩涡，对数似然偏低。`
                      : `K = ${selected.k} 的对数似然虽升到 ${selected.ll.toFixed(1)}，但多出的 ${selected.params - 17} 个参数让 BIC 反升到 ${selected.bic.toFixed(1)}。`}
                </p>
              )}
            </>
          }
        />
      </FigureFrame>
    </div>
  );
}
