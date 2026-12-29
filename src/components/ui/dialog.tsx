"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { createPortal } from "react-dom";

/**
 * A modal the visitor can leave: the browser keeps focus inside, the page behind doesn't scroll, Escape calls
 * `onClose`, and focus goes back to where it was. Render it only while it is open. Name it with `aria-labelledby`.
 *
 * To put the first focus somewhere, focus it in an effect of the component that renders this one: effects run from
 * the inside out, so the dialog is already open by then.
 *
 * `className` sets the width (and the photo dialog's rounder corners). Not for the Terms gate (consent-gate.tsx),
 * which must not be dismissable.
 */
export function Dialog({
  onClose,
  className = "",
  ...props
}: Omit<ComponentProps<"dialog">, "ref" | "open" | "onCancel" | "onClose"> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = previousOverflow;
      // Unless whoever closed it has already moved focus on.
      if (!document.activeElement || document.activeElement === document.body) previousFocus?.focus();
    };
  }, []);

  return createPortal(
    <dialog
      {...props}
      ref={dialog}
      // The parent decides when it goes away, so Escape asks instead of closing it here.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`dialog-card m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-hidden p-0 text-ink shadow-dialog backdrop:bg-scrim/45 backdrop:backdrop-blur-[2px] open:flex open:flex-col ${className}`.trimEnd()}
    />,
    document.body,
  );
}
