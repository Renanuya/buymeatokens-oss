"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { SolidGlyph } from "./glyph";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { IconButton } from "./ui/icon-button";

/** Native modal focus containment, with acceptance unlocked only after reaching the document's end. */
export function LegalReviewDialog({ title, children, onAccept, onClose }: {
  title: string;
  children: ReactNode;
  onAccept: () => void;
  onClose: () => void;
}) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [reachedEnd, setReachedEnd] = useState(false);

  function checkEnd() {
    const el = viewport.current;
    if (el && el.clientHeight > 0 && el.scrollHeight - el.scrollTop - el.clientHeight <= 2) setReachedEnd(true);
  }

  function handleReview(event: MouseEvent<HTMLButtonElement>) {
    // A double click must not both scroll and agree, even when scrolling is instant.
    if (event.detail > 1) return;
    if (reachedEnd) return onAccept();
    const el = viewport.current;
    if (el) el.scrollTo({
      top: el.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  useEffect(() => {
    const scroller = viewport.current!;
    scroller.scrollTop = 0;
    scroller.focus();
    checkEnd();
    // Also allow short documents and recheck when fonts, content or the viewport change size.
    const observer = new ResizeObserver(checkEnd);
    observer.observe(scroller);
    observer.observe(content.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <Dialog
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-hint`}
      onClose={onClose}
      className="max-w-[680px] big-text:w-[calc(100%-1rem)]"
    >
      {/* At high zoom the controls can be taller than the dialog. Keep them reachable. */}
      <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain *:px-5 sm:*:px-7 big-text:*:px-2 big-text:*:py-2 wide-short:*:py-2">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line py-4 big-text:gap-1">
          <h2 id={`${id}-title`} className="min-w-0 font-display text-xl font-semibold big-text:text-base">{title}</h2>
          <IconButton label={`Close ${title}`} size="lg" shape="round" onClick={onClose}>
            <SolidGlyph name="x" />
          </IconButton>
        </div>
        <div ref={viewport} tabIndex={0} role="region" aria-label={title} onScroll={checkEnd} className="min-h-[min(4rem,35dvh)] max-h-[55dvh] overflow-y-auto py-5 outline-offset-[-3px]">
          <div ref={content}>{children}</div>
        </div>
        <div className="grid shrink-0 items-center gap-3 border-t border-line py-4 wide-short:grid-cols-2 big-text:gap-1">
          <p id={`${id}-hint`} aria-live="polite" className="grid text-center text-sm text-muted wide-short:text-left">
            <span aria-hidden={reachedEnd} className="col-start-1 row-start-1 aria-hidden:invisible">Press to scroll to the end.</span>
            <span aria-hidden={!reachedEnd} className="col-start-1 row-start-1 aria-hidden:invisible">You can now accept.</span>
          </p>
          <div className={`motion-safe:transition-opacity ${reachedEnd ? "" : "opacity-75"}`}>
            <Button
              type="button"
              look="primary"
              className="w-full"
              aria-describedby={`${id}-hint`}
              onKeyDown={(event) => {
                if (event.key === "Enter" && event.repeat) event.preventDefault();
              }}
              onClick={handleReview}
            >
              I have read and agree
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
