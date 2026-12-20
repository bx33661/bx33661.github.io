import { readingState } from "./completion";
import { readStorage } from "../../utils/browser-storage";

export function mountAtlas(
  root: HTMLElement,
  signal: AbortSignal,
  progress: ReturnType<typeof readingState>,
  updateGallery: () => void,
) {
  const atlas = root.querySelector<HTMLElement>("[data-atlas]");
  if (!atlas) return;
  const many = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(root.querySelectorAll<T>(s));
  const nodes = many<HTMLButtonElement>("[data-station-key]");
  if (!nodes.length) return;
  const tabs = many<HTMLButtonElement>("[data-route]");
  const stage = atlas.querySelector<HTMLElement>(".ax-window")!;
  const sheet = atlas.querySelector<HTMLElement>(".ax-sheet")!;
  const minus = atlas.querySelector<HTMLButtonElement>('[data-zoom="-1"]')!;
  const plus = atlas.querySelector<HTMLButtonElement>('[data-zoom="1"]')!;
  const reset = atlas.querySelector<HTMLButtonElement>('[data-zoom="0"]')!;
  const edges = [...atlas.querySelectorAll<SVGPathElement>("[data-from]")];
  const store = () => localStorage;

  const entries = nodes.map((node) => {
    const key = node.dataset.stationKey!;
    const info = atlas.querySelector<HTMLElement>('[data-info="' + key + '"]')!;
    const link = info.querySelector<HTMLAnchorElement>("[data-read]")!;
    const done = info.querySelector<HTMLButtonElement>(".ax-done")!;
    return { node, key, info, link, done };
  });
  // Reuse only the hovered plate. Never copy IDs or other interactive elements into the diagram.
  const preview = atlas.querySelector<HTMLElement>(".ax-preview")!;
  let timer = 0;
  function hidePreview() {
    clearTimeout(timer);
    preview.hidden = true;
    preview.replaceChildren();
  }
  const fine = matchMedia("(hover:hover) and (pointer:fine)");
  for (const { node, key } of entries) {
    const source = root.querySelector<SVGSVGElement>('.ie-grid [data-art="' + key + '"] .ie-art');
    if (!source) continue;
    node.addEventListener(
      "pointerenter",
      () => {
        hidePreview();
        if (!fine.matches) return;
        timer = window.setTimeout(() => {
          if (!node.matches(":hover") || node.getAttribute("aria-pressed") === "true") return;
          const svg = source.cloneNode(true) as SVGSVGElement;
          svg.querySelectorAll("[id]").forEach((el) => {
            const id = el.id;
            el.id = "preview-" + id;
            svg
              .querySelectorAll('[fill="url(#' + id + ')"]')
              .forEach((shape) => shape.setAttribute("fill", "url(#" + el.id + ")"));
          });
          const box = node.getBoundingClientRect(),
            frame = stage.getBoundingClientRect();
          const x = box.left + box.width / 2 - frame.left,
            y = box.top + box.height / 2 - frame.top;
          preview.replaceChildren(svg);
          preview.hidden = false;
          preview.style.left =
            stage.scrollLeft +
            Math.max(5, Math.min(x - preview.offsetWidth / 2, frame.width - preview.offsetWidth - 5)) +
            "px";
          preview.style.top =
            stage.scrollTop +
            y +
            (y < frame.height * 0.45
              ? box.height / 2 + (node.dataset.line === "1" ? 16 : 44)
              : -box.height / 2 - (node.dataset.line === "1" ? 44 : 16) - preview.offsetHeight) +
            "px";
        }, 320);
      },
      { signal },
    );
    node.addEventListener("pointerleave", hidePreview, { signal });
  }
  stage.addEventListener("scroll", hidePreview, { signal });
  signal.addEventListener("abort", hidePreview, { once: true });
  let active = entries[0],
    zoom = 1;
  const refresh = () => {
    let completed = 0;
    for (const { node, link, done } of entries) {
      const finished = progress.done(link.pathname);
      const chapter = readStorage(store, "bx:chapter:" + link.pathname);
      if (finished) completed++;
      node.dataset.progress = finished ? "done" : chapter ? "reading" : "new";
      node.setAttribute(
        "aria-label",
        node.textContent!.trim() + "，" + (finished ? "已读完" : chapter ? "阅读中" : "未开始"),
      );
      done.setAttribute("aria-pressed", String(finished));
      done.textContent = finished ? "✓ 已读完" : "标为读完";
      link.hash = finished ? "" : (chapter ?? "");
      link.textContent = finished ? "重新阅读 ↗" : chapter ? "继续阅读 ↗" : "开始阅读 ↗";
    }
    atlas.querySelector("[data-tally]")!.textContent = completed + " / " + entries.length + " 已读完";
  };
  for (const { link, done } of entries) {
    done.addEventListener(
      "click",
      () => {
        if (!progress.toggle(link.pathname)) atlas.querySelector<HTMLElement>(".ax-warning")!.hidden = false;
        updateGallery();
        refresh();
      },
      { signal },
    );
  }
  window.addEventListener("pageshow", refresh, { signal });
  window.addEventListener("storage", refresh, { signal });
  function center() {
    stage.scrollLeft = active.node.offsetLeft - stage.clientWidth / 2;
    stage.scrollTop = active.node.offsetTop - stage.clientHeight / 2;
  }
  function select(entry: typeof active, write = true) {
    hidePreview();
    active = entry;
    const line = entry.node.dataset.line;
    for (const e of entries) {
      e.node.setAttribute("aria-pressed", String(entry === e));
      e.info.hidden = false;
      e.info.toggleAttribute("inert", entry !== e);
    }
    for (const edge of edges) {
      const adjacent = edge.dataset.from === entry.key || edge.dataset.to === entry.key;
      edge.classList.toggle("is-linked", adjacent);
      edge.classList.toggle("is-route", edge.dataset.line === line && !edge.classList.contains("ax-cross"));
    }
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.route === line)));
    many("[data-track]").forEach((t) => (t.hidden = t.dataset.track !== line));
    if (zoom > 1) center();
    if (write) {
      const url = new URL(location.href);
      url.searchParams.set("station", entry.key);
      url.hash = "atlas";
      history.replaceState(history.state, "", url);
    }
  }
  function restore() {
    const key = new URL(location.href).searchParams.get("station");
    const last = readStorage(store, "bx:reading:last");
    select(entries.find((e) => e.key === key) ?? entries.find((e) => e.link.pathname === last) ?? entries[0], false);
  }
  tabs.forEach((tab) =>
    tab.addEventListener(
      "click",
      () => {
        const stops = entries.filter((e) => e.node.dataset.line === tab.dataset.route);
        const target = stops.find((e) => e.node.dataset.progress !== "done") ?? stops[0];
        if (target) select(target);
      },
      { signal },
    ),
  );
  entries.forEach((entry) => entry.node.addEventListener("click", () => select(entry), { signal }));
  many("[data-select]").forEach((b) =>
    b.addEventListener(
      "click",
      () => {
        const target = entries.find((e) => e.key === b.dataset.select);
        if (target) {
          select(target);
          target.node.focus({ preventScroll: true });
          if (target.node.getBoundingClientRect().top < 72) atlas.scrollIntoView({ block: "start" });
        }
      },
      { signal },
    ),
  );
  function scale(n: number) {
    zoom = Math.max(1, Math.min(n, 2));
    const ratio = zoom * 100 + "%";
    sheet.style.width = ratio;
    sheet.style.height = ratio;
    reset.textContent = ratio;
    reset.setAttribute("aria-label", "复位地图，当前 " + ratio);
    minus.disabled = zoom === 1;
    plus.disabled = zoom === 2;
    stage.classList.toggle("is-zoomed", zoom > 1);
    center();
  }
  minus.addEventListener("click", () => scale(zoom - 0.25), { signal });
  plus.addEventListener("click", () => scale(zoom + 0.25), { signal });
  reset.addEventListener("click", () => scale(1), { signal });
  // Native scrolling handles touch and trackpads. Dragging empty paper pans a zoomed map with a mouse.
  stage.addEventListener(
    "pointerdown",
    (e) => {
      if (zoom > 1 && e.pointerType === "mouse" && e.button === 0 && !(e.target as Element).closest("button"))
        stage.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse" && stage.hasPointerCapture(e.pointerId)) {
        stage.scrollLeft -= e.movementX;
        stage.scrollTop -= e.movementY;
      }
    },
    { signal },
  );
  window.addEventListener("popstate", restore, { signal });
  atlas.hidden = false;
  atlas.closest(".ie-paths")!.classList.add("ax-ready");
  refresh();
  restore();
  scale(1);
}
