import { useEffect, useRef, useState } from "react";

// Follow native scrolling in either direction. Manual selection lasts until
// another paragraph crosses the reading line, not just until the next pixel.
export function useReadingStep() {
  const root = useRef<HTMLElement>(null);
  const [step, select] = useState(0);
  useEffect(() => {
    const region = root.current!;
    const chart = region.querySelector<HTMLElement>("[data-reading-chart]")!;
    const steps = Array.from(region.querySelectorAll<HTMLElement>("[data-reading-step]"));
    let frame = 0,
      last = -1;
    function measure() {
      frame = 0;
      const rect = chart.getBoundingClientRect();
      // Stacked layouts read immediately below the pinned figure.
      const stacked = steps[0].getBoundingClientRect().left < rect.right - 1;
      const line = stacked
        ? Math.max(innerHeight * 0.47, Math.min(innerHeight * 0.8, rect.bottom + innerHeight * 0.17))
        : innerHeight * 0.52;
      let current = 0;
      for (const [i, step] of steps.entries()) {
        if (step.getBoundingClientRect().top <= line) current = i;
      }
      if (current !== last) {
        select(current);
        last = current;
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const events = new AbortController();
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        schedule();
        window.addEventListener("scroll", schedule, { passive: true, signal: events.signal });
      } else window.removeEventListener("scroll", schedule);
    });
    observer.observe(region);
    const resize = new ResizeObserver(schedule);
    resize.observe(region);
    resize.observe(chart);
    window.addEventListener("resize", schedule, { signal: events.signal });
    return () => {
      events.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
    };
  }, []);
  return { root, step, select };
}
