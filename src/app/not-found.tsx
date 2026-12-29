import { AppHeader } from "@/components/app-header";
import { ArrowUpRight } from "@/components/icons";
import { LegalFooter } from "@/components/legal-footer";
import { NOT_FOUND_METADATA } from "@/lib/seo";
import { Button } from "@/components/ui/button";

export const metadata = NOT_FOUND_METADATA;

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <main className="wrap flex flex-1 flex-col justify-center py-20">
        <p className="eyebrow">404</p>
        <h1 className="display mt-6 text-display">
          Nothing
          <br />
          here yet.
        </h1>
        <p className="mt-8 max-w-md text-lg leading-relaxed text-ink/75">
          This page doesn&apos;t exist, or the creator hasn&apos;t set it up yet.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Button look="primary" size="xl" href="/">
            Back home <ArrowUpRight />
          </Button>
          <Button look="secondary" size="xl" href="/directory">
            Browse projects
          </Button>
        </div>
      </main>
      <LegalFooter />
    </div>
  );
}
