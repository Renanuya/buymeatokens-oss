"use client";

// Shared by the page detail fields in this folder, which the guided setup and the settings page both use. Each field
// keeps its own state (so React's form reset after a failed action never wipes what was typed) and reports changes
// through `onValueChange` for callers that need the value as it changes.

import { useLayoutEffect, useRef } from "react";

/** The fixed text in front of what's typed, in the size of the field beside it: 16px on phones and touch screens (globals.css). */
export const FIELD_PREFIX = "select-none whitespace-nowrap text-sm max-md:text-base pointer-coarse:text-base";

/**
 * The field for a page's link, with the site's address in front. On phones the address goes on a line of its own,
 * above what's typed: beside it there is room for only a few letters of the link.
 */
export const LINK_FIELD = {
  group: "gap-x-2 px-3.5 max-sm:flex-wrap max-sm:py-2",
  prefix: `text-muted max-sm:basis-full max-sm:wrap-anywhere max-sm:whitespace-normal ${FIELD_PREFIX}`,
  // Links are saved in small letters, so the field shows what's typed that way.
  input:
    "-ml-2 w-full min-w-0 self-stretch bg-transparent text-sm font-semibold lowercase text-ink outline-none placeholder:font-normal placeholder:text-placeholder max-md:text-base pointer-coarse:text-base max-sm:ml-0 max-sm:w-0 max-sm:flex-1",
};

/** The slot at the start of a field that holds its icon, from edge to edge. It turns lilac once the field is filled in. */
export const fieldSlot = (filled: boolean) =>
  `grid w-11 shrink-0 place-items-center self-stretch border-r border-line transition ${filled ? "bg-lilac-soft text-ink" : "bg-paper text-muted"}`;

export function Counter({ id, length, max }: { id?: string; length: number; max: number }) {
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
