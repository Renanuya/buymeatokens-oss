"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Avatar } from "./avatar";
import { SolidGlyph } from "./glyph";
import { TokenCoin } from "./icons";
import { StartButton, type CreatorChip } from "./start-cta";

/** Phone and tablet landing content: one decision, a short product explanation and a real page to explore. */
export function MobileHome({ creators }: { creators: CreatorChip[] }) {
  const creator = creators[0];
  const name = creator?.displayName || creator?.username;
  return (
    <>
      <section className="wrap max-w-lg! pb-6 pt-7" aria-labelledby="mobile-home-title">
        <p className="flex items-center gap-2 text-sm font-medium text-muted">
          <SolidGlyph name="code" className="size-4" /> For the things you build.
        </p>
        <h1 id="mobile-home-title" className="display mt-4 text-[clamp(2.75rem,12vw,4rem)] leading-[1.02]">
          Good code.<br />
          <span className="inline-flex items-center gap-2 text-iris">More fuel.<TokenCoin className="size-[0.75em]" /></span>
        </h1>
        <p className="mt-4 max-w-[30ch] text-base leading-relaxed text-muted">Let your users chip in for your AI tools.</p>
        <div className="mt-6 max-w-md"><StartButton compact /></div>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">0% platform fee. Provider fees may apply.</p>
      </section>

      <section className="wrap max-w-lg! pb-7" aria-label="What you get">
        <div className="max-w-md rounded-[18px] border border-line bg-paper p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lilac text-ink"><SolidGlyph name="link" className="size-4" /></span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-snug">Your own support page</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">One link. Share it anywhere.</p>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-ink"><SolidGlyph name="code" className="size-4" /></span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-snug">A live README badge</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">Your repo can do the asking, too.</p>
            </div>
          </div>
          <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-sm leading-relaxed text-muted">
            <SolidGlyph name="wallet" className="mt-0.5 size-4 shrink-0" />
            <span><span className="font-medium text-ink">PayPal, cards or USDC.</span><br />Paid straight to your own account or wallet.</span>
          </p>
        </div>
        <Link
          href={creator ? `/${creator.username}` : "/directory"}
          aria-label={creator ? `See ${name}'s creator page` : "Explore projects to support"}
          className="mt-4 flex min-h-18 max-w-md items-center gap-3 rounded-[18px] border border-line bg-white px-4 py-3 transition hover:border-iris/40"
        >
          {creator ? <Avatar name={name!} url={creator.avatarUrl} className="size-10 text-sm" /> : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lilac-soft text-iris"><SolidGlyph name="users" className="size-4" /></span>}
          <span className="min-w-0 flex-1"><span className="block text-sm text-muted">{creator ? "See a creator page" : "Find your next favorite project"}</span><span className="mt-0.5 block truncate text-base font-semibold">{name || "Explore the builders"}</span></span>
          <SolidGlyph name="arrow-up-right" className="size-4 shrink-0 text-muted" />
        </Link>
      </section>
    </>
  );
}

/** Older shared links still lead to the answers when their homepage section is absent on phones. */
export function LegacyFaqLink() {
  useEffect(() => {
    const follow = () => {
      if (window.matchMedia("(max-width: 1023px)").matches && window.location.hash === "#faq") window.location.replace("/faq");
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  return null;
}
