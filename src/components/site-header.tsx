import Link from "next/link";
import { ArrowUpRight } from "./icons";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { SignedInHint } from "./signed-in";
import { SignedInSwitch } from "./signed-in-switch";
import { SiteNav } from "./site-nav";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "/roadmap", label: "Roadmap" },
  { href: "/directory", label: "Directory" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/blog", label: "Blog" },
];

const CTA = "hidden whitespace-nowrap min-[25rem]:inline-flex";

// Use the same text-relative breakpoints in the bar and menu, including when the browser enlarges text.
const WITH_BUTTON = "min-[25rem]:hidden";
const WITH_LOG_IN = "md:hidden";

/** The marketing header. Signed-in visitors get a single Dashboard action. */
export function SiteHeader() {
  return (
    <header className="border-b border-line print:hidden">
      <div className="wrap relative flex h-17 items-center justify-between gap-3 md:h-21 md:gap-6 big-text:px-2">
        <Logo />
        <div className="flex items-center gap-3 md:gap-10">
          <SiteNav links={LINKS} />
          <div className="flex items-center gap-3 md:gap-6">
            <SignedInSwitch
              signedOut={
                <>
                  <Link href="/login" className="hidden whitespace-nowrap text-note font-medium transition hover:opacity-60 md:block">
                    Log in
                  </Link>
                  <Button look="primary" size="sm" href="/apply" className={CTA}>
                    <span className="sm:hidden">Create page</span>
                    <span className="hidden sm:inline">Create your page</span> <ArrowUpRight className="size-3" />
                  </Button>
                  <MobileMenu
                    links={[
                      ...LINKS,
                      { href: "/apply", label: "Create your page", className: WITH_BUTTON },
                      { href: "/login", label: "Log in", className: WITH_LOG_IN },
                    ]}
                  />
                </>
              }
              signedIn={
                <>
                  <Button look="primary" size="sm" href="/dashboard" className={CTA}>
                    Dashboard <ArrowUpRight className="size-3" />
                  </Button>
                  <MobileMenu links={[...LINKS, { href: "/dashboard", label: "Dashboard", className: WITH_BUTTON }]} />
                </>
              }
            />
            <SignedInHint />
          </div>
        </div>
      </div>
    </header>
  );
}
