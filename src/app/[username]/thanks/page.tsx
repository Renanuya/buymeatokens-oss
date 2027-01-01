import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ArrowUpRight, TokenTile } from "@/components/icons";
import { LegalFooter } from "@/components/legal-footer";
import { PageTitle } from "@/components/page-title";
import { getDonationBySessionId } from "@/lib/donations";
import { first, formatTokens, formatUsd } from "@/lib/format";
import { redirectOldHandle } from "@/lib/handle-redirect";
import { syncDonation } from "@/lib/reconcile";
import { reportError } from "@/lib/ops";
import { getUserByUsername } from "@/lib/users";
import { VisitorLanguage } from "@/components/visitor-language";
import { visitorT } from "@/lib/i18n/server";
import { Button } from "@/components/ui/button";

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const creator = await getUserByUsername((await params).username);
  const t = await visitorT();
  return { title: creator?.username ? t("Thank you") : "Not found", robots: { index: false, follow: true } };
}

export default async function ThanksPage({ params, searchParams }: Props) {
  const requested = (await params).username;
  // Also for a page hidden while this supporter was paying: their payment still gets confirmed.
  const creator = await getUserByUsername(requested);
  if (!creator?.username) notFound();
  const query = await searchParams;
  redirectOldHandle(requested, creator.username, "/thanks", query);

  const sessionId = first(query.session_id);
  const found = sessionId ? await getDonationBySessionId(sessionId) : null;
  const donation = found && found.creatorId === creator.id ? found : null;

  let status = donation?.status ?? null;
  if (donation && (status === "pending" || status === "expired")) {
    try {
      status = await syncDonation(donation, creator);
    } catch (error) {
      await reportError("[thanks]", error);
    }
  }

  const t = await visitorT();
  const name = creator.displayName || creator.username;
  const paid = donation && status === "paid";
  const pending = donation && status === "pending";

  return (
    <VisitorLanguage language={t.language} className="flex min-h-dvh flex-col">
      <AppHeader />
      <main className="wrap flex flex-1 flex-col justify-center py-20">
        <PageTitle
          eyebrow={paid ? t("Payment complete") : pending ? t("Processing") : "buymeatokens"}
          title={
            paid ? (
              <>
                {t("Thank you.")}
                <br />
                <TokenTile className="mr-[0.14em] h-[0.8em] w-[1em] -translate-y-[0.06em]" />
                {t("AI tokens funded.")}
              </>
            ) : pending ? (
              t.rich("Almost{br}there.", { br: <br /> })
            ) : (
              t.rich("Thanks for{br}stopping by.", { br: <br /> })
            )
          }
        >
          {paid && donation
            ? t("You just bought {name} {units} AI tokens ({amount}). That's real fuel for their next build.", {
                name,
                units: formatTokens(donation.units),
                amount: formatUsd(donation.amountCents),
              })
            : pending
              ? t("Your payment is still processing. It will show up on {name}'s page in a few minutes.", { name })
              : t("We couldn't find a completed payment for this visit.")}
        </PageTitle>
        <div className="mt-8">
          <Button look="primary" size="xl" href={`/${creator.username}`} className="max-w-full">
            <span className="min-w-0 [overflow-wrap:anywhere]">{t("Back to {name}", { name })}</span>
            <ArrowUpRight />
          </Button>
        </div>
      </main>
      <LegalFooter languages />
    </VisitorLanguage>
  );
}
