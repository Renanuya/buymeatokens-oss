import Link from "next/link";
import { SolidGlyph } from "./glyph";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { NavigationLink } from "./navigation-link";
import { SignedInHint } from "./signed-in";
import { SignedInSwitch } from "./signed-in-switch";

const LINKS = [
  { href: "/roadmap", label: "Roadmap" },
  { href: "/directory", label: "Directory" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/blog", label: "Blog" },
];

const CTA =
  "btn-dark hidden min-h-11 gap-2.5 whitespace-nowrap py-2 pl-4 pr-3 text-sm min-[400px]:inline-flex md:gap-4 md:py-2.5 md:pl-5 md:pr-4";

/** The marketing header. Signed-in visitors get a single Dashboard action. On the homepage it sits on the white hero. */
export function SiteHeader({ surface = "paper" }: { surface?: "paper" | "white" }) {
  return (
    <header className={`border-b border-line print:hidden ${surface === "white" ? "bg-white" : ""}`}>
      <div className="wrap flex h-[68px] items-center md:h-[84px] justify-between gap-3 md:gap-6">
        <Logo />
        <div className="flex items-center gap-3 md:gap-10">
          <nav aria-label="Site navigation" className="hidden items-center gap-3 whitespace-nowrap text-sm font-medium lg:flex xl:gap-6">
            {LINKS.map((link) => (
              <NavigationLink key={link.href} href={link.href} className="inline-flex min-h-11 items-center rounded-full px-3 transition hover:bg-lilac-soft aria-[current=page]:bg-lilac-soft aria-[current=page]:text-iris-ink">
                {link.label}
              </NavigationLink>
            ))}
          </nav>
          <div className="flex items-center gap-3 md:gap-6">
            <SignedInSwitch
              signedOut={
                <>
                  <Link href="/login" className="hidden min-h-11 items-center whitespace-nowrap text-sm font-medium transition hover:opacity-60 md:inline-flex">
                    Log in
                  </Link>
                  <Link href="/apply" className={CTA}>
                    <span className="sm:hidden">Create page</span>
                    <span className="hidden sm:inline">Create your page</span> <SolidGlyph name="arrow-up-right" className="size-3" />
                  </Link>
                  <MobileMenu links={[...LINKS, { href: "/apply", label: "Create your page" }, { href: "/login", label: "Log in" }]} />
                </>
              }
              signedIn={
                <>
                  <Link href="/dashboard" className={CTA}>
                    Dashboard <SolidGlyph name="arrow-up-right" className="size-3" />
                  </Link>
                  <MobileMenu links={[...LINKS, { href: "/dashboard", label: "Dashboard" }]} />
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
