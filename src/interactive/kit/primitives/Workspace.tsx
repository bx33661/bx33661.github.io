import { useRef, useState, type ReactNode } from "react";
import { ToolMark } from "./ToolMark.js";

export interface WorkspaceProps {
  id: string;
  title: string;
  expandLabel?: string;
  collapseLabel?: string;
  className?: string;
  children: ReactNode;
}

// Switching the same <dialog> between inline and modal keeps models and canvases mounted.
export function Workspace({
  id,
  title,
  expandLabel = "全屏实验室",
  collapseLabel = "退出全屏",
  className,
  children,
}: WorkspaceProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const origin = useRef(0);
  const [full, setFull] = useState(false);

  function toggle() {
    const el = ref.current;
    if (!el) return;
    if (!full) {
      origin.current = window.scrollY;
      if (el.parentElement) {
        el.parentElement.style.minHeight = `${el.parentElement.getBoundingClientRect().height}px`;
      }
      el.close();
      el.showModal();
      el.scrollTop = 0;
      setFull(true);
    } else {
      el.close();
      el.show();
      el.parentElement?.style.removeProperty("min-height");
      setFull(false);
      trigger.current?.focus({ preventScroll: true });
      window.scrollTo({ top: origin.current, behavior: "instant" });
    }
  }

  return (
    <dialog
      className={["ik-scope ik-workspace", className].filter(Boolean).join(" ")}
      open
      ref={ref}
      id={id}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        toggle();
      }}
    >
      <div className="ik-workhead">
        <strong>{title}</strong>
        <button type="button" className="ik-btn" ref={trigger} onClick={toggle}>
          <ToolMark name={full ? "collapse" : "expand"} />
          {full ? collapseLabel : expandLabel}
        </button>
      </div>
      <div className="ik-workbody">{children}</div>
    </dialog>
  );
}
