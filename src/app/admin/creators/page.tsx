import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { REASON_MAX } from "@/lib/admin-panel";
import { ALL_REGISTRATIONS, MISSING_STEPS, registrationFilters, registrationOverview, type Registration, type RegistrationSort } from "@/lib/creator-activity";
import { first, formatDate, formatUsd, timeAgo } from "@/lib/format";
import { integrationRepo } from "@/lib/readme-integration";
import { getCurrentUser } from "@/lib/session";
import { AdminPage, ViewTabs } from "../admin-page";
import { Pager } from "../pager";
import { Nothing } from "../section-card";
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
    { value: "", href: registrationsHref({ ...filters, missing: "" }), label: "All", count: stats.registrations, current: !filters.missing },
    // An empty view is left out, unless someone is in it.
    ...MISSING_STEPS.filter((step) => missing[step] > 0 || filters.missing === step).map((step) => ({
      value: step, href: registrationsHref({ ...filters, missing: step }), label: MISSING[step], count: missing[step], current: filters.missing === step,
    })),
  ];
  return (
      <AdminPage
        title="Creators"
        line={filters.q
          ? <>{number(total)} matching “{filters.q}”. <TextLink look="inline" href={registrationsHref({ ...ALL_REGISTRATIONS, missing: filters.missing, sort: filters.sort })}>Clear</TextLink></>
          : `${number(stats.registrations)} GitHub accounts, ${number(stats.creatorPages)} with a page.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RegistrationSearch filters={filters} views={views} />
            <Button look="secondary" size="md" href={exported} download className="max-md:hidden">Export</Button>
          </div>
        }
      >
        <ViewTabs label="Views" className="max-sm:hidden" items={views} />
        {/* A creator opens beside the list where there is room for both. */}
        <div className={open ? "grid grid-cols-1 items-start gap-4 xl:grid-cols-12" : undefined}>
        {/* "clip" and not "hidden", which would stop the bar for the picked creators from sticking to the window. */}
        <Card inset="none" className={open ? "overflow-clip xl:col-span-8" : "overflow-clip"}>
        {registrations.length > 0 ? (
          <CreatorTable
            rows={registrations.map((user) => toRow(user, registrationsHref(filters, page, user.id)))}
            openId={openId}
            columns={{ received: column("received", "Received"), visitors: column("visitors", "Visitors"), support: column("support", "Last support"), joined }}
            reasonMax={REASON_MAX}
          />
        ) : (
          <Nothing>
            {filters.q || filters.missing ? "No creators match. Try another word, or clear the search." : "No GitHub registrations yet."}
          </Nothing>
        )}
        <Pager label="Creator pages" page={page} pages={pages} href={(n) => registrationsHref(filters, n)} />
        </Card>
        {open && <CreatorPanel data={open} closeHref={registrationsHref(filters, page)} />}
        </div>
      </AdminPage>
  );
}
