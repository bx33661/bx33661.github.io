import { useId, useState } from "react";
import {
  FigureFrame,
  FocalStat,
  GridAxes,
  MathLabel,
  QuizCheck,
  ScrollyStage,
  SvgStage,
  TimelineScrubber,
  createPlot,
  useSpring,
} from "@kit";
import { curve, trace } from "./model";
import "./__SLUG__.css";

const plot = createPlot({ width: 440, height: 280, pad: { left: 59, bottom: 49 }, xDomain: [-5, 5], yDomain: [0, 13] });
const profile = plot.pathFromPoints(curve);
const area = `${profile}V${plot.y.to(0)}H${plot.x.to(-5)}Z`;
const steps = [
  {
    title: "01 · 出发",
    body: "从 x = 4 出发。此处梯度为 4，损失是 8。橙色切线和横轴相交的地方，就是下一步的落点横坐标。",
  },
  { title: "02 · 迈出半步", body: "学习率取 0.5，沿负梯度走 2 个单位，来到 x = 2。" },
  { title: "03 · 为什么越走越慢？", body: "梯度也减半了。学习率没变，这次只走了 1 个单位。" },
  { title: "04 · 离谷底还有多远？", body: "此处 x = 0.5，损失只剩 0.125。继续迭代，横坐标越来越接近零。" },
];

export default function Lab() {
  const wash = useId();
  const [step, setStep] = useState(0);
  const x = useSpring(trace[step].x);
  const point = plot.toScreen(x, x ** 2 / 2);
  // The tangent through (x, f(x)) meets the x-axis at x/2, exactly the next step.
  const tangentEnd = Math.min(5, x + 1.6);
  const tangent = plot.pathFromPoints([
    { x: x / 2, y: 0 },
    { x: tangentEnd, y: x * (tangentEnd - x / 2) },
  ]);
  return (
    <div id="__SLUG__-lab" className="essay-__SLUG__ not-prose">
      <FigureFrame variant="slim" number="FIG. 01 / WALKTHROUGH" title={"__TITLE__"}>
        <ScrollyStage
          pace="story"
          activeStep={step}
          onStepChange={setStep}
          steps={steps}
          renderVisual={(_, select) => (
            <>
              <FocalStat kicker="f(x) = x² / 2" value={trace[step].y} sub={"x = " + trace[step].x} />
              <SvgStage width={plot.width} height={plot.height} label={"__TITLE__分步演化图"}>
                <defs>
                  <linearGradient id={wash} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--ik-accent)" stopOpacity=".3" />
                    <stop offset="1" stopColor="var(--ik-accent)" stopOpacity=".035" />
                  </linearGradient>
                </defs>
                <path d={area} fill={`url(#${wash})`} />
                <GridAxes plot={plot} xLabel="x" yLabel="f(x)" />
                <path d={profile} fill="none" stroke="var(--ik-accent)" strokeWidth="2.5" />
                <path d={tangent} fill="none" stroke="var(--ik-accent-2)" strokeWidth="1.7" />
                <path d={`M${point.x} ${point.y}V${plot.y.to(0)}`} stroke="var(--ik-ink)" strokeDasharray="4 4" />
                <MathLabel x={plot.x.to(0)} y={69} color="var(--ik-accent-2)" size={14}>
                  f′(x) = {trace[step].x}
                </MathLabel>
                {trace.slice(0, step).map((p, i) => (
                  <circle
                    key={i}
                    cx={plot.x.to(p.x)}
                    cy={plot.y.to(p.y)}
                    r="4"
                    fill="var(--ik-accent)"
                    opacity={0.3 + i * 0.2}
                  />
                ))}
                <circle cx={point.x} cy={point.y} r="13" fill="var(--ik-accent-2)" fillOpacity=".16" />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="6"
                  fill="var(--ik-accent-2)"
                  stroke="var(--ik-paper)"
                  strokeWidth="2"
                />
              </SvgStage>
              <TimelineScrubber
                step={step}
                maxStep={trace.length - 1}
                onStepChange={select}
                onReset={() => select(0)}
              />
            </>
          )}
        />
      </FigureFrame>
      <QuizCheck
        badge="CHECK / 01"
        question="横坐标每一步都减半，损失变为上一步的多少？"
        options={["一半", "四分之一"]}
        answerIndex={1}
        explanation="f(x/2) = x²/8 = f(x)/4。"
      />
    </div>
  );
}
