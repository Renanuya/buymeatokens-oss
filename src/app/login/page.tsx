import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { homePathFor } from "@/lib/access";
import { AppHeader } from "@/components/app-header";
import { Message } from "@/components/form-message";
import { GithubSignInButton } from "@/components/github-sign-in-button";
import { GithubSignInNote } from "@/components/github-sign-in-note";
import { LegalFooter } from "@/components/legal-footer";
import { SignedInHint } from "@/components/signed-in";
import { devLoginEnabled, githubConfigured } from "@/lib/config";
import { DEMO_DASHBOARD_LOGIN, DEMO_SETUP_LOGIN, sampleDemoEnabled } from "@/lib/demo-seed";
import { first, messageFor } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: true } };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  oauth: "GitHub login didn't go through. Please try again.",
  github_not_configured: "GitHub login isn't configured yet. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.",
  sample_name_taken: "That sample account name is already in use. Choose another login.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user));

  const query = await searchParams;
  const error = messageFor(ERRORS, first(query.error));
  const deleted = first(query.deleted) === "1";
  const github = githubConfigured();
  const dev = devLoginEnabled();

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <SignedInHint signedIn={false} />
      <main className="wrap grid flex-1 grid-cols-1 items-center gap-12 py-16 md:grid-cols-2 md:gap-10 lg:grid-cols-[1fr_400px] lg:gap-20">
        <div>
          {error && (
            <Message role="alert" className="mb-6">
              {error}
            </Message>
          )}
          {deleted ? (
            // The answer to "Delete my account" (src/app/dashboard/account/actions.ts), so it takes the headline.
            <>
              <h1 className="display text-display">
                Account
                <br />
                deleted.
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-prose">
                Your page is gone too. You can start again with GitHub any time.
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">Early access</p>
              <h1 className="display mt-4 text-display">
                Welcome
                <br />
                back.
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-prose">
                Sign in to your page, payments and README badge. New here? Just continue with GitHub, you&apos;ll
                pick your page name next.
              </p>
            </>
          )}
        </div>

        <div className="space-y-3">
          {github ? (
            <div className="space-y-3">
              <GithubSignInNote />
              <GithubSignInButton href="/api/auth/github" />
            </div>
          ) : (
            <Card inset="compact" className="text-sm text-muted">
              GitHub login isn&apos;t configured. Add <code className="font-mono text-ink">GITHUB_CLIENT_ID</code> and{" "}
              <code className="font-mono text-ink">GITHUB_CLIENT_SECRET</code> to{" "}
              <code className="font-mono text-ink">.env.local</code>.
            </Card>
          )}

          {dev && (
            <form action="/api/auth/dev" method="post">
              <Card inset="compact" className="space-y-3">
                <Field id="dev-name" label="Development login">
                  {(control) => <Input {...control} name="name" placeholder="any-name" defaultValue="demo" className="font-mono" />}
                </Field>
                <Button look="secondary" size="md" type="submit" className="w-full">
                  Continue without GitHub
                </Button>
              </Card>
            </form>
          )}

          {sampleDemoEnabled() && (
            <form action="/api/auth/dev" method="post">
              <Card inset="compact" className="space-y-3">
                <p className="label">Sample data</p>
                <Button look="secondary" size="md" type="submit" name="sample" value={DEMO_DASHBOARD_LOGIN} className="w-full">
                  Open sample dashboard
                </Button>
                <Button look="secondary" size="md" type="submit" name="sample" value={DEMO_SETUP_LOGIN} className="w-full">
                  Try guided setup
                </Button>
              </Card>
            </form>
          )}
        </div>
      </main>
      <LegalFooter />
    </div>
  );
}
