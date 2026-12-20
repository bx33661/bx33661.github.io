import { useCallback, useEffect, useRef, useState } from "react";

export type UrlStateValue = number | string | boolean;
export type UrlStateRecord = Record<string, UrlStateValue>;

function serializeValue(val: UrlStateValue): string {
  if (typeof val === "boolean") return val ? "1" : "0";
  if (typeof val === "number") {
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
  }
  return val;
}

export function encodeUrlParams<T extends UrlStateRecord>(
  prefix: string,
  values: T,
  defaults?: Partial<T>,
): string {
  const params = new URLSearchParams();
  const keyPrefix = prefix ? `${prefix}.` : "";
  for (const [key, val] of Object.entries(values)) {
    if (defaults && Object.prototype.hasOwnProperty.call(defaults, key) && defaults[key] === val) {
      continue;
    }
    params.set(`${keyPrefix}${key}`, serializeValue(val));
  }
  return params.toString();
}

export function decodeUrlParams<T extends UrlStateRecord>(
  searchOrHash: string,
  prefix: string,
  defaults: T,
): T {
  const trimmed = searchOrHash.trim();
  if (!trimmed) return { ...defaults };

  const rawQuery = trimmed.startsWith("?") || trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  const queryPart = rawQuery.includes("?") ? rawQuery.slice(rawQuery.indexOf("?") + 1) : rawQuery;
  const params = new URLSearchParams(queryPart);
  const keyPrefix = prefix ? `${prefix}.` : "";
  const next: Record<string, UrlStateValue> = { ...defaults };

  for (const [key, defVal] of Object.entries(defaults)) {
    const raw = params.get(`${keyPrefix}${key}`);
    if (raw === null) continue;

    if (typeof defVal === "number") {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) next[key] = parsed;
    } else if (typeof defVal === "boolean") {
      if (raw === "1" || raw === "true") next[key] = true;
      else if (raw === "0" || raw === "false") next[key] = false;
    } else {
      next[key] = raw;
    }
  }

  return next as T;
}

export interface UseUrlStateResult<T extends UrlStateRecord> {
  state: T;
  setState: (next: T | ((prev: T) => T)) => void;
  patch: (partial: Partial<T>) => void;
  reset: () => void;
  buildShareUrl: () => string;
  copyShareUrl: () => Promise<boolean>;
  copied: boolean;
}

export function useUrlState<T extends UrlStateRecord>(
  prefix: string,
  defaults: T,
): UseUrlStateResult<T> {
  const defaultsRef = useRef(defaults);
  const [state, setState] = useState<T>(() => ({ ...defaults }));
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const fromSearch = decodeUrlParams(window.location.search, prefix, defaultsRef.current);
    const fromHash = decodeUrlParams(window.location.hash, prefix, fromSearch);
    setState(fromHash);
  }, [prefix]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const patch = useCallback((partial: Partial<T>) => {
    setState((prev) => ({ ...prev, ...partial }));
  }, []);

  const reset = useCallback(() => {
    setState({ ...defaultsRef.current });
  }, []);

  const buildShareUrl = useCallback(() => {
    const encoded = encodeUrlParams(prefix, state, defaultsRef.current);
    if (typeof window === "undefined") return encoded ? `?${encoded}` : "";
    const url = new URL(window.location.href);
    const keyPrefix = prefix ? `${prefix}.` : "";
    for (const key of Object.keys(defaultsRef.current)) {
      url.searchParams.delete(`${keyPrefix}${key}`);
    }
    const nextParams = new URLSearchParams(encoded);
    nextParams.forEach((v, k) => url.searchParams.set(k, v));
    return url.toString();
  }, [prefix, state]);

  const copyShareUrl = useCallback(async () => {
    const shareUrl = buildShareUrl();
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
      return true;
    } catch {
      return false;
    }
  }, [buildShareUrl]);

  return { state, setState, patch, reset, buildShareUrl, copyShareUrl, copied };
}
