import type { Metadata } from "next";
import { LegalLinks } from "@/components/legal-footer";
import { Message } from "@/components/form-message";
import { CompactTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { hasCurrentConsent } from "@/lib/consent";
import { storedDiscordHint } from "@/lib/discord";
import { formatDate } from "@/lib/format";
import { contactEmail, legalValue } from "@/lib/legal/config";
import { legalCopy } from "@/lib/legal/copy";
import { exportPath } from "@/lib/payment-export";
import { paymentHistory } from "@/lib/payment-history";
import { requireCreator } from "@/lib/session";
import { MAX_ENDPOINTS, listEndpoints } from "@/lib/webhooks";
import { deletionConfirmationName } from "./confirm";
import { DeleteAccountRow } from "./delete-account";
import { DiscordWebhookForm } from "./discord-webhook-form";
import { LeaderboardToggle } from "./leaderboard-toggle";
import { PaymentHistory } from "./payment-history";
import { OpeningRow, SettingRow, SettingsGroup } from "./settings-rows";
import { StreamAlerts } from "./stream-alerts";
import { SupportEmailToggle } from "./support-email-toggle";
import { WebhookEndpoints } from "./webhook-endpoints";

export const metadata: Metadata = { title: { absolute: "Account · buymeatokens" }, robots: { index: false, follow: false } };

// Reachable even while the Terms dialog is open elsewhere in the dashboard, so a creator who doesn't accept can
// still take their records with them or delete their account.
export default async function AccountPage() {
  const user = await requireCreator();
  const email = contactEmail();
  const [endpoints, history] = await Promise.all([listEndpoints(user.id), paymentHistory(user.id)]);
  const discordHint = storedDiscordHint(user.discordWebhookEnc);
  const discordStopped = user.discordFailedAt !== null && !discordHint;
  const copy = legalCopy();
  const download = { href: exportPath(user.username), download: true, look: "secondary", size: "xs", "aria-label": copy.exportButton } as const;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <CompactTitle title="Account" />

      <SettingsGroup title="Notifications">
        <SettingRow
          id="emails"
          title="Emails about new support"
          line={
            user.email ? (
              <>One per payment, bundled on busy days. Sent to <span className="text-ink">{user.email}</span>.</>
            ) : (
              <>We don&apos;t have your email yet. It comes from GitHub the next time you sign in.</>
            )
          }
          control={<SupportEmailToggle on={user.supportEmails} />}
        />
        <OpeningRow
          id="discord"
          title="Discord"
          status={discordHint && <><Status state="on" /> Connected</>}
          line="Posts the supporter's name, tokens and message, as on your page."
          notice={
            discordStopped && (
              <Message role="alert">
                Your webhook stopped working. Discord says it no longer exists, so we disconnected it. Connect a new one.
              </Message>
            )
          }
          action={discordHint ? "Change" : "Connect"}
        >
          <DiscordWebhookForm hint={discordHint} />
        </OpeningRow>
        <OpeningRow
          id="stream-alerts"
          title="Stream alerts"
          status={user.alertsEnabled && <><Status state="on" /> On</>}
          line="Shows new support on your stream, in OBS or Streamlabs."
          action={user.alertsEnabled ? "Change" : "Set up"}
        >
          <StreamAlerts enabled={user.alertsEnabled} />
        </OpeningRow>
      </SettingsGroup>

      <SettingsGroup title="Visibility">
        <OpeningRow
          id="leaderboard"
          title="Show my project on the leaderboard"
          line="Shows everyone your name, avatar, supporter count and how much you received. On by default; turn it off any time."
          notice={
            user.leaderboardOptIn &&
            user.hideNumbers && (
              <p className="text-note text-muted">
                You aren&apos;t on it now, because your support numbers are hidden.{" "}
                <TextLink look="inline" href="/dashboard/settings#support-numbers">Change that on the Page tab</TextLink>.
              </p>
            )
          }
          control={<LeaderboardToggle on={user.leaderboardOptIn} />}
        >
          The <TextLink look="inline" href="/leaderboard">public leaderboard</TextLink> lists the tokens you received in the last day,
          week, month and all time. 1M AI tokens = $1, so they show what you received in each.
        </OpeningRow>
      </SettingsGroup>

      <SettingsGroup title="Payment history">
        <PaymentHistory history={history} />
        <OpeningRow
          title="All your payments"
          line="As a CSV file, before fees. Keep it for your tax records."
          control={<Button {...download}>Download</Button>}
        >
          <p>{copy.exportCoverage}</p>
          <p className="mt-3">
            Refunded and reversed payments stay in the file. For what you kept, subtract the refunded amounts and leave out the
            reversed payments. Refunds in Stripe show within a day if your key can read them, up to 180 days after the payment. We
            don&apos;t hear about disputes in Stripe, or about PayPal reversals that were canceled later.
          </p>
        </OpeningRow>
      </SettingsGroup>

      <SettingsGroup title="Data">
        <SettingRow
          title="Terms and privacy"
          line={
            hasCurrentConsent(user) && user.termsAcceptedAt !== null && user.ageConfirmedAt !== null ? (
              <>
                Version {user.termsVersion}, accepted {formatDate(user.termsAcceptedAt)}. You confirmed you&apos;re 18 or older.
              </>
            ) : (
              <>
                You haven&apos;t accepted the current version. Your page stays online, but you can&apos;t change it until you accept in the
                dialog on any other dashboard page.
              </>
            )
          }
          control={<LegalLinks className="flex basis-full flex-wrap gap-x-4 gap-y-1 text-note sm:basis-auto" />}
        />
      </SettingsGroup>

      <SettingsGroup title="Developers">
        <OpeningRow
          id="webhooks"
          title="Webhooks"
          status={
            endpoints.length > 0 &&
            (endpoints.every((e) => e.status === "active") ? (
              <><Status state="on" /> {endpoints.length} of {MAX_ENDPOINTS}</>
            ) : (
              <><Status state="warning" /> Needs attention</>
            ))
          }
          line="Signed events to your own server when a payment is confirmed or reversed."
          action={endpoints.length ? "Manage" : "Set up"}
        >
          <WebhookEndpoints endpoints={endpoints} max={MAX_ENDPOINTS} />
        </OpeningRow>
      </SettingsGroup>

      <Card inset="none" as="section" className="mt-14">
        <DeleteAccountRow confirmName={deletionConfirmationName(user)}>
          <div className="space-y-4 text-sm leading-relaxed text-muted">
            <p className="text-ink">
              This deletes your page, your profile, your payment settings (PayPal email, wallet address and the saved Stripe key)
              and the support records shown on your page. Your page goes offline right away. This can&apos;t be undone.
            </p>
            <div className="flex items-center justify-between gap-4 rounded-xl bg-tile px-4 py-3">
              <p>Need your payment history? Download it first.</p>
              <Button {...download}>Download</Button>
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-note">
              <li>Money you already received stays in your own PayPal, Stripe or wallet.</li>
              <li>USDC transfers on Base are public. Nobody can delete them.</li>
              <li>
                We never stored your GitHub access token. You can remove our access in{" "}
                <TextLink look="inline" href="https://github.com/settings/applications" target="_blank" rel="noopener noreferrer">
                  GitHub settings
                </TextLink>
                .
              </li>
              <li>
                You can also ask us by email:{" "}
                {email ? (
                  <TextLink look="inline" href={`mailto:${email}`}>{email}</TextLink>
                ) : (
                  <span className="font-mono text-ink">{legalValue("CONTACT_EMAIL")}</span>
                )}
              </li>
            </ul>
          </div>
        </DeleteAccountRow>
      </Card>
    </div>
  );
}
