import type { ReactNode } from "react";
import { AppHeader } from "./app-header";
import { Button, buttonClass } from "./ui/button";

/** What a visitor sees when a page crashes; src/app/error.tsx and global-error.tsx show it. */
export function CrashPage({ footer }: { footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <title>Something went wrong · buymeatokens</title>
      <AppHeader />
      <main className="wrap flex flex-1 flex-col justify-center py-20">
        <h1 className="display text-display">
          Something
          <br />
          went wrong.
        </h1>
        <p className="mt-8 max-w-md text-lg leading-relaxed text-ink/75">This page didn&apos;t load. Please try again in a moment.</p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          {/* Both load a fresh document instead of using React's retry or the router: that also recovers from a script
              that is gone after a new release, or from state that would crash the page again. */}
          <Button look="primary" size="xl" type="button" onClick={() => window.location.reload()}>
            Try again
          </Button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className={buttonClass("secondary", "xl")}>
            Back home
          </a>
        </div>
      </main>
      {footer}
    </div>
  );
}
