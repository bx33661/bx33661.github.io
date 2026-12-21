import {
  FigureFrame,
  MathLabel,
  Slider,
  SplitStage,
  SvgStage,
  createInteractiveStore,
  svgNumber,
  useStore,
} from "@kit";

const sharedStore = createInteractiveStore({ ratio: 0.42, samples: 16 });
const weight = (x: number, center: number) => Math.exp(-((x - center) ** 2) / 0.045);
const sx = (t: number) => svgNumber(32 + 356 * t);
const sy = (v: number) => svgNumber(229 - 168 * v);

function StoreProducer() {
  const { ratio, samples } = useStore(sharedStore);
  return (
    <>
      <p className="ik-note">
        控件写入参数，图中的曲线与采样点同步更新。让峰顶停在两点之间，再增加点数，最高的柱子会怎样变化？
      </p>
      <Slider
        label="峰顶位置"
        value={ratio}
        defaultValue={0.42}
        min={0}
        max={1}
        step={0.02}
        format={(v) => `${(v * 100).toFixed(0)}%`}
        onChange={(ratio) => sharedStore.update((prev) => ({ ...prev, ratio }))}
      />
      <Slider
        label="采样点数"
        value={samples}
        defaultValue={16}
        min={6}
        max={32}
        step={2}
        onChange={(samples) => sharedStore.update((prev) => ({ ...prev, samples }))}
      />
      <button type="button" className="ik-btn" onClick={() => sharedStore.reset()}>
        重置共享状态
      </button>
    </>
  );
}
function StoreConsumer() {
  const { ratio, samples } = useStore(sharedStore);
  const positions = Array.from({ length: samples }, (_, i) => i / (samples - 1));
  const path = Array.from({ length: 201 }, (_, i) => sx(i / 200) + "," + sy(weight(i / 200, ratio))).join(" ");
  return (
    <SvgStage width={420} height={278} label={`峰顶在 ${(ratio * 100).toFixed(0)}%，共 ${samples} 个等距采样点`}>
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <path d={`M32 ${sy(v)}H388`} stroke="var(--ik-line-strong)" strokeDasharray={v ? "3 5" : undefined} />
          <MathLabel x={sx(v)} y={254} size={13}>
            {v * 100}%
          </MathLabel>
        </g>
      ))}
      <path d={`M${sx(ratio)} 48V229`} stroke="var(--ik-accent-2)" strokeDasharray="3 4" />
      {positions.map((t, i) => {
        const x = sx(t),
          y = sy(weight(t, ratio));
        return (
          <path
            key={i}
            d={`M${x} 229V${y}`}
            stroke="var(--ik-accent)"
            strokeWidth={Math.min(25, 225 / (samples - 1))}
            strokeOpacity=".34"
          />
        );
      })}
      <polyline points={path} fill="none" stroke="var(--ik-accent)" strokeWidth="2.1" />
      {positions.map((t, i) => (
        <circle
          key={i}
          cx={sx(t)}
          cy={sy(weight(t, ratio))}
          r="3.4"
          fill="var(--ik-accent)"
          stroke="var(--ik-paper)"
          strokeWidth="1.2"
        />
      ))}
      <circle cx={sx(ratio)} cy={61} r="4.6" fill="var(--ik-accent-2)" stroke="var(--ik-paper)" strokeWidth="1.5" />
      <MathLabel x={Math.max(55, Math.min(365, sx(ratio)))} y={36} color="var(--ik-accent-2)" size={14}>
        μ = {ratio.toFixed(2)}
      </MathLabel>
    </SvgStage>
  );
}

export default function Example() {
  return (
    <FigureFrame id="sample-store" title="跨岛同步 · 高斯曲线采样">
      <SplitStage media={<StoreConsumer />} controls={<StoreProducer />} />
    </FigureFrame>
  );
}
