import { useEffect, useRef, useState } from "react";
import { stepSpring, type SpringConfig } from "../math/spring.js";
import { useReducedMotion } from "./useReducedMotion.js";

/**
 * Physics-driven spring interpolation hook for smooth preset/value transitions.
 * Stops its rAF loop automatically when settled and snaps immediately when
 * the user prefers reduced motion.
 */
export function useSpring(target: number, config: SpringConfig = {}): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);
  const velRef = useRef(0);
  const stiffness = config.stiffness ?? 190;
  const damping = config.damping ?? 24;
  const precision = config.precision ?? 0.001;

  useEffect(() => {
    if (reduced) {
      valueRef.current = target;
      velRef.current = 0;
      setValue(target);
      return;
    }

    if (Math.abs(target - valueRef.current) < precision && Math.abs(velRef.current) < precision) {
      valueRef.current = target;
      velRef.current = 0;
      setValue(target);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const next = stepSpring(valueRef.current, velRef.current, target, dt, {
        stiffness,
        damping,
        precision,
      });
      valueRef.current = next.value;
      velRef.current = next.velocity;
      setValue(next.value);

      if (!next.settled) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, reduced, stiffness, damping, precision]);

  return reduced ? target : value;
}
