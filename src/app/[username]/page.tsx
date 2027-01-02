import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { CreatorLook } from "@/components/creator-look";
import { CreatorPageBody, SUPPORTERS_MAX, SUPPORTERS_SHOWN } from "@/components/creator-page";
import { CreatorPageCta } from "@/components/creator-page-cta";
import { Message } from "@/components/form-message";
import { SiteFooter } from "@/components/site-footer";
import { VisitorLanguage } from "@/components/visitor-language";
import { Notice } from "@/components/ui/notice";
import { loadCreatorPage } from "@/lib/creator-page-data";
import { first, messageFor } from "@/lib/format";
import { visitorT } from "@/lib/i18n/server";
import type { Text } from "@/lib/i18n/text";
import { redirectOldHandle } from "@/lib/handle-redirect";
import { NOT_FOUND_METADATA } from "@/lib/seo";
import { pageMode } from "@/lib/page-mode";
import { getCurrentUser } from "@/lib/session";
import { pageCreator } from "@/lib/page-creator";
import { shownLook } from "@/lib/users";
import { clampInt } from "@/lib/validation";
import { ReportPage } from "./report-page";
import { VisitBeacon } from "./visit-beacon";
import { plainText, wordCut } from "@/lib/creator-card";

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const ERRORS: Record<string, Text> = {
  checkout: "We couldn't open checkout. Please try again in a moment.",
  setup: "This creator hasn't finished setting up payments yet.",
  busy: "A lot of payments were started from your connection. Please try again in an hour.",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const creator = await pageCreator((await params).username);
  if (!creator?.username) return NOT_FOUND_METADATA;
  const t = await visitorT();
  const name = creator.displayName || creator.username;
  const title = t("Buy {name} some AI tokens", { name });
  const description =
    wordCut(plainText(creator.bio), 200) ||
    (creator.projectName ? `${t("{name} is building {project}.", { name, project: creator.projectName })} ` : "") +
      t("Support {name} by buying them AI tokens.", { name });
  return {
    title,
    description,
    // The preview image is the creator's own card (./opengraph-image.tsx and ./twitter-image.tsx), added by Next.
    openGraph: { title, description, type: "profile", siteName: "buymeatokens" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CreatorPage({ params, searchParams }: Props) {
  const requested = (await params).username;
  const creator = await pageCreator(requested);
  if (!creator?.username) notFound();
  const query = await searchParams;
  redirectOldHandle(requested, creator.username, "", query);

  // "Show more" under the supporters asks for a longer list.
  const supporters = clampInt(first(query.supporters), SUPPORTERS_SHOWN, SUPPORTERS_MAX, SUPPORTERS_SHOWN);
  const t = await visitorT();
  const [page, viewer] = await Promise.all([loadCreatorPage(creator, supporters, t), getCurrentUser().catch(() => null)]);
  const error = messageFor(ERRORS, first(query.error));
  const paypalThanks = first(query.paid) === "paypal";

  return (
    <VisitorLanguage language={t.language} className="flex min-h-dvh flex-col">
      <AppHeader>
        <CreatorPageCta viewer={viewer} creatorId={creator.id} />
      </AppHeader>

      <CreatorLook look={shownLook(creator)} className="flex-1">
        <main className="wrap pb-24">
          {/* A test key makes only cards a test: with PayPal connected, the page still takes real money. */}
          {creator.stripeKeyEnc && creator.stripeMode === "test" && (
            <Notice className="mt-6">
              <span className="font-semibold">{t(pageMode(creator) === "test" ? "Test mode:" : "Cards are in test mode.")}</span>{" "}
              {t.rich(
                pageMode(creator) === "test"
                  ? "no real money moves. Pay with card {number}, any future date and any CVC."
                  : "Other payments are real. To test, pay with card {number}, any future date and any CVC.",
                { number: <span className="font-mono">4242 4242 4242 4242</span> },
              )}
            </Notice>
          )}
          {paypalThanks && (
            <Message tone="success" role="status" className="mt-6">
              {t("Thank you for the fuel! Your PayPal payment shows up here as soon as PayPal confirms it, usually within a minute.")}
            </Message>
          )}
          {error && (
            <Message role="alert" className="mt-6">
              {t(error)}
            </Message>
          )}

          {/* The creator sees like and reply buttons on supporters' messages. */}
          <CreatorPageBody
            page={page}
            owner={viewer?.id === creator.id}
            action={viewer?.id !== creator.id && <ReportPage username={creator.username} name={page.name} />}
          />
          <VisitBeacon username={creator.username} skip={viewer?.id === creator.id} />
        </main>
      </CreatorLook>

      <SiteFooter languages />
    </VisitorLanguage>
  );
}
