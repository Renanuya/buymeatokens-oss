"use client";

import { useEffect, useRef, useState } from "react";
import { SolidGlyph } from "./glyph";

export type LegalSection = { id: string; text: string };

/** Keys that scroll the page: after one of these the reader has moved on from the section they picked. */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
/** How far under the window's top a heading may be and still count as reached. */
const REACHED = 120;

/**
 * The section being read: the last heading above the reading line. The line stays near the window's top, and moves down
 * to its bottom while the last of the page scrolls by, because the last sections are too short to get to the top.
 */
export function sectionBeingRead(headings: { id: string; top: number }[], { scrolled, scrollable, height }: { scrolled: number; scrollable: number; height: number }): string | null {
  const range = Math.min(scrollable, height);
  const end = range > 0 ? Math.min(Math.max(1 - (scrollable - scrolled) / range, 0), 1) : 0;
  const line = REACHED + (height - REACHED) * end;
  return headings.filter(({ top }) => top <= line).at(-1)?.id ?? null;
}

/** The section being read. One the reader picks stays marked until they scroll themselves. */
function useCurrentSection(sections: LegalSection[]) {
  const [current, setCurrent] = useState<string | null>(null);
  const picked = useRef<string | null>(null);

  useEffect(() => {
    let frame = 0;
    const known = (id: string) => (sections.some((section) => section.id === id) ? id : null);
    const update = () => {
      frame = 0;
      const page = document.documentElement;
      const headings = sections.map(({ id }) => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity }));
      const reading = sectionBeingRead(headings, { scrolled: window.scrollY, scrollable: page.scrollHeight - page.clientHeight, height: page.clientHeight });
      setCurrent(picked.current ?? reading);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    const followHash = () => {
      picked.current = known(window.location.hash.slice(1));
      schedule();
    };
    const release = () => {
      picked.current = null;
    };
    const releaseOnKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) release();
    };

    followHash();
    window.addEventListener("hashchange", followHash);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    window.addEventListener("pointerdown", release);
    window.addEventListener("keydown", releaseOnKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", followHash);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchmove", release);
      window.removeEventListener("pointerdown", release);
      window.removeEventListener("keydown", releaseOnKey);
    };
  }, [sections]);

  const pick = (id: string) => {
    picked.current = id;
    setCurrent(id);
  };
  return { current, pick };
}

/**
 * The sections of a legal page. Beside the text on a wide window, where it stays in view; a closed <details> above the
 * text on a narrow one. Plain links, so only the mark on the current section needs JavaScript.
 */
export function LegalContents({ sections }: { sections: LegalSection[] }) {
  const { current, pick } = useCurrentSection(sections);
  return (
    <>
      <details className="group border-y border-line lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
          On this page
          <SolidGlyph name="plus" className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
        </summary>
        <ol className="pb-3 text-sm">
          {sections.map(({ id, text }) => (
            <li key={id}>
              <a href={`#${id}`} onClick={() => pick(id)} className="block py-2 text-muted transition hover:text-ink">{text}</a>
            </li>
          ))}
        </ol>
      </details>
      <nav aria-label="On this page" className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] overflow-y-auto lg:block">
        <p className="text-sm font-semibold">On this page</p>
        <ol className="mt-3 border-l border-line text-sm leading-snug">
          {sections.map(({ id, text }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={() => pick(id)}
                aria-current={current === id ? "location" : undefined}
                className={`-ml-px block border-l-2 py-1.5 pl-4 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${current === id ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
