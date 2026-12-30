"use client";

import type { KeyboardEvent, RefObject } from "react";
import { SolidGlyph } from "@/components/glyph";
import { IconButton, type IconButtonLook } from "@/components/ui/icon-button";
import { markdownEdit, type MarkdownTool } from "@/lib/markdown-format";

function format(el: HTMLTextAreaElement | null, tool: MarkdownTool) {
  if (!el || el.readOnly) return;
  const { from, to, text, select } = markdownEdit(el.value, el.selectionStart, el.selectionEnd, tool);
  if (el.maxLength >= 0 && el.value.length - (to - from) + text.length > el.maxLength) return;
  el.focus();
  el.setSelectionRange(from, to);
  // Like typing, so the browser's undo takes it back. Without it, the text is replaced and the field told about it.
  if (!document.execCommand("insertText", false, text)) {
    el.setRangeText(text, from, to);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  el.setSelectionRange(...select);
}

/** Ctrl or Cmd with a button's letter, for the textarea's `onKeyDown`. */
export function markdownShortcut(event: KeyboardEvent<HTMLTextAreaElement>, tools: MarkdownTool[][]) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
  const tool = tools.flat().find((t) => t.shortcut === event.key.toLowerCase());
  if (!tool) return;
  event.preventDefault();
  format(event.currentTarget, tool);
}

/** The formatting buttons at the top right of a textarea that takes Markdown. */
export function MarkdownToolbar({
  textarea,
  tools,
  tone,
}: {
  textarea: RefObject<HTMLTextAreaElement | null>;
  tools: MarkdownTool[][];
  tone?: IconButtonLook["tone"];
}) {
  return (
    <div role="toolbar" aria-label="Formatting" className="flex items-center">
      {tools.map((group, i) => (
        <span key={group[0].name} className="flex items-center">
          {i > 0 && <span aria-hidden className="mx-1 h-4 w-px bg-line" />}
          {group.map((tool) => (
            <IconButton
              key={tool.name}
              size="sm"
              tone={tone}
              title={tool.shortcut ? `${tool.name} (Ctrl+${tool.shortcut.toUpperCase()})` : tool.name}
              label={tool.name}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => format(textarea.current, tool)}
            >
              <SolidGlyph name={tool.icon} />
            </IconButton>
          ))}
        </span>
      ))}
    </div>
  );
}
