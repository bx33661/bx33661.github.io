import { useMemo } from "react";
import {
  Challenge,
  DragHandle,
  Experiment,
  FocalStat,
  FormulaLine,
  GridAxes,
  MathLabel,
  QuizCheck,
  ReadoutList,
  Segmented,
  Slider,
  SplitStage,
  SvgStage,
  Toggle,
  Workspace,
  clamp,
  createPlot,
  snap,
  useExperiment,
  type ExperimentSpec,
} from "@kit";
import { defaultParams, evaluate, sampleCurve, type Params } from "./model";
import "./__SLUG__.css";

type Preset = "default" | "steep" | "shifted";

const presets: Record<Preset, Params> = {
  default: defaultParams,
  steep: { ...defaultParams, weight: 2.2 },
  shifted: { ...defaultParams, bias: 1 },
};

type Inputs = { weight: number; bias: number; probeX: number; showGrid: boolean };
const spec: ExperimentSpec<Inputs> = {
  id: "__SLUG__-lab",
  revision: 1,
  defaults: { ...defaultParams, probeX: 0.8, showGrid: true },
  normalize: ({ weight, bias, probeX, showGrid }) => ({
    weight: snap(clamp(weight, -3, 3), 0.1),
    bias: snap(clamp(bias, -2, 2), 0.1),
    probeX: snap(clamp(probeX, -2, 2), 0.1),
    showGrid,
  }),
};

export default function Lab() {
  const session = useExperiment(spec);
  const { current: params, patch, reference } = session;
  const { probeX, showGrid } = params;
  const preset = (Object.keys(presets) as Preset[]).find(
    (key) => presets[key].weight === params.weight && presets[key].bias === params.bias,
  );
  const plot = useMemo(
    () => createPlot({ width: 450, height: 300, pad: { left: 59, bottom: 49 }, xDomain: [-2, 2], yDomain: [-8, 8] }),
    [],
  );
  const points = useMemo(() => sampleCurve(params), [params]);
  const pathData = useMemo(() => plot.pathFromPoints(points), [plot, points]);
  const probeY = evaluate(probeX, params);
  const intercept = plot.toScreen(0, params.bias);
  const unit = plot.toScreen(1, evaluate(1, params));
  const probeScreen = plot.toScreen(probeX, plot.y.clampDomain(probeY));

  return (
    <div className="essay-__SLUG__ not-prose">
      <Workspace id="__SLUG__-lab" title={"01 / __TITLE__"}>
        <Experiment
          session={session}
          metrics={[
            { label: "斜率", value: (p) => p.weight },
            { label: "截距", value: (p) => p.bias },
            { label: "探测点", value: (p) => p.probeX },
            { label: "函数值", value: (p) => evaluate(p.probeX, p), format: (v) => Number(v).toFixed(2) },
          ]}
        >
          <SplitStage
            media={
              <>
                <SvgStage
                  width={plot.width}
                  height={plot.height}
                  label={"__TITLE__交互示意图"}
                  onDrag={(pt) => {
                    const data = plot.toData(pt.x, pt.y);
                    patch({ probeX: data.x }, "probe");
                  }}
                >
                  <GridAxes plot={plot} xLabel="x" yLabel="f(x)" showGrid={showGrid} />
                  {reference ? (
                    <path
                      d={`M${plot.x.to(-2)} ${plot.y.to(evaluate(-2, params))}L${plot.x.to(2)} ${plot.y.to(evaluate(2, params))}V${plot.y.to(evaluate(2, reference))}L${plot.x.to(-2)} ${plot.y.to(evaluate(-2, reference))}Z`}
                      fill="var(--ik-accent)"
                      fillOpacity=".13"
                    />
                  ) : (
                    <g fill="none" stroke="var(--ik-accent)" opacity=".2" strokeWidth=".9">
                      {Array.from({ length: 13 }, (_, i) => {
                        const other = { weight: i / 2 - 3, bias: params.bias };
                        return <path key={i} d={plot.pathFromPoints(sampleCurve(other, 2))} />;
                      })}
                    </g>
                  )}
                  <path
                    d={`M${intercept.x} ${intercept.y}H${unit.x}V${unit.y}Z`}
                    stroke="var(--ik-accent-2)"
                    strokeWidth="1.3"
                    fill="var(--ik-accent-2)"
                    fillOpacity=".16"
                  />
                  <MathLabel
                    x={unit.x + 11}
                    y={(unit.y + intercept.y) / 2 + 4}
                    anchor="start"
                    color="var(--ik-accent-2)"
                  >
                    w = {params.weight.toFixed(1)}
                  </MathLabel>
                  {reference && (
                    <path
                      d={plot.pathFromPoints(sampleCurve(reference))}
                      fill="none"
                      stroke="var(--ik-data-2)"
                      strokeDasharray="5 5"
                      strokeWidth="2"
                    />
                  )}
                  <path d={pathData} fill="none" stroke="var(--ik-accent)" strokeWidth="3" strokeLinecap="round" />
                  <circle
                    cx={intercept.x}
                    cy={intercept.y}
                    r="4.3"
                    fill="var(--ik-accent-2)"
                    stroke="var(--ik-paper)"
                    strokeWidth="1.6"
                  />
                  <DragHandle
                    dropTo={{ x: plot.x.to(0), y: plot.y.to(0) }}
                    x={probeScreen.x}
                    y={probeScreen.y}
                    label="探测点 x"
                    axis={{ value: probeX, min: -2, max: 2 }}
                    stepX={0.1}
                    stepY={0}
                    valueText={`x=${probeX.toFixed(1)}, f(x)=${probeY.toFixed(2)}`}
                    onNudge={(dx) => patch({ probeX: probeX + dx }, "probe")}
                  />
                </SvgStage>
                <div style={{ padding: "0 1.4rem 1rem" }}>
                  <ReadoutList
                    items={[
                      {
                        id: "f0",
                        label: "截距 · f(0)",
                        value: evaluate(0, params).toFixed(2),
                        dotColor: "var(--ik-accent-2)",
                      },
                      {
                        id: "f1",
                        label: "增加一步 · f(1)",
                        value: evaluate(1, params).toFixed(2),
                        dotColor: "var(--ik-accent)",
                      },
                    ]}
                  />
                </div>
              </>
            }
            controls={
              <>
                <FocalStat kicker="f(x) = wx + b" value={probeY.toFixed(2)} sub={`x = ${probeX.toFixed(1)}`} />
                <p className="ik-note">
                  拖动圆点或按左右键改变 x。横坐标增加 1，函数值就增加 w。
                  {reference ? "虚线是记录 A，阴影是两条线之间的区域。" : "细线的斜率各不相同，截距都是 b。"}
                </p>
                <Segmented<Preset | "manual">
                  value={preset ?? "manual"}
                  onChange={(key) => {
                    if (key !== "manual") patch(presets[key]);
                  }}
                  options={[
                    { value: "default", label: "默认" },
                    { value: "steep", label: "陡峭" },
                    { value: "shifted", label: "上移" },
                  ]}
                />
                <Slider
                  layout="inline"
                  label="斜率 w"
                  value={params.weight}
                  defaultValue={defaultParams.weight}
                  min={-3}
                  max={3}
                  step={0.1}
                  format={(v) => v.toFixed(1)}
                  onChange={(weight) => patch({ weight }, "weight")}
                />
                <Slider
                  layout="inline"
                  label="截距 b"
                  value={params.bias}
                  defaultValue={defaultParams.bias}
                  min={-2}
                  max={2}
                  step={0.1}
                  format={(v) => v.toFixed(1)}
                  onChange={(bias) => patch({ bias }, "bias")}
                />
                <Toggle label="显示坐标网格" checked={showGrid} onChange={(showGrid) => patch({ showGrid })} />
                <FormulaLine
                  parts={[
                    "f(",
                    { value: probeX.toFixed(1), tone: "accent" },
                    ") = ",
                    { value: params.weight.toFixed(1) },
                    " × ",
                    { value: probeX.toFixed(1) },
                    params.bias < 0 ? " − " : " + ",
                    { value: Math.abs(params.bias).toFixed(1) },
                    " = ",
                    { value: probeY.toFixed(2), tone: "accent" },
                  ]}
                />
              </>
            }
          />
          <Challenge
            goal="让直线同时经过 (0, 1) 和 (1, 3)。"
            complete={params.bias === 1 && params.weight === 2}
            hint="先把截距调到 1，再观察 x 增加 1 时，函数值需要增加多少。"
            success="截距是 1，斜率是 2，两个点都在直线上。"
          />
        </Experiment>
      </Workspace>
      <QuizCheck
        badge="CHECK / 01"
        question="当截距 b 增大 1 个单位时，整条直线如何变化？"
        options={["向上平移 1", "斜率变陡"]}
        answerIndex={0}
        explanation="截距 b 只改变函数在纵轴上的整体平移，不影响斜率 w。"
      />
    </div>
  );
}
