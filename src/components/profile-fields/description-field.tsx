"use client";

import { useState } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { BIO_MAX_LENGTH } from "@/lib/profile";
import { AiDraftButton, AiDraftNote, useAiDraft, type AiDraftSource } from "./ai-draft";
import { Counter, useGrowingTextarea } from "./shared";

/**
 * The About text, written where it shows on the page: the part's heading with the formatting buttons on its right,
 * then the text itself in the page's own type, with what goes there shown faintly until something's typed.
 */
export function DescriptionField({
  defaultValue,
  onValueChange,
  heading = "About",
  placeholder = "What are you building?",
  ai: aiSource,
}: {
  defaultValue: string;
  onValueChange?: (bio: string) => void;
  /** The part's heading on the page. */
  heading?: string;
  placeholder?: string;
  ai?: AiDraftSource;
}) {
  const [description, setDescription] = useState(defaultValue);
  const textarea = useGrowingTextarea(description);

  const set = (value: string) => {
    setDescription(value);
    onValueChange?.(value);
  };
  const ai = useAiDraft("bio", aiSource, description, set);

  /** Wraps the selection (or a sample word) in Markdown, or prefixes the selected lines for lists. */
  const format = (tool: MarkdownTool) => {
    const el = textarea.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end, value } = el;
    let next: string;
    let from: number;
    let to: number;
    if (tool.line) {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const block = value.slice(lineStart, end) || tool.sample;
      const lines = block.split("\n").map((line, i) => `${tool.line === "numbered" ? `${i + 1}.` : "-"} ${line}`);
      const inserted = lines.join("\n");
      next = value.slice(0, lineStart) + inserted + value.slice(end);
      from = lineStart;
      to = lineStart + inserted.length;
    } else {
      const text = value.slice(start, end) || tool.sample;
      next = value.slice(0, start) + tool.before + text + tool.after + value.slice(end);
      from = start + tool.before.length;
      to = from + text.length;
    }
    if (next.length > BIO_MAX_LENGTH) return;
    set(next);
    ai.edited();
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(from, to);
    });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">{heading}</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <div role="toolbar" aria-label="Formatting" className="flex items-center">
            {MARKDOWN_TOOLS.map((tool, i) => (
              <span key={tool.name} className="flex items-center">
                {(i === 2 || i === 3) && <span aria-hidden className="mx-1 h-4 w-px bg-line" />}
                <button
                  type="button"
                  title={tool.shortcut ? `${tool.name} (Ctrl+${tool.shortcut.toUpperCase()})` : tool.name}
                  aria-label={tool.name}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => format(tool)}
                  className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-tile-active hover:text-ink hover:shadow-[0_1px_3px_rgba(28,28,30,0.12)]"
                >
                  <SolidGlyph name={tool.icon} className="size-4" />
                </button>
              </span>
            ))}
          </div>
          {aiSource && <AiDraftButton ai={ai} onStart={() => undefined} />}
        </div>
      </div>
      <label htmlFor="bio" className="sr-only">
        {placeholder}
      </label>
      {/* In the page's text size on phones too: the phone rule keeps a field at 16px or its surroundings' size. */}
      <div className="mt-4 text-lg">
        <textarea
          ref={textarea}
          id="bio"
          name="bio"
          rows={1}
          maxLength={BIO_MAX_LENGTH}
          value={description}
          readOnly={ai.busy}
          aria-busy={ai.busy || undefined}
          onChange={(event) => {
            set(event.target.value);
            ai.edited();
          }}
          onKeyDown={(event) => {
            if (!(event.ctrlKey || event.metaKey)) return;
            const tool = MARKDOWN_TOOLS.find((t) => t.shortcut === event.key.toLowerCase());
            if (tool) {
              event.preventDefault();
              format(tool);
            }
          }}
          aria-describedby={ai.error || ai.drafted ? "bio-help bio-count" : "bio-count"}
          placeholder={placeholder}
          className={`block min-h-[1.625em] w-full resize-none overflow-hidden bg-transparent p-0 text-lg leading-relaxed text-ink/85 outline-none placeholder:text-placeholder ${
            ai.status === "reading" ? "ai-sheen" : ""
          }`}
        />
      </div>
      {/* As tall as one line of a note, so the count stays where it is when a note about the AI draft comes in beside it. */}
      <div className="mt-4 flex min-h-5 items-start justify-between gap-4 text-xs leading-5 text-muted">
        <div id="bio-help" className="min-w-0 flex-1">
          {(ai.error || ai.drafted) && (
            <div className="fade-in">
              <AiDraftNote ai={ai} />
            </div>
          )}
        </div>
        <Counter id="bio-count" length={description.length} max={BIO_MAX_LENGTH} />
      </div>
    </div>
  );
}

type MarkdownTool = {
  name: string;
  icon: SolidGlyphName;
  before: string;
  after: string;
  sample: string;
  shortcut?: string;
  line?: "bullet" | "numbered";
};

const MARKDOWN_TOOLS: MarkdownTool[] = [
  { name: "Bold", icon: "bold", before: "**", after: "**", sample: "bold text", shortcut: "b" },
  { name: "Italic", icon: "italic", before: "_", after: "_", sample: "italic text", shortcut: "i" },
  { name: "Link", icon: "link", before: "[", after: "](https://)", sample: "link text", shortcut: "k" },
  { name: "Bulleted list", icon: "list", before: "", after: "", sample: "List item", line: "bullet" },
  { name: "Numbered list", icon: "list-ordered", before: "", after: "", sample: "First item", line: "numbered" },
  { name: "Code", icon: "code", before: "`", after: "`", sample: "code" },
];
