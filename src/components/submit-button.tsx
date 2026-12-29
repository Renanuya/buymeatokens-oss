"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, Working, type ButtonLook, type ButtonSize } from "./ui/button";

/** Submits its form and says so while it works. `look`, `size` and `className` are <Button>'s. */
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
  look: ButtonLook;
  size?: ButtonSize;
  className?: string;
}) {
  const { pending } = useFormStatus();
  const classes = buttonClass(look, size);
  return (
    <button type="submit" disabled={pending || disabled} aria-busy={pending || undefined} className={className ? `${classes} ${className}` : classes}>
      {pending ? <Working size={size}>{pendingText}</Working> : children}
    </button>
  );
}
