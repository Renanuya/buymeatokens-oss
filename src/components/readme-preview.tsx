"use client";

import { useId, type ReactNode } from "react";
import { CopyButton } from "@/components/ui/copy-button";
import { LookSwitch, type Look } from "@/components/ui/look-switch";
import type { BadgeCopyKind } from "@/lib/creator-activity";

export type ReadmeMode = Look;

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
        <LookSwitch
          label={`${surface} background`}
          labels={{ light: `Light ${surface}`, dark: `Dark ${surface}` }}
          name={name}
          value={readme}
          onChange={onReadme}
        />
        <CopyButton value={copyValue} label={copyLabel} badgeStyle={badgeStyle} />
      </div>
      <div className={`min-w-0 flex-1 border-t border-line transition-colors motion-reduce:transition-none ${
        dark ? "preview-dark bg-[#0d1117]" : "preview-light bg-surface"
      } ${bleed ? "flex min-h-44" : "grid min-h-24 grid-cols-1 place-items-center px-3 py-5"}`}>
        {children}
      </div>
    </div>
  );
}

// Moved to ui/segmented; kept here for older imports.
export { nextSegmentedIndex, Segmented } from "@/components/ui/segmented";
