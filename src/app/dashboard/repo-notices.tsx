import { SolidGlyph } from "@/components/glyph";
import { Reveal } from "@/components/reveal";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { TextLink } from "@/components/ui/text-link";
import type { RepoNotice } from "@/lib/repo-notices";
import { dismissRepoNoticeAction } from "./actions";

/** A project from someone else's GitHub account: told to the creator who added it and to the repository's owner. */
export function RepoNotices({ notices }: { notices: RepoNotice[] }) {
  return notices.map((notice) => (
    <Reveal key={`${notice.creatorId} ${notice.repo}`}>
      <Card inset="compact" className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
          <IconTile size="sm" tone="soft">
            <SolidGlyph name="info" className="size-4" />
          </IconTile>
          <p className="min-w-0 text-sm leading-relaxed wrap-anywhere">
            {notice.side === "creator" ? (
              <>
                <span className="font-semibold">{notice.fullName} isn&apos;t in your GitHub account.</span>{" "}
                <span className="text-muted">
                  It belongs to {notice.organization ? `the ${notice.owner} organization` : `@${notice.owner}`}. If you work on
                  it, say how in your description. If not, <TextLink look="inline" href="/dashboard/settings#project">change the project</TextLink>.
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold">@{notice.creator} added your repo {notice.fullName} to their page.</span>{" "}
                <span className="text-muted">
                  Support there goes to them, not to you. If you&apos;re not fine with it, report it on{" "}
                  <TextLink look="inline" href={`/${notice.username}`}>their page</TextLink>.
                </span>
              </>
            )}
          </p>
        </div>
        <form action={dismissRepoNoticeAction} className="shrink-0 self-end sm:self-auto">
          <input type="hidden" name="creatorId" value={notice.creatorId} />
          <input type="hidden" name="repo" value={notice.repo} />
          <SubmitButton look="secondary" size="sm" pendingText="Got it">Got it</SubmitButton>
        </form>
      </Card>
    </Reveal>
  ));
}
