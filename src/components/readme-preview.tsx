"use client";

import { useId, type ReactNode } from "react";
import { SolidGlyph } from "@/components/glyph";
import { CopyButton } from "@/components/ui/copy-button";
import type { BadgeCopyKind } from "@/lib/creator-activity";

export type ReadmeMode = "light" | "dark";

/**
 * A README-like frame for previewing what goes into a README: a light/dark switch (GitHub's dark background) at the
 * top left and a copy button at the top right. Used by the badge, supporter wall and website button builders; `surface`
 * names what the frame stands for, and `bleed` lets the content fill the frame (the website button's preview page).
 */
export function ReadmePreview({
  readme,
  onReadme,
  copyValue,
  copyLabel,
  badgeStyle,
  surface = "README",
  bleed = false,
  children,
}: {
  readme: ReadmeMode;
  onReadme: (mode: ReadmeMode) => void;
  copyValue: string;
  copyLabel: string;
  /** Counts the copy in the admin's badge stats. */
  badgeStyle?: BadgeCopyKind;
  surface?: string;
  bleed?: boolean;
  children: ReactNode;
}) {
  const name = useId();
  const dark = readme === "dark";
  return (
    <div className="@container mt-4 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line">
      <div className="flex flex-wrap items-center justify-between gap-1 bg-paper p-2">
        <div role="radiogroup" aria-label={`${surface} background`} className="flex rounded-full bg-track p-1 @max-3xs:p-0.5">
          {(["light", "dark"] as const).map((mode) => (
            <label
              key={mode}
              title={`On a ${mode} ${surface}`}
              className={`grid size-8 @max-3xs:size-7 cursor-pointer place-items-center rounded-full transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
                readme === mode ? "bg-action text-on-action" : "text-muted hover:text-ink"
              }`}
            >
              <input type="radio" name={name} value={mode} checked={readme === mode} onChange={() => onReadme(mode)}
                aria-label={`${mode === "light" ? "Light" : "Dark"} ${surface}`} className="sr-only" />
              <SolidGlyph name={mode === "light" ? "sun" : "moon"} className="size-4" />
            </label>
          ))}
        </div>
        <CopyButton value={copyValue} label={copyLabel} badgeStyle={badgeStyle} />
      </div>
      <div className={`min-w-0 flex-1 border-t border-line transition-colors motion-reduce:transition-none ${
        dark ? "preview-dark bg-[#0d1117]" : "preview-light bg-surface"
      } ${bleed ? "flex min-h-[176px]" : "grid min-h-24 grid-cols-1 place-items-center px-3 py-5"}`}>
        {children}
      </div>
    </div>
  );
}

// Moved to ui/segmented; kept here for older imports.
export { nextSegmentedIndex, Segmented } from "@/components/ui/segmented";
