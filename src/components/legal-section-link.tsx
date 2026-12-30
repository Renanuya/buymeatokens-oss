"use client";

import { useEffect, useRef, useState } from "react";
import { copyToClipboard } from "@/lib/clipboard";
import { SolidGlyph } from "./glyph";
import { IconButton } from "./ui/icon-button";

/**
 * The link beside a section's heading. A plain link to the section, so it works without JavaScript and its address can
 * be copied from the browser's menu; with JavaScript a click also copies it.
 */
export function LegalSectionLink({ id, text }: { id: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    const { origin, pathname, search } = window.location;
    // If the browser refuses, the address bar still shows the section's link.
    if (!(await copyToClipboard(`${origin}${pathname}${search}#${id}`))) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  }

  return (
    <>
      <IconButton size="sm" href={`#${id}`} onClick={() => void copy()} title={copied ? "Copied" : "Copy link"} label={`Link to “${text}”`} data-copied={copied || undefined}>
        <SolidGlyph name={copied ? "check" : "link"} />
      </IconButton>
      <span role="status" className="sr-only">{copied ? "Link copied." : ""}</span>
    </>
  );
}
