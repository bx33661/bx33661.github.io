import { readStorage, writeStorage } from "../../utils/browser-storage";

// A chapter is a bookmark, never evidence that a reader finished a lesson.
export function readingState() {
  const transient = new Map<string, boolean>();
  const store = () => localStorage;
  return {
    done(path: string) {
      return transient.get(path) ?? readStorage(store, "bx:finished:" + path) === "1";
    },
    toggle(path: string) {
      const next = !this.done(path);
      const saved = writeStorage(store, "bx:finished:" + path, next ? "1" : "0");
      if (saved) transient.delete(path);
      else transient.set(path, next);
      return saved;
    },
  };
}
