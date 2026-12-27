import type { SocialKey } from "@/lib/socials";
import { SolidGlyph } from "./glyph";

/** The network's logo in the current text color. */
export function SocialIcon({ network, className = "size-3.5" }: { network: SocialKey | "threads"; className?: string }) {
  return <SolidGlyph name={network === "x" ? "x-twitter" : network} className={className} />;
}
