import Link from "next/link";
import { homePathFor } from "@/lib/access";
import type { User } from "@/lib/users";
import { SolidGlyph } from "./glyph";

const LINK = "link-arrow min-h-11 shrink-0 whitespace-nowrap border-b-0 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-iris sm:min-h-0 sm:border-b sm:no-underline";

/**
 * The link in a creator page's header, for whoever is looking at it: the owner edits it, another creator goes to
 * their own page, someone still in setup finishes theirs, and a visitor who isn't signed in is invited to get one.
 */
export function CreatorPageCta({ viewer, creatorId }: { viewer: User | null; creatorId: string }) {
  if (viewer?.username && viewer.id === creatorId) {
    return (
      <Link href="/dashboard/settings" className={LINK}>
        Edit <span className="hidden sm:inline">your</span> page <SolidGlyph name="arrow-up-right" className="size-3" />
      </Link>
    );
  }
  if (viewer?.username) {
    return (
      <Link href={`/${viewer.username}`} className={LINK}>
        <span className="sm:hidden">My page</span>
        <span className="hidden sm:inline">View your page</span> <SolidGlyph name="arrow-up-right" className="size-3" />
      </Link>
    );
  }
  if (viewer) {
    return (
      <Link href={homePathFor(viewer)} className={LINK}>
        Finish <span className="hidden sm:inline">your</span> page <SolidGlyph name="arrow-up-right" className="size-3" />
      </Link>
    );
  }
  return (
    <Link href="/apply" className={LINK}>
      <span className="sm:hidden">Get yours</span>
      <span className="hidden sm:inline">Get your own page</span> <SolidGlyph name="arrow-up-right" className="size-3" />
    </Link>
  );
}
