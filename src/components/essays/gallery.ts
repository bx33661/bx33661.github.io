const pageSize = 9;
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().trim();

export function mountGallery(root: HTMLElement) {
  const events = new AbortController();
  const { signal } = events;
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const grid = get(".ie-grid");
  const entries = Array.from(grid.querySelectorAll("article"), (card) => ({
    card,
    topic: card.dataset.topic!,
    date: card.dataset.date!,
    text: normalize([card.dataset.keywords, card.querySelector(".ie-meta")?.textContent].join(" ")),
  }));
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
  const observer = new IntersectionObserver(
    (items) => {
      for (const item of items)
        if (item.isIntersecting) {
          item.target.classList.add("ie-in");
          observer.unobserve(item.target);
        }
    },
    { threshold: 0.1 },
  );
  const format = (n: number) => String(n).padStart(2, "0");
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
    observer.disconnect();
    grid.replaceChildren(...shown.map((e) => e.card));
    shown.forEach((e) => observer.observe(e.card));
    grid.classList.toggle("ie-list", list);
    get(".ie-tools").classList.toggle("ie-expanded", list || sort.value !== "curated");
    toggle.setAttribute("aria-pressed", String(list));
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === topic)));
    if (select) select.value = topic;
    get("sup").textContent = format(matches.length);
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
    list = params.get("view") === "list";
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
    observer.disconnect();
  };
}
