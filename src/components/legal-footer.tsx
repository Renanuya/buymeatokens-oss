import { LEGAL_LINKS, legalCopy } from "@/lib/legal/copy";
import { TextLink } from "./ui/text-link";

/** The same footer under its older name, for pages that still import it. New code imports SiteFooter. */
export { SiteFooter as LegalFooter } from "./site-footer";

/** Terms, Privacy and Taxes in a row, for a card. The footer has its own. */
export function LegalLinks({ className = "" }: { className?: string }) {
  const copy = legalCopy();
  return (
    <nav aria-label="Legal" className={className}>
      {LEGAL_LINKS.map((link) => (
        <TextLink key={link.href} look="inline" href={link.href}>
          {copy.links[link.key]}
        </TextLink>
      ))}
    </nav>
  );
}
