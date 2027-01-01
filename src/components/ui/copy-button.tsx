"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { useT } from "#language";
import { trackBadgeCopy } from "@/app/dashboard/badge-actions";
import { CopyFailure } from "@/components/copy-failure";
import { SolidGlyph } from "@/components/glyph";
import { copyToClipboard } from "@/lib/clipboard";
import type { BadgeCopyKind } from "@/lib/creator-activity";
import { buttonClass, type ButtonSize } from "./button";
import { iconButtonClass, type IconButtonLook } from "./icon-button";

type CopyOptions = {
  /** The text that goes to the clipboard. */
  value: string;
  /** Counts the copy in the admin's badge stats. */
  badgeStyle?: BadgeCopyKind;
};

/** What the copy buttons set themselves. `ref` is among them: a failed copy hands focus back to the button. */
type Owned = "ref" | "type" | "value" | "onClick" | "disabled" | "aria-busy" | "children";

/**
 * Copying with feedback, shared by both buttons: spread `trigger` on the button and put `feedback` (the screen reader
 * note and the failure popover) next to it. `resetAfter` is how long "copied" shows, in ms.
 */
export function useCopy({ value, badgeStyle, resetAfter }: CopyOptions & { resetAfter: number }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  async function copy() {
    if (pending) return;
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setPending(true);
    setCopied(false);
    setFailed(false);
    const succeeded = await copyToClipboard(value);
    setPending(false);
    if (succeeded) {
      setCopied(true);
      timer.current = setTimeout(() => {
        timer.current = null;
        setCopied(false);
      }, resetAfter);
      if (badgeStyle) void trackBadgeCopy(badgeStyle).catch(() => {});
    } else {
      setFailed(true);
    }
  }

  return {
    copied,
    failed,
    trigger: { ref: button, type: "button", onClick: copy, disabled: pending, "aria-busy": pending } as const,
    feedback: (
      <>
        <span role="status" className="sr-only">{copied ? t("Copied to clipboard.") : ""}</span>
        {failed ? (
          <CopyFailure triggerRef={button} onRetry={() => void copy()} onDismiss={() => setFailed(false)} />
        ) : null}
      </>
    ),
  };
}

/** A copy button with a text label, which reads "Copied" for a moment. */
export function CopyButton({ value, label = "Copy", badgeStyle, size = "sm", ...props }: CopyOptions & { label?: string; size?: ButtonSize } & Omit<ComponentProps<"button">, Owned | "className">) {
  const { copied, trigger, feedback } = useCopy({ value, badgeStyle, resetAfter: 1500 });
  return (
    <span className="inline-flex shrink-0">
      <button {...props} {...trigger} className={buttonClass("secondary", size)}>
        {copied ? "Copied" : label}
      </button>
      {feedback}
    </span>
  );
}

/**
 * An IconButton that copies: its icon flips to a check for a moment. The label is for the tooltip and screen readers.
 * On its own it is as high as the field beside it; inside a field or a preview, give it a smaller `size` and a `tone`.
 */
export function CopyIconButton({
  value,
  label = "Copy",
  badgeStyle,
  size = "xl",
  shape,
  tone = "outline",
  ...props
}: CopyOptions & {
  label?: string;
} & IconButtonLook & Omit<ComponentProps<"button">, Owned | "title" | "aria-label" | "className">) {
  const { copied, failed, trigger, feedback } = useCopy({ value, badgeStyle, resetAfter: 1600 });
  const t = useT();
  const name = copied ? t("Copied") : failed ? t("Copy failed. Try again.") : label;
  return (
    <span className="inline-flex shrink-0">
      <button
        {...props}
        {...trigger}
        title={name}
        aria-label={name}
        className={`relative ${iconButtonClass({ size, shape, tone })} ${copied ? "text-accent-text!" : ""}`.trimEnd()}
      >
        <SolidGlyph
          name="copy"
          className={`absolute size-4 transition duration-200 ${copied ? "scale-50 opacity-0" : "scale-100 opacity-100"}`}
        />
        <SolidGlyph
          name="check"
          className={`absolute size-4 transition duration-200 ${copied ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
        />
      </button>
      {feedback}
    </span>
  );
}
