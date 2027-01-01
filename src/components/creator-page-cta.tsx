import { useT } from "#language";
import { homePathFor } from "@/lib/access";
import type { User } from "@/lib/users";
import { ArrowUpRight } from "./icons";
import { TextLink } from "./ui/text-link";

const LINK = "whitespace-nowrap big-text:whitespace-normal";

/**
 * The link in a creator page's header, for whoever is looking at it: the owner edits it, another creator goes to
 * their own page, someone still in setup finishes theirs, and a visitor who isn't signed in is invited to get one.
 */
export function CreatorPageCta({ viewer, creatorId }: { viewer: User | null; creatorId: string }) {
  const t = useT();
  if (viewer?.username && viewer.id === creatorId) {
    return (
      <TextLink look="arrow" href="/dashboard/settings" className={LINK}>
        <span className="sm:hidden">{t("Edit page")}</span>
        <span className="hidden sm:inline">{t("Edit your page")}</span> <ArrowUpRight />
      </TextLink>
    );
  }
  if (viewer?.username) {
    return (
      <TextLink look="arrow" href={`/${viewer.username}`} className={LINK}>
        <span className="sm:hidden">{t("My page")}</span>
        <span className="hidden sm:inline">{t("View your page")}</span> <ArrowUpRight />
      </TextLink>
    );
  }
  if (viewer) {
    return (
      <TextLink look="arrow" href={homePathFor(viewer)} className={LINK}>
        <span className="sm:hidden">{t("Finish page")}</span>
        <span className="hidden sm:inline">{t("Finish your page")}</span> <ArrowUpRight />
      </TextLink>
    );
  }
  return (
    <TextLink look="arrow" href="/apply" className={LINK}>
      <span className="sm:hidden">{t("Get yours")}</span>
      <span className="hidden sm:inline">{t("Get your own page")}</span> <ArrowUpRight />
    </TextLink>
  );
}
