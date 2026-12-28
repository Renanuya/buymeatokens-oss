"use client";

import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { SolidGlyph } from "@/components/glyph";
import { THANK_YOU_MAX_LENGTH } from "@/lib/profile";
import { Counter, useGrowingTextarea } from "./shared";

const THANK_YOU_PLACEHOLDER = "Thank you for fueling this. Every token goes straight into the project.";

const THANK_YOU_TEXT =
  "mt-2 block min-h-[1.625em] w-full resize-none overflow-hidden bg-transparent p-0 text-sm leading-relaxed text-ink/85 outline-none placeholder:text-placeholder [overflow-wrap:anywhere]";

/** The pinned note as supporters see it: the creator's photo and name on it, then its text. */
function ThankYouCard({ name, firstName, avatarUrl, children }: { name: string; firstName: string; avatarUrl: string | null; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-field-edge bg-lilac-soft/50 p-4 sm:p-5">
      <Avatar name={name} url={avatarUrl} className="size-10 shrink-0 rounded-xl! text-sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-start gap-2 text-sm font-semibold leading-5 text-ink">
          <SolidGlyph name="pin" className="mt-0.5 size-4 shrink-0 text-muted" />
          <span>Pinned note from {firstName}</span>
        </p>
        {children}
      </div>
    </div>
  );
}

/**
 * The thank-you note, written where it shows: in the pinned note with the creator's photo and name, in the note's own
 * type, with an example shown faintly until something's typed. Its count and Done rise in under it as it opens.
 */
export function ThankYouField({
  defaultValue,
  onValueChange,
  name,
  firstName,
  avatarUrl,
}: {
  defaultValue: string;
  onValueChange?: (text: string) => void;
  name: string;
  firstName: string;
  avatarUrl: string | null;
}) {
  const [text, setText] = useState(defaultValue);
  const textarea = useGrowingTextarea(text);
  return (
    <div>
      <ThankYouCard name={name} firstName={firstName} avatarUrl={avatarUrl}>
        <label htmlFor="thankYou" className="sr-only">
          Thank-you note
        </label>
        <textarea
          ref={textarea}
          id="thankYou"
          name="thankYou"
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onValueChange?.(e.target.value);
          }}
          aria-describedby="thankYou-count"
          placeholder={THANK_YOU_PLACEHOLDER}
          className={THANK_YOU_TEXT}
        />
      </ThankYouCard>
      <div className="rise-in mt-3 flex items-start justify-between gap-4 text-xs text-muted">
        <p>Plain text, pinned above your supporters.</p>
        {/* Counted the way the server counts (an emoji is one character), so the counter and the save agree. */}
        <Counter id="thankYou-count" length={Array.from(text).length} max={THANK_YOU_MAX_LENGTH} />
      </div>
    </div>
  );
}

/** The thank-you note before there is one: the note as it will stand, its example faint, so opening it moves nothing. */
export function RestingThankYou({ name, firstName, avatarUrl }: { name: string; firstName: string; avatarUrl: string | null }) {
  const textarea = useGrowingTextarea("");
  return (
    <ThankYouCard name={name} firstName={firstName} avatarUrl={avatarUrl}>
      {/* The same box as the note's field, so its example wraps the same way; only a picture of it. */}
      <textarea
        ref={textarea}
        aria-hidden
        tabIndex={-1}
        readOnly
        rows={1}
        placeholder={THANK_YOU_PLACEHOLDER}
        className={`${THANK_YOU_TEXT} pointer-events-none`}
      />
    </ThankYouCard>
  );
}
