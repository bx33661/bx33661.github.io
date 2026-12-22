import { useRef, useState, type PointerEvent } from "react";
import { EssayHero, Slider, useAnimationLoop, useReducedMotion, type EssayHeroChapter } from "@kit";
import { heroSGD, heroAdam, reversal } from "./model";
import RangePlate from "./RangePlate";
import { xAt } from "./cover";
import "../art-plate.css";
import "./optimizers.css";

const chapters: EssayHeroChapter[] = [
  { num: "01", label: "抽样噪声", href: "#opt-sample", icon: "M5 25h22M7 21v-4m6 4V8m6 13V5m6 16v-8" },
  { num: "02", label: "动量记忆", href: "#opt-memory", icon: "M3 23c6 0 6-17 13-17s5 20 13 20M3 16h26" },
  { num: "03", label: "自适应步长", href: "#opt-scale", icon: "M4 5l6 18 6-11 6 8 6-3M4 26h24" },
  { num: "04", label: "拆开 Adam", href: "#opt-adam", icon: "M4 16h24M10 6l6 5 6-5M7 22l4 5 5-7h9" },
  { num: "05", label: "权重衰减", href: "#opt-decay", icon: "M4 5c1 14 9 20 24 21M4 5l24 21M4 5v21h24" },
  {
    num: "06",
    label: "旋转实验室",
    href: "#opt-lab",
    icon: "M5 27C-4 17 21-5 28 6S12 35 5 27ZM11 21C7 16 19 7 22 11S14 25 11 21Z",
    primary: true,
  },
];
const value = (n: number) => (Math.abs(n) < 0.0005 ? "0.000" : n.toFixed(3).replace("-", "−"));

export default function Hero() {
  const [step, setStep] = useState(16);
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const reduced = useReducedMotion();
  function seek(next: number) {
    elapsed.current = 0;
    setPlaying(false);
    setStep(next);
  }
  useAnimationLoop(
    (dt) => {
      elapsed.current += dt;
      if (elapsed.current >= 0.47) {
        elapsed.current = 0;
        if (step >= 15) seek(16);
        else setStep(step + 1);
      }
    },
    { rootRef, playing: playing && !reduced },
  );
  function scrub(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (640 * (e.clientX - box.left)) / box.width;
    seek(Math.max(0, Math.min(16, Math.round((x - xAt(0)) / (xAt(1) - xAt(0))))));
  }
  return (
    <div ref={rootRef} className="ik-scope opt-root">
      <EssayHero
        className="art-plate opt-hero"
        chapters={chapters}
        visual={
          <div
            style={{ touchAction: "pan-y", cursor: "ew-resize" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              scrub(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
            }}
          >
            <RangePlate step={step} />
          </div>
        }
        legend={
          <>
            <span>
              <i className="op-diamond" />
              SGD <b>{value(heroSGD[step])}</b>
            </span>
            <span>
              <i style={{ background: "#f28526" }} />
              Adam <b>{value(heroAdam[step])}</b>
            </span>
            <span>
              梯度 <b>{step === 0 ? "—" : reversal[step - 1] > 0 ? "+1" : "−1"}</b>
            </span>
          </>
        }
        controls={
          <>
            <Slider
              label="步数"
              className="plate-slider"
              layout="inline"
              min={0}
              max={16}
              value={step}
              onChange={seek}
            />
            <div className="plate-options">
              <button type="button" onClick={() => seek(0)}>
                起点
              </button>
              <button type="button" aria-pressed={step === 9} onClick={() => seek(9)}>
                梯度反转
              </button>
              <button type="button" aria-pressed={step === 13} onClick={() => seek(13)}>
                Adam 转向
              </button>
              <button
                type="button"
                aria-pressed={playing && !reduced}
                onClick={() => {
                  if (reduced) return seek((step + 1) % 17);
                  elapsed.current = 0;
                  if (step === 16) setStep(0);
                  setPlaying(!playing);
                }}
              >
                {reduced ? "单步" : playing ? "暂停" : step === 16 ? "重播" : "播放"}
              </button>
            </div>
          </>
        }
      />
    </div>
  );
}
