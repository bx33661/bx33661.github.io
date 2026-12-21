/** Models stay in the essay. Only a short, flat, deterministic set of inputs travels. */
export type ParametersMap = Record<string, number | string | boolean>;
export interface ExperimentSpec<T extends ParametersMap> {
  /** Stable, globally unique name. Change revision when an input or model changes. */
  id: string;
  revision: number;
  defaults: T;
  normalize: (value: T) => T;
  anchor?: string;
  persist?: boolean;
}

export interface Notebook<T extends ParametersMap> {
  frames: readonly T[];
  cursor: number;
  reference: T | null;
}

export const HISTORY_LIMIT = 40;

export function initialNotebook<T extends ParametersMap>(defaults: T): Notebook<T> {
  return { frames: [{ ...defaults }], cursor: 0, reference: null };
}

export function recordFrame<T extends ParametersMap>(book: Notebook<T>, next: T, merge = false): Notebook<T> {
  const current = book.frames[book.cursor];
  if (Object.keys(next).every((k) => current[k] === next[k])) return book;
  const end = book.cursor + (merge && book.cursor > 0 ? 0 : 1);
  const frames = [...book.frames.slice(0, end), { ...next }].slice(-HISTORY_LIMIT);
  return { ...book, frames, cursor: frames.length - 1 };
}

export function experimentKey<T extends ParametersMap>({ id, revision }: ExperimentSpec<T>): string {
  return "ik:2:" + id + ":" + revision;
}

function clean<T extends ParametersMap>(input: unknown, spec: ExperimentSpec<T>): T | null {
  if (!input || typeof input !== "object") return null;
  const copy: ParametersMap = {};
  for (const [key, def] of Object.entries(spec.defaults)) {
    if (!Object.hasOwn(input, key)) return null;
    const val = (input as ParametersMap)[key];
    if (
      typeof val !== typeof def ||
      (typeof val === "number" && !Number.isFinite(val)) ||
      (typeof val === "string" && val.length > 256)
    )
      return null;
    copy[key] = val;
  }
  try {
    return spec.normalize(copy as T);
  } catch {
    return null;
  }
}

export function readNotebook<T extends ParametersMap>(raw: string | null, spec: ExperimentSpec<T>): Notebook<T> | null {
  if (!raw || raw.length > 131072) return null;
  try {
    const { frames, cursor, reference } = JSON.parse(raw);
    if (
      !Array.isArray(frames) ||
      frames.length > HISTORY_LIMIT ||
      !Number.isInteger(cursor) ||
      cursor < 0 ||
      cursor >= frames.length
    )
      return null;
    const checked = frames.map((frame) => clean(frame, spec));
    if (checked.some((frame) => !frame)) return null;
    return { frames: checked as T[], cursor, reference: clean(reference, spec) };
  } catch {
    return null;
  }
}

// Use a dedicated query. Do not copy unrelated page parameters, private history,
// or an old fragment. Include defaults too, so opening a link is unambiguous.
export function experimentUrl<T extends ParametersMap>(href: string, spec: ExperimentSpec<T>, book: Notebook<T>) {
  const url = new URL(href);
  url.search = "";
  url.hash = spec.anchor ?? spec.id;
  url.searchParams.set("ik", experimentKey(spec));
  for (const key of Object.keys(spec.defaults)) {
    url.searchParams.set("b." + key, String(book.frames[book.cursor][key]));
    if (book.reference) url.searchParams.set("a." + key, String(book.reference[key]));
  }
  return url.href;
}

export function readExperimentUrl<T extends ParametersMap>(
  search: string,
  spec: ExperimentSpec<T>,
): Notebook<T> | null {
  const params = new URLSearchParams(search);
  if (params.get("ik") !== experimentKey(spec)) return null;
  function read(prefix: string) {
    const record: ParametersMap = {};
    for (const [key, def] of Object.entries(spec.defaults)) {
      const raw = params.get(prefix + key);
      if (raw === null) return null;
      if (typeof def === "number") {
        if (!raw.trim()) return null;
        record[key] = Number(raw);
      } else if (typeof def === "boolean") {
        if (raw !== "true" && raw !== "false") return null;
        record[key] = raw === "true";
      } else record[key] = raw;
    }
    return clean(record, spec);
  }
  const current = read("b.");
  return current ? { ...initialNotebook(current), reference: read("a.") } : null;
}

/** Repeatable samples for teaching demos, independent of Math.random and render order. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
