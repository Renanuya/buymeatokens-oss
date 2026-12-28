import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { CreatorPageBody, SUPPORTERS_MAX, SUPPORTERS_SHOWN } from "@/components/creator-page";
import { CreatorPageCta } from "@/components/creator-page-cta";
import { Message } from "@/components/form-message";
import { SiteFooter } from "@/components/site-footer";
import { loadCreatorPage } from "@/lib/creator-page-data";
import { first, messageFor } from "@/lib/format";
import { redirectOldHandle } from "@/lib/handle-redirect";
import { NOT_FOUND_METADATA } from "@/lib/seo";
import { pageMode } from "@/lib/page-mode";
import { getCurrentUser } from "@/lib/session";
import { pageCreator } from "@/lib/page-creator";
import { clampInt } from "@/lib/validation";
import { ReportPage } from "./report-page";
import { VisitBeacon } from "./visit-beacon";

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const ERRORS: Record<string, string> = {
  checkout: "We couldn't open checkout. Please try again in a moment.",
  setup: "This creator hasn't finished setting up payments yet.",
  busy: "A lot of payments were started from your connection. Please try again in an hour.",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const creator = await pageCreator((await params).username);
  if (!creator?.username) return NOT_FOUND_METADATA;
  const title = `Buy ${creator.displayName || creator.username} some AI tokens`;
  const description =
    creator.bio ||
    (creator.projectName ? `${creator.displayName || creator.username} is building ${creator.projectName}. ` : "") +
      `Support ${creator.displayName || creator.username} by buying them AI tokens.`;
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
  const [page, viewer] = await Promise.all([loadCreatorPage(creator, supporters), getCurrentUser().catch(() => null)]);
  const error = messageFor(ERRORS, first(query.error));
  const paypalThanks = first(query.paid) === "paypal";

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader>
        <CreatorPageCta viewer={viewer} creatorId={creator.id} />
      </AppHeader>

      <main className="wrap flex-1 pb-24">
        {/* A test key makes only cards a test: with PayPal connected, the page still takes real money. */}
        {creator.stripeKeyEnc && creator.stripeMode === "test" && (
          <p className="mt-6 rounded-xl border border-iris/25 bg-lilac-soft px-4 py-3 text-sm text-ink">
            {pageMode(creator) === "test" ? (
              <>
                <span className="font-semibold">Test mode:</span> no real money moves. Pay with card{" "}
              </>
            ) : (
              <>
                <span className="font-semibold">Cards are in test mode.</span> Other payments are real. To test, pay with card{" "}
              </>
            )}
            <span className="font-mono">4242 4242 4242 4242</span>, any future date and any CVC.
          </p>
        )}
        {paypalThanks && (
          <Message tone="success" role="status" className="mt-6">
            Thank you for the fuel! Your PayPal payment shows up here as soon as PayPal confirms it, usually within a
            minute.
          </Message>
        )}
        {error && (
          <Message role="alert" className="mt-6">
            {error}
          </Message>
        )}

        {/* The creator sees like and reply buttons on supporters' messages. */}
        <CreatorPageBody page={page} owner={viewer?.id === creator.id} />
        {viewer?.id !== creator.id && (
          <p className="mt-12">
            <ReportPage username={creator.username} name={creator.displayName || creator.username} />
          </p>
        )}
        <VisitBeacon username={creator.username} skip={viewer?.id === creator.id} />
      </main>

      <SiteFooter />
    </div>
  );
}
