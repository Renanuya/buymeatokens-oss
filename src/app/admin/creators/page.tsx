import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { isAdmin } from "@/lib/access";
import { registrationFilters, registrationOverview } from "@/lib/creator-activity";
import { first } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "../admin-page";
import { Pager } from "../pager";
import { RegistrationSearch, registrationsHref } from "../registration-search";
import { CreatorRows } from "./creator-rows";

export const metadata: Metadata = { title: "Admin · Creators", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CreatorsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const filters = registrationFilters(params);
  const narrowed = Boolean(filters.q || filters.missing);
  const { stats, missing, registrations, total, page, pages } = await registrationOverview(Number(first(params.page) ?? 1), filters);
  return (
    <AdminPage
      title="Creators"
      line={`${narrowed ? `${total.toLocaleString("en-US")} of ${stats.registrations.toLocaleString("en-US")} GitHub accounts` : `${stats.registrations.toLocaleString("en-US")} GitHub accounts, ${stats.creatorPages.toLocaleString("en-US")} with a page`}. Open one to see and manage it.`}
    >
      <section aria-label="Creators">
        <RegistrationSearch filters={filters} missing={missing} />
        <Card inset="none" className="overflow-hidden">
          {registrations.length > 0 ? (
            <>
              <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_7rem] gap-x-4 border-b border-line px-5 py-3 text-sm font-semibold text-muted md:grid" aria-hidden="true">
                <span>Creator</span><span>Setup</span><span>Received</span><span>Joined</span>
              </div>
              <CreatorRows users={registrations} />
            </>
          ) : (
            <p className="px-5 py-8 text-sm text-muted">
              {narrowed ? "No creators match. Try another word, or clear the search." : "No GitHub registrations yet."}
            </p>
          )}
        </Card>
        <Pager label="Creator pages" page={page} pages={pages} href={(n) => registrationsHref(filters, n)} />
      </section>
    </AdminPage>
  );
}
