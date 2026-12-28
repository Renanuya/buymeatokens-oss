"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { introAlreadyPlayed, markIntroPlayed } from "@/lib/intro";
import { CoinBody } from "./flippable-token";
import tokenStyles from "./flippable-token.module.css";

const MAX_MS = 2200; // start the last toss by now, even if the page is still loading
const FLIGHT_MS = 1250;
const LANDING = 0.8; // the share of the flight after which the coin touches the headline; the rest is a small bounce
const IN_FLIGHT = "bmt-coin-in-flight";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const middle = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

const headlineCoin = () => document.querySelector<HTMLElement>(`.${tokenStyles.headline} .${tokenStyles.button}`);

/** How far the headline's coin is from `from`, or null when it is not on screen (the page opened further down). */
function wayToHeadline(from: Element): { x: number; y: number } | null {
  const slot = headlineCoin();
  if (!slot) return null;
  const to = middle(slot.getBoundingClientRect());
  // The headline's line still waits below its mask (RevealLines). Aim for where it will stand.
  const line = slot.closest(".reveal-line > span");
  if (line) to.y -= new DOMMatrix(getComputedStyle(line).transform).m42;
  if (to.y < 0 || to.y > window.innerHeight) return null;
  const start = middle(from.getBoundingClientRect());
  return { x: to.x - start.x, y: to.y - start.y };
}

/** Lets the toss that is in the air come down, so the next one starts from rest. */
async function finishToss(coin: Element) {
  // Only the toss and the spin. The metallic side has a hologram of its own that never ends.
  const tosses = [tokenStyles.flight, tokenStyles.coin].flatMap((name) => coin.querySelector(`.${name}`)!.getAnimations());
  for (const toss of tosses) {
    const played = toss.effect?.getComputedTiming().currentIteration ?? 0;
    toss.effect?.updateTiming({ iterations: played + 1 });
  }
  await Promise.allSettled(tosses.map((toss) => toss.finished));
}

/** The last toss: up from the middle of the screen and down onto the headline, shrinking to the size of its coin. */
function flyTo(coin: HTMLElement, way: { x: number; y: number }): Animation[] {
  const flight = coin.querySelector(`.${tokenStyles.flight}`)!;
  const body = coin.querySelector(`.${tokenStyles.coin}`)!;
  const top = Math.min(0, way.y) - window.innerHeight * 0.2;
  // Come down on the side the headline's coin shows: BMT for someone who has already found it.
  const face = headlineCoin()?.dataset.face;
  coin.dataset.face = face;
  const down = `rotateX(${face === "bmt" ? 1254 : 1074}deg) rotateY(-6deg)`;
  const y = (px: number) => `0 ${px}px`;
  const timing = { duration: FLIGHT_MS, fill: "forwards" } as const;
  return [
    coin.animate({ transform: ["none", `translateX(${way.x}px)`, `translateX(${way.x}px)`], offset: [0, LANDING, 1] }, timing),
    flight.animate(
      [
        { translate: y(0), scale: 1.5, easing: "cubic-bezier(.2, .7, .3, 1)" },
        { translate: y(top), scale: 1.4, offset: 0.38, easing: "cubic-bezier(.6, 0, .85, .5)" },
        { translate: y(way.y), scale: 1, offset: LANDING, easing: "ease-out" },
        { translate: y(way.y - 9), scale: 1, offset: 0.9, easing: "ease-in" },
        { translate: y(way.y), scale: 1 },
      ],
      timing,
    ),
    body.animate(
      [
        { transform: "rotateX(-6deg) rotateY(-6deg)", easing: "cubic-bezier(.3, .5, .5, 1)" },
        { transform: down, offset: LANDING },
        { transform: down },
      ],
      timing,
    ),
  ];
}

/**
 * Landing page loading screen: the headline's coin is tossed in the middle of the screen while fonts and the page load.
 * Then the screen fades, the hero headline animates in ("bmt:ready"), and the last toss lands on the coin's place in it.
 * Without JavaScript a CSS fallback hides it after a few seconds.
 *
 * `sizeClass` is the headline's font size, which sets the coin's size.
 */
export function Preloader({ sizeClass }: { sizeClass: string }) {
  // "in" on the server and on the first render in the browser alike, so hydration always matches the server HTML.
  const [phase, setPhase] = useState<"in" | "out" | "gone">("in");
  const screen = useRef<HTMLDivElement>(null);
  const coin = useRef<HTMLSpanElement>(null);

  // Played already on an earlier visit (a reload, a new tab, a full page load, or a client-side navigation back to
  // "/"): drop it before paint. On a load the head script has hidden it in CSS already; the classes are put back in
  // case React reset <html>.
  useLayoutEffect(() => {
    if (!introAlreadyPlayed()) return;
    document.documentElement.classList.add("bmt-intro-seen", "bmt-ready");
    setPhase("gone");
  }, []);

  useEffect(() => {
    const el = screen.current;
    const token = coin.current;
    if (introAlreadyPlayed() || !el || !token) return;
    const html = document.documentElement;
    // Hidden with reduced motion, and by the CSS fallback when the scripts came very late: nothing to wait for or show.
    const { display, visibility } = getComputedStyle(el);
    const hidden = display === "none" || visibility === "hidden";
    if (!hidden) el.style.animation = "none"; // From here on this component takes the screen away, not the fallback.

    // The CSS tosses start at first paint, before hydration, so slower devices don't wait for a whole one again.
    const started = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? performance.now();
    const loaded =
      document.readyState === "complete"
        ? Promise.resolve()
        : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));
    let cancelled = false;
    let stopFollowing = () => {};
    void (async () => {
      if (!hidden) {
        await Promise.race([Promise.all([loaded, document.fonts?.ready]), sleep(Math.max(0, MAX_MS - (performance.now() - started)))]);
        if (cancelled) return;
        await finishToss(token);
        if (cancelled) return;
      }
      const way = hidden ? null : wayToHeadline(token);
      let landed: Promise<unknown> = sleep(hidden ? 0 : 350);
      if (way) {
        const flights = flyTo(token, way);
        landed = Promise.allSettled(flights.map((flight) => flight.finished));
        html.classList.add(IN_FLIGHT);
        // Keep the coin on course when the page scrolls under it; a resize moves its target, so just land.
        const from = window.scrollY;
        const follow = () => (token.style.translate = `0 ${from - window.scrollY}px`);
        const land = () => flights.forEach((flight) => flight.finish());
        window.addEventListener("scroll", follow, { passive: true });
        window.addEventListener("resize", land);
        stopFollowing = () => {
          window.removeEventListener("scroll", follow);
          window.removeEventListener("resize", land);
          html.classList.remove(IN_FLIGHT);
        };
      } else {
        token.style.visibility = "hidden";
      }
      setPhase("out");
      markIntroPlayed();
      html.classList.add("bmt-ready");
      window.dispatchEvent(new Event("bmt:ready"));
      await landed;
      if (cancelled) return;
      stopFollowing();
      setPhase("gone");
    })();
    return () => {
      cancelled = true;
      stopFollowing();
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div ref={screen} aria-hidden className={`preloader ${phase === "out" ? "preloader-out" : ""}`}>
      <div className="preloader-cover grid place-items-center">
        <span className={`${tokenStyles.introCoin} ${sizeClass}`}>
          <span className={tokenStyles.introShadow} />
        </span>
      </div>
      <span ref={coin} className={`${tokenStyles.introCoin} ${sizeClass}`}>
        <span className={tokenStyles.flight}>
          <span className={tokenStyles.coin}>
            <CoinBody />
          </span>
        </span>
      </span>
    </div>
  );
}
