import { useEffect, useRef, type RefObject } from "react";

export interface AnimationLoopOptions {
  playing: boolean;
  rootRef?: RefObject<Element | null>;
  maxDt?: number;
}

export function useAnimationLoop(callback: (dtSeconds: number) => void, options: AnimationLoopOptions): void {
  const { playing, rootRef, maxDt = 0.05 } = options;
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!playing) return;

    let rafId = 0;
    let lastTime = 0;
    let visible = true;
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      if (!visible || document.hidden) {
        rafId = 0;
        lastTime = 0;
        return;
      }
      if (lastTime === 0) {
        lastTime = now;
      } else {
        const dt = Math.min(maxDt, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;
        if (dt > 0) callbackRef.current(dt);
      }
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!disposed && !rafId && visible && !document.hidden) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    };

    let observer: IntersectionObserver | undefined;
    const node = rootRef?.current;
    if (node && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      });
      observer.observe(node);
    }

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      disposed = true;
      stop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playing, rootRef, maxDt]);
}
