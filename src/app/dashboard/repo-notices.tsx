import type { ReactNode } from "react";
import { SolidGlyph } from "@/components/glyph";
import { Reveal } from "@/components/reveal";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { TextLink } from "@/components/ui/text-link";
import { githubUrl, reportPath, type RepoNotice } from "@/lib/repo-notices";
import { dismissRepoNoticeAction } from "./actions";

/** A repository or an account on GitHub, in a new tab. */
function Out({ path, children = path }: { path: string; children?: ReactNode }) {
  return <TextLink look="inline" href={githubUrl(path)} target="_blank" rel="noreferrer">{children}</TextLink>;
}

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
                <span className="font-semibold"><Out path={notice.fullName} /> isn&apos;t in your GitHub account.</span>{" "}
                <span className="text-muted">
                  It belongs to {notice.organization ? <>the <Out path={notice.owner} /> organization</> : <Out path={notice.owner}>@{notice.owner}</Out>}. If
                  you work on it, say how in <TextLink look="inline" href="/dashboard/settings#about">your description</TextLink>. If
                  not, <TextLink look="inline" href="/dashboard/settings#project">change the project</TextLink>.
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold">
                  <Out path={notice.creator}>@{notice.creator}</Out> added your repo <Out path={notice.fullName} /> to{" "}
                  <TextLink look="inline" href={`/${notice.username}`}>their page</TextLink>.
                </span>{" "}
                <span className="text-muted">
                  Support there goes to them, not to you. If you&apos;re not fine with it,{" "}
                  <TextLink look="inline" href={reportPath(notice.username)}>report the page</TextLink>.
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
