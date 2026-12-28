import Link from "next/link";
import { retryList } from "@/app/actions/retry-list";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { SolidGlyph } from "@/components/glyph";
import { ArrowUpRight } from "@/components/icons";
import { BrowsePage } from "@/components/page-title";
import { SignedInSwitch } from "@/components/signed-in-switch";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TabLinks } from "@/components/ui/tab-links";
import { TextLink } from "@/components/ui/text-link";
import { formatTokens } from "@/lib/format";
import { discoverCreators, topCreators, type Period } from "@/lib/leaderboard";
import { reportError } from "@/lib/ops";

/** `window` reads after "in"; all time has none. */
const TABS: { period: Period; label: string; href: string; window?: string }[] = [
  { period: "daily", label: "Daily", href: "/leaderboard/daily", window: "the last 24 hours" },
  { period: "weekly", label: "Weekly", href: "/leaderboard/weekly", window: "the last 7 days" },
  { period: "monthly", label: "Monthly", href: "/leaderboard/monthly", window: "the last 30 days" },
  { period: "lifetime", label: "All time", href: "/leaderboard" },
];

/** The rows, or null when the query failed (reported): a failure must never look like zero rows. */
async function load<T>(tag: string, period: Period, rows: Promise<T>): Promise<T | null> {
  return rows.catch(async (error) => {
    await reportError(tag, period, error).catch(() => undefined);
    return null;
  });
}

/** The empty-state card for something that couldn't be loaded. "Try again" reads fresh: the page itself is cached. */
function Unavailable({ title, hint, href }: { title: string; hint: string; href: string }) {
  return (
    <EmptyState title={title} hint={hint}>
      {/* Not an empty board, so keep it out of the index (the page may be a cached build). */}
      <meta name="robots" content="noindex" />
      <form action={retryList.bind(null, href)}>
        <SubmitButton look="primary" size="sm" pendingText="Retrying…">Try again</SubmitButton>
      </form>
    </EmptyState>
  );
}

// The same card clips the row hover to its corners in both lists. Keep keyboard focus inside the link.
const LIST = "divide-y divide-line";
const ROW = "group flex items-center gap-2.5 px-3 py-4 transition-colors hover:bg-lilac-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none sm:gap-4 sm:px-5 big-text:flex-wrap";
const AVATAR = "size-10 text-sm transition-colors dark-theme:group-hover:bg-tile-active motion-reduce:transition-none sm:size-11";

/** One leaderboard view. Pages render it statically and revalidate every few minutes (see their `revalidate`). */
export async function Board({ period }: { period: Period }) {
  // null means the query failed (a build without a database, an outage), which is not the same as nobody on the board.
  const entries = await load("[leaderboard]", period, topCreators(period));
  // Nothing to rank: show some creators to discover instead of an empty card. Not asked when the ranking failed.
  const picks = entries?.length === 0 ? await load("[leaderboard] discover", period, discoverCreators()) : [];
  const tab = TABS.find((t) => t.period === period)!;
  const noSupport = tab.window ? `No support in ${tab.window} yet.` : "No support on the board yet.";
  return (
    <BrowsePage
      title="Leaderboard"
      description={tab.window ? `Top projects in ${tab.window}.` : "Top projects of all time."}
    >
      <TabLinks
        label="Period"
        variant="section"
        scroll={false}
        items={TABS.map((t) => ({ href: t.href, label: t.label, current: t.period === period }))}
      />

      {entries === null ? (
        <Unavailable title="The leaderboard is unavailable." hint="We couldn't load the ranking. Try again in a moment." href={tab.href} />
      ) : entries.length === 0 && picks?.length ? (
        <>
          <h2 className="mt-6 text-lg font-semibold">Projects to discover</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{noSupport} These projects appear in random order.</p>
          <Card inset="none" className="mt-4 overflow-hidden">
            <ul className={LIST}>
              {picks.map((p) => (
                <li key={p.username}>
                  <Link href={`/${p.username}`} className={ROW}>
                    <Avatar name={p.displayName || p.username} url={p.avatarUrl} className={AVATAR} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{p.displayName || p.username}</span>
                      <span className="block truncate text-sm text-muted">{`${p.projectName ? `${p.projectName} · ` : ""}@${p.username}`}</span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted transition-colors group-hover:text-ink motion-reduce:transition-none" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            <SignedInSwitch
              signedOut={
                <>
                  Want your project here?{" "}
                  <TextLink href="/apply" look="inline">Create your page</TextLink>.
                </>
              }
              signedIn={
                <>
                  Join the ranking from{" "}
                  <TextLink href="/dashboard/account#leaderboard" look="inline">
                    Account settings
                  </TextLink>
                  .
                </>
              }
            />
          </p>
        </>
      ) : entries.length === 0 && picks === null ? (
        // Nobody is ranked, which is true; only the projects to discover couldn't be loaded.
        <Unavailable title={noSupport} hint="Projects to discover are unavailable right now." href={tab.href} />
      ) : entries.length === 0 ? (
        <EmptyState title="Nobody is on the board yet." hint="Creators appear once they receive support, and can leave it from their Account page.">
          <SignedInSwitch
            signedOut={<Button href="/apply" look="primary" size="sm">Create your page</Button>}
            signedIn={<Button href="/dashboard/account#leaderboard" look="primary" size="sm">Open Account settings</Button>}
          />
        </EmptyState>
      ) : (
        <Card inset="none" className="mt-6 overflow-hidden">
          <ol className={LIST}>
            {entries.map((e) => (
              <li key={e.username}>
                <Link href={`/${e.username}`} className={ROW}>
                  <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums text-muted sm:w-7 big-text:w-auto">
                    <span aria-hidden className="hidden big-text:inline">#</span>{e.rank}
                  </span>
                  <Avatar name={e.displayName || e.username} url={e.avatarUrl} className={`${AVATAR} max-xs:hidden`} />
                  {/* A name wraps between its words. When its longest word has no room beside the total, the total goes under it. */}
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4 big-text:basis-full">
                    <span className="min-w-0 grow basis-[min-content]">
                      <span className="line-clamp-2 font-semibold text-ink">{e.displayName || e.username}</span>
                      {/* No width of its own, so a long username is cut instead of taking the total's place. */}
                      <span className="block w-0 min-w-full truncate text-sm text-muted">@{e.username}</span>
                    </span>
                    <span className="ml-auto max-w-full shrink-0 text-right tabular-nums sm:flex sm:items-center sm:gap-6 big-text:ml-0 big-text:text-left">
                      <span className="flex items-center justify-end gap-2 font-semibold text-ink sm:order-last sm:min-w-36 big-text:justify-start">
                        <SolidGlyph name="token" className="hidden size-4 shrink-0 text-muted sm:block" />
                        {formatTokens(e.units)} tokens
                      </span>
                      {e.supporters !== null && (
                        <span className="flex items-center justify-end gap-2 text-sm text-muted big-text:justify-start">
                          <SolidGlyph name="users" className="hidden size-4 shrink-0 sm:block" />
                          {e.supporters === 1 ? "1 supporter" : `${e.supporters.toLocaleString("en-US")} supporters`}
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}
      {!!entries?.length && (
        <div className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-muted">
          <SolidGlyph name="info" className="mt-1 size-4 shrink-0" />
          <p className="max-w-3xl">
            Rankings count AI tokens from card and PayPal payments. Creators opt in and can pay themselves, so totals don’t
            prove popularity. Updated every few minutes.
          </p>
        </div>
      )}
    </BrowsePage>
  );
}
