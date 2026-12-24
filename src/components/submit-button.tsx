"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonLook, type ButtonSize } from "./ui/button";

/**
 * Submits its form and says so while it works. Give it a `look` and `size` like <Button>; `className` is then for
 * layout only. Without either, `className` is the whole style, as in older call sites.
 */
export function SubmitButton({
  children,
  pendingText = "Working…",
  disabled = false,
  look,
  size,
  className,
}: {
  children: ReactNode;
  pendingText?: string;
  disabled?: boolean;
  look?: ButtonLook;
  size?: ButtonSize;
  className?: string;
}) {
  const { pending } = useFormStatus();
  const shared = look || size ? buttonClass(look ?? "primary", size) : null;
  const classes = shared ? (className ? `${shared} ${className}` : shared) : (className ?? "btn-dark");
  return (
    <button type="submit" disabled={pending || disabled} className={classes}>
      {pending ? pendingText : children}
    </button>
  );
}
