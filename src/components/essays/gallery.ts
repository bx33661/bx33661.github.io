import { readingState } from "./completion";
import { mountAtlas } from "./atlas";
import { wave } from "./wave";
import { mountDials } from "./plates";
import { readStorage, writeStorage } from "../../utils/browser-storage";
const pageSize = 9;
const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‐‑–—-]/g, "")
    .trim();

export function mountGallery(root: HTMLElement) {
  const events = new AbortController();
  const { signal } = events;
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const slider = get<HTMLInputElement>(".ie-wave input");
  const strands = root.querySelectorAll<SVGPathElement>("[data-strands] path");
  const crest = root.querySelector<SVGGElement>("[data-crest]")!;
  function reshape() {
    const { paths, x, y } = wave(slider.valueAsNumber);
    strands.forEach((path, i) => path.setAttribute("d", paths[i]));
    crest.setAttribute("transform", `translate(${x} ${y})`);
  }
  slider.addEventListener("input", reshape, { signal });
  const store = () => localStorage;
  const continueLink = get<HTMLAnchorElement>(".ie-return");
  function switcher(buttonAttr: string, panelAttr: string) {
    const buttons = root.querySelectorAll<HTMLButtonElement>("[" + buttonAttr + "]");
    const panels = root.querySelectorAll<HTMLElement>("[" + panelAttr + "]");
    function pick(button: HTMLButtonElement) {
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      panels.forEach((panel) => {
        panel.hidden = panel.getAttribute(panelAttr) !== button.getAttribute(buttonAttr);
      });
      const stage = button.closest<HTMLElement>(".ie-feature");
      if (stage && stage.getBoundingClientRect().top < 0)
        stage.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth",
        });
    }
    buttons.forEach((b) => b.addEventListener("click", () => pick(b), { signal }));
  }
  switcher("data-show", "data-stage");
  const progress = readingState();
  const grid = get(".ie-grid");
  mountDials(root, signal);
  const entries = Array.from(grid.querySelectorAll("article"), (card) => ({
    card,
    topic: card.dataset.topic!,
    date: card.dataset.date!,
    text: normalize([card.dataset.keywords, card.querySelector(".ie-meta")?.textContent].join(" ")),
  }));
  function refresh() {
    continueLink.hidden = true;
    const last = readStorage(store, "bx:reading:last");
    for (const { card } of entries) {
      const link = card.querySelector<HTMLAnchorElement>(".ie-mainlink")!;
      const resume = card.querySelector<HTMLAnchorElement>(".ie-back")!;
      const chapter = progress.done(link.pathname) ? null : readStorage(store, "bx:chapter:" + link.pathname);
      resume.hidden = !chapter;
      if (!chapter) continue;
      const dest = new URL(link.href);
      dest.hash = chapter;
      resume.href = dest.href;
      if (link.pathname === last) {
        continueLink.hidden = false;
        continueLink.href = dest.href;
        continueLink.querySelector("b")!.textContent = card.querySelector("h3 span")!.textContent;
      }
    }
  }
  if (root.querySelector("[data-atlas]")) mountAtlas(root, signal, progress, refresh);
  else switcher("data-route", "data-track");
  refresh();
  window.addEventListener("pageshow", refresh, { signal });
  window.addEventListener("storage", refresh, { signal });
  const tabs = root.querySelectorAll<HTMLButtonElement>("[data-filter]");
  const select = root.querySelector<HTMLSelectElement>(".ie-tabs select");
  const search = get<HTMLInputElement>(".ie-query input");
  const sort = get<HTMLSelectElement>(".ie-sort");
  const toggle = get(".ie-view");
  const pager = get(".ie-pages");
  const topics = new Set(entries.map((e) => e.topic));
  let page = 1,
    topic = "",
    list = false;
  function render(write = true) {
    const words = normalize(search.value).split(/\s+/);
    const matches = entries.filter((e) => (!topic || e.topic === topic) && words.every((w) => e.text.includes(w)));
    if (sort.value !== "curated") {
      const direction = sort.value === "new" ? -1 : 1;
      matches.sort((a, b) => direction * a.date.localeCompare(b.date));
    }
    const pages = Math.ceil(matches.length / pageSize);
    page = Math.max(1, Math.min(page, pages));
    const start = (page - 1) * pageSize;
    // Keep the server-rendered links available without JS; mount only the current page once enhanced.
    const shown = matches.slice(start, start + pageSize);

    grid.replaceChildren(...shown.map((e) => e.card));
    grid.classList.toggle("ie-list", list);
    get(".ie-tools").classList.toggle("ie-expanded", list || sort.value !== "curated" || !!search.value);
    toggle.setAttribute("aria-pressed", String(list));
    const en = root.closest('[data-en="true"]');
    toggle.title = list ? (en ? "Grid view" : "切换为网格") : en ? "List view" : "切换为列表";
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === topic)));
    if (select) select.value = topic;
    get("[data-count]").textContent = en ? `${matches.length} essays` : `共 ${matches.length} 篇作品`;
    get(".ie-empty").hidden = !!matches.length;
    pager.hidden = pages <= 1;
    get(".ie-pages span").textContent = page + " / " + pages;
    get<HTMLButtonElement>("[data-step='-1']").disabled = page <= 1;
    get<HTMLButtonElement>("[data-step='1']").disabled = page >= pages;
    if (!write) return;
    const url = new URL(location.href);
    for (const [key, val] of Object.entries({
      q: search.value,
      topic,
      sort: sort.value === "curated" ? "" : sort.value,
      page: page > 1 ? String(page) : "",
      view: list ? "list" : "",
    })) {
      if (val) url.searchParams.set(key, val);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state, "", url);
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    topic = params.get("topic") || "";
    if (!topics.has(topic)) topic = "";
    search.value = params.get("q") || "";
    sort.value = params.get("sort") || "curated";
    if (!sort.value) sort.value = "curated";
    list = (params.get("view") ?? readStorage(store, "bx:gallery:view")) === "list";
    page = parseInt(params.get("page") || "1", 10) || 1;
    render(false);
  }
  function filter(next = topic) {
    topic = next;
    page = 1;
    render();
  }
  tabs.forEach((b) => b.addEventListener("click", () => filter(b.dataset.filter), { signal }));
  select?.addEventListener("change", () => filter(select.value), { signal });
  search.addEventListener("input", () => filter(), { signal });
  sort.addEventListener("change", () => filter(), { signal });
  toggle.addEventListener(
    "click",
    () => {
      list = !list;
      writeStorage(store, "bx:gallery:view", list ? "list" : "grid");
      render();
    },
    { signal },
  );
  get(".ie-empty button").addEventListener(
    "click",
    () => {
      search.value = "";
      filter("");
      search.focus();
    },
    { signal },
  );
  root.querySelectorAll<HTMLElement>("[data-step]").forEach((button) =>
    button.addEventListener(
      "click",
      () => {
        page += Number(button.dataset.step);
        render();
        get("#collection").scrollIntoView({ block: "start" });
        grid.querySelector("a")?.focus({ preventScroll: true });
      },
      { signal },
    ),
  );
  window.addEventListener("popstate", restore, { signal });
  restore();
  return () => {
    events.abort();
  };
}
