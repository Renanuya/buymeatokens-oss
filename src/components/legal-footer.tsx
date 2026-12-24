import Link from "next/link";
import { LEGAL_LINKS, legalCopy } from "@/lib/legal/copy";

/** The same footer under its older name, for pages that still import it. New code imports SiteFooter. */
export { SiteFooter as LegalFooter } from "./site-footer";

/** Terms, Privacy and Taxes in a row, for a card. The footer has its own. */
export function LegalLinks({ className = "", linkClassName = "" }: { className?: string; linkClassName?: string }) {
  const copy = legalCopy();
  return (
    <nav aria-label="Legal" className={className}>
      {LEGAL_LINKS.map((link) => (
        <Link key={link.href} href={link.href} className={linkClassName}>
          {copy.links[link.key]}
        </Link>
      ))}
    </nav>
  );
}
