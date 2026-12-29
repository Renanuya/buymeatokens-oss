import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { LegalFooter } from "@/components/legal-footer";
import { accessCopy } from "@/lib/access-copy";
import { Avatar } from "@/components/avatar";
import { GithubSignInButton } from "@/components/github-sign-in-button";
import { GithubSignInNote } from "@/components/github-sign-in-note";
import { ArrowUpRight } from "@/components/icons";
import { homePathFor } from "@/lib/access";
import { githubConfigured } from "@/lib/config";
import { currentReferrer } from "@/lib/referral";
import { getCurrentUser } from "@/lib/session";
import type { User } from "@/lib/users";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";

export const metadata: Metadata = {
  title: "Create your page",
  description: "Create your buymeatokens support page, connect a payment method and let your project's users contribute toward your AI tools.",
  alternates: { canonical: "/apply" },
};
export const dynamic = "force-dynamic";

function InvitedBy({ referrer }: { referrer: User | null }) {
  if (!referrer) return null;
  return (
    <div className="mb-8 inline-flex items-center gap-3 rounded-full border border-line bg-lilac-soft py-1.5 pl-1.5 pr-4 text-sm">
      <Avatar name={referrer.displayName || referrer.username || "?"} url={referrer.avatarUrl} size="xs" round />
      <span>
        <span className="font-semibold">{referrer.displayName || referrer.username}</span> invited you.
      </span>
    </div>
  );
}

/**
 * Where a page starts: the GitHub button, which has to be on a phone's first screen, and what happens next. The address
 * is from when people applied for access; it stays because links and search results point to it.
 */
export default async function ApplyPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user));
  const referrer = await currentReferrer();
  const copy = accessCopy();
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader>
        <TextLink look="arrow" href="/login" className="whitespace-nowrap">
          <span className="hidden sm:inline">Have a page?</span> Log in <ArrowUpRight />
        </TextLink>
      </AppHeader>
      {/* One column on phones, with the card before the offer. From md the offer sits under the introduction, and the
          two are centred together beside the card by the empty rows around them. */}
      <main className="wrap grid flex-1 grid-cols-1 content-start py-8 md:grid-cols-2 md:grid-rows-[1fr_auto_auto_1fr] md:content-stretch md:gap-x-10 md:py-16 lg:grid-cols-[1fr_440px] lg:gap-x-20">
        <div className="md:row-start-2">
          <InvitedBy referrer={referrer} />
          <p className="eyebrow">{copy.label}</p>
          <h1 className="display mt-4 text-display">
            Create your
            <br />
            page.
          </h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-prose md:mt-6">
            People buy you AI tokens, the money goes straight to you. No platform fee. Setup takes about three minutes.
          </p>
        </div>
        <Card inset="standard" className="mt-6 space-y-5 md:col-start-2 md:row-span-full md:mt-0 md:self-center">
          <GithubSignInNote />
          <GithubSignInButton href={githubConfigured() ? "/api/auth/github" : "/login"} />
          <p className="text-sm leading-relaxed text-muted">
            Next, pick your page name and project, then choose how you get paid. The rest of your page can wait.
          </p>
        </Card>
        <p className="mt-6 max-w-md text-sm leading-relaxed text-muted md:row-start-3 md:mt-5">
          {copy.offer}{" "}
          <TextLink look="inline" href="/about#lifetime-free">Read the commitment</TextLink>.
        </p>
      </main>
      <LegalFooter />
    </div>
  );
}
