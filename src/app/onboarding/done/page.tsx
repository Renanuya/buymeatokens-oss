import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { BadgeBuilder } from "@/components/badge-builder";
import { LinkField } from "@/components/copy-field";
import { ShareButtons } from "@/components/share-buttons";
import { Button } from "@/components/ui/button";
import { appUrl } from "@/lib/config";
import { githubRepo } from "@/lib/profile";
import { readmeAnswerNotice } from "@/lib/readme-answer";
import { SETUP_STEPS, resumePath, setupProgress } from "@/lib/setup";
import { requireCreator } from "@/lib/session";
import { hasLivePaymentMethod, hasPaymentMethod } from "@/lib/users";
import { StepBody, StepHead } from "../step-head";
import { WaitingNote } from "../waiting-note";

export const metadata: Metadata = { title: "Your page is ready", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SetupDonePage({ searchParams }: Props) {
  const user = await requireCreator();
  if (setupProgress(user) < SETUP_STEPS.length) redirect(resumePath(user));

  const base = appUrl();
  const host = new URL(base).host;
  const pageUrl = `${base}/${user.username}`;

  if (!hasLivePaymentMethod(user)) {
    return (
      <StepBody>
        <div className="flex flex-col items-center text-center">
          <span className="setup-pop grid size-12 place-items-center rounded-[14px] bg-lilac text-ink">
            <SolidGlyph name="info" className="size-6" />
          </span>
          <h1 className="mt-6 font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.04em] sm:text-[32px]">
            Your page is a preview.
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted sm:text-[15px]">
            {hasPaymentMethod(user)
              ? "Payments are in test mode, so no real money comes in yet."
              : "Connect a payment method to start receiving support."}
          </p>
        </div>
        <WaitingNote />
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:grid sm:grid-cols-2">
          <Button look="secondary" href={`/${user.username}`}>
            Preview page
          </Button>
          <Button look="primary" href="/dashboard/stripe">
            Set up payments
          </Button>
        </div>
      </StepBody>
    );
  }

  const repo = githubRepo(user.projectUrl);
  // Back from "Add to README": how it went.
  const notice = readmeAnswerNotice(await searchParams, user.id, repo);

  return (
    <StepBody>
      <StepHead icon="check" title="Your page is live." intro="Share your link or add a badge to your README." />

      <div className="mt-8">
        <h2 className="mb-2 text-base font-semibold">Your link</h2>
        <LinkField href={pageUrl}>
          <span className="text-muted">{host}/</span>
          <span className="font-semibold text-ink">{user.username}</span>
        </LinkField>
        <ShareButtons url={pageUrl} className="mt-2.5" />
      </div>

      <div id="readme-badge" className="mt-6 scroll-mt-24 border-t border-line pt-6">
        <h2 className="mb-4 text-base font-semibold">README badge</h2>
        <BadgeBuilder
          username={user.username!}
          base={base}
          hasGoal={user.goalUnits !== null && user.goalStartedAt !== null}
          repo={repo}
          back="/onboarding/done"
          notice={notice}
        />
      </div>

      <WaitingNote />
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:grid sm:grid-cols-2">
        <Button look="secondary" href="/dashboard/settings">
          Customize page
        </Button>
        <Button look="primary" href={`/${user.username}`} className="group">
          Open page
          <SolidGlyph name="arrow-up-right" className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Button>
      </div>
    </StepBody>
  );
}
