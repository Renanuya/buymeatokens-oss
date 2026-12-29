"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Message } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { IconButton } from "@/components/ui/icon-button";
import { TextButton } from "@/components/ui/text-link";

/** Clipboard feedback lives above clipped previews and transformed cards, including on narrow screens. */
export function CopyFailure({ onRetry, onDismiss, triggerRef }: {
  onRetry: () => void;
  onDismiss: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const notice = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (event: Event) => {
      const target = event.target as Node | null;
      if (target && !notice.current?.contains(target) && !triggerRef.current?.contains(target)) onDismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (notice.current?.contains(document.activeElement)) triggerRef.current?.focus();
        onDismiss();
      }
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [onDismiss, triggerRef]);

  return createPortal(
    <div ref={notice} role="alert" aria-atomic="true"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-sm items-start gap-2 rounded-2xl border border-line bg-raised py-2.5 pl-4 pr-2 text-left shadow-menu sm:left-auto sm:right-6 sm:bottom-6 sm:mx-0 sm:w-96">
      <Message className="flex-1 py-1.5">
        Couldn&apos;t copy.{" "}
        <TextButton look="inline" type="button" onClick={() => { triggerRef.current?.focus(); onRetry(); }}>
          Try again
        </TextButton>{" "}
        or copy the text by hand.
      </Message>
      <IconButton label="Dismiss copy error" size="sm" onClick={() => { triggerRef.current?.focus(); onDismiss(); }}>
        <SolidGlyph name="x" className="size-3" />
      </IconButton>
    </div>, document.body,
  );
}
