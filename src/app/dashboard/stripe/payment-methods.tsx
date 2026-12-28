"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PaymentMark } from "@/components/glyph";
import styles from "@/components/payment-feedback.module.css";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Status } from "@/components/ui/status";
import { USDC_PAUSED, USDC_PAUSED_REASON } from "@/lib/usdc-status";
import { disconnectStripeAction, removePaypalEmailAction, removeUsdcAddressAction } from "../actions";
import { keepInPlace } from "./keep-in-place";
import { EmailAddress, PaypalEmailForm } from "./paypal-form";
import { StripeKeyForm } from "./stripe-key-form";
import { StripeLocalMethods } from "./stripe-local-methods";
import { UsdcAddressForm } from "./usdc-form";

const METHODS = ["paypal", "stripe", "usdc"] as const;
type Method = (typeof METHODS)[number];
const isMethod = (value: string): value is Method => (METHODS as readonly string[]).includes(value);

/** What the page knows about a saved Stripe key. "unreadable": one is saved, but it can't be used. */
export type StripeState = { mode: "live" | "test" | "unreadable"; last4: string | null } | null;

/** `detail` is a few words beside the button; `reason` is a sentence, so it gets the row's whole width. */
type Look = { dot: "on" | "warning" | "off"; state: string; detail?: ReactNode; reason?: string };

function paypalLook(email: string | null): Look {
  return email ? { dot: "on", state: "On", detail: <EmailAddress email={email} /> } : { dot: "off", state: "Off", detail: "PayPal balance and cards" };
}

function stripeLook(stripe: StripeState): Look {
  if (!stripe) return { dot: "off", state: "Off", detail: "Cards, Apple Pay, Google Pay and more" };
  if (stripe.mode === "unreadable") return { dot: "warning", state: "Needs a new key", detail: "We can't read your saved key" };
  const key = `Key ending in ${stripe.last4}`;
  return stripe.mode === "live" ? { dot: "on", state: "On", detail: key } : { dot: "warning", state: "Test mode", detail: `Test cards only. ${key}` };
}

function usdcLook(address: string | null): Look {
  if (USDC_PAUSED) return { dot: "off", state: "Inactive", reason: USDC_PAUSED_REASON };
  return address
    ? { dot: "on", state: "On", detail: `${address.slice(0, 6)}…${address.slice(-4)}` }
    : { dot: "off", state: "Off", detail: "Straight to your crypto wallet" };
}

/** One way to get paid: what it is, whether it's on, and one button that opens its settings right under it. */
function MethodRow({
  method,
  title,
  color,
  look,
  action,
  main = false,
  open,
  onToggle,
  children,
}: {
  method: Method;
  title: string;
  color: string;
  look: Look;
  /** The button that opens the settings; a method with nothing to change has none. */
  action: string | null;
  /** The page's one main button. */
  main?: boolean;
  open: boolean;
  onToggle: (button: HTMLElement) => void;
  children?: ReactNode;
}) {
  return (
    <li id={method} className="scroll-mt-6">
      {/* On the narrowest phones the detail gets the row's whole width, under the button: an email needs it. */}
      <div className="flex items-center gap-x-3.5 gap-y-2 px-4 py-4 max-xs:flex-wrap sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line">
          <PaymentMark method={method} className={`size-5 ${color}`} />
        </span>
        <div className="min-w-0 flex-1 max-xs:contents">
          <div className="flex flex-wrap items-center gap-x-2.5 max-xs:min-w-0 max-xs:flex-1">
            <h2 className="text-lead font-semibold">{title}</h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Status state={look.dot} className="scale-75" />
              {look.state}
            </span>
          </div>
          {look.detail && <p className="mt-0.5 text-note leading-snug text-muted wrap-anywhere max-xs:order-1 max-xs:mt-0 max-xs:w-full">{look.detail}</p>}
        </div>
        {action && (
          <Button
            id={`${method}-toggle`}
            look={main ? "primary" : "secondary"}
            size="sm"
            type="button"
            aria-label={`${open ? "Close" : action} ${title}`}
            aria-expanded={open}
            aria-controls={`${method}-settings`}
            onClick={(event) => onToggle(event.currentTarget)}
            className="w-21 shrink-0"
          >
            {open ? "Close" : action}
          </Button>
        )}
      </div>
      {look.reason && <p className="-mt-1 px-4 pb-4 text-note sm:-mt-3 leading-snug text-pretty text-muted sm:px-5 sm:pl-18.5">{look.reason}</p>}
      {action && (
        // Closed settings stay in the page, so anything typed is still there when they open again.
        <div id={`${method}-settings`} className={`expand ${styles.panel}`} data-open={open ? "" : undefined} inert={!open}>
          <div>
            <div className="space-y-5 border-t border-line px-4 py-5 sm:px-5">{children}</div>
          </div>
        </div>
      )}
    </li>
  );
}

type Question = { title: string; body: string; yes: string };

/** Asks before something that can't be brought back is removed. Cancel comes first, so Enter on opening changes nothing. */
export function RemoveDialog({ question, onAnswer }: { question: Question; onAnswer: (yes: boolean) => void }) {
  const id = useId();
  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={() => onAnswer(false)} className="max-w-sm">
      <div className="p-5 sm:p-6">
        <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading">{question.title}</h2>
        <p id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">{question.body}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button look="ghost" size="sm" type="button" onClick={() => onAnswer(false)}>Cancel</Button>
          <Button look="danger" size="sm" type="button" onClick={() => onAnswer(true)}>{question.yes}</Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Turns a method off. With a `question` it asks first, for what the creator can't simply type in again. */
export function TurnOff({ action, pendingText, question, children }: { action: () => Promise<void>; pendingText: string; question?: Question; children: string }) {
  const form = useRef<HTMLFormElement>(null);
  const sure = useRef(false);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <form
        ref={form}
        action={action}
        onSubmit={(event) => {
          if (question && !sure.current) {
            event.preventDefault();
            setAsking(true);
          }
          sure.current = false;
        }}
      >
        <SubmitButton look="secondary" size="xs" pendingText={pendingText}>
          {children}
        </SubmitButton>
      </form>
      {question && asking && (
        <RemoveDialog
          question={question}
          onAnswer={(yes) => {
            setAsking(false);
            if (!yes) return;
            sure.current = true;
            form.current?.requestSubmit();
          }}
        />
      )}
    </>
  );
}

function StripeSettings({ stripe, guide, onSaved, onActivity }: { stripe: StripeState; guide: ReactNode; onSaved: () => void; onActivity: () => void }) {
  // Decided once, so the instructions don't fold up under someone reading the answer to their first key.
  const [folded] = useState(stripe?.mode === "live");
  return (
    <>
      {folded ? (
        <div className="space-y-2 text-note leading-relaxed text-muted">
          <p>Use a restricted key with Checkout Sessions set to Write and everything else set to None.</p>
          <details>
            <summary className="link-quiet w-fit cursor-pointer">How to create a new key</summary>
            <div className="mt-4">{guide}</div>
          </details>
        </div>
      ) : (
        guide
      )}
      <StripeLocalMethods />
      <div>
        <StripeKeyForm connected={stripe !== null} onSaved={onSaved} onActivity={onActivity} />
        <p className="mt-1.5 text-xs leading-relaxed text-muted">Availability and payout times depend on Stripe and your country.</p>
      </div>
      {stripe && (
        <TurnOff
          action={disconnectStripeAction}
          pendingText="Disconnecting…"
          question={{ title: "Disconnect Stripe?", body: "We delete your saved key. To take card payments again, you'll need a new one.", yes: "Disconnect" }}
        >
          Disconnect Stripe
        </TurnOff>
      )}
    </>
  );
}

/**
 * Every payment method as one row of a card. One opens at a time, only its own button closes it, and
 * /dashboard/stripe#paypal, #stripe and #usdc open theirs.
 */
export function PaymentMethods({
  paypalEmail,
  stripe,
  usdcAddress,
  stripeGuide,
  initialOpen = null,
}: {
  paypalEmail: string | null;
  stripe: StripeState;
  usdcAddress: string | null;
  /** Rendered on the server: it needs the site's address. */
  stripeGuide: ReactNode;
  initialOpen?: Method | null;
}) {
  const [open, setOpen] = useState<Method | null>(initialOpen);
  // A form starts over (a new key) when it's opened again after a save, or when its method is turned off.
  const [starts, setStarts] = useState<Record<Method, number>>({ paypal: 0, stripe: 0, usdc: 0 });
  const saved = useRef(new Set<Method>());

  const startOver = useCallback((method: Method) => {
    saved.current.delete(method);
    setStarts((current) => ({ ...current, [method]: current[method] + 1 }));
  }, []);
  const show = useCallback(
    (method: Method) => {
      if (saved.current.has(method)) startOver(method);
      setOpen(method);
    },
    [startOver],
  );
  const toggle = (method: Method) => (button: HTMLElement) => {
    // Opening one folds the one above it, which would carry this row up and away.
    keepInPlace(button);
    if (open === method) setOpen(null);
    else show(method);
  };
  const events = (method: Method) => ({
    onSaved: () => void saved.current.add(method),
    onActivity: () => void saved.current.delete(method),
  });

  useEffect(() => {
    const fromHash = () => {
      const method = window.location.hash.slice(1);
      if (!isMethod(method)) return;
      show(method);
      requestAnimationFrame(() => document.getElementById(method)?.scrollIntoView({ block: "start" }));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [show]);

  // Turning a method off closes it. Its "turn off" button is gone by then, so the focus goes to the row's own button.
  const connected = { paypal: paypalEmail !== null, stripe: stripe !== null, usdc: usdcAddress !== null };
  const before = useRef(connected);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- after every render on purpose; `before` stops it from repeating
  useEffect(() => {
    const off = METHODS.filter((method) => before.current[method] && !connected[method]);
    before.current = connected;
    for (const method of off) {
      startOver(method);
      setOpen((current) => (current === method ? null : current));
      if (document.activeElement === document.body || document.getElementById(`${method}-settings`)?.contains(document.activeElement)) {
        document.getElementById(`${method}-toggle`)?.focus({ preventScroll: true });
      }
    }
  });

  // While a method is open, its own form has the main button.
  const allClosed = open === null;
  const nothingOn = !paypalEmail && !stripe && (USDC_PAUSED || !usdcAddress);
  const row = (method: Method) => ({ method, open: open === method, onToggle: toggle(method) });

  return (
    <Card inset="none">
      <ul className="divide-y divide-line">
        <MethodRow {...row("paypal")} title="PayPal" color="text-paypal-mark" look={paypalLook(paypalEmail)} action={paypalEmail ? "Change" : "Set up"} main={allClosed && nothingOn}>
          <PaypalEmailForm key={starts.paypal} current={paypalEmail} {...events("paypal")} />
          <p className="text-note leading-relaxed text-muted">
            In PayPal, under Website payments, turn on{" "}
            <span className="font-semibold text-ink">PayPal account optional</span> so people without PayPal can pay by card
            too. Payments show on your page once PayPal confirms them. PayPal isn&apos;t available in every country.
          </p>
          {paypalEmail && (
            <TurnOff action={removePaypalEmailAction} pendingText="Removing…">
              Stop accepting PayPal
            </TurnOff>
          )}
        </MethodRow>

        <MethodRow
          {...row("stripe")}
          title="Stripe"
          color="text-stripe-mark"
          look={stripeLook(stripe)}
          action={!stripe ? "Set up" : stripe.mode === "live" ? "Change" : stripe.mode === "test" ? "Go live" : "Fix"}
          main={allClosed && !paypalEmail && stripe !== null && stripe.mode !== "live"}
        >
          <StripeSettings key={starts.stripe} stripe={stripe} guide={stripeGuide} {...events("stripe")} />
        </MethodRow>

        <MethodRow
          {...row("usdc")}
          title="USDC on Base"
          color={USDC_PAUSED ? "text-muted" : "text-usdc-mark"}
          look={usdcLook(usdcAddress)}
          action={USDC_PAUSED ? (usdcAddress ? "Details" : null) : usdcAddress ? "Change" : "Set up"}
        >
          {USDC_PAUSED ? (
            <p className="text-note leading-relaxed text-muted">
              Your saved address <span className="font-mono text-ink wrap-anywhere">{usdcAddress}</span> isn&apos;t used while
              USDC is inactive. USDC you already received went straight to your wallet and isn&apos;t affected.
            </p>
          ) : (
            <>
              <UsdcAddressForm key={starts.usdc} current={usdcAddress} {...events("usdc")} />
              <p className="text-note leading-relaxed text-muted">
                Use a wallet you control, like MetaMask, Coinbase Wallet, Rabby or Phantom. An exchange deposit address must
                accept USDC on the Base network. Wallet, network and country restrictions may apply.
              </p>
            </>
          )}
          {usdcAddress && (
            <TurnOff
              action={removeUsdcAddressAction}
              pendingText="Removing…"
              question={{
                title: "Remove your wallet address?",
                body: USDC_PAUSED ? "You can't add it again while USDC is inactive." : "Supporters can't pay with USDC until you add one again.",
                yes: "Remove",
              }}
            >
              {USDC_PAUSED ? "Remove saved address" : "Stop accepting USDC"}
            </TurnOff>
          )}
        </MethodRow>
      </ul>
    </Card>
  );
}
