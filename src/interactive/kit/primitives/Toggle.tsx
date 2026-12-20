import { useId } from "react";

export interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  disabled?: boolean;
  className?: string;
}

export function Toggle({ label, checked, onChange, hint, disabled = false, className }: ToggleProps) {
  const id = useId();
  return (
    <div className={["ik-toggle", className].filter(Boolean).join(" ")}>
      <div className="ik-toggle-copy">
        <label htmlFor={id} className="ik-toggle-label">
          {label}
        </label>
        {hint && <span className="ik-toggle-hint">{hint}</span>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className="ik-switch"
        onClick={() => onChange(!checked)}
      >
        <span className="ik-switch-thumb" aria-hidden="true" />
      </button>
    </div>
  );
}
