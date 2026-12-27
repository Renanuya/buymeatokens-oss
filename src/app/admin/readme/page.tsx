import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { isAdmin } from "@/lib/access";
import { first, timeAgo } from "@/lib/format";
import { listIntegrations, readmeFilter } from "@/lib/readme-integration";
import { README_LABELS, README_STATUSES } from "@/lib/readme-status";
import { getCurrentUser } from "@/lib/session";
import { ReadmeScanForm } from "./scan-form";

export const metadata: Metadata = { title: "Admin · README integrations", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

/** "3h ago", with the exact time in UTC on hover. */
function When({ at }: { at: number }) {
  const iso = new Date(at).toISOString();
  return <time dateTime={iso} title={iso}>{timeAgo(at)}</time>;
}

export default async function ReadmeAdminPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const filter = readmeFilter(first(params.status));
  const requested = Number(first(params.page) ?? 1);
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 1_000_000) : 1;
  const rows = await listIntegrations(filter, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE);
  const suffix = filter ? `status=${filter}&` : "";
  return (
      <main className="wrap max-w-5xl space-y-8 py-10 md:py-14">
        <div>
          <h1 className="display text-4xl sm:text-5xl">README integrations.</h1>
          <p className="mt-3 text-sm text-muted">Track links, badges and widgets in public GitHub READMEs. Copying a badge does not count as integration.</p>
        </div>
        <section className="card p-5 sm:p-7" aria-label="Check repositories"><ReadmeScanForm /></section>
        <div className="flex flex-wrap items-end gap-3">
          <form className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="readme-status" className="label">Integration status</label>
              <Select id="readme-status" name="status" defaultValue={filter ?? ""}>
                <option value="">All statuses</option><option value="outreach">Initial outreach eligible</option>
                {README_STATUSES.map((s) => <option key={s} value={s}>{README_LABELS[s]}</option>)}
              </Select>
            </div>
            <Button look="secondary" size="md" type="submit">Filter</Button>
          </form>
          <Button look="secondary" size="md" href={`/admin/readme/export?${suffix}`} download>Export filtered CSV</Button>
        </div>
        <p className="text-sm text-muted">Initial outreach includes only checked repositories that have never integrated. Failed, unchecked and previously integrated repositories are excluded.</p>
        <ul className="divide-y divide-line border-y border-line">
          {rows.slice(0, PAGE_SIZE).map((r) => (
            <li key={r.repo} className="flex flex-col justify-between gap-4 py-5 sm:flex-row">
              <div className="min-w-0 space-y-2 text-sm">
                <a href={`https://github.com/${r.repo}`} className="break-all font-semibold text-accent-text hover:underline" target="_blank" rel="noreferrer">{r.repo}</a>
                <p className="font-semibold">{README_LABELS[r.status]}</p>
                {r.usernames.length > 0 && <p className="break-words text-muted">Last detected creators: {r.usernames.join(", ")}</p>}
                {(r.checkedAt !== null || r.lastIntegratedAt !== null) && (
                  <p className="text-muted">
                    {r.checkedAt !== null && <>Checked <When at={r.checkedAt} /></>}
                    {r.checkedAt !== null && r.lastIntegratedAt !== null && " · "}
                    {r.lastIntegratedAt !== null && <>Last integrated <When at={r.lastIntegratedAt} /></>}
                  </p>
                )}
              </div>
              <div className="sm:max-w-xs"><ReadmeScanForm repo={r.repo} /></div>
            </li>
          ))}
        </ul>
        {rows.length === 0 && <p className="text-sm text-muted">No repositories match this filter.</p>}
        <nav className="flex justify-between gap-4" aria-label="Repository pages">
          {page > 1 ? <Button look="secondary" size="sm" href={`?${suffix}page=${page - 1}`}>Previous</Button> : <span />}
          {rows.length > PAGE_SIZE && <Button look="secondary" size="sm" href={`?${suffix}page=${page + 1}`}>Next</Button>}
        </nav>
      </main>
  );
}
