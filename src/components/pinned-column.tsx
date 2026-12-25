"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Room kept under a column that is taller than the window. */
const GAP = 24;

/**
 * The sticky `top` of a column after the page scrolled by `scrolled`. One that fits the window stays where it starts. A
 * taller one moves with the page, both ways, until its end or its start is in view, so no part of it is out of reach.
 * `start` is where the column would be without sticking.
 */
export function pinTop({ top, scrolled, start, height, viewport }: { top: number; scrolled: number; start: number; height: number; viewport: number }) {
  // The spot it starts in (header + top padding), or close to the edge in a low window.
  const highest = viewport >= 860 ? 121 : 32;
  const lowest = Math.min(highest, viewport - height - GAP);
  const moved = Math.min(highest, Math.max(lowest, top - scrolled));
  // Still at its own place in the page: let it scroll away until its end shows.
  return start >= moved ? lowest : moved;
}

/** Keeps the goal and support card in view while the page scrolls, on screens with two columns. */
export function PinnedColumn({ children, className }: { children: ReactNode; className: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    let last = window.scrollY;
    // A page that opens scrolled down starts with the column's end, the pay button, in view.
    let top = -Infinity;
    const place = () => {
      const scrolled = window.scrollY - last;
      last = window.scrollY;
      const next = pinTop({ top, scrolled, start: parent.getBoundingClientRect().top, height: el.offsetHeight, viewport: window.innerHeight });
      if (next === top) return;
      top = next;
      el.style.top = `${next}px`;
    };
    place();
    const resized = new ResizeObserver(place);
    resized.observe(el);
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      resized.disconnect();
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, []);

  // Without a `top` it doesn't stick yet, so it scrolls with the page where JavaScript is off.
  return (
    <div ref={ref} className={`lg:sticky ${className}`}>
      {children}
    </div>
  );
}
