import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { Card, CardHead } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { TabLinks } from "@/components/ui/tab-links";
import { isAdmin } from "@/lib/access";
import { emailConfigured, testEmailRecipient } from "@/lib/email";
import { first } from "@/lib/format";
import { creatorEmail, getCreatorEmailRecipient, type CreatorEmailKind } from "@/lib/creator-emails";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "../../admin-page";
import { Nothing } from "../../section-card";
import { EmailTabs } from "../email-tabs";
import { EmailDesignPreview } from "./design-preview";
import { TestSendForm } from "./send-form";

export const metadata: Metadata = { title: "Admin · Email templates", robots: { index: false } };
export const dynamic = "force-dynamic";

const TEMPLATES: Record<CreatorEmailKind, { label: string; when: string }> = {
  welcome: { label: "Welcome", when: "Right after someone signs up with GitHub." },
  payment: { label: "Payment reminder", when: "One hour after signing up, if no payment method is connected. Nobody gets more than one reminder." },
  badge: { label: "Badge reminder", when: "One hour after signing up, if payments are connected but the README badge was never copied. Nobody gets more than one reminder." },
};
const KINDS = Object.keys(TEMPLATES) as CreatorEmailKind[];

export default async function EmailTemplatesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getCurrentUser();
  if (!viewer || !isAdmin(viewer)) notFound();
  const params = await searchParams;
  const kind = KINDS.find((k) => k === first(params.kind)) ?? "welcome";
  // The admin's own name and setup fill the template.
  const recipient = await getCreatorEmailRecipient(viewer.id);
  const email = recipient && creatorEmail(recipient, kind);
  const testTo = testEmailRecipient();
  const sender = process.env.EMAIL_FROM || "buymeatokens <hello@buymeatokens.com>";
  const from = email?.fromName ? `${email.fromName} <${/<([^>]+)>$/.exec(sender)?.[1] ?? sender}>` : sender;
  return (
    <AdminPage title="Emails" line="What creators get, filled with your own name and setup.">
      <EmailTabs current="templates" />
      <TabLinks
        label="Template"
        scroll={false}
        items={KINDS.map((k) => ({ href: `/admin/emails/templates${k === "welcome" ? "" : `?kind=${k}`}`, label: TEMPLATES[k].label, current: k === kind }))}
      />
      {email ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <Card as="section" inset="standard" aria-label={TEMPLATES[kind].label} className="lg:order-last lg:sticky lg:top-4 lg:col-span-4">
            <CardHead title={TEMPLATES[kind].label} />
            <dl className="mt-4 space-y-4 text-sm">
              <div><dt className="text-muted">Sent</dt><dd className="mt-1">{TEMPLATES[kind].when}</dd></div>
              <div><dt className="text-muted">Subject</dt><dd className="mt-1 wrap-anywhere">{email.subject}</dd></div>
              <div><dt className="text-muted">From</dt><dd className="mt-1 wrap-anywhere">{from}</dd></div>
            </dl>
            <div className="mt-5 border-t border-line pt-5">
              {testTo && emailConfigured() ? <TestSendForm key={kind} userId={viewer.id} kind={kind} testTo={testTo} /> : (
                <p className="text-sm text-muted">Test sends need an email provider and <code className="font-mono">EMAIL_TEST_TO</code> in the site&apos;s settings.</p>
              )}
            </div>
          </Card>
          <div className="min-w-0 space-y-4 lg:col-span-8">
            <EmailDesignPreview html={email.html} from={/^(.*?)\s*<[^>]+>$/.exec(from)?.[1]?.trim() || from} subject={email.subject} preheader={email.preheader} />
            <Card as="details" inset="standard" className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Plain text version
                <SolidGlyph name="chevron-down" className="size-3 shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed wrap-anywhere">{email.text}</pre>
              <div className="mt-4"><CopyButton value={email.text} label="Copy email text" /></div>
            </Card>
          </div>
        </div>
      ) : (
        <Card inset="none"><Nothing>Your own account has no email address to fill the templates with.</Nothing></Card>
      )}
    </AdminPage>
  );
}
