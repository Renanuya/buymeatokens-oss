"use client";

import { useState } from "react";
import { MarkdownToolbar, markdownShortcut } from "@/components/markdown-toolbar";
import { Heading } from "@/components/ui/heading";
import { PROFILE_TOOLS } from "@/lib/markdown-format";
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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Heading size="section">{heading}</Heading>
        <div className="flex flex-wrap items-center gap-1.5">
          <MarkdownToolbar textarea={textarea} tools={PROFILE_TOOLS} tone="inset" />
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
          onKeyDown={(event) => markdownShortcut(event, PROFILE_TOOLS)}
          aria-describedby={ai.error || ai.drafted ? "bio-help bio-count" : "bio-count"}
          placeholder={placeholder}
          className={`block min-h-[1.625em] w-full resize-none overflow-hidden bg-transparent p-0 text-lg leading-relaxed text-prose outline-none placeholder:text-placeholder ${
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
