import Link from "next/link";
import { useT } from "#language";
import { Avatar } from "./avatar";
import { ArrowUpRight, GitHubIcon } from "./icons";
import { SolidGlyph } from "./glyph";
import { SignedInSwitch } from "./signed-in-switch";
import { Button } from "./ui/button";

/** Like the button of /login: across a phone, with the arrow at its end. */
const BUTTON = "w-full justify-between max-xs:justify-center sm:w-auto";
const ARROW = <ArrowUpRight className="size-3 shrink-0 max-xs:hidden" />;

export type CreatorChip = { username: string; displayName: string; avatarUrl: string | null };

/** Straight into GitHub sign-in, then onboarding. A visitor who is signed in already gets their dashboard. */
export function StartButton() {
  const t = useT();
  return (
    <SignedInSwitch
      signedOut={
        <Button look="primary" size="xl" href="/api/auth/github" className={BUTTON}>
          <span className="inline-flex items-center gap-2">
            <GitHubIcon />
            <span className="sm:hidden">{t("Continue with GitHub")}</span>
            <span className="hidden sm:inline">{t("Create your page with GitHub")}</span>
          </span>
          {ARROW}
        </Button>
      }
      signedIn={
        <Button look="primary" size="xl" href="/dashboard" className={BUTTON}>
          <span>{t("Go to your dashboard")}</span>
          {ARROW}
        </Button>
      }
    />
  );
}

/**
 * The hero's call to action, centred under the headline in the hero: the button, then the real creators who
 * already have a page with an open spot beside them that starts sign-up too.
 */
export function HeroCta({ creators }: { creators: CreatorChip[] }) {
  return (
    <div id="early-access" className="flex scroll-mt-6 flex-col items-center">
      <StartButton />
      {creators.length > 0 && <CreatorsRow creators={creators} className="mt-5 md:mt-6" />}
    </div>
  );
}

/** Each piece of the row sits a little over the one before it. On the pieces, not the row: signed in, the last one is hidden. */
const OVERLAP = "-ml-2";

/** Up to four real creators who already have a page, each linking to it, and the next spot: sign-up. */
function CreatorsRow({ creators, className = "" }: { creators: CreatorChip[]; className?: string }) {
  const t = useT();
  return (
    <div className={`isolate flex items-center ${className}`}>
      {creators.slice(0, 4).map((c, i) => (
        <Link
          key={c.username}
          href={`/${c.username}`}
          title={c.displayName || c.username}
          aria-label={t("Visit {name}'s page", { name: c.displayName || c.username })}
          className={`relative flex rounded-full ring-3 ring-paper transition-transform duration-200 hover:z-10 hover:-translate-y-1 focus-visible:z-10 focus-visible:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus motion-reduce:transform-none motion-reduce:transition-none ${i > 0 ? OVERLAP : ""} ${i === 3 ? "max-xs:hidden" : ""}`}
        >
          <Avatar
            name={c.displayName || c.username}
            url={c.avatarUrl}
            imageSize={44}
            round
          />
        </Link>
      ))}
      {/* Signed-in visitors already have their spot. */}
      <SignedInSwitch
        signedOut={
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- a route that leads to GitHub, not a page
          <a
            href="/api/auth/github"
            className={`${OVERLAP} relative inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full border border-dashed border-selected-edge bg-lilac-soft px-3 max-xs:gap-1 text-sm font-semibold text-accent-text ring-3 ring-paper transition-colors hover:border-accent-text hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus`}
          >
            <SolidGlyph name="plus" className="size-3" />
            {t("Next spot is yours")}
          </a>
        }
        signedIn={null}
      />
    </div>
  );
}
