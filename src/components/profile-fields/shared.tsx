"use client";

// Shared by the page detail fields in this folder, which the guided setup and the settings page both use. Each field
// keeps its own state (so React's form reset after a failed action never wipes what was typed) and reports changes
// through `onValueChange` for callers that need the value as it changes.

import { useLayoutEffect, useRef } from "react";

export function Counter({ id, length, max }: { id: string; length: number; max: number }) {
  const look = length > max ? "font-semibold text-danger-text" : length === max ? "font-semibold text-accent-text" : "";
  return (
    <p id={id} className={`shrink-0 tabular-nums ${look}`}>
      {length.toLocaleString("en-US")} / {max.toLocaleString("en-US")}
    </p>
  );
}

/** A textarea as tall as its text, so it reads like the page's own paragraph while it's typed in. */
export function useGrowingTextarea(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    // Hidden while its part is closed, it has no height; it fits again as soon as it shows.
    let last = el.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth !== last) {
        last = el.offsetWidth;
        fit();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);
  return ref;
}
