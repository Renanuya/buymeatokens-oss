"use client";

import type { ReactNode } from "react";
import { SolidGlyph } from "@/components/glyph";
import { CopyIconButton } from "@/components/ui/copy-button";

// Moved to ui/copy-button as CopyIconButton; kept here for older imports.
export { CopyIconButton as CopyButton } from "@/components/ui/copy-button";

const fieldIcon = "size-9 rounded-lg text-ink/60 hover:bg-tile-active hover:text-ink hover:shadow-[0_1px_3px_rgba(28,28,30,0.12)]";

/**
 * An address on one line, as two elements: what every link shares, then what makes this one different. When there is
 * no room, the first is cut and the second stays whole.
 */
export function LinkText({ className = "", children }: { className?: string; children: ReactNode }) {
  return <span className={`flex min-w-0 *:truncate *:first:min-w-0 *:last:max-w-full *:last:shrink-0 ${className}`.trimEnd()}>{children}</span>;
}

/** A link shown as a field (its text as in LinkText), with "open" and "copy" icon buttons inside its right edge. */
export function LinkField({ href, children }: { href: string; children: ReactNode }) {
  return (
    <div className="flex h-12 min-w-0 items-center gap-1 rounded-xl border border-line bg-paper pl-3.5 pr-1.5 text-sm">
      <SolidGlyph name="link" className="mr-1 size-4 shrink-0 text-muted max-xs:hidden" />
      <LinkText className="flex-1">{children}</LinkText>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title="Open in a new tab"
        aria-label="Open in a new tab"
        className={`grid shrink-0 place-items-center transition ${fieldIcon}`}
      >
        <SolidGlyph name="external-link" className="size-4" />
      </a>
      <CopyIconButton value={href} label="Copy link" className={fieldIcon} />
    </div>
  );
}
