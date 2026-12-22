import { useEffect, useRef, useState } from "react";

// Follow native scrolling in either direction. Manual selection lasts until
// another step crosses the reading line, not just until the next scroll pixel.
export function useReadingStep(onStepChange?: (step: number) => void, stepCount?: number) {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const callback = useRef(onStepChange);
  const rememberLine = useRef<(() => void) | null>(null);
  useEffect(() => {
    callback.current = onStepChange;
  }, [onStepChange]);

  function commit(index: number) {
    setStep(index);
    callback.current?.(index);
  }

  function select(index: number) {
    // Focus can scroll a button into view before the scroll event or its frame runs.
    // Start tracking from the line as it is now, so that frame cannot undo the click.
    rememberLine.current?.();
    commit(index);
  }

  useEffect(() => {
    const region = root.current;
    if (!region) return;
    const chart = region.querySelector<HTMLElement>("[data-reading-chart]");
    const steps = Array.from(region.querySelectorAll<HTMLElement>("[data-reading-step]"));
    if (!chart || steps.length === 0) return;

    let frame = 0;
    let last = -1;

    const readLine = () => {
      const rect = chart.getBoundingClientRect();
      // Stacked layouts read immediately below the pinned figure.
      // In a two-column story the text can sit on either side of the chart.
      const copy = steps[0].getBoundingClientRect();
      const stacked = copy.left < rect.right - 1 && copy.right > rect.left + 1;
      const line = stacked
        ? Math.max(
            window.innerHeight * 0.47,
            Math.min(window.innerHeight * 0.8, rect.bottom + window.innerHeight * 0.17),
          )
        : window.innerHeight * 0.52;

      let current = 0;
      for (const [i, item] of steps.entries()) {
        if (item.getBoundingClientRect().top <= line) current = i;
      }
      return current;
    };

    rememberLine.current = () => {
      last = readLine();
    };

    function measure() {
      frame = 0;
      const current = readLine();
      if (current !== last) {
        last = current;
        commit(current);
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
      } else {
        window.removeEventListener("scroll", schedule);
      }
    });
    observer.observe(region);

    const resize = new ResizeObserver(schedule);
    resize.observe(region);
    resize.observe(chart);
    window.addEventListener("resize", schedule, { signal: events.signal });

    return () => {
      rememberLine.current = null;
      events.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
    };
  }, [stepCount]);

  return { root, step, select };
}
