"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { SolidGlyph, PaymentMark } from "./glyph";
import { TokenCoin } from "./icons";
import { METHOD_CHOICE, METHOD_OFF, bundleTile } from "./support-controls";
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
// Token tiles that hop out of the button after a "payment" and fly into the README badge:
// sideways spread of the hop, tilt, start delay.
const FLY = [
  { jx: -64, rot: -18, delay: 0 },
  { jx: -26, rot: 12, delay: 90 },
  { jx: 8, rot: -8, delay: 180 },
  { jx: 44, rot: 16, delay: 50 },
  { jx: 78, rot: -12, delay: 240 },
];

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
      {pressed && <span className="absolute -left-3 -top-3 size-6 animate-ping rounded-full bg-iris/40" />}
      <svg
        viewBox="0 0 24 24"
        className={`size-6 drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)] transition-transform duration-150 ${pressed ? "scale-90" : ""}`}
      >
        <path d="M4 2.5 19.5 12l-6.6 1.6 3.9 6.9-2.6 1.5-3.9-6.9L5.4 19.6Z" fill="#1c1c1e" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** Counts from the previous value to the new one, so the badge number visibly ticks up. */
function useCountUp(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = from.current;
    if (start === target) return;
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 900);
      setShown(Math.round(start + (target - start) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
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
  const [burst, setBurst] = useState(0);
  const [flying, setFlying] = useState(false);
  const [flight, setFlight] = useState<Point>({ x: -120, y: 130 });
  const [pop, setPop] = useState(false);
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

  // Aim the tokens once "funded" is on the button: on phones that text takes two lines and moves the badge down.
  useLayoutEffect(() => {
    if (!burst) return;
    const from = originRef.current?.getBoundingClientRect();
    // The badge ends with its count.
    const to = badgeRef.current?.querySelector("svg > g:last-of-type")?.getBoundingClientRect();
    if (from && to) setFlight({ x: to.left + to.width / 2 - from.left, y: to.top + to.height / 2 - from.top });
  }, [burst]);

  // Payment lands: tokens fly from the button into the badge, which then counts up and pops.
  const pay = useCallback((amount: number, timers: number[]) => {
    setStatus("processing");
    timers.push(
      window.setTimeout(() => {
        setStatus("done");
        setCount((c) => badgeTotalAfter(c, amount));
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          setBurst((b) => b + 1);
          setFlying(true);
          // The last coin leaves 240ms late and flies for 950ms.
          timers.push(window.setTimeout(() => setFlying(false), 1300));
          setPop(true);
        }
      }, 900),
      window.setTimeout(() => setPop(false), 2250),
    );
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
        setPreset(FIRST);
        setCustom("");
        setMethod("paypal");
        setName("");
        setMessage("");
        setTyping(null);
        setStatus("idle");
        setCount(DEMO_BADGE_START);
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
      at(noted + 4150, () => {
        setCursor((c) => ({ ...c, visible: false }));
        setPlayedKey(playKey);
      });
    };
    loop(300);
    return () => timers.forEach(clearTimeout);
  }, [inView, manual, pay, playKey, playedKey]);

  const takeOver = () => {
    loadBadge();
    if (!manual) {
      setManual(true);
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
    <div className={`w-full max-w-[380px] ${className}`}>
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
            <p className="text-balance font-display text-[17px] font-semibold leading-tight tracking-[-0.03em]">
              Buy renanuya some AI tokens
            </p>
            <p className="mt-0.5 text-sm text-muted">1M AI tokens = ${PRICE}</p>
          </div>
        </div>

        <div role="group" aria-label="How many AI tokens" className="mt-4 grid grid-cols-4 gap-1.5">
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
                <span className={`mt-1 text-[14px] font-medium leading-none ${active ? "text-iris-ink" : "text-muted"}`}>${n * PRICE}</span>
              </button>
            );
          })}
          {/* Typed inside its tile, like the real form, so the card keeps its height. */}
          <label className={`${bundleTile("compact", Boolean(custom))} cursor-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus`}>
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
                className="min-w-0 max-w-full bg-transparent text-center text-ink outline-none placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:text-ink aria-invalid:text-danger-text"
              />
              {custom && "M"}
            </span>
            {custom && units !== null && <span className="mt-1 text-sm font-medium leading-none text-iris-ink">${units * PRICE}</span>}
          </label>
        </div>

        <div className="mt-3 space-y-2">
          <input
            data-demo-name
            aria-label="Your name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`support-card-field field w-full ${typing === "name" ? "border-focus ring-4 ring-focus/15" : ""}`}
            maxLength={SUPPORTER_NAME_MAX}
          />
          <input
            data-demo-message
            aria-label="Message"
            placeholder="Say something nice"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={`support-card-field field w-full ${typing === "message" ? "border-focus ring-4 ring-focus/15" : ""}`}
            maxLength={SUPPORT_MESSAGE_MAX}
          />
        </div>

        <div role="group" aria-label="Demo payment method" className="support-card-methods mt-3 grid grid-cols-2 gap-1 rounded-full bg-paper p-1">
          {(["paypal", "usdc"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={method === option} disabled={busy || (USDC_PAUSED && option === "usdc")} title={USDC_PAUSED && option === "usdc" ? USDC_PAUSED_REASON : undefined} onClick={() => { takeOver(); setMethod(option); setStatus("idle"); }} className={`${METHOD_CHOICE} ${USDC_PAUSED && option === "usdc" ? METHOD_OFF : method === option ? "support-card-method-selected bg-raised text-ink shadow-sm inset-ring-1 inset-ring-active-tab-edge" : "text-muted enabled:hover:text-ink"}`}>
              <PaymentMark method={option} className="size-3.5" />
              {option === "paypal" ? "PayPal" : "USDC"}
            </button>
          ))}
        </div>

        <div className="relative mt-3">
          <span ref={originRef} aria-hidden className="absolute left-1/2 top-1/2" />
          {burst > 0 && flying && (
            <div key={burst} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10">
              {FLY.map((f, i) => (
                <span
                  key={i}
                  className="absolute -ml-4 -mt-4 animate-token-fly opacity-0"
                  style={
                    {
                      "--jx": `${f.jx}px`,
                      "--rot": `${f.rot}deg`,
                      "--dx": `${flight.x + (i - 2) * 4}px`,
                      "--dy": `${flight.y}px`,
                      animationDelay: `${f.delay}ms`,
                    } as CSSProperties
                  }
                >
                  <TokenCoin className="size-8 drop-shadow-[0_6px_8px_rgba(91,108,242,0.35)] dark-theme:drop-shadow-[0_6px_8px_rgba(0,0,0,0.5)]" />
                </span>
              ))}
            </div>
          )}
          <Button
            look={done ? "primary" : "brand"}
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
            className={`support-card-pay w-full text-lead max-xs:px-3 ${status === "pressing" ? "scale-[0.97]" : ""} ${busy ? "disabled:opacity-100" : ""}`}
          >
            {done ? (
              <>
                <SolidGlyph name="check" className="size-4 shrink-0" />
                {units}M AI tokens funded for renanuya
              </>
            ) : busy ? (
              <>
                <span className="size-3.5 animate-spin rounded-full border-2 border-on-primary/40 border-t-on-primary" />
                Paying…
              </>
            ) : (
              <>
                {method === "paypal" ? `Pay ${amount}with PayPal` : `Support with ${amount}USDC`} <SolidGlyph name="arrow-up-right" className="size-3.5 shrink-0" />
              </>
            )}
          </Button>
        </div>
        <p className="mt-2.5 text-center text-[14px] leading-snug text-muted">
          <SolidGlyph name="lock" className="mr-1 inline size-3.5 -translate-y-px align-middle text-ink" />
          <span className="font-semibold text-ink">0% platform fee.</span> {method === "paypal" ? "Straight to renanuya’s PayPal." : "Straight to renanuya’s wallet."}
        </p>
        <p className="mt-2 text-center text-sm text-muted">Interactive demo · No payment is made.</p>
        <span role="status" className="sr-only">{done ? `${units}M AI tokens added in the demo.` : ""}</span>
        <Cursor at={cursor.at} visible={cursor.visible && !manual} pressed={cursor.pressed} />
      </div>

      {/* The README badge on the creator's repo, ticking up with every payment. `relative` keeps it above the card's shadow. */}
      <span
        ref={badgeRef}
        className={`relative mt-4 block w-fit max-w-full transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] [&>svg]:block [&>svg]:h-auto [&>svg]:max-w-full ${
          pop ? "scale-[1.06]" : ""
        }`}
        dangerouslySetInnerHTML={{ __html: draw ? draw(...demoBadge(shownCount)) : badge }}
      />
    </div>
  );
}
