"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { SolidGlyph, PaymentMark, Spinner } from "./glyph";
import { PlatformFee } from "./platform-fee";
import { TokenCoin } from "./icons";
import { METHOD_CHOICE, METHOD_OFF, METHOD_SELECTED, bundleTile } from "./support-controls";
import { Button } from "./ui/button";
import { DEMO_BADGE_START, demoBadge } from "@/lib/demo-badge";
import { SUPPORTER_NAME_MAX, SUPPORT_BUNDLES, SUPPORT_MESSAGE_MAX, TOKEN_PRICE_CENTS, parseCustomUnits } from "@/lib/pricing";
import { USDC_PAUSED, USDC_PAUSED_REASON } from "@/lib/usdc-status";

type Status = "idle" | "pressing" | "processing" | "done";
type Point = { x: number; y: number };

/** Dollars per 1M AI tokens, the same on every page. */
const PRICE = TOKEN_PRICE_CENTS / 100;
const [FIRST, SECOND, THIRD] = SUPPORT_BUNDLES;

/** The bundle the scripted run picks. It is also the amount announced and added to the badge. */
export const AUTOPLAY_UNITS = THIRD;
/** The README badge total, in millions of AI tokens, after a demo support of `units`. */
export const badgeTotalAfter = (total: number, units: number) => total + units;
// The first coin lands as the badge starts counting. All times are in ms.
const FLIGHT_MS = 760;
const STAGGER_MS = 85;
const SPREAD = [-1, 0, 1];
const CONFIRM_MS = 3000;
const FADE_MS = 180;

/** Where an element's center sits inside the card, in the card's own (unrotated) coordinates. */
function centerIn(card: HTMLElement, el: HTMLElement, xBias = 0.5): Point {
  let x = el.offsetWidth * xBias;
  let y = el.offsetHeight * 0.55;
  let node: HTMLElement | null = el;
  while (node && node !== card) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

function Cursor({ at, visible, pressed }: { at: Point; visible: boolean; pressed: boolean }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 z-20 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.45,0,0.2,1)]"
      style={{ transform: `translate(${at.x}px, ${at.y}px)`, opacity: visible ? 1 : 0 }}
    >
      {pressed && <span className="absolute -left-3 -top-3 size-6 animate-ping rounded-full bg-focus/40" />}
      <SolidGlyph
        name="cursor"
        className={`size-6 overflow-visible text-ink stroke-surface stroke-[40] [paint-order:stroke] drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)] transition-transform duration-150 ${pressed ? "scale-90" : ""}`}
      />
    </div>
  );
}

/** Counts from the previous value to the new one, so the badge number visibly ticks up. */
function useCountUp(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useLayoutEffect(() => {
    if (target <= from.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = from.current;
    const t0 = performance.now() + FLIGHT_MS;
    let frame = 0;
    const tick = (now: number) => {
      if (now < t0) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const p = Math.min(1, (now - t0) / 600);
      from.current = Math.round(start + (target - start) * (1 - (1 - p) ** 3));
      setShown(from.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

/**
 * Preview of a creator's support widget for the landing page. It plays itself: a cursor picks a bundle, types a
 * name and a note, and pays; tokens rise out of the card and the README badge counts up. Clicking it hands control
 * to the visitor.
 */
export function DemoSupportCard({ badge = "", className = "" }: {
  /** The badge at DEMO_BADGE_START, drawn on the server. */
  badge?: string;
  className?: string;
}) {
  const [preset, setPreset] = useState<number>(FIRST);
  const [custom, setCustom] = useState("");
  // As in the real form: null while the custom amount isn't a whole number in range, and nothing can be paid then.
  const units = custom ? parseCustomUnits(custom) : preset;
  const [method, setMethod] = useState<"paypal" | "usdc">("paypal");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  // The field the scripted cursor is typing into, drawn as focused without taking the visitor's focus.
  const [typing, setTyping] = useState<"name" | "message" | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [cursor, setCursor] = useState<{ at: Point; visible: boolean; pressed: boolean }>({
    at: { x: 380, y: 520 },
    visible: false,
    pressed: false,
  });
  const [count, setCount] = useState(DEMO_BADGE_START);
  const [resetting, setResetting] = useState(false);
  const originRef = useRef<HTMLSpanElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);
  const [manual, setManual] = useState(false);
  // The badge's renderer carries its own font, so it is loaded once the demo is used. Until then the server's badge shows.
  const [draw, setDraw] = useState<((...badge: ReturnType<typeof demoBadge>) => string) | null>(null);
  const loadBadge = useCallback(() => {
    import("@/lib/badge").then(({ renderBadge }) => setDraw(() => renderBadge)).catch(() => undefined);
  }, []);

  // The scripted run plays once each time the card comes into view: leaving the section arms it again.
  const [playKey, setPlayKey] = useState(0);
  const [playedKey, setPlayedKey] = useState(-1);
  useEffect(() => {
    if (inView) loadBadge();
    else {
      setPlayKey((k) => k + 1);
      setManual(false);
    }
  }, [inView, loadBadge]);
  const cardRef = useRef<HTMLDivElement>(null);
  const shownCount = useCountUp(count);

  // Only play while the card is on screen, and never for people who asked for less motion.
  useEffect(() => {
    const card = cardRef.current;
    if (!card || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    io.observe(card);
    return () => io.disconnect();
  }, []);

  const resetScript = useCallback(() => {
    setPreset(FIRST);
    setCustom("");
    setMethod("paypal");
    setName("");
    setMessage("");
    setTyping(null);
    setStatus("idle");
    setCount(DEMO_BADGE_START);
    setResetting(false);
  }, []);

  // The script clears its timers when the cursor leaves. Keep the confirmation
  // independent so manual payments and reduced motion get the same timeout.
  useEffect(() => {
    if (status !== "done") return;
    const fade = manual ? undefined : window.setTimeout(() => setResetting(true), CONFIRM_MS - FADE_MS);
    const timer = window.setTimeout(() => {
      if (manual) setStatus("idle");
      else resetScript();
    }, CONFIRM_MS);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(timer);
    };
  }, [manual, resetScript, status]);

  // Travel down the card margin before turning in toward the badge. The
  // confirmation and fee stay legible even on the narrowest phone.
  useLayoutEffect(() => {
    const origin = originRef.current;
    const badge = badgeRef.current;
    if (!origin || !badge || count === DEMO_BADGE_START || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = origin.getBoundingClientRect();
    const to = (badge.querySelector("svg > g:last-of-type") ?? badge).getBoundingClientRect();
    const dx = to.left + to.width / 2 - from.left;
    const dy = to.top + to.height / 2 - from.top;
    const animations = Array.from(origin.children, (coin, i) => {
      const frames = Array.from({ length: 31 }, (_, step) => {
        const t = step / 30;
        const arc = 4 * t * (1 - t);
        const x = dx * t ** 5 + (24 + SPREAD[i] * 7) * arc;
        const y = dy * (1 - (1 - t) ** 2);
        return {
          transform: `translate(${x}px, ${y}px) scale(${0.35 + 0.65 * arc}) rotate(${SPREAD[i] * arc * 18}deg)`,
          opacity: Math.min(1, t * 6, (1 - t) * 5),
        };
      });
      return coin.animate(frames, { duration: FLIGHT_MS, delay: i * STAGGER_MS, easing: "ease-in-out", fill: "both" });
    });
    animations.push(badge.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }],
      { delay: FLIGHT_MS, duration: 420, easing: "ease-in-out" },
    ));
    return () => animations.forEach((animation) => animation.cancel());
  }, [count]);

  const pay = useCallback((amount: number, timers: number[]) => {
    setStatus("processing");
    timers.push(window.setTimeout(() => {
      setStatus("done");
      setCount((c) => badgeTotalAfter(c, amount));
    }, 900));
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!inView || manual || !card || playedKey === playKey) return;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const target = (selector: string, bias?: number) => {
      const el = card.querySelector<HTMLElement>(selector);
      return el ? centerIn(card, el, bias) : { x: 0, y: 0 };
    };
    const moveTo = (p: Point) => setCursor((c) => ({ ...c, at: p, visible: true }));
    const press = () => {
      setCursor((c) => ({ ...c, pressed: true }));
      at(180, () => setCursor((c) => ({ ...c, pressed: false })));
    };

    // Types `text` one letter at a time from `start`, and returns when the last letter lands.
    const typeInto = (set: (v: string) => void, text: string, start: number, step: number) => {
      for (let i = 1; i <= text.length; i++) at(start + i * step, () => set(text.slice(0, i)));
      return start + text.length * step;
    };

    const loop = (t0: number) => {
      at(t0, () => {
        resetScript();
        setCursor({ at: { x: card.offsetWidth - 30, y: card.offsetHeight + 10 }, visible: false, pressed: false });
      });
      at(t0 + 500, () => moveTo(target(`[data-units="${SECOND}"]`, 0.62)));
      at(t0 + 1350, () => {
        press();
        setPreset(SECOND);
      });
      at(t0 + 2100, () => moveTo(target(`[data-units="${THIRD}"]`, 0.62)));
      at(t0 + 2950, () => {
        press();
        setPreset(AUTOPLAY_UNITS);
      });
      at(t0 + 3600, () => moveTo(target("[data-demo-name]", 0.3)));
      at(t0 + 4350, () => {
        press();
        setTyping("name");
      });
      const named = typeInto(setName, "Sam", t0 + 4450, 110);
      at(named + 250, () => moveTo(target("[data-demo-message]", 0.3)));
      at(named + 1000, () => {
        press();
        setTyping("message");
      });
      const noted = typeInto(setMessage, "Thanks for building this!", named + 1100, 55);
      at(noted + 300, () => {
        setTyping(null);
        moveTo(target("[data-demo-pay]", 0.7));
      });
      at(noted + 1150, () => {
        press();
        setStatus("pressing");
      });
      at(noted + 1350, () => pay(AUTOPLAY_UNITS, timers));
      at(noted + 1500, () => setCursor((c) => ({ ...c, visible: false })));
      at(noted + 4150, () => {
        setPlayedKey(playKey);
      });
    };
    loop(300);
    return () => timers.forEach(clearTimeout);
  }, [inView, manual, pay, playKey, playedKey, resetScript]);

  const takeOver = () => {
    loadBadge();
    if (!manual) {
      setManual(true);
      setResetting(false);
      setTyping(null);
      setCursor((c) => ({ ...c, visible: false }));
      setStatus("idle");
    }
  };
  const manualTimers = useRef<number[]>([]);
  useEffect(() => () => manualTimers.current.forEach(clearTimeout), []);

  const done = status === "done";
  const busy = status === "processing";
  const amount = units === null ? "" : `$${units * PRICE} `;

  return (
    <div data-resetting={resetting || undefined} className={`support-demo w-full max-w-[380px] ${className}`}>
      {/* The card and page.tsx's panel grow their insets together by 1px per 1px of screen, from 360px to 384px. */}
      <div
        ref={cardRef}
        onPointerDown={takeOver}
        onFocusCapture={takeOver}
        className="support-card-surface relative rounded-[18px] border border-line bg-surface p-[clamp(1rem,calc(1rem+(100vw-360px)/6),1.25rem)] text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)]"
      >
        <div className="flex items-center gap-3">
          <Image
            src="https://avatars.githubusercontent.com/u/69991160?v=4"
            alt=""
            width={36}
            height={36}
            className="size-9 rounded-lg bg-lilac object-cover"
          />
          <div className="min-w-0">
            <p className="text-balance font-display text-lg font-semibold leading-tight tracking-[-0.03em]">
              Buy renanuya some AI tokens
            </p>
            <p className="mt-0.5 text-sm text-muted">1M AI tokens = ${PRICE}</p>
          </div>
        </div>

        <div role="group" aria-label="How many AI tokens" className="mt-4 grid grid-cols-4 gap-2 big-text:grid-cols-2">
          {SUPPORT_BUNDLES.map((n) => {
            const active = !custom && preset === n;
            return (
              <button
                key={n}
                type="button"
                data-units={n}
                disabled={busy}
                aria-pressed={active}
                onClick={() => {
                  takeOver();
                  setCustom("");
                  setPreset(n);
                  setStatus("idle");
                }}
                className={bundleTile("compact", active)}
              >
                <span className="font-display text-base font-semibold leading-none tracking-[-0.04em] text-ink">{n}M</span>
                <span className={`mt-1 text-sm font-medium leading-none ${active ? "text-selected-text" : "text-muted"}`}>${n * PRICE}</span>
              </button>
            );
          })}
          {/* Typed inside its tile, like the real form, so the card keeps its height. */}
          <label className={`${bundleTile("compact", Boolean(custom), units === null)} cursor-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dashed has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus`}>
            <span className="flex max-w-full items-baseline justify-center font-display text-base font-semibold leading-none tracking-heading">
              <input
                inputMode="numeric"
                aria-label="Custom amount in millions of AI tokens"
                aria-invalid={units === null}
                placeholder="Other"
                value={custom}
                disabled={busy}
                onChange={(event) => {
                  setCustom(event.target.value);
                  setStatus("idle");
                }}
                // Digits set this tight take a little less than 1ch each; "500M" just fits the tile on a 320px screen.
                style={{ width: custom ? `${custom.length * 0.95 + 0.15}ch` : "4.6ch" }}
                className="min-w-0 max-w-full bg-transparent text-center text-ink outline-none placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:text-muted aria-invalid:text-danger-text"
              />
              {custom && "M"}
            </span>
            {custom && units !== null && <span className="mt-1 text-sm font-medium leading-none text-selected-text">${units * PRICE}</span>}
          </label>
        </div>

        <div className="mt-3 space-y-2">
          <input
            data-demo-name
            aria-label="Your name"
            placeholder="Your name"
            value={name}
            onChange={(e) => { setName(e.target.value); if (done) setStatus("idle"); }}
            className={`support-card-field field field-fixed w-full ${typing === "name" ? "border-focus ring-4 ring-focus/15" : ""}`}
            maxLength={SUPPORTER_NAME_MAX}
          />
          <input
            data-demo-message
            aria-label="Message"
            placeholder="Say something nice"
            value={message}
            onChange={(e) => { setMessage(e.target.value); if (done) setStatus("idle"); }}
            className={`support-card-field field field-fixed w-full ${typing === "message" ? "border-focus ring-4 ring-focus/15" : ""}`}
            maxLength={SUPPORT_MESSAGE_MAX}
          />
        </div>

        <div role="group" aria-label="Demo payment method" className="support-card-methods mt-3 grid grid-cols-2 gap-1 rounded-full bg-paper p-1 big-text:grid-cols-1! big-text:rounded-3xl">
          {(["paypal", "usdc"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={method === option} disabled={busy || (USDC_PAUSED && option === "usdc")} title={USDC_PAUSED && option === "usdc" ? USDC_PAUSED_REASON : undefined} onClick={() => { takeOver(); setMethod(option); setStatus("idle"); }} className={`${METHOD_CHOICE} ${USDC_PAUSED && option === "usdc" ? METHOD_OFF : method === option ? METHOD_SELECTED : "text-muted enabled:hover:text-ink"}`}>
              <PaymentMark method={option} className="size-4 shrink-0" />
              {option === "paypal" ? "PayPal" : "USDC"}
            </button>
          ))}
        </div>

        <div className="relative mt-3">
          <span ref={originRef} aria-hidden className="pointer-events-none absolute bottom-3 right-1 z-10">
            {SPREAD.map((side) => (
              <span key={side} className="absolute left-0 top-0 -ml-3 -mt-3 opacity-0">
                <TokenCoin className="size-6" />
              </span>
            ))}
          </span>
          <Button
            look={done ? "primary" : "brand"}
            size="xl"
            aria-busy={busy}
            type="button"
            data-demo-pay
            title="This is a demo"
            disabled={busy || units === null}
            onClick={() => {
              if (!busy && units !== null) {
                takeOver();
                manualTimers.current.forEach(clearTimeout);
                manualTimers.current = [];
                pay(units, manualTimers.current);
              }
            }}
            className={`support-card-pay w-full text-balance px-3 py-1 text-lead leading-5 ${status === "pressing" ? "scale-[0.97]" : ""} ${busy ? "disabled:opacity-100" : ""}`}
          >
            <span key={done ? "done" : busy ? "busy" : "ready"} className="demo-pay-label inline-flex items-center justify-center gap-2">
              {done ? (
                <>
                  <SolidGlyph name="check" className="size-4 shrink-0" />
                  {units}M AI tokens funded for renanuya
                </>
              ) : busy ? (
                <>
                  <Spinner />
                  Paying…
                </>
              ) : (
                <>
                  {method === "paypal" ? `Pay ${amount}with PayPal` : `Support with ${amount}USDC`} <SolidGlyph name="arrow-up-right" className="size-4 shrink-0" />
                </>
              )}
            </span>
          </Button>
        </div>
        <div className="mt-3">
          <PlatformFee>{method === "paypal" ? "Straight to renanuya’s PayPal." : "Straight to renanuya’s wallet."}</PlatformFee>
        </div>
        <span role="status" className="sr-only">{done ? `${units}M AI tokens added in the demo.` : ""}</span>
        <Cursor at={cursor.at} visible={cursor.visible && !manual} pressed={cursor.pressed} />
      </div>

      {/* The README badge on the creator's repo, ticking up with every payment. `relative` keeps it above the card's shadow. */}
      <span
        ref={badgeRef}
        className="demo-badge relative mt-4 block w-fit max-w-full [&>svg]:block [&>svg]:h-auto [&>svg]:max-w-full"
        dangerouslySetInnerHTML={{ __html: draw ? draw(...demoBadge(shownCount)) : badge }}
      />
    </div>
  );
}
