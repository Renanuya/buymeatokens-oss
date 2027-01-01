"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { useT } from "#language";
import { likeSupportAction, replyToSupportAction, type ThreadResult } from "@/app/dashboard/support-actions";
import { Message } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { Button, Working } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { timeAgo } from "@/lib/format";
import type { T } from "@/lib/i18n/text";

const REPLY_MAX = 500;

/** A lost connection rejects the call instead of answering it. A redirect does too, and has to go on. */
const lost = (t: T) => (error: unknown): ThreadResult => {
  unstable_rethrow(error);
  return { ok: false, error: t("Not saved. Try again.") };
};

export type ThreadCreator = { name: string; avatarUrl: string | null };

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
}: {
  donationId: string;
  supporterName: string;
  reply: string | null;
  repliedAt: number | null;
  liked: boolean;
  creator: ThreadCreator;
  owner: boolean;
}) {
  const t = useT();
  const [liked, setLiked] = useState(savedLiked);
  const [reply, setReply] = useState(savedReply);
  const [repliedAt, setRepliedAt] = useState(savedRepliedAt);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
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
      const result = await likeSupportAction(donationId, next).catch(lost(t));
      if (!result.ok) {
        setLiked(!next);
        setError(result.error);
      }
    });
  };

  const save = (text: string) => {
    setError(null);
    startTransition(async () => {
      const result = await replyToSupportAction(donationId, text).catch(lost(t));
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
            <Button
              look="ghost"
              size="xs"
              type="button"
              onClick={toggleLike}
              aria-pressed={liked}
              disabled={pending}
            >
              <span key={String(liked)} className={liked ? "setup-pop" : ""}>
                <SolidGlyph name="heart" className="size-3" />
              </span>
              {t(liked ? "Liked" : "Like")}
            </Button>
            {!reply && !editing && (
              <Button
                look="ghost"
                size="xs"
                type="button"
                onClick={() => {
                  setDraft("");
                  setEditing(true);
                }}
              >
                <SolidGlyph name="reply" className="size-3" />
                {t("Reply")}
              </Button>
            )}
          </div>
        ) : null}

        {editing && (
          <form
            className="mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) save(draft);
            }}
          >
            <Textarea
              autoFocus
              rows={2}
              maxLength={REPLY_MAX}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditing(false);
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && draft.trim()) save(draft);
              }}
              placeholder={supporterName ? t("Reply to {name}…", { name: supporterName }) : t("Reply to your supporter…")}
              aria-label={t("Your reply")}
              className="resize-none"
            />
            <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
              <span className="mr-auto text-xs tabular-nums text-muted">
                {draft.length}/{REPLY_MAX}
                <span className="pointer-coarse:hidden"> · {t("Ctrl+Enter to send")}</span>
              </span>
              {/* Kept together, so on a narrow screen Cancel and Reply move to the next line as a pair. */}
              <div className="flex items-center gap-2">
                <Button look="ghost" size="xs" type="button" onClick={() => setEditing(false)}>
                  {t("Cancel")}
                </Button>
                <Button look="primary" size="xs" type="submit" disabled={pending || !draft.trim()} aria-busy={pending || undefined}>
                  {pending ? <Working size="xs">{t(reply ? "Save" : "Reply")}</Working> : t(reply ? "Save" : "Reply")}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>

      {reply && !editing && (
        <div data-support-reply role="group" aria-label={t("Reply from {creator} to {supporter}", { creator: creator.name, supporter: supporterName || t("Someone") })} className="support-reply rise-in mt-3 min-w-0 pl-5">
          <p className="support-reply-meta flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm leading-5">
            <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{creator.name}</span>
            {repliedAt && <span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(repliedAt, Date.now(), t)}</span>}
          </p>
          <p className="support-reply-message mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-prose [overflow-wrap:anywhere]">
            {reply}
          </p>
          {owner && asking && (
            <div
              role="group"
              aria-label={t("Delete this reply?")}
              onKeyDown={(e) => {
                if (e.key === "Escape" && !pending) keepReply();
              }}
              className="mt-2 flex flex-wrap items-center gap-2"
            >
              <span className="mr-1 text-sm text-ink">{t("Delete this reply?")}</span>
              <Button look="danger" size="xs" type="button" disabled={pending} aria-busy={pending || undefined} onClick={() => save("")}>
                {pending ? <Working size="xs">{t("Delete")}</Working> : t("Delete")}
              </Button>
              <Button look="ghost" size="xs" type="button" autoFocus disabled={pending} onClick={keepReply}>
                {t("Cancel")}
              </Button>
            </div>
          )}
          {owner && !asking && (
            <div className="-ml-3 mt-1 flex flex-wrap items-center gap-1">
              <Button
                look="ghost"
                size="xs"
                type="button"
                onClick={() => {
                  setDraft(reply);
                  setEditing(true);
                }}
              >
                {t("Edit")}
              </Button>
              <Button
                look="ghost"
                size="xs"
                ref={deleteButton}
                type="button"
                disabled={pending}
                onClick={() => setAsking(true)}
              >
                {t("Delete")}
              </Button>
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
