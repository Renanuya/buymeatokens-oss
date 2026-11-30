import Link from "next/link";
import { SolidGlyph } from "./glyph";
import { FooterNotice, LegalLinks } from "./legal-footer";

/** Short public-page footer. The full payments notice stays available without dominating a phone screen. */
export function CompactSiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="wrap max-w-lg! py-4">
        <nav aria-label="More about buymeatokens" className="grid grid-cols-3 gap-2 text-sm font-medium">
          {[{ href: "/directory", label: "Explore" }, { href: "/faq", label: "FAQs" }, { href: "/about", label: "About" }].map((link) => <Link key={link.href} href={link.href} className="flex min-h-11 items-center justify-center rounded-xl bg-paper transition hover:bg-lilac-soft">{link.label}</Link>)}
        </nav>
        <details className="group mt-3 border-b border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-muted [&::-webkit-details-marker]:hidden">Payments &amp; fees<SolidGlyph name="plus" className="size-3.5 transition-transform group-open:rotate-45" /></summary>
          <FooterNotice className="pb-4 text-sm leading-relaxed text-muted" />
        </details>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 text-sm text-muted">
          <span className="py-3">© {new Date().getFullYear()} buymeatokens</span>
          <LegalLinks className="flex gap-4" linkClassName="inline-flex min-h-11 items-center font-medium text-ink/75" />
        </div>
      </div>
    </footer>
  );
}
