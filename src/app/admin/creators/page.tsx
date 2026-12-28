import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { REASON_MAX } from "@/lib/admin-panel";
import { ALL_REGISTRATIONS, MISSING_STEPS, registrationFilters, registrationOverview, type Registration, type RegistrationSort } from "@/lib/creator-activity";
import { first, formatDate, formatUsd, timeAgo } from "@/lib/format";
import { integrationRepo } from "@/lib/readme-integration";
import { getCurrentUser } from "@/lib/session";
import { AdminPage, ViewTabs } from "../admin-page";
import { Pager } from "../pager";
import { MISSING, RegistrationSearch, registrationsHref } from "../registration-search";
import { loadCreator } from "./creator-detail";
import { CreatorPanel } from "./creator-panel";
import { creatorName, creatorState } from "./creator-rows";
import { CreatorTable, type CreatorRow } from "./creator-table";

export const metadata: Metadata = { title: "Admin · Creators", robots: { index: false } };
export const dynamic = "force-dynamic";

const PANEL_PAYMENTS = 3;

/** The row as the browser gets it. The email stays on the server: it is only on the creator's own admin page. */
function toRow(user: Registration, panelHref: string): CreatorRow {
  return {
    id: user.id,
    name: creatorName(user),
    handle: user.username ? `/${user.username}` : `@${user.login ?? "unknown"}`,
    avatarUrl: user.avatarUrl,
    project: user.projectName,
    repo: user.projectUrl && integrationRepo(user.projectUrl),
    state: creatorState(user),
    methods: user.methods,
    received: formatUsd(user.receivedCents),
    hasSupport: user.receivedCents > 0,
    weekly: user.weeklyCents,
    visitors: user.visitors,
    lastSupport: user.lastPaidAt === null ? "Never" : timeAgo(user.lastPaidAt),
    joined: formatDate(user.createdAt),
    canHide: user.username !== null && user.hiddenAt === null,
    panelHref,
  };
}

export default async function CreatorsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const filters = registrationFilters(params);
  const requested = first(params.open);
  const [{ stats, missing, registrations, total, page, pages }, open] = await Promise.all([
    registrationOverview(Number(first(params.page) ?? 1), filters),
    requested ? loadCreator(requested, PANEL_PAYMENTS) : null,
  ]);
  const openId = open?.entry.id;
  const number = (n: number) => n.toLocaleString("en-US");
  const column = (sort: RegistrationSort, label: string) => ({
    label, href: registrationsHref({ ...filters, sort }, 1, openId), order: filters.sort === sort ? ("descending" as const) : null,
  });
  // "Joined" goes both ways: newest first, then oldest first.
  const joined = filters.sort === "oldest" ? { ...column("newest", "Joined"), order: "ascending" as const }
    : { ...column(filters.sort === "newest" ? "oldest" : "newest", "Joined"), order: filters.sort === "newest" ? ("descending" as const) : null };
  const exported = registrationsHref(filters).replace("/admin/creators", "/admin/creators/export");
  const views = [
    { href: registrationsHref({ ...filters, missing: "" }), label: "All", count: stats.registrations, current: !filters.missing },
    // An empty view is left out, unless someone is in it.
    ...MISSING_STEPS.filter((step) => missing[step] > 0 || filters.missing === step).map((step) => ({
      href: registrationsHref({ ...filters, missing: step }), label: MISSING[step], count: missing[step], current: filters.missing === step,
    })),
  ];
  return (
    <div className={open ? "xl:grid xl:grid-cols-[minmax(0,1fr)_24rem]" : undefined}>
      <AdminPage
        flush
        title="Creators"
        line={filters.q
          ? <>{number(total)} matching “{filters.q}”. <TextLink look="quiet" href={registrationsHref({ ...ALL_REGISTRATIONS, missing: filters.missing, sort: filters.sort })}>Clear</TextLink></>
          : `${number(stats.registrations)} GitHub accounts, ${number(stats.creatorPages)} with a page.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            <RegistrationSearch filters={filters} />
            <Button look="secondary" size="md" href={exported} download className="max-md:hidden">Export</Button>
          </div>
        }
      >
        <ViewTabs label="Views" items={views} />
        {registrations.length > 0 ? (
          <CreatorTable
            rows={registrations.map((user) => toRow(user, registrationsHref(filters, page, user.id)))}
            openId={openId}
            columns={{ received: column("received", "Received"), visitors: column("visitors", "Visitors"), support: column("support", "Last support"), joined }}
            reasonMax={REASON_MAX}
          />
        ) : (
          <p className="px-4 py-10 text-sm text-muted lg:px-8">
            {filters.q || filters.missing ? "No creators match. Try another word, or clear the search." : "No GitHub registrations yet."}
          </p>
        )}
        <Pager label="Creator pages" page={page} pages={pages} href={(n) => registrationsHref(filters, n)} />
      </AdminPage>
      {open && <CreatorPanel data={open} closeHref={registrationsHref(filters, page)} />}
    </div>
  );
}
