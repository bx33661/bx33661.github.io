import { useCallback, useEffect, useRef, useState } from "react";
import {
  experimentKey,
  experimentUrl,
  initialNotebook,
  readExperimentUrl,
  readNotebook,
  recordFrame,
  type ExperimentSpec,
  type Notebook,
  type ParametersMap,
} from "../state/notebook.js";

export interface ExperimentSession<T extends ParametersMap> extends Notebook<T> {
  id: string;
  revision: number;
  current: T;
  storage: "pending" | "local" | "memory" | "off";
  source: "new" | "shared" | "restored";
  playing: boolean;
  patch: (partial: Partial<T>, gesture?: string) => void;
  seek: (index: number) => void;
  pin: (value: T | null) => void;
  toggleReplay: () => void;
  reset: () => void;
  shareUrl: () => string;
}

/**
 * One mounted instance represents one experiment. Pass a stable spec and remount
 * with key={spec.id} when navigating between different models.
 */
export function useExperiment<T extends ParametersMap>(spec: ExperimentSpec<T>): ExperimentSession<T> {
  const [config] = useState(spec);
  const [book, setBook] = useState(() => initialNotebook(config.defaults));
  const [storage, setStorage] = useState<ExperimentSession<T>["storage"]>("pending");
  const [source, setSource] = useState<ExperimentSession<T>["source"]>("new");
  const [playing, setPlaying] = useState(false);
  const gestureRef = useRef({ name: "", time: 0 });
  const edited = useRef(false);
  const latest = useRef(book);
  const shared = useRef(false);
  const hasPendingWrite = useRef(false);
  const key = experimentKey(config);

  useEffect(() => {
    const link = readExperimentUrl(window.location.search, config);
    let saved: Notebook<T> | null = null;
    if (config.persist === false) setStorage("off");
    else {
      try {
        saved = readNotebook(window.localStorage.getItem(key), config);
        setStorage("local");
      } catch {
        setStorage("memory");
      }
    }
    shared.current = !!link;
    if (link || saved) {
      setBook(link ?? saved ?? initialNotebook(config.defaults));
      setSource(link ? "shared" : "restored");
    }
  }, [config, key]);

  // Debounce disk writes, but never drop the final point on pagehide or
  // island removal. Merely reading a shared link cannot overwrite local work.
  const flush = useCallback(() => {
    if (!hasPendingWrite.current) return;
    hasPendingWrite.current = false;
    const value = latest.current;
    try {
      const empty =
        value.frames.length === 1 &&
        !value.reference &&
        Object.keys(config.defaults).every((k) => value.frames[0][k] === config.defaults[k]);
      if (empty) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      setStorage("memory");
    }
  }, [config, key]);

  useEffect(() => {
    if (storage !== "local" || !edited.current) return;
    latest.current = book;
    hasPendingWrite.current = true;
    const timer = window.setTimeout(flush, 280);
    return () => window.clearTimeout(timer);
  }, [book, storage, flush]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const startEdit = useCallback(() => {
    // Once the user edits an imported snapshot, a reload should resume the
    // edited notebook instead of repeatedly re-importing the original link.
    if (shared.current) {
      shared.current = false;
      const url = new URL(window.location.href);
      if (url.searchParams.get("ik") === key) {
        url.searchParams.delete("ik");
        for (const field of Object.keys(config.defaults)) {
          url.searchParams.delete("a." + field);
          url.searchParams.delete("b." + field);
        }
        try {
          window.history.replaceState(window.history.state, "", url);
        } catch {
          /* Some embedded readers disallow history changes. */
        }
      }
    }
    edited.current = true;
    setPlaying(false);
    setSource("new");
    gestureRef.current.name = "";
  }, [key, config]);

  const patch = useCallback(
    (partial: Partial<T>, gesture = "") => {
      const time = Date.now();
      const prior = gestureRef.current;
      const merge = !!gesture && prior.name === gesture && time - prior.time < 360;
      startEdit();
      gestureRef.current = { name: gesture, time };
      setBook((prev) => recordFrame(prev, config.normalize({ ...prev.frames[prev.cursor], ...partial }), merge));
    },
    [config, startEdit],
  );

  const seek = useCallback(
    (index: number) => {
      startEdit();
      setBook((prev) =>
        Number.isInteger(index) && index >= 0 && index < prev.frames.length ? { ...prev, cursor: index } : prev,
      );
    },
    [startEdit],
  );

  const pin = useCallback(
    (value: T | null) => {
      startEdit();
      setBook((prev) => ({ ...prev, reference: value ? config.normalize({ ...value }) : null }));
    },
    [config, startEdit],
  );

  function reset() {
    startEdit();
    setBook(initialNotebook(config.defaults));
  }

  function toggleReplay() {
    if (!playing && book.frames.length > 1) {
      gestureRef.current.name = "";
      setBook((prev) => ({ ...prev, cursor: 0 }));
      setPlaying(true);
    } else setPlaying(false);
  }

  useEffect(() => {
    if (!playing) return;
    if (book.cursor >= book.frames.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      if (document.hidden) {
        setPlaying(false);
        return;
      }
      setBook((prev) => ({ ...prev, cursor: Math.min(prev.cursor + 1, prev.frames.length - 1) }));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [playing, book]);

  return {
    ...book,
    current: book.frames[book.cursor],
    id: config.id,
    revision: config.revision,
    storage,
    source,
    playing,
    patch,
    pin,
    seek,
    reset,
    toggleReplay,
    shareUrl: () => experimentUrl(window.location.href, config, book),
  };
}
