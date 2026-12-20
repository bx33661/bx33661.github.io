import { useEffect, useState } from "react";

function readThemeMode(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function useThemeMode(): "light" | "dark" {
  const [mode, setMode] = useState<"light" | "dark">("light");

  useEffect(() => {
    setMode(readThemeMode());
    if (typeof document === "undefined") return;

    const observer = new MutationObserver(() => {
      setMode(readThemeMode());
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const onMqChange = () => setMode(readThemeMode());
    mq?.addEventListener("change", onMqChange);

    return () => {
      observer.disconnect();
      mq?.removeEventListener("change", onMqChange);
    };
  }, []);

  return mode;
}
