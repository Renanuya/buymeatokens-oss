import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { first } from "@/lib/format";
import { listIntegrations, readmeFilter } from "@/lib/readme-integration";
import { README_LABELS, README_STATUSES } from "@/lib/readme-status";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "../admin-page";
import { Pager } from "../pager";
import { RowStatus } from "../row-status";
import { Nothing } from "../section-card";
import { When } from "../when";
import { ReadmeScanForm } from "./scan-form";

export const metadata: Metadata = { title: "Admin · README scan", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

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
    <AdminPage title="README scan" line="Links, badges and widgets in public GitHub READMEs. Copying a badge doesn't count as adding it.">
        <Card as="section" inset="standard" aria-label="Check repositories"><ReadmeScanForm /></Card>
        <div className="flex flex-wrap items-end gap-2">
          <form className="flex flex-wrap items-end gap-2">
            <Field id="readme-status" label="Integration status">
              {(control) => (
                <Select {...control} name="status" defaultValue={filter ?? ""}>
                  <option value="">All statuses</option><option value="outreach">Initial outreach eligible</option>
                  {README_STATUSES.map((s) => <option key={s} value={s}>{README_LABELS[s]}</option>)}
                </Select>
              )}
            </Field>
            <Button look="secondary" size="md" type="submit">Filter</Button>
          </form>
          <Button look="secondary" size="md" href={`/admin/readme/export?${suffix}`} download>Export filtered CSV</Button>
        </div>
        <p className="text-sm text-muted">Initial outreach includes only checked repositories that have never integrated. Failed, unchecked and previously integrated repositories are excluded.</p>
        <Card inset="none" className="overflow-hidden"><ul className="divide-y divide-line">
          {rows.slice(0, PAGE_SIZE).map((r) => (
            <li key={r.repo} className="flex flex-col justify-between gap-x-4 gap-y-3 px-5 py-3 sm:flex-row sm:px-6">
              <div className="grid min-w-0 justify-items-start gap-1 text-sm">
                <TextLink look="inline" href={`https://github.com/${r.repo}`} className="break-all" target="_blank" rel="noreferrer">{r.repo}</TextLink>
                <RowStatus state={r.status === "integrated" ? "on" : r.status === "check_failed" ? "warning" : "off"}>{README_LABELS[r.status]}</RowStatus>
                {r.usernames.length > 0 && <p className="text-note leading-5 break-words text-muted">Last detected creators: {r.usernames.join(", ")}</p>}
                {(r.checkedAt !== null || r.lastIntegratedAt !== null) && (
                  <p className="text-note leading-5 text-muted">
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
        {rows.length === 0 && <Nothing>No repositories match this filter.</Nothing>}
        <Pager label="Repository pages" page={page} more={rows.length > PAGE_SIZE} href={(n) => `?${suffix}page=${n}`} /></Card>
    </AdminPage>
  );
}
