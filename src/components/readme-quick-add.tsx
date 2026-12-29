"use client";

import { useEffect, useRef } from "react";
import { startReadmeBadgeAction } from "@/app/readme-badge-actions";
import { Message } from "@/components/form-message";
import { GitHubIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import type { BadgeStyle, BadgeTheme } from "@/lib/badge-options";
import type { ReadmeBadgeNotice } from "@/lib/readme-badge";
import { noticeFor, type ReadmeCheck } from "@/lib/readme-check";
import { TextLink } from "@/components/ui/text-link";

/** How the last "Add to README" went, as the site's usual message, with a link to the commit or pull request. */
export function ReadmeBadgeMessage({ notice, className = "mt-2" }: { notice: ReadmeBadgeNotice; className?: string }) {
  return (
    <Message tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"} className={className}>
      {notice.text}
      {notice.link && (
        <>
          {" "}
          <TextLink look="inline" href={notice.link.href} target="_blank" rel="noreferrer">
            {notice.link.label}
          </TextLink>
        </>
      )}
    </Message>
  );
}

/** Said beside every "Add to README" button: GitHub's own screen asks for more than this one change needs. */
export const README_ACCESS_NOTE = "We revoke GitHub access after one README edit.";

/**
 * "Add to README" as a button: GitHub asks for access once, then the picked badge goes into the project's README (or a
 * pull request) and the creator comes back to `back`.
 */
export function ReadmeAddButton({
  style,
  theme,
  back,
  repo,
}: {
  style: BadgeStyle;
  theme: BadgeTheme;
  back: "/onboarding/done" | "/dashboard" | "/dashboard/settings";
  /** The project the creator is looking at; the server adds to the saved one and stops when they differ. */
  repo: string;
}) {
  return (
    <form action={startReadmeBadgeAction} className="max-sm:w-full">
      <input type="hidden" name="style" value={style} />
      <input type="hidden" name="theme" value={theme} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="repo" value={repo} />
      <SubmitButton pendingText="Opening GitHub…" look="secondary" size="md" className="shrink-0 max-sm:w-full">
        <GitHubIcon className="size-4" />
        Add to README
      </SubmitButton>
    </form>
  );
}

/**
 * The quick way on the Page tab, under the project's fields: the support badge, where it goes, and one button. `repo` is
 * the repository on the page right now, typed or saved, and `check` is the last answer: it only counts for the
 * repository it was about, so another one starts fresh. The server adds to the saved project alone, so with unsaved
 * changes the button saves first (`onSaveAndAdd`), and `adding` then sends it on to GitHub.
 */
export function ReadmeQuickAdd({
  repo,
  badgeSrc,
  check,
  unsaved,
  saving = false,
  adding = false,
  onSaveAndAdd,
  onAdding,
}: {
  repo: string;
  badgeSrc: string;
  check: ReadmeCheck | null;
  unsaved: boolean;
  saving?: boolean;
  adding?: boolean;
  onSaveAndAdd?: () => void;
  onAdding?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const notice = noticeFor(check, repo);
  // Added, waiting as a pull request, or there already: nothing left to do for this repository.
  const settled = notice?.tone === "success";
  useEffect(() => {
    if (!adding || unsaved || saving) return;
    box.current?.querySelector("form")?.requestSubmit();
    onAdding?.();
  }, [adding, unsaved, saving, onAdding]);
  return (
    <div id="readme-badge" ref={box} className="scroll-mt-28">
      <div className="flex min-h-18 flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- the live badge, served by this site */}
        <img src={badgeSrc} alt="Your support badge" className="h-7 w-auto shrink-0" />
        {settled ? (
          <ReadmeBadgeMessage notice={notice} className="min-w-0 flex-1 basis-48" />
        ) : (
          <>
            <p className="min-w-0 flex-1 basis-48 text-note leading-5 text-muted">
              <span className="block font-medium text-ink [overflow-wrap:anywhere]">{repo}</span>{README_ACCESS_NOTE}
            </p>
            {unsaved || saving ? (
              <Button look="secondary" size="md" type="button" onClick={onSaveAndAdd} disabled={saving} className="shrink-0 max-sm:w-full">
                <GitHubIcon className="size-4" />
                {saving ? "Saving…" : "Save and add"}
              </Button>
            ) : (
              <ReadmeAddButton style="button" theme="dark" back="/dashboard/settings" repo={repo} />
            )}
          </>
        )}
      </div>
      {notice && !settled && <ReadmeBadgeMessage notice={notice} />}
    </div>
  );
}
