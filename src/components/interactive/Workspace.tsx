import { useRef, useState, type ReactNode } from "react";

// Switching the same dialog between inline and modal keeps the model and its canvas mounted.
export default function Workspace({ children, title, id }: { children: ReactNode; title: string; id: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const origin = useRef(0);
  const [full, setFull] = useState(false);
  function toggle() {
    const el = ref.current!;
    if (!full) {
      origin.current = scrollY;
      el.parentElement!.style.minHeight = el.parentElement!.getBoundingClientRect().height + "px";
      el.close();
      el.showModal();
      el.scrollTop = 0;
      setFull(true);
    } else {
      el.close();
      el.show();
      el.parentElement!.style.removeProperty("min-height");
      setFull(false);
      trigger.current?.focus({ preventScroll: true });
      window.scrollTo({ top: origin.current, behavior: "instant" });
    }
  }
  return (
    <dialog
      className="ir-workspace"
      open
      ref={ref}
      id={id}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        toggle();
      }}
    >
      <div className="ir-workhead">
        <strong>{title}</strong>
        <button ref={trigger} onClick={toggle}>
          {full ? "退出全屏　×" : "全屏实验室　⛶"}
        </button>
      </div>
      {children}
    </dialog>
  );
}
