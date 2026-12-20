import { useSyncExternalStore } from "react";

export interface InteractiveStore<T> {
  get(): T;
  set(next: T): void;
  update(updater: (prev: T) => T): void;
  reset(): void;
  subscribe(listener: () => void): () => void;
}

export function createInteractiveStore<T>(initial: T): InteractiveStore<T> {
  let state = initial;
  const listeners = new Set<() => void>();

  function emit() {
    for (const listener of listeners) listener();
  }

  function set(next: T) {
    if (Object.is(state, next)) return;
    state = next;
    emit();
  }

  return {
    get: () => state,
    set,
    update: (updater) => set(updater(state)),
    reset: () => set(initial),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useStore<T>(store: InteractiveStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function useStoreSelector<T, S>(store: InteractiveStore<T>, selector: (state: T) => S): S {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.get()),
    () => selector(store.get()),
  );
}
