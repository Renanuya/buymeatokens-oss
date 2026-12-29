// The body of a creator's public page, from plain data. The page at /<username> renders it from the database;
// the page editor renders the same thing from unsaved form values as a preview, so the two can't drift apart.
// No hooks and no server-only imports, so it renders on the server and inside client components alike.

import Link from "next/link";
import type { ReactNode } from "react";
import { SupportForm } from "@/app/[username]/support-form";
import { Avatar } from "@/components/avatar";
import { GoalProgress, ProfileStat, ProjectCard, SocialLinks, SupportItem, TokenCount, TokenUse } from "@/components/creator-profile";
import { CreatorBadges } from "@/components/early-supporter-badge";
import { SolidGlyph } from "@/components/glyph";
import { PinnedColumn } from "@/components/pinned-column";
import { ProfileMarkdown } from "@/components/profile-markdown";
import { Rise } from "@/components/reveal";
import { buttonClass } from "@/components/ui/button";
import { shortName } from "@/lib/format";
import type { RepoStats } from "@/lib/github";
import { tokenUseItems, type GoalPeriod } from "@/lib/profile";
import type { Socials } from "@/lib/socials";

export type PageSupporter = {
  id: string;
  name: string;
  units: number;
  message: string;
  at: number;
  reply: string | null;
  repliedAt: number | null;
  likedAt: number | null;
};

export type CreatorPageModel = {
  username: string;
  name: string;
  avatarUrl: string | null;
  bio: string;
  tokenUse: string;
  thankYou: string;
  projectUrl: string | null;
  projectName: string | null;
  socials: Socials;
  goal: { units: number; reached: number; period: GoalPeriod } | null;
  lifetimeFreeAt: number | null;
  contributor: boolean;
  /** Their latest published articles. One is enough for the Writer badge. */
  articles: { slug: string; title: string; summary: string }[];
  stats: { units: number; supporters: number };
  /** The creator hides the supporter count and every token amount, the goal's progress included. */
  hideNumbers: boolean;
  repo: RepoStats | null;
  supporters: PageSupporter[];
  payments: { cardEnabled: boolean; paypalEnabled: boolean; usdcAddress: string | null; disabledReason: string | null };
};

/** How many supporters the page starts with, and how many each "Show more" adds (?supporters=120). */
export const SUPPORTERS_SHOWN = 20;
export const SUPPORTERS_STEP = 100;
export const SUPPORTERS_MAX = 1000;

/** The parts of the page the creator edits on the page itself (the page editor at /dashboard/settings). */
export const EDITABLE_PARTS = ["avatar", "name", "goal", "project", "about", "token-use", "links", "thank-you"] as const;
export type EditablePart = (typeof EDITABLE_PARTS)[number];
/** Wraps a part for editing; `content` is null where the page would show nothing. */
export type PageEditSlot = (part: EditablePart, content: ReactNode | null) => ReactNode;

/** The size of a name with a long word: as big as fits the word on one line, never above the usual size. */
function nameSize(name: string) {
  const longest = Math.max(...`${name}.`.split(/[\s-]+/).map((word) => word.length));
  return longest > 10 ? `min(clamp(2rem, 3vw, 3rem), max(1.25rem, ${(100 / (longest * 0.55)).toFixed(2)}cqi))` : undefined;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * Hero, the pinned goal and support card, then project, about, token use, links and supporters.
 * `owner` shows the like and reply buttons on supporters' messages; `preview` turns the pay buttons off.
 * `edit` (the page editor) wraps every editable part, empty ones included, and turns off the scroll reveal, so what's
 * typed shows at once. The goal and support card stay in view while the page scrolls; the editor turns `pinned` off
 * while the goal's fields are open, so they never stick taller than the screen.
 */
export function CreatorPageBody({
  page,
  owner = false,
  preview = false,
  edit,
  pinned = true,
  action,
}: {
  page: CreatorPageModel;
  owner?: boolean;
  preview?: boolean;
  edit?: PageEditSlot;
  pinned?: boolean;
  /** A small control at the end of the header, such as the report button: level with the name, on phones under it. */
  action?: ReactNode;
}) {
  const firstName = shortName(page.name) || page.name;
  // Don't repeat the GitHub description when the creator used it as their bio.
  const repo =
    page.repo && page.bio.trim() && page.repo.description.trim() === page.bio.trim() ? { ...page.repo, description: "" } : page.repo;
  const creator = { name: page.name, avatarUrl: page.avatarUrl };
  const reveal = (node: ReactNode, delay = 0) => (edit ? node : <Rise delay={delay}>{node}</Rise>);
  // A part: in the editor always (empty or not), on the page only when it has something to show.
  const part = (id: EditablePart, content: ReactNode | null, delay = 0) => (edit ? edit(id, content) : content ? reveal(content, delay) : null);
  // On the Page tab the tab has its own title, so there the name isn't the document's first heading.
  const Name = edit || preview ? "h2" : "h1";
  const fontSize = nameSize(page.name);
  const name = (
    <Name style={fontSize ? { fontSize } : undefined} className="display text-[clamp(2rem,3vw,3rem)] [overflow-wrap:anywhere]">
      {page.name}.
    </Name>
  );
  const avatar = (
    <Avatar name={page.name} url={page.avatarUrl} className="size-20 rounded-[20px]! text-2xl max-[360px]:size-16 max-[360px]:rounded-2xl! max-[360px]:text-xl sm:size-32 sm:rounded-[26px]! sm:text-[32px]" />
  );

  // Not in the editor or its preview, where following a link would drop unsaved changes.
  const moreSupporters = !edit && !preview && page.supporters.length < Math.min(page.stats.supporters, SUPPORTERS_MAX);
  const totals = page.hideNumbers ? { units: 0, supporters: 0 } : page.stats;
  const column = (
    <>
      {part("goal", page.goal && (edit || !page.hideNumbers) ? <GoalProgress reached={page.goal.reached} goal={page.goal.units} period={page.goal.period} /> : null, 100)}
      {reveal(
        <SupportForm
          username={page.username}
          displayName={page.name}
          avatarUrl={page.avatarUrl}
          cardEnabled={page.payments.cardEnabled}
          paypalEnabled={page.payments.paypalEnabled}
          usdcAddress={page.payments.usdcAddress}
          disabledReason={page.payments.disabledReason}
          preview={preview}
        />,
        180,
      )}
    </>
  );

  // The editor draws a frame around each part, so there the parts get the room for one.
  return (
    <div
      className={`grid grid-cols-1 pt-8 md:pt-12 lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr] lg:gap-x-16 xl:gap-x-24 ${edit ? "gap-16" : "gap-10"}`}
    >
      <section className="min-w-0 lg:col-start-1 lg:row-start-1">
        {reveal(
          <div
            className={`${action ? "grid grid-cols-[auto_minmax(0,1fr)] gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] big-text:flex" : "flex"} items-center gap-x-4 sm:gap-x-6 lg:gap-x-4 xl:gap-x-6 big-text:flex-col big-text:items-start big-text:gap-y-4`}
          >
            {action ? <div className="row-span-2 sm:row-span-1">{avatar}</div> : edit ? edit("avatar", avatar) : avatar}
            <div className={`min-w-0 ${fontSize ? "@container flex-1" : ""}`}>
              {edit ? edit("name", name) : name}
              {/* A new page shows no zeros; the supporters card below invites the first one. */}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 empty:hidden">
                {totals.units > 0 && <TokenCount units={totals.units} label="AI tokens received" />}
                {totals.supporters > 0 && (
                  <ProfileStat icon="users" value={totals.supporters} label={totals.supporters === 1 ? "supporter" : "supporters"} />
                )}
              </div>
              <div className="mt-2.5 empty:hidden">
                <CreatorBadges lifetimeFreeAt={page.lifetimeFreeAt} contributor={page.contributor} writer={page.articles.length > 0} />
              </div>
            </div>
            {action && <div className="col-start-2 sm:col-start-3 sm:self-start">{action}</div>}
          </div>,
        )}
      </section>

      <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {edit ? (
          // Pinned at the spot it starts in (header + top padding), so it stays put while the page scrolls.
          <div className={`space-y-12 ${pinned ? "lg:sticky lg:top-8 lg:[@media(min-height:860px)]:top-[121px]" : ""}`}>{column}</div>
        ) : (
          <PinnedColumn className="space-y-4">{column}</PinnedColumn>
        )}
      </aside>

      <div className={`min-w-0 lg:col-start-1 lg:row-start-2 ${edit ? "space-y-16 sm:space-y-20" : "space-y-12"}`}>
        {part("project", page.projectUrl ? <ProjectCard url={page.projectUrl} name={page.projectName} stats={repo} /> : null)}
        {part(
          "about",
          page.bio.trim() ? (
            <Section title="About">
              <div className="text-lg leading-relaxed text-ink/85">
                <ProfileMarkdown>{page.bio}</ProfileMarkdown>
              </div>
            </Section>
          ) : null,
        )}
        {part(
          "token-use",
          tokenUseItems(page.tokenUse).length ? (
            <Section title="Where the tokens go">
              <TokenUse text={page.tokenUse} className={tokenUseItems(page.tokenUse).length > 1 ? "sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" : ""} />
            </Section>
          ) : null,
        )}
        {part(
          "links",
          Object.values(page.socials).some(Boolean) ? (
            <Section title={`Find ${firstName} on`}>
              <SocialLinks socials={page.socials} appear={Boolean(edit)} />
            </Section>
          ) : null,
        )}

        {page.articles.length > 0 && reveal(
          <Section title="Articles">
            <ul className="space-y-4">
              {page.articles.map((article) => (
                <li key={article.slug}>
                  <Link href={`/blog/creators/${article.slug}`} className="card card-inset group block transition hover:border-ink/25">
                    <h3 className="text-lg font-semibold leading-snug group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4 wrap-anywhere">{article.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted wrap-anywhere">{article.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>,
        )}

        {reveal(
          <section id="supporters" className="scroll-mt-8">
            <h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-[28px]">
              Supporters{totals.supporters > 0 && <span className="text-muted"> {totals.supporters}</span>}
            </h2>
            <div className="card-inset mt-4 rounded-[18px] border border-line bg-surface">
              {/* No reveal of its own on the page: it shows with the supporters card around it. */}
              {(edit ?? ((_part: EditablePart, content: ReactNode | null) => content))(
                "thank-you",
                page.thankYou ? (
                // The creator's own words, with their face and name on it, so it can't pass for a message from the site.
                <div className="flex items-start gap-3 rounded-2xl border border-lilac/60 bg-lilac-soft/50 p-4 sm:p-5">
                  <Avatar name={page.name} url={page.avatarUrl} className="size-10 shrink-0 rounded-xl! text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-start gap-2 text-sm font-semibold leading-5 text-ink">
                      <SolidGlyph name="pin" className="mt-0.5 size-4 shrink-0 text-muted" />
                      <span>Pinned note from {firstName}</span>
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink/85 [overflow-wrap:anywhere]">{page.thankYou}</p>
                  </div>
                </div>
                ) : null,
              )}
              {page.supporters.length === 0 ? (
                <div className={`flex items-center gap-4 rounded-2xl bg-tile p-5 ${page.thankYou || edit ? "mt-5" : ""}`}>
                  <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-lilac text-ink">
                    <SolidGlyph name="heart" className="size-5" />
                  </span>
                  <div>
                    <p className="font-semibold">Support {firstName}&apos;s work</p>
                    <p className="mt-0.5 text-sm text-muted">Help pay for the AI tokens behind it.</p>
                  </div>
                </div>
              ) : (
                <ul className={`divide-y divide-line [&>:last-child]:pb-0 ${page.thankYou || edit ? "" : "[&>:first-child]:pt-0"}`}>
                  {page.supporters.map((d) => (
                    <SupportItem
                      key={d.id}
                      name={d.name}
                      units={page.hideNumbers ? null : d.units}
                      message={d.message}
                      at={d.at}
                      thread={{
                        donationId: d.id,
                        reply: d.reply,
                        repliedAt: d.repliedAt,
                        liked: d.likedAt !== null,
                        creator,
                        owner: owner && !preview,
                      }}
                    />
                  ))}
                </ul>
              )}
              {moreSupporters && (
                <div className="mt-5 text-center">
                  <Link
                    href={`/${page.username}?supporters=${page.supporters.length + SUPPORTERS_STEP}`}
                    scroll={false}
                    prefetch={false}
                    rel="nofollow"
                    className={buttonClass("secondary", "sm")}
                  >
                    Show more
                  </Link>
                </div>
              )}
            </div>
          </section>,
        )}
      </div>
    </div>
  );
}
