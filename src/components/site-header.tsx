import Link from "next/link";
import { ArrowUpRight } from "./icons";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { SignedInHint } from "./signed-in";
import { SignedInSwitch } from "./signed-in-switch";
import { SiteNav } from "./site-nav";

const LINKS = [
  { href: "/roadmap", label: "Roadmap" },
  { href: "/directory", label: "Directory" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/blog", label: "Blog" },
];

const CTA =
  "btn-dark hidden gap-2.5 whitespace-nowrap py-2 pl-4 pr-3 text-[12px] min-[25rem]:inline-flex md:gap-4 md:py-2.5 md:pl-5 md:pr-4 md:text-[13px]";

// Use the same text-relative breakpoints in the bar and menu, including when the browser enlarges text.
const WITH_BUTTON = "min-[25rem]:hidden";
const WITH_LOG_IN = "md:hidden";

/** The marketing header. Signed-in visitors get a single Dashboard action. */
export function SiteHeader() {
  return (
    <header className="border-b border-line print:hidden">
      <div className="wrap relative flex h-[68px] items-center justify-between gap-3 md:h-[84px] md:gap-6 big-text:px-2">
        <Logo />
        <div className="flex items-center gap-3 md:gap-10">
          <SiteNav links={LINKS} />
          <div className="flex items-center gap-3 md:gap-6">
            <SignedInSwitch
              signedOut={
                <>
                  <Link href="/login" className="hidden whitespace-nowrap text-[13px] font-medium transition hover:opacity-60 md:block">
                    Log in
                  </Link>
                  <Link href="/apply" className={CTA}>
                    <span className="sm:hidden">Create page</span>
                    <span className="hidden sm:inline">Create your page</span> <ArrowUpRight className="size-3" />
                  </Link>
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
                  <Link href="/dashboard" className={CTA}>
                    Dashboard <ArrowUpRight className="size-3" />
                  </Link>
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
