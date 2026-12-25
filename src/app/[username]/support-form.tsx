"use client";

import Link from "next/link";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { Message } from "@/components/form-message";
import { Glyph, PaymentMark, SolidGlyph } from "@/components/glyph";
import { ArrowUpRight } from "@/components/icons";
import { SupporterPaymentNotice } from "@/components/payment-notices";
import { SubmitButton } from "@/components/submit-button";
import { METHOD_CHOICE, METHOD_OFF, bundleTile } from "@/components/support-controls";
import { formatUsd, shortName } from "@/lib/format";
import { MAX_SUPPORT_UNITS, SUPPORTER_NAME_MAX, SUPPORT_BUNDLES, SUPPORT_MESSAGE_MAX, TOKEN_PRICE_CENTS, parseCustomUnits, supportCents } from "@/lib/pricing";
import { USDC_PAUSED, USDC_PAUSED_REASON } from "@/lib/usdc-status";
import { reportVisit, visitContext } from "@/lib/visit-client";
import { startCheckout, startPaypal } from "./actions";
import { UsdcPay } from "./usdc-pay";

type Method = "card" | "paypal" | "usdc";
/** One more digit than the largest amount has, so a number that is too big can still be typed and gets its error. */
const CUSTOM_DIGITS = String(MAX_SUPPORT_UNITS).length + 1;
const LABELS: Record<Method, string> = { card: "Card", paypal: "PayPal", usdc: "USDC" };

export function SupportForm({
  username,
  displayName,
  avatarUrl,
  cardEnabled,
  paypalEnabled,
  usdcAddress,
  disabledReason,
  preview = false,
}: {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  cardEnabled: boolean;
  paypalEnabled: boolean;
  usdcAddress: string | null;
  disabledReason: string | null;
  /** The page editor's preview: everything works except paying. */
  preview?: boolean;
}) {
  const shown = (["card", "paypal", "usdc"] as const).filter((m) =>
    m === "card" ? cardEnabled : m === "paypal" ? paypalEnabled : Boolean(usdcAddress),
  );
  // While USDC is paused, creators who connected a wallet still show it, but it can't be picked.
  const usdcPaused = USDC_PAUSED && Boolean(usdcAddress);
  const methods = shown.filter((m) => m !== "usdc" || !usdcPaused);
  const [preset, setPreset] = useState<number>(SUPPORT_BUNDLES[0]);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [picked, setPicked] = useState<Method | null>(null);
  const method: Method = picked && methods.includes(picked) ? picked : (methods[0] ?? "card");

  const errorId = useId();
  // null while the custom field holds something that isn't a whole amount in range; nothing can be paid then.
  const units = custom ? parseCustomUnits(custom) : preset;
  const amountCents = supportCents(units ?? 0);
  const amountError = units === null;
  const supportLabel = units === null ? "Support" : `Support with ${formatUsd(amountCents)}`;
  const fieldId = useId();
  const methodName = useId();
  const audienceId = useId();
  const firstName = shortName(displayName) || displayName;
  const showTabs = usdcPaused || (methods.length > 1 && !disabledReason);
  const pausedId = useId();

  const hidden = (
    <>
      <input type="hidden" name="username" value={username} />
      <input type="hidden" name="units" value={units ?? ""} />
      <input type="hidden" name="name" value={name} />
      <input type="hidden" name="message" value={message} />
      <input type="hidden" name="visit_ref" defaultValue="" />
      <input type="hidden" name="visit_referrer" defaultValue="" />
    </>
  );
  // Pressing pay counts as starting support, and the payment remembers where the visit came from.
  const onPay = (e: FormEvent<HTMLFormElement>) => {
    const visit = visitContext();
    const fields = e.currentTarget.elements;
    (fields.namedItem("visit_ref") as HTMLInputElement).value = visit.ref;
    (fields.namedItem("visit_referrer") as HTMLInputElement).value = visit.referrer;
    reportVisit(username, "start");
  };
  const payClass = "support-card-pay btn-iris group mt-5 w-full py-4 text-lead";
  const arrow = <ArrowUpRight className="size-3.5 transition-transform duration-300 group-enabled:group-hover:-translate-y-0.5 group-enabled:group-hover:translate-x-0.5" />;

  return (
    <div className="support-card-surface card-inset rounded-[18px] border border-line bg-surface shadow-[0_30px_70px_-40px_rgba(28,28,30,0.45)]">
      <div className="flex items-center gap-3.5">
        <Avatar name={displayName} url={avatarUrl} className="size-11 text-sm" />
        <div className="min-w-0">
          <p className="text-balance font-display text-xl font-semibold leading-tight tracking-[-0.035em] [overflow-wrap:anywhere]">
            Buy {firstName} some AI tokens
          </p>
          <p className="mt-0.5 text-xs text-muted">1M AI tokens = {formatUsd(TOKEN_PRICE_CENTS)}</p>
        </div>
      </div>

      <div role="group" aria-label="How many AI tokens" className="mt-6 grid grid-cols-4 gap-2 big-text:grid-cols-2">
        {SUPPORT_BUNDLES.map((n) => {
          const active = !custom && preset === n;
          return (
            <button
              key={n}
              type="button"
              data-units={n}
              aria-pressed={active}
              onClick={() => {
                setPreset(n);
                setCustom("");
              }}
              className={bundleTile("regular", active)}
            >
              <span className="font-display text-lg font-semibold leading-none tracking-[-0.04em] text-ink">{n}M</span>
              <span className={`mt-1 text-2xs font-medium ${active ? "text-iris-ink" : "text-muted"}`}>
                {formatUsd(supportCents(n))}
              </span>
            </button>
          );
        })}
        <label
          className={`${bundleTile("regular", Boolean(custom), amountError)} cursor-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus`}
        >
          <span className="flex max-w-full items-baseline justify-center font-display text-lg font-semibold leading-none tracking-[-0.04em] max-[360px]:text-base">
            {/* The same text, unseen, makes the field exactly as wide as what is typed. */}
            <span className="relative min-w-0 overflow-hidden">
              <span aria-hidden className={`invisible whitespace-pre ${custom ? "pr-px" : "font-sans text-note tracking-normal"}`}>
                {custom || "Other"}
              </span>
              <input
                inputMode="numeric"
                maxLength={CUSTOM_DIGITS}
                aria-label="Custom amount in millions of AI tokens"
                placeholder="Other"
                value={custom}
                aria-invalid={amountError}
                aria-describedby={amountError ? errorId : undefined}
                onChange={(e) => setCustom(e.target.value)}
                className="absolute inset-0 size-full bg-transparent text-center text-ink outline-none placeholder:font-sans placeholder:text-[13px] placeholder:font-semibold placeholder:tracking-normal placeholder:text-muted"
              />
            </span>
            {custom && "M"}
          </span>
          {custom && !amountError && (
            <span className="mt-1 text-2xs font-medium text-iris-ink">{formatUsd(amountCents)}</span>
          )}
        </label>
      </div>
      <div aria-live="polite">
        {amountError && (
          <Message id={errorId} className="mt-2">
            Enter a whole number from 1 to {MAX_SUPPORT_UNITS}.
          </Message>
        )}
      </div>

      <div className="mt-5 space-y-2.5">
        <div>
          <label htmlFor={`${fieldId}name`} className="label">
            Your name
          </label>
          <input
            id={`${fieldId}name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={SUPPORTER_NAME_MAX}
            aria-describedby={audienceId}
            className="support-card-field field"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}message`} className="label">
            Message
          </label>
          <textarea
            id={`${fieldId}message`}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={SUPPORT_MESSAGE_MAX}
            aria-describedby={audienceId}
            rows={3}
            placeholder={`Say something nice to ${firstName}`}
            className="support-card-field field resize-none placeholder:text-muted"
          />
          <span className="mt-1 block text-right text-[11px] tabular-nums text-muted">
            {message.length}/{SUPPORT_MESSAGE_MAX}
          </span>
        </div>
        <p id={audienceId} className="text-[13px] leading-relaxed text-muted">
          Your name and message are public on this page. {firstName} can also share them on stream and in community
          notifications, and your name in a README. Leave the name empty to appear as “Someone”.{" "}
          {/* A new tab, so a half-written message isn't lost. */}
          <Link href="/privacy" target="_blank" className="underline underline-offset-2 hover:text-ink">
            Privacy Policy
          </Link>
        </p>
      </div>

      {showTabs && (
        <div
          role="radiogroup"
          aria-label="Payment method"
          className="support-card-methods mt-5 grid gap-1 rounded-full bg-paper p-1 big-text:grid-cols-1! big-text:rounded-3xl"
          style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}
        >
          {shown.map((m) => (
            <label
              key={m}
              className={`relative ${METHOD_CHOICE} transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${
                m === "usdc" && usdcPaused
                  ? METHOD_OFF
                  : method === m
                    ? "support-card-method-selected cursor-pointer bg-raised text-ink shadow-[0_1px_3px_rgba(28,28,30,0.12)] inset-ring-1 inset-ring-active-tab-edge"
                    : "cursor-pointer text-muted hover:text-ink"
              }`}
            >
              {/* Native radios: one Tab stop, arrows move and pick. `form` points at no form, so picking a method
                  in the page editor's preview never counts as a changed setting. */}
              <input
                type="radio"
                name={methodName}
                form="payment-method-unsubmitted"
                value={m}
                checked={methods.includes(m) && method === m}
                disabled={m === "usdc" && usdcPaused}
                aria-describedby={m === "usdc" && usdcPaused ? pausedId : undefined}
                onChange={() => setPicked(m)}
                className="sr-only"
              />
              {m === "card" ? <Glyph name="card" className="size-4" /> : <PaymentMark method={m} className="size-3.5" />}
              {LABELS[m]}
            </label>
          ))}
        </div>
      )}
      {usdcPaused && (
        <p id={pausedId} className="mt-2.5 flex items-start gap-2 text-[13px] leading-5 text-muted">
          <SolidGlyph name="info" className="mt-0.5 size-4 shrink-0" />
          <span>{USDC_PAUSED_REASON}</span>
        </p>
      )}

      {preview && !disabledReason ? (
        <>
          <button type="button" disabled title="Payments are off in the preview" className={payClass}>
            {method === "paypal" && units !== null ? `Pay ${formatUsd(amountCents)} with PayPal` : supportLabel} {arrow}
          </button>
          <SecureNote>
            Straight to {firstName}&apos;s {method === "paypal" ? "PayPal" : method === "usdc" ? "wallet" : "Stripe"}.
          </SecureNote>
        </>
      ) : disabledReason ? (
        <>
          <button type="button" disabled className={payClass}>
            {supportLabel} {arrow}
          </button>
          {/* The note under the payment methods already says it. */}
          {disabledReason !== USDC_PAUSED_REASON && (
            <p className="mt-3 text-center text-[13px] font-medium text-ink/70">{disabledReason}</p>
          )}
        </>
      ) : method === "usdc" && usdcAddress ? (
        // Stays mounted at an invalid amount so a pasted hash and any result survive edits to the amount.
        <UsdcPay
          username={username}
          firstName={firstName}
          address={usdcAddress}
          amountCents={units === null ? null : amountCents}
          name={name}
          message={message}
        />
      ) : method === "paypal" ? (
        <form action={startPaypal} onSubmit={onPay}>
          {hidden}
          <SubmitButton pendingText="Opening PayPal…" disabled={amountError} className={payClass}>
            {units === null ? "Pay with PayPal" : `Pay ${formatUsd(amountCents)} with PayPal`} {arrow}
          </SubmitButton>
          <SecureNote>Straight to {firstName}&apos;s PayPal, by balance or card.</SecureNote>
        </form>
      ) : (
        <form action={startCheckout} onSubmit={onPay}>
          {hidden}
          <SubmitButton pendingText="Opening secure checkout…" disabled={amountError} className={payClass}>
            {supportLabel} {arrow}
          </SubmitButton>
          <SecureNote>Card payment, straight to {firstName}&apos;s Stripe.</SecureNote>
        </form>
      )}
    </div>
  );
}

/** Under the pay button: where the money goes, then the direct-payment notice for supporters. */
function SecureNote({ children }: { children: ReactNode }) {
  return (
    <>
      <p className="mt-3 text-balance text-center text-[13px] leading-relaxed text-muted">
        {/* Two whole parts: the second moves to the next line when it doesn't fit, and neither breaks before that. */}
        <span className="whitespace-nowrap font-semibold text-ink">
          <Glyph name="lock" strokeWidth={2} className="mr-1 inline size-3.5 -translate-y-px align-middle" />
          0% platform fee.
        </span>{" "}
        <span className="inline-block">{children}</span>
      </p>
      <SupporterPaymentNotice className="mt-2" />
    </>
  );
}
