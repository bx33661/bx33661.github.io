import { useId, useState } from "react";
import {
  Annotation,
  Challenge,
  Derivation,
  FigureFrame,
  FocalStat,
  InlineSlider,
  MathLabel,
  Observation,
  PredictFirst,
  SceneTransition,
  SplitStage,
  SvgStage,
  Transition,
} from "@kit";

// A radial ruler with equal steps in r. Each successive annulus covers more area.
function Disc({ radius }: { radius: number }) {
  const ink = useId();
  return (
    <SvgStage width={436} height={300} label={`实线圆半径 ${radius}，虚线参照圆半径 2`}>
      <defs>
        <radialGradient id={ink} cx=".33" cy=".26" r=".88">
          <stop stopColor="var(--ik-data-1)" stopOpacity=".12" />
          <stop offset=".75" stopColor="var(--ik-accent)" stopOpacity=".24" />
          <stop offset="1" stopColor="var(--ik-accent)" stopOpacity=".47" />
        </radialGradient>
      </defs>
      <g transform="translate(218 150)">
        <g fill="none" stroke="var(--ik-line-strong)" strokeWidth=".85">
          <path d="M-170 0H170M0 -139V139" />
          {[32, 64, 96, 128].map((r) => (
            <circle key={r} r={r} strokeDasharray="2 4" />
          ))}
          {Array.from({ length: 72 }, (_, i) => (
            <path key={i} transform={`rotate(${i * 5})`} d={i % 6 === 0 ? "M0 -128v-7" : "M0 -128v-3"} />
          ))}
        </g>
        <Transition value={radius}>
          {(v) => {
            const r = 32 * v,
              end = { x: 0.8 * r, y: -0.6 * r };
            return (
              <g>
                <circle r={r} fill={`url(#${ink})`} stroke="var(--ik-accent)" strokeWidth="1.8" />
                <g fill="none" stroke="var(--ik-accent)" strokeWidth=".72" opacity=".64">
                  {Array.from({ length: Math.max(0, Math.ceil(r / 4) - 1) }, (_, i) => (
                    <circle key={i} r={4 * (i + 1)} strokeOpacity={i % 4 === 3 ? 1 : 0.53} />
                  ))}
                </g>
                <path d={`M0 0L${end.x} ${end.y}`} stroke="var(--ik-ink)" strokeWidth="1.4" />
                <Annotation x={126} y={-96} target={end} size={13} color="var(--ik-accent-2)">
                  r = {radius.toFixed(1)}
                </Annotation>
                <circle
                  cx={end.x}
                  cy={end.y}
                  r="4"
                  fill="var(--ik-accent-2)"
                  stroke="var(--ik-paper)"
                  strokeWidth="1.5"
                />
              </g>
            );
          }}
        </Transition>
        <circle r="64" fill="none" stroke="var(--ik-paper)" strokeWidth="3.2" strokeDasharray="4.2 4" />
        <circle r="64" fill="none" stroke="var(--ik-ink)" strokeWidth="1.3" strokeDasharray="4.2 4" />
        <circle r="3.2" fill="var(--ik-ink)" />
        <g stroke="var(--ik-ink)" strokeWidth="1.2">
          {[1, 2, 3, 4].map((j) => (
            <path key={j} d={`M${-j * 32} -3v6`} />
          ))}
        </g>
        {[1, 2, 3, 4].map((j) => (
          <MathLabel key={j} x={-j * 32} y={18} size={11}>
            {j}
          </MathLabel>
        ))}
        <Annotation x={-128} y={91} target={{ x: -51.2, y: 38.4 }} size={12} color="var(--ik-ink)">
          r₀ = 2
        </Annotation>
      </g>
    </SvgStage>
  );
}

export default function Example() {
  const [radius, setRadius] = useState(2);
  const ratio = radius ** 2 / 4;
  return (
    <FigureFrame variant="bare">
      <PredictFirst
        question="把圆的半径从 2 变成 4，面积是原来的几倍？"
        options={["2 倍", "4 倍", "8 倍"]}
        answerIndex={1}
        onVerify={() => setRadius(4)}
        onRetry={() => setRadius(2)}
        explanation="半径加倍，面积乘以 2²。虚线保留半径为 2 的圆。"
      />
      <SplitStage
        media={<Disc radius={radius} />}
        controls={
          <>
            <FocalStat kicker="圆的面积  /  S = πr²" value={(Math.PI * radius ** 2).toFixed(2)} sub="平方单位" />
            <div>
              调节半径{" "}
              <InlineSlider
                label="圆的半径"
                value={radius}
                min={1}
                max={4}
                step={0.1}
                format={(v) => v.toFixed(1)}
                onChange={setRadius}
              />
            </div>
            <Observation label="面积比">
              当前面积是参照圆的 <strong>{Number(ratio.toFixed(4))}</strong> 倍。
            </Observation>
            <SceneTransition scene={Math.sign(radius - 2)}>
              <p className="ik-note">
                {radius === 2
                  ? "两条圆周重合。试着增大半径，看看等宽的圆环是否等面积。"
                  : radius > 2
                    ? "实线包围虚线。越往外，同样宽的圆环占的面积越大。"
                    : "实线落在虚线以内。半径减半时，面积只剩下四分之一。"}
              </p>
            </SceneTransition>
          </>
        }
      />
      <Challenge
        goal="调节半径，让新圆面积变成原来的 2.25 倍。"
        complete={radius === 3}
        hint="对面积比开平方，得到半径比。"
        success="半径变成 3，面积正好是原来的 2.25 倍。"
      />
      <Derivation
        title="从半径比推到面积比"
        steps={[
          { expression: "S₀ = π · 2²", reason: "先写出参照圆的面积。" },
          { expression: "S / S₀ = πr² / (4π)", reason: "两个圆的面积都含有常数 π。" },
          { expression: "S / S₀ = (r / 2)²", reason: "约去 π 后，面积比只取决于半径比。" },
        ]}
      />
    </FigureFrame>
  );
}
