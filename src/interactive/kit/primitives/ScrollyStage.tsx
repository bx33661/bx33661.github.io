import type { ReactNode } from "react";
import { useReadingStep } from "../hooks/useReadingStep";

export interface ScrollyStep {
  id?: string;
  title?: string;
  body: ReactNode;
}

export interface ScrollyStageProps {
  steps: ReadonlyArray<ScrollyStep>;
  renderVisual: (step: number, select: (index: number) => void) => ReactNode;
  className?: string;
}

export function ScrollyStage({ steps, renderVisual, className }: ScrollyStageProps) {
  const { root, step, select } = useReadingStep();

  return (
    <section
      ref={root}
      className={["ik-scope ik-scrolly", className].filter(Boolean).join(" ")}
      aria-label="滚动叙事实验"
    >
      <div className="ik-scrolly-visual" data-reading-chart>
        {renderVisual(step, select)}
      </div>
      <div className="ik-scrolly-steps">
        {steps.map((item, index) => (
          <button
            key={item.id ?? index}
            id={item.id}
            type="button"
            data-reading-step
            data-active={step === index}
            aria-current={step === index ? "step" : undefined}
            className="ik-scrolly-step"
            onClick={() => select(index)}
          >
            {item.title && <span className="ik-scrolly-step-title">{item.title}</span>}
            <div className="ik-scrolly-step-body">{item.body}</div>
          </button>
        ))}
      </div>
    </section>
  );
}
