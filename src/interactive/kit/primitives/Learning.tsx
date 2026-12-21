import { useId, useState, type ReactNode } from "react";
import { ToolMark } from "./ToolMark.js";

export interface PredictFirstProps {
  question: string;
  options: readonly string[];
  answerIndex: number;
  onVerify: (choice: number) => void;
  explanation: ReactNode;
  verifyLabel?: string;
  onRetry?: () => void;
}

/** Choice and verification are deliberately separate: do not leak the answer on selection. */
export function PredictFirst({
  question,
  options,
  answerIndex,
  onVerify,
  explanation,
  verifyLabel = "验证预测",
  onRetry,
}: PredictFirstProps) {
  const [choice, setChoice] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const id = useId();
  return (
    <div className="ik-scope ik-predict">
      <div className="ik-predict-row">
        <strong id={id}>{question}</strong>
        <div role="group" aria-labelledby={id}>
          {options.map((text, i) => (
            <button
              key={text}
              type="button"
              disabled={revealed}
              aria-pressed={i === choice}
              onClick={() => setChoice(i)}
            >
              {text}
            </button>
          ))}
        </div>
        {revealed ? (
          <button
            className="ik-action"
            type="button"
            onClick={() => {
              setRevealed(false);
              setChoice(null);
              onRetry?.();
            }}
          >
            再试一次
          </button>
        ) : (
          <button
            className="ik-action"
            type="button"
            disabled={choice === null}
            onClick={() => {
              if (choice !== null) {
                onVerify(choice);
                setRevealed(true);
              }
            }}
          >
            {verifyLabel}
          </button>
        )}
      </div>
      <div role="status">
        {revealed && (
          <div className="ik-explain">
            <b>{answerIndex === choice ? "预测正确。" : "结果是「" + options[answerIndex] + "」。"}</b>
            {explanation}
          </div>
        )}
      </div>
    </div>
  );
}

export function Observation({ children, label = "观察" }: { children: ReactNode; label?: string }) {
  return (
    <div className="ik-observation" role="status">
      <b>{label}</b>
      <div>{children}</div>
    </div>
  );
}

export interface ChallengeProps {
  goal: ReactNode;
  complete: boolean;
  hint?: ReactNode;
  success: ReactNode;
}

export function Challenge({ goal, complete, hint, success }: ChallengeProps) {
  return (
    <div className="ik-challenge" data-complete={complete}>
      <div role="status">
        <b>
          <ToolMark name={complete ? "check" : "target"} />
          {complete ? "达成" : "挑战"}
        </b>
        <div>{complete ? success : goal}</div>
      </div>
      {!complete && hint && (
        <details>
          <summary>
            <ToolMark name="hint" />
            提示
          </summary>
          <div>{hint}</div>
        </details>
      )}
    </div>
  );
}

export interface DerivationProps {
  title: string;
  steps: readonly { expression: ReactNode; reason: ReactNode }[];
}
export function Derivation({ title, steps }: DerivationProps) {
  const [count, setCount] = useState(1);
  const id = useId();
  if (!steps.length) return null;
  return (
    <details className="ik-derive">
      <summary>
        <ToolMark name="layers" />
        {title}
      </summary>
      <ol id={id} aria-live="polite">
        {steps.slice(0, count).map(({ expression, reason }, i) => (
          <li key={i}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            <div>
              <strong>{expression}</strong>
              <div>{reason}</div>
            </div>
          </li>
        ))}
      </ol>
      {steps.length > 1 && (
        <button
          className="ik-action"
          type="button"
          aria-controls={id}
          onClick={() => setCount(count >= steps.length ? 1 : count + 1)}
        >
          {count >= steps.length ? "重新推导" : "下一步 →"}
        </button>
      )}
    </details>
  );
}
