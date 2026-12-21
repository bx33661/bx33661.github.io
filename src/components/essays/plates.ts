import { formatDialReadout, getDial, getEssayManifest } from "@/interactive/catalog/registry";

export function mountDials(root: HTMLElement, signal: AbortSignal) {
  const fine = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".ie-grid article"));

  for (const card of cards) {
    const dial = card.querySelector<HTMLInputElement>(".ie-dial input");
    if (!dial) continue;
    const kind = card.dataset.art ?? "";
    const spec = getDial(kind);
    const manifest = getEssayManifest(kind);
    if (!spec || !manifest?.loadDriver) continue;

    dial.closest("label")!.hidden = false;
    const label = card.querySelector<HTMLElement>(".ie-dial output")!;
    const cover = card.querySelector<HTMLElement>(".ie-cover")!;
    const note = card.querySelector<HTMLElement>(".ie-note")!;

    let draw: ((value: number) => string | void) | undefined;
    let loading: Promise<void> | undefined;
    let pendingValue: number | undefined;
    let frame = 0;

    function progress(v: number) {
      const span = spec!.max - spec!.min || 1;
      card.style.setProperty("--fill", ((v - spec!.min) / span) * 100 + "%");
    }

    function applyReadout(value: number, extra: string) {
      const text = formatDialReadout(kind, value);
      progress(value);
      dial!.value = String(value);
      label.textContent = text;
      note.hidden = !extra;
      note.textContent = extra;
      dial!.setAttribute("aria-valuetext", extra ? text + " · " + extra : text);
    }

    function ensureDriver(value: number) {
      pendingValue = value;
      if (loading) return;
      loading = manifest!
        .loadDriver!()
        .then((factory) => {
          if (signal.aborted || !card.isConnected) return;
          draw = factory(card);
          if (pendingValue !== undefined) {
            const latest = pendingValue;
            pendingValue = undefined;
            const extra = draw(latest) ?? "";
            applyReadout(latest, extra);
          }
        })
        .catch(() => {
          loading = undefined;
        });
    }

    function render(value: number) {
      if (!dial) return;
      if (draw) {
        const extra = draw(value) ?? "";
        applyReadout(value, extra);
      } else {
        applyReadout(value, "");
        ensureDriver(value);
      }
    }

    function cancel() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    let saved = +dial.value;
    progress(saved);
    dial.setAttribute("aria-valuetext", formatDialReadout(kind, saved));
    if (saved !== spec.start || kind === "neural") render(saved);

    dial.addEventListener(
      "input",
      () => {
        cancel();
        saved = +dial.value;
        render(saved);
      },
      { signal },
    );

    cover.addEventListener(
      "pointermove",
      (e) => {
        if (!fine.matches || e.pointerType !== "mouse" || card.closest(".ie-list") || document.activeElement === dial)
          return;
        cancel();
        frame = requestAnimationFrame(() => {
          if (!cover.isConnected) return;
          const r = cover.getBoundingClientRect();
          if (!r.width) return;
          const fraction = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          const ticks = Math.round((fraction * (spec.max - spec.min)) / spec.step);
          render(Math.min(spec.max, Number((spec.min + ticks * spec.step).toFixed(10))));
        });
      },
      { signal },
    );

    cover.addEventListener(
      "pointerleave",
      () => {
        cancel();
        if (+dial.value !== saved) render(saved);
      },
      { signal },
    );

    signal.addEventListener("abort", cancel, { once: true });
  }
}
