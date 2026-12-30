import type { ReactNode } from "react";
import { DISCORD_URL, SOURCE_URL } from "@/lib/config";
import { LEGAL_LINKS, legalCopy } from "@/lib/legal/copy";
import { Logo } from "./logo";
import { ThemePicker } from "./theme-picker";
import { TextLink } from "./ui/text-link";

const copy = legalCopy();

const GROUPS = [
  {
    title: "Explore",
    links: [
      { href: "/directory", label: "Directory" },
      { href: "/leaderboard", label: "Leaderboard" },
      { href: "/roadmap", label: "Roadmap" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "About",
    links: [
      { href: "/about", label: "About us" },
      { href: "/#faq", label: "FAQs" },
      { href: SOURCE_URL, label: "GitHub" },
      { href: DISCORD_URL, label: "Discord" },
    ],
  },
  { title: "Legal", links: LEGAL_LINKS.map((link) => ({ href: link.href, label: copy.links[link.key] })) },
];

/**
 * The footer of every page: the logo and the payments notice beside three groups of links, then the copyright line with
 * the theme switch. The notice and the legal links must be on every page. `lead` is something only this page has to
 * say, such as picture credits; it goes into the last line, and on phones into a line of its own under it.
 */
export function SiteFooter({ lead }: { lead?: ReactNode }) {
  return (
    <footer className="border-t border-line print:hidden">
      <div className="wrap">
        {/* On phones the notice comes after the links; on wide screens it sits under the logo. */}
        <div className="grid gap-x-16 gap-y-8 py-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr] lg:gap-y-4 lg:py-12">
          <div>
            <Logo />
          </div>
          <div className="grid grid-cols-3 gap-x-4 sm:gap-x-12 lg:row-span-2 lg:grid-cols-[repeat(3,auto)] lg:gap-x-20">
            {GROUPS.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <p className="mb-2 text-sm font-semibold">{group.title}</p>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.href}>
                      {/* Not loaded ahead: the footer is on every page, and few visitors open these. */}
                      <TextLink look="quiet" href={link.href} prefetch={false} className="inline-block py-1">
                        {link.label}
                      </TextLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <p className="max-w-lg text-xs leading-relaxed text-muted">{copy.footerNotice}</p>
        </div>
        <div className="flex min-h-16 flex-wrap items-center gap-x-5 gap-y-1 border-t border-line py-3 text-xs text-muted">
          <p className="max-sm:flex-1">© {new Date().getFullYear()} buymeatokens. Made for builders.</p>
          {lead && <div className="max-sm:order-last max-sm:w-full">{lead}</div>}
          <div className="ml-auto">
            <ThemePicker />
          </div>
        </div>
      </div>
    </footer>
  );
}
