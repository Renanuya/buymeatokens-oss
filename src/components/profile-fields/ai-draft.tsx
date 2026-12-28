"use client";

import { useEffect, useRef, useState } from "react";
import { draftWithAiAction, type DraftResult } from "@/app/draft-actions";
import { SolidGlyph, Spinner } from "@/components/glyph";
import { Message } from "@/components/form-message";
import type { DraftField } from "@/lib/ai-draft";

/** Where "Write with AI" reads from. Leave it out to hide the button (AI drafts off). `projectUrl` can be empty or not GitHub: the server then writes from the saved project details. */
export type AiDraftSource = { projectUrl: string };

type DraftStatus = "idle" | "reading" | "writing";

/**
 * "Write with AI" for one text field: asks the server for a draft, then types it into the field. Remembers what
 * the field held before, so the creator can put it back until they start editing the draft.
 */
export function useAiDraft(field: DraftField, source: AiDraftSource | undefined, current: string, apply: (text: string) => void) {
  const [status, setStatus] = useState<DraftStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [drafted, setDrafted] = useState<{ repo: string; previous: string | null } | null>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const run = async () => {
    if (!source || status !== "idle") return;
    setError(null);
    setStatus("reading");
    let result: DraftResult;
    try {
      result = await draftWithAiAction(field, source.projectUrl);
    } catch {
      result = { error: "Something went wrong. Check your connection and try again." };
    }
    if ("error" in result) {
      setError(result.error);
      setStatus("idle");
      return;
    }
    const { text } = result;
    setDrafted({ repo: result.repo, previous: current });
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      apply(text);
      setStatus("idle");
      return;
    }
    // Types the draft in, quick at first and settling at the end.
    setStatus("writing");
    const start = performance.now();
    const duration = Math.min(1400, 350 + text.length * 2);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      apply(text.slice(0, Math.round(text.length * (1 - (1 - t) ** 2))));
      if (t < 1) frame.current = requestAnimationFrame(step);
      else setStatus("idle");
    };
    frame.current = requestAnimationFrame(step);
  };

  return {
    status,
    busy: status !== "idle",
    error,
    drafted,
    run,
    undo: () => {
      if (drafted?.previous == null) return;
      apply(drafted.previous);
      setDrafted(null);
    },
    /** The creator typed: the draft is theirs now, so there is nothing to undo to. */
    edited: () => {
      setError(null);
      setDrafted((d) => (d && d.previous !== null ? { ...d, previous: null } : d));
    },
  };
}

type AiDraft = ReturnType<typeof useAiDraft>;

export function AiDraftButton({ ai, onStart }: { ai: AiDraft; onStart?: () => void }) {
  return (
    <button
      type="button"
      disabled={ai.busy}
      onClick={() => {
        onStart?.();
        void ai.run();
      }}
      title="Drafts this from your repo's README, or from your project details"
      // As wide as its resting label, so a shorter one never moves it to another line on a phone.
      className="group inline-flex h-7 min-w-29 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-lilac-soft px-2.5 text-xs font-semibold text-accent-text transition duration-200 hover:bg-lilac/70 hover:text-ink disabled:cursor-default disabled:hover:bg-lilac-soft disabled:hover:text-accent-text"
    >
      {ai.status === "reading" ? (
        <Spinner className="size-3.5" />
      ) : (
        <SolidGlyph
          name="sparkles"
          className={`size-3.5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110 ${ai.status === "writing" ? "animate-pulse" : ""}`}
        />
      )}
      <span aria-live="polite">
        {ai.status === "reading" ? (
          <>
            Reading<span className="max-sm:hidden"> your project</span>…
          </>
        ) : ai.status === "writing" ? (
          "Writing…"
        ) : (
          "Write with AI"
        )}
      </span>
    </button>
  );
}

/** The line under a field after a draft: where it came from, and a way back. Or why there is no draft. */
export function AiDraftNote({ ai }: { ai: AiDraft }) {
  if (ai.error) {
    return (
      <Message role="alert">{ai.error}</Message>
    );
  }
  if (!ai.drafted) return null;
  return (
    <>
      Drafted by AI from {ai.drafted.repo}. Check it before you save.
      {ai.drafted.previous !== null && !ai.busy && (
        <>
          {" "}
          <button
            type="button"
            onClick={ai.undo}
            className="font-semibold text-ink underline decoration-ink/25 underline-offset-2 hover:decoration-ink"
          >
            Undo
          </button>
        </>
      )}
    </>
  );
}
