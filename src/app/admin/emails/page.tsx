import type { Metadata } from "next";
import type { ComponentProps } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { PAYMENT_QUERY_MAX } from "@/lib/admin-panel";
import { emailConfigured, liveEmailEnabled } from "@/lib/email";
import { EMAIL_KINDS, EMAIL_STATES, emailFilters, listEmails, type EmailFilters, type EmailState, type SentEmail } from "@/lib/email-log";
import { first } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { AdminPage, FilterTabs } from "../admin-page";
import { Pager } from "../pager";
import { RowStatus } from "../row-status";
import { Nothing } from "../section-card";
import { When } from "../when";
import { EmailTabs } from "./email-tabs";

export const metadata: Metadata = { title: "Admin · Emails", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATE: Record<EmailState, string> = { all: "All", sent: "Sent", failed: "Failed", unsure: "Not confirmed" };
const DOT: Record<SentEmail["state"], ComponentProps<typeof RowStatus>["state"]> = { sent: "on", failed: "warning", unsure: "off" };

function emailsHref({ creator, state, kind }: EmailFilters, page = 1): string {
  const params = new URLSearchParams();
  if (creator) params.set("creator", creator);
  if (state !== "all") params.set("state", state);
  if (kind) params.set("kind", kind);
  if (page > 1) params.set("page", String(page));
  return `/admin/emails${params.size ? `?${params}` : ""}`;
}

function emailName({ kind, reminder, payments }: SentEmail): string {
  if (kind === "reminder" && reminder) return reminder === "payment" ? "Payment reminder" : "Badge reminder";
  if (kind === "support" && payments > 1) return `${EMAIL_KINDS.support} (${payments.toLocaleString("en-US")} payments)`;
  return EMAIL_KINDS[kind];
}

function EmailTable({ emails }: { emails: SentEmail[] }) {
  const cell = "px-3 py-3 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6";
  const focus = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
  const creatorHref = (email: SentEmail) => `/admin/creators/${encodeURIComponent(email.creator.id)}`;
  const tries = (email: SentEmail) => (email.attempts > 1 ? `${email.attempts.toLocaleString("en-US")} tries` : null);
  return (
    <>
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-line text-muted">
          <tr>
            <th scope="col" className={`font-medium ${cell}`}>Creator</th>
            <th scope="col" className={`font-medium ${cell}`}>Email</th>
            <th scope="col" className={`font-medium ${cell}`}>Status</th>
            <th scope="col" className={`text-right font-medium ${cell}`}>When</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {emails.map((email) => (
            <tr key={email.key} className="transition-colors hover:bg-tile">
              <td className={cell}>
                <Link href={creatorHref(email)} className={`flex w-fit items-center gap-3 font-semibold hover:underline ${focus}`}>
                  <Avatar name={email.creator.name} url={email.creator.avatarUrl} className="size-8 text-xs" />
                  <span className="wrap-anywhere">{email.creator.name}</span>
                </Link>
              </td>
              <td className={cell}>{emailName(email)}</td>
              <td className={cell}>
                <RowStatus state={DOT[email.state]}>{STATE[email.state]}</RowStatus>
                {tries(email) && <span className="ml-2 text-muted">{tries(email)}</span>}
              </td>
              <td className={`whitespace-nowrap text-right text-muted ${cell}`}><When at={email.at} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-line text-sm md:hidden">
        {emails.map((email) => (
          <li key={email.key} className="flex items-start gap-3 px-5 py-3">
            <Avatar name={email.creator.name} url={email.creator.avatarUrl} className="size-9 text-xs" />
            <div className="min-w-0 flex-1">
              <Link href={creatorHref(email)} className={`font-semibold wrap-anywhere ${focus}`}>{email.creator.name}</Link>
              <p className="text-muted">{emailName(email)}</p>
            </div>
            <div className="grid shrink-0 justify-items-end gap-1">
              <RowStatus state={DOT[email.state]}>{STATE[email.state]}</RowStatus>
              <p className="text-muted"><When at={email.at} /></p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default async function EmailsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const filters = emailFilters(params);
  const { emails, counts, page, pages } = await listEmails(filters, Number(first(params.page) ?? 1));
  const off = !emailConfigured() ? "Email sending isn't set up yet, so nothing goes out." : !liveEmailEnabled() ? "Emails to creators are switched off here. Only test sends go out." : null;
  return (
    <AdminPage
      title="Emails"
      line={off ?? "Every email the site sent to creators, newest first."}
      actions={
        <form key={emailsHref(filters)} action="/admin/emails" role="search" className="grid grid-cols-2 items-center gap-2 sm:flex">
          <div className="col-span-2 sm:w-60"><Input type="search" name="creator" defaultValue={filters.creator} maxLength={PAYMENT_QUERY_MAX} placeholder="Page address or login" aria-label="Creator" /></div>
          {filters.state !== "all" && <input type="hidden" name="state" value={filters.state} />}
          <Select name="kind" defaultValue={filters.kind} aria-label="Email">
            <option value="">Every email</option>
            {Object.entries(EMAIL_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Button type="submit" look="secondary" size="md">Filter</Button>
          {(filters.creator || filters.kind) && <TextLink href={emailsHref({ ...filters, creator: "", kind: "" })} look="quiet">Clear</TextLink>}
        </form>
      }
    >
      <EmailTabs current="sent" />
      <FilterTabs label="Status" items={EMAIL_STATES.map((state) => ({ href: emailsHref({ ...filters, state }), label: STATE[state], count: counts[state], current: state === filters.state }))} />
      {filters.state === "failed" && counts.failed > 0 && (
        <p className="max-w-prose text-sm text-muted">The email provider refused these. Each one is tried up to three times, five minutes apart.</p>
      )}
      {filters.state === "unsure" && counts.unsure > 0 && (
        <p className="max-w-prose text-sm text-muted">The email provider didn&apos;t say whether these went out. They are never sent again, so nobody gets the same email twice.</p>
      )}
      <Card inset="none" className="overflow-hidden">
        {emails.length ? <EmailTable emails={emails} /> : <Nothing>{filters.creator || filters.kind || filters.state !== "all" ? "No emails match." : "No emails have been sent yet."}</Nothing>}
        <Pager label="Email pages" page={page} pages={pages} href={(n) => emailsHref(filters, n)} />
      </Card>
    </AdminPage>
  );
}
