import { useId, useState } from "react";
import {
  Annotation,
  ColorScale,
  FigureFrame,
  FocalStat,
  FocusRegion,
  LinkedHighlight,
  MathLabel,
  Slider,
  SplitStage,
  SvgStage,
  Toggle,
  ZoomLens,
  svgNumber,
} from "@kit";

const density = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
const point = (x: number) => ({ x: svgNumber(250 + 71 * x), y: svgNumber(258 - 500 * density(x)) });
const curve = Array.from({ length: 321 }, (_, i) => point(i / 50 - 3.2))
  .map((p) => p.x + "," + p.y)
  .join(" ");

export default function Example() {
  const id = useId();
  const [x, setX] = useState(-1.3);
  const [focus, setFocus] = useState(false);
  const [zoom, setZoom] = useState(true);
  const p = point(x);
  const slope = -x * density(x);
  const rise = svgNumber((40 * slope * 500) / 71);
  const side = x < 0 ? -1 : 1;
  const outer = Math.abs(x) > 1.85;
  return (
    <FigureFrame variant="bare">
      <SplitStage
        media={
          <SvgStage width={500} height={310} label="标准正态密度及选定横坐标处的切线">
            <defs>
              <linearGradient id={id + "-wash"} x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--ik-accent)" stopOpacity=".37" />
                <stop offset="1" stopColor="var(--ik-data-1)" stopOpacity=".06" />
              </linearGradient>
              <clipPath id={id + "-shape"}>
                <polygon points={"22.8,258 " + curve + " 477.2,258"} />
              </clipPath>
            </defs>
            <g id={id}>
              <g clipPath={`url(#${id}-shape)`}>
                <rect x="20" y="58" width="460" height="200" fill={`url(#${id}-wash)`} />
                {Array.from({ length: 19 }, (_, i) => (
                  <path
                    key={i}
                    d={`M20 ${248 - i * 10}h460`}
                    stroke="var(--ik-accent)"
                    strokeOpacity={i % 5 === 4 ? 0.36 : 0.2}
                    strokeWidth=".8"
                  />
                ))}
              </g>
              <path d="M20 258H480M250 44V258" stroke="var(--ik-line-strong)" />
              {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
                <g key={v}>
                  <path d={`M${point(v).x} 258v6`} stroke="var(--ik-ink)" strokeWidth=".8" />
                  <MathLabel x={point(v).x} y={284} size={13}>
                    {v}
                  </MathLabel>
                </g>
              ))}
              <polyline points={curve} stroke="var(--ik-accent)" strokeWidth="2.2" fill="none" />
              <path d={`M${p.x} ${p.y}V258`} fill="none" stroke="var(--ik-ink)" strokeDasharray="3 4" opacity=".64" />
              <path
                d={`M${p.x - 40} ${svgNumber(p.y + rise)}l80 ${svgNumber(-2 * rise)}`}
                stroke="var(--ik-accent-2)"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <circle cx={p.x} cy={p.y} r="4" fill="var(--ik-accent-2)" stroke="var(--ik-paper)" strokeWidth="1.6" />
            </g>
            {focus && <FocusRegion x={p.x} y={p.y} width={500} height={310} radius={48} />}
            <Annotation
              x={p.x + side * (outer ? -46 : 50)}
              y={p.y - (outer ? 79 : 30)}
              target={p}
              color="var(--ik-accent-2)"
              size={15}
            >
              φ(x)
            </Annotation>
            {zoom && <ZoomLens targetId={id} source={p} x={x < 0 ? 408 : 92} y={93} radius={68} scale={2.6} />}
          </SvgStage>
        }
        controls={
          <>
            <FocalStat
              kicker="切线斜率  /  φ′(x) = −x φ(x)"
              value={slope.toFixed(3)}
              sub={x === 0 ? "峰顶" : x < 0 ? "上升" : "下降"}
            />
            <div className="ik-note">
              观察
              <LinkedHighlight active={focus} onChange={setFocus} controls={id}>
                切点附近
              </LinkedHighlight>
              。让切点经过峰顶，看看切线何时变平、何时反向。
            </div>
            <Slider
              label="横坐标 x"
              min={-2.8}
              max={2.8}
              step={0.05}
              value={x}
              onChange={setX}
              format={(n) => n.toFixed(2)}
            />
            <ColorScale
              label="切线斜率"
              colors={["var(--ik-accent-2)", "var(--ik-line)", "var(--ik-accent)"]}
              minLabel="−0.25"
              maxLabel="+0.25"
              value={0.5 - 2 * x * density(x)}
            />
            <Toggle label="局部放大 2.6 倍" checked={zoom} onChange={setZoom} />
          </>
        }
      />
    </FigureFrame>
  );
}
