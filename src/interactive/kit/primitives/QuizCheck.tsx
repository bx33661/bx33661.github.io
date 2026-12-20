import { useState } from "react";

export interface QuizCheckProps {
  id?: string;
  badge?: string;
  question: string;
  options: ReadonlyArray<string>;
  answerIndex: number;
  explanation: string;
  correctPrefix?: string;
  wrongPrefix?: string;
  className?: string;
}

export function QuizCheck({
  id,
  badge,
  question,
  options,
  answerIndex,
  explanation,
  correctPrefix = "答对了。",
  wrongPrefix = "再想想。",
  className,
}: QuizCheckProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === answerIndex;

  return (
    <div id={id} className={["ik-scope ik-quiz not-prose", className].filter(Boolean).join(" ")}>
      <div className="ik-quiz-row">
        {badge && <small className="ik-quiz-badge">{badge}</small>}
        <strong className="ik-quiz-q">{question}</strong>
        <div className="ik-quiz-options" role="group" aria-label={question}>
          {options.map((opt, idx) => {
            const active = selected === idx;
            const state = active ? (idx === answerIndex ? "correct" : "wrong") : undefined;
            return (
              <button
                key={opt}
                type="button"
                className="ik-segmented-btn"
                aria-pressed={active}
                data-state={state}
                onClick={() => setSelected(idx)}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
      <div
        className="ik-quiz-feedback"
        aria-live="polite"
        data-correct={answered ? (isCorrect ? "true" : "false") : undefined}
      >
        {answered && (
          <>
            <span>{isCorrect ? correctPrefix : wrongPrefix}</span>
            {explanation}
          </>
        )}
      </div>
    </div>
  );
}
