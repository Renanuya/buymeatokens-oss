"use client";

import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SolidGlyph } from "@/components/glyph";
import { Button, type ButtonLook } from "./button";
import { Heading } from "./heading";
import { IconButton } from "./icon-button";

/**
 * A modal the visitor can leave: the browser keeps focus inside, the page behind doesn't scroll, Escape calls
 * `onClose`, and focus goes back to where it was. Render it only while it is open. Name it with `aria-labelledby`.
 *
 * To put the first focus somewhere, focus it in an effect of the component that renders this one: effects run from
 * the inside out, so the dialog is already open by then.
 *
 * Inside goes a DIALOG_BODY, or a <DialogHead> with a scrolling part under it. `className` sets the width. Not for the
 * Terms gate (consent-gate.tsx), which must not be dismissable.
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

/** The bar at the top of a dialog with a lot in it: its title, and the way out. `id` is the dialog's `aria-labelledby`. */
export function DialogHead({ id, title, closeLabel = "Close", onClose }: { id: string; title: string; closeLabel?: string; onClose: () => void }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
      <Heading id={id} size="card" className="min-w-0">{title}</Heading>
      <IconButton label={closeLabel} size="lg" shape="round" onClick={onClose}><SolidGlyph name="x" /></IconButton>
    </div>
  );
}

/** The space inside a dialog. It scrolls when the window is lower than what the dialog holds. */
export const DIALOG_BODY = "min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6";

/** The buttons that end a dialog, the way out first. They are 40px (`size="sm"`). */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="mt-5 flex flex-wrap justify-end gap-2">{children}</div>;
}

/** Asks before something that stops working or can't be brought back. Cancel comes first, so Enter on opening changes nothing. */
export function ConfirmDialog({ title, children, yes, look = "danger", onAnswer }: {
  title: string;
  /** What happens, in a line or two. */
  children: ReactNode;
  /** The label of the button that goes ahead. */
  yes: string;
  look?: ButtonLook;
  onAnswer: (yes: boolean) => void;
}) {
  const id = useId();
  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={() => onAnswer(false)} className="max-w-sm">
      <div className={DIALOG_BODY}>
        <Heading id={`${id}-title`} size="card">{title}</Heading>
        <div id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">{children}</div>
        <DialogActions>
          <Button look="ghost" size="sm" type="button" onClick={() => onAnswer(false)}>Cancel</Button>
          <Button look={look} size="sm" type="button" onClick={() => onAnswer(true)}>{yes}</Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
