import Link from "next/link";
import { useT } from "#language";
import type { Text } from "@/lib/i18n/text";
import { ArrowUpRight } from "./icons";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { SignedInHint } from "./signed-in";
import { SignedInSwitch } from "./signed-in-switch";
import { SiteNav } from "./site-nav";
import { Button } from "@/components/ui/button";

const LINKS: { href: string; label: Text }[] = [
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
  const t = useT();
  const links = LINKS.map((link) => ({ ...link, label: t(link.label) }));
  return (
    <header className="border-b border-line print:hidden">
      <div className="wrap relative flex h-17 items-center justify-between gap-3 md:h-21 md:gap-6 big-text:px-2">
        <Logo />
        <div className="flex items-center gap-3 md:gap-10">
          <SiteNav links={links} />
          <div className="flex items-center gap-3 md:gap-6">
            <SignedInSwitch
              signedOut={
                <>
                  <Link href="/login" className="hidden whitespace-nowrap text-note font-medium transition hover:text-link-hover md:block">
                    {t("Log in")}
                  </Link>
                  <Button look="primary" size="sm" href="/apply" className={CTA}>
                    <span className="sm:hidden">{t("Create page")}</span>
                    <span className="hidden sm:inline">{t("Create your page")}</span> <ArrowUpRight />
                  </Button>
                  <MobileMenu
                    links={[
                      ...links,
                      { href: "/apply", label: t("Create your page"), className: WITH_BUTTON },
                      { href: "/login", label: t("Log in"), className: WITH_LOG_IN },
                    ]}
                  />
                </>
              }
              signedIn={
                <>
                  <Button look="primary" size="sm" href="/dashboard" className={CTA}>
                    {t("Dashboard")} <ArrowUpRight />
                  </Button>
                  <MobileMenu links={[...links, { href: "/dashboard", label: t("Dashboard"), className: WITH_BUTTON }]} />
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
