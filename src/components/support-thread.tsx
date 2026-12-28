"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { likeSupportAction, removeSupportMessageAction, replyToSupportAction, type ThreadResult } from "@/app/dashboard/support-actions";
import { Message } from "@/components/form-message";
import { SolidGlyph, Spinner } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/format";

const REPLY_MAX = 500;

/** A lost connection rejects the call instead of answering it. A redirect does too, and has to go on. */
const lost = (error: unknown): ThreadResult => {
  unstable_rethrow(error);
  return { ok: false, error: "Not saved. Try again." };
};

export type ThreadCreator = { name: string; avatarUrl: string | null };

const action = "inline-flex min-h-8 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-50";

/**
 * The creator's like and reply under a supporter's message. Visitors see them; the creator (`owner`) also gets the
 * buttons to like, reply, edit and remove, saved straight away.
 */
export function SupportThread({
  donationId,
  supporterName,
  reply: savedReply,
  repliedAt: savedRepliedAt,
  liked: savedLiked,
  creator,
  owner,
  removable = false,
}: {
  donationId: string;
  supporterName: string;
  reply: string | null;
  repliedAt: number | null;
  liked: boolean;
  creator: ThreadCreator;
  owner: boolean;
  /** Whether the supporter left a name or message that can still be taken down. */
  removable?: boolean;
}) {
  const [liked, setLiked] = useState(savedLiked);
  const [reply, setReply] = useState(savedReply);
  const [repliedAt, setRepliedAt] = useState(savedRepliedAt);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Fresh server data (after a save or a refresh) wins over local state.
  useEffect(() => setLiked(savedLiked), [savedLiked]);
  useEffect(() => {
    setReply(savedReply);
    setRepliedAt(savedRepliedAt);
  }, [savedReply, savedRepliedAt]);

  if (!owner && !reply) return null;

  const toggleLike = () => {
    const next = !liked;
    setLiked(next);
    setError(null);
    startTransition(async () => {
      const result = await likeSupportAction(donationId, next).catch(lost);
      if (!result.ok) {
        setLiked(!next);
        setError(result.error);
      }
    });
  };

  const save = (text: string) => {
    setError(null);
    startTransition(async () => {
      const result = await replyToSupportAction(donationId, text).catch(lost);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setReply(text.trim() || null);
      setRepliedAt(text.trim() ? Date.now() : null);
      setEditing(false);
      setAsking(false);
    });
  };

  const remove = () => {
    setError(null);
    startTransition(async () => {
      const result = await removeSupportMessageAction(donationId).catch(lost);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // The refreshed page brings the empty name and message.
      setRemoving(false);
      setEditing(false);
    });
  };

  const keepReply = () => {
    setError(null);
    flushSync(() => setAsking(false));
    deleteButton.current?.focus();
  };

  return (
    <div>
      <div className="support-thread-lead flow-root">
        {owner ? (
          <div className="-ml-3 mt-2 flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={toggleLike}
              aria-pressed={liked}
              disabled={pending}
              className={`${action} ${liked ? "text-accent-text hover:bg-lilac-soft dark-theme:text-fuel-text" : "text-muted hover:bg-tile hover:text-ink"}`}
            >
              <span key={String(liked)} className={liked ? "setup-pop" : ""}>
                <SolidGlyph name="heart" className="size-4" />
              </span>
              {liked ? "Liked" : "Like"}
            </button>
            {!reply && !editing && (
              <button
                type="button"
                onClick={() => {
                  setDraft("");
                  setEditing(true);
                }}
                className={`${action} text-muted hover:bg-tile hover:text-ink`}
              >
                <SolidGlyph name="reply" className="size-4" />
                Reply
              </button>
            )}
            {removable && !removing && (
              <Button look="ghost" size="xs" type="button" disabled={pending} onClick={() => setRemoving(true)}>
                Remove message
              </Button>
            )}
          </div>
        ) : null}

        {owner && removable && removing && (
          <div
            role="group"
            aria-label="Remove this name and message?"
            onKeyDown={(e) => {
              if (e.key === "Escape" && !pending) setRemoving(false);
            }}
            className="mt-2 flex flex-wrap items-center gap-2"
          >
            <span className="mr-1 text-sm text-ink">Remove the name and message for good? The payment still counts.</span>
            <Button look="danger" size="xs" type="button" disabled={pending} onClick={remove}>
              {pending && <Spinner className="size-3" />}
              Remove
            </Button>
            <Button look="ghost" size="xs" type="button" autoFocus disabled={pending} onClick={() => setRemoving(false)}>
              Keep
            </Button>
          </div>
        )}

        {editing && (
          <form
            className="mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) save(draft);
            }}
          >
            <textarea
              autoFocus
              rows={2}
              maxLength={REPLY_MAX}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditing(false);
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && draft.trim()) save(draft);
              }}
              placeholder={`Reply to ${supporterName || "your supporter"}…`}
              aria-label="Your reply"
              className="field resize-none text-sm"
            />
            <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
              <span className="mr-auto text-xs tabular-nums text-muted">
                {draft.length}/{REPLY_MAX}
                <span className="pointer-coarse:hidden"> · Ctrl+Enter to send</span>
              </span>
              {/* Kept together, so on a narrow screen Cancel and Reply move to the next line as a pair. */}
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditing(false)} className={`${action} text-muted hover:bg-tile hover:text-ink`}>
                  Cancel
                </button>
                <button type="submit" disabled={pending || !draft.trim()} className="btn-dark min-h-8 gap-2 px-4 py-1.5 text-sm">
                  {pending && <Spinner className="size-3" />}
                  {reply ? "Save" : "Reply"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {reply && !editing && (
        <div data-support-reply role="group" aria-label={`Reply from ${creator.name} to ${supporterName || "supporter"}`} className="support-reply rise-in mt-3 min-w-0 pl-5">
          <p className="support-reply-meta flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm leading-5">
            <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{creator.name}</span>
            {repliedAt && <span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(repliedAt)}</span>}
          </p>
          <p className="support-reply-message mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink/85 [overflow-wrap:anywhere]">
            {reply}
          </p>
          {owner && asking && (
            <div
              role="group"
              aria-label="Delete this reply?"
              onKeyDown={(e) => {
                if (e.key === "Escape" && !pending) keepReply();
              }}
              className="mt-2 flex flex-wrap items-center gap-2"
            >
              <span className="mr-1 text-sm text-ink">Delete this reply?</span>
              <Button look="danger" size="xs" type="button" disabled={pending} onClick={() => save("")}>
                {pending && <Spinner className="size-3" />}
                Delete
              </Button>
              <Button look="ghost" size="xs" type="button" autoFocus disabled={pending} onClick={keepReply}>
                Cancel
              </Button>
            </div>
          )}
          {owner && !asking && (
            <div className="-ml-3 mt-1 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setDraft(reply);
                  setEditing(true);
                }}
                className={`${action} text-muted hover:bg-tile hover:text-ink`}
              >
                Edit
              </button>
              <button
                ref={deleteButton}
                type="button"
                disabled={pending}
                onClick={() => setAsking(true)}
                className={`${action} text-muted hover:bg-danger-surface hover:text-danger-text`}
              >
                Delete
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <Message role="alert" className="mt-2">
          {error}
        </Message>
      )}
    </div>
  );
}
