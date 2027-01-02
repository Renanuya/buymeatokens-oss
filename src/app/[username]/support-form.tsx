"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useT } from "#language";
import { Avatar } from "@/components/avatar";
import { Message } from "@/components/form-message";
import { PaymentMark, SolidGlyph } from "@/components/glyph";
import { ArrowUpRight } from "@/components/icons";
import { PlatformFee } from "@/components/platform-fee";
import { SupporterPaymentNotice } from "@/components/payment-notices";
import { SubmitButton } from "@/components/submit-button";
import { CUSTOM_DIGITS, METHOD_CHOICE, METHOD_OFF, METHOD_SELECTED, bundleTile } from "@/components/support-controls";
import { formatUsd, shortName } from "@/lib/format";
import type { Text } from "@/lib/i18n/text";
import { MAX_SUPPORT_UNITS, SUPPORTER_NAME_MAX, SUPPORT_BUNDLES, SUPPORT_MESSAGE_MAX, TOKEN_PRICE_CENTS, parseCustomUnits, supportCents } from "@/lib/pricing";
import { USDC_PAUSED, USDC_PAUSED_REASON } from "@/lib/usdc-status";
import { reportVisit, visitContext } from "@/lib/visit-client";
import { startCheckout, startPaypal } from "./actions";
import { UsdcPay } from "./usdc-pay";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { TRACK } from "@/components/ui/tab-links";
import { TextLink } from "@/components/ui/text-link";

type Method = "card" | "paypal" | "usdc";
const LABELS: Record<Method, Text> = { card: "Card", paypal: "PayPal", usdc: "USDC" };

export function SupportForm({
  username,
  displayName,
  avatarUrl,
  cardEnabled,
  paypalEnabled,
  usdcAddress,
  disabledReason,
  amounts = SUPPORT_BUNDLES,
  preview = false,
}: {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  cardEnabled: boolean;
  paypalEnabled: boolean;
  usdcAddress: string | null;
  disabledReason: string | null;
  /** The amounts to pick from, in millions of tokens; the first is picked to start with. */
  amounts?: readonly number[];
  /** The page editor's preview: everything works except paying. */
  preview?: boolean;
}) {
  const t = useT();
  const shown = (["card", "paypal", "usdc"] as const).filter((m) =>
    m === "card" ? cardEnabled : m === "paypal" ? paypalEnabled : Boolean(usdcAddress),
  );
  // While USDC is paused, creators who connected a wallet still show it, but it can't be picked.
  const usdcPaused = USDC_PAUSED && Boolean(usdcAddress);
  const methods = shown.filter((m) => m !== "usdc" || !usdcPaused);
  // Which of the amounts, not how much: in the page editor the creator can change them while this is open.
  const [preset, setPreset] = useState(0);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [picked, setPicked] = useState<Method | null>(null);
  const method: Method = picked && methods.includes(picked) ? picked : (methods[0] ?? "card");

  const errorId = useId();
  // null while the custom field holds something that isn't a whole amount in range; nothing can be paid then.
  const units = custom ? parseCustomUnits(custom) : amounts[preset];
  const amountCents = supportCents(units ?? 0);
  const amountError = units === null;
  const supportLabel = units === null ? t("Support") : t("Support with {amount}", { amount: formatUsd(amountCents) });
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
  const payClass = "group mt-5 w-full";
  const arrow = <ArrowUpRight className="size-3 shrink-0 transition-transform duration-300 group-enabled:group-hover:-translate-y-0.5 group-enabled:group-hover:translate-x-0.5" />;

  return (
    <Card inset="standard" className="shadow-dialog">
      <div className="flex items-center gap-3">
        <Avatar name={displayName} url={avatarUrl} size="md" creator />
        <div className="min-w-0">
          <Heading as="p" size="card" className="text-balance [overflow-wrap:anywhere]">
            {t("Buy {name} some AI tokens", { name: firstName })}
          </Heading>
          <p className="mt-0.5 text-sm text-muted">{t("1M AI tokens = {amount}", { amount: formatUsd(TOKEN_PRICE_CENTS) })}</p>
        </div>
      </div>

      <div role="group" aria-label={t("How many AI tokens")} className="mt-6 grid grid-cols-4 gap-2 big-text:grid-cols-2">
        {amounts.map((n, i) => {
          const active = !custom && preset === i;
          return (
            <button
              key={n}
              type="button"
              data-units={n}
              aria-pressed={active}
              onClick={() => {
                setPreset(i);
                setCustom("");
              }}
              className={bundleTile("regular", active)}
            >
              <span className="font-display text-lg font-semibold leading-none tracking-heading text-ink max-xs:text-base">{n}M</span>
              <span className={`mt-1 text-sm font-medium ${active ? "text-selected-text" : "text-muted"}`}>
                {formatUsd(supportCents(n))}
              </span>
            </button>
          );
        })}
        <label
          className={`${bundleTile("regular", Boolean(custom), amountError)} cursor-text`}
        >
          <span className="flex max-w-full items-baseline justify-center font-display text-lg font-semibold leading-none tracking-heading max-xs:text-base">
            {/* What is typed shows here, on one line with its "M"; the field over it is exactly as wide and shows its caret. */}
            <span className="relative min-w-0 overflow-hidden">
              <span aria-hidden className={`whitespace-pre ${custom ? "pr-px text-ink" : "invisible font-sans text-sm tracking-normal"}`}>
                {custom || t("Other")}
              </span>
              <input
                inputMode="numeric"
                maxLength={CUSTOM_DIGITS}
                aria-label={t("Custom amount in millions of AI tokens")}
                placeholder={t("Other")}
                value={custom}
                aria-invalid={amountError}
                aria-describedby={amountError ? errorId : undefined}
                onChange={(e) => setCustom(e.target.value)}
                className="absolute inset-0 size-full bg-transparent text-center text-transparent caret-ink outline-none placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:text-muted"
              />
            </span>
            {custom && "M"}
          </span>
          {custom && !amountError && (
            <span className="mt-1 text-sm font-medium text-selected-text">{formatUsd(amountCents)}</span>
          )}
        </label>
      </div>
      <div aria-live="polite">
        {amountError && (
          <Message id={errorId} className="mt-2">
            {t("Enter a whole number from 1 to {max}.", { max: MAX_SUPPORT_UNITS })}
          </Message>
        )}
      </div>

      <div className="mt-5 space-y-4">
        <Field id={`${fieldId}name`} label={t("Your name")}>
          {(control) => (
            <Input
              {...control}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={SUPPORTER_NAME_MAX}
              aria-describedby={audienceId}
            />
          )}
        </Field>
        <Field id={`${fieldId}message`} label={t("Message")}>
          {(control) => (
            <>
              <Textarea
                {...control}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={SUPPORT_MESSAGE_MAX}
                aria-describedby={audienceId}
                rows={3}
                placeholder={t("Say something nice to {name}", { name: firstName })}
                className="resize-none"
              />
              <span className="mt-2 block text-right text-xs tabular-nums text-muted">
                {message.length}/{SUPPORT_MESSAGE_MAX}
              </span>
            </>
          )}
        </Field>
        <p id={audienceId} className="text-sm leading-relaxed text-muted">
          {t(
            "Your name and message are public on this page. {name} can also share them on stream and in community notifications, and your name in a README. Leave the name empty to appear as “Someone”.",
            { name: firstName },
          )}{" "}
          {/* A new tab, so a half-written message isn't lost. */}
          <TextLink look="inline" href="/privacy" target="_blank">
            {t("Privacy Policy")}
          </TextLink>
        </p>
      </div>

      {showTabs && (
        <div
          role="radiogroup"
          aria-label={t("Payment method")}
          className={`mt-5 grid gap-1 rounded-full ${TRACK} big-text:grid-cols-1! big-text:rounded-panel`}
          style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}
        >
          {shown.map((m) => (
            <label
              key={m}
              className={`relative ${METHOD_CHOICE} transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
                m === "usdc" && usdcPaused
                  ? METHOD_OFF
                  : method === m
                    ? `${METHOD_SELECTED} cursor-pointer`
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
              {m === "card" ? <SolidGlyph name="card" className="size-4 shrink-0" /> : <PaymentMark method={m} className="size-4 shrink-0" />}
              {t(LABELS[m])}
            </label>
          ))}
        </div>
      )}
      {usdcPaused && (
        <Message tone="info" id={pausedId} className="mt-2">
          {t(USDC_PAUSED_REASON)}
        </Message>
      )}

      {preview && !disabledReason ? (
        <>
          <Button look="brand" size="xl" type="button" disabled title={t("Payments are off in the preview")} className={payClass}>
            {method === "paypal" && units !== null ? t("Pay {amount} with PayPal", { amount: formatUsd(amountCents) }) : supportLabel} {arrow}
          </Button>
          <SecureNote>
            {t(method === "paypal" ? "Straight to {name}'s PayPal." : method === "usdc" ? "Straight to {name}'s wallet." : "Straight to {name}'s Stripe.", { name: firstName })}
          </SecureNote>
        </>
      ) : disabledReason ? (
        <>
          <Button look="brand" size="xl" type="button" disabled className={payClass}>
            {supportLabel} {arrow}
          </Button>
          {/* The note under the payment methods already says it. */}
          {disabledReason !== USDC_PAUSED_REASON && (
            <p className="mt-3 text-balance text-center text-sm leading-5 text-muted">{disabledReason}</p>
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
          <SubmitButton look="brand" size="xl" pendingText={t("Opening PayPal…")} disabled={amountError} className={payClass}>
            {units === null ? t("Pay with PayPal") : t("Pay {amount} with PayPal", { amount: formatUsd(amountCents) })} {arrow}
          </SubmitButton>
          <SecureNote>{t("Straight to {name}'s PayPal, by balance or card.", { name: firstName })}</SecureNote>
        </form>
      ) : (
        <form action={startCheckout} onSubmit={onPay}>
          {hidden}
          <SubmitButton look="brand" size="xl" pendingText={t("Opening secure checkout…")} disabled={amountError} className={payClass}>
            {supportLabel} {arrow}
          </SubmitButton>
          <SecureNote>{t("Card payment, straight to {name}'s Stripe.", { name: firstName })}</SecureNote>
        </form>
      )}
    </Card>
  );
}

/** Under the pay button: where the money goes, then the direct-payment notice for supporters. */
function SecureNote({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="mt-3"><PlatformFee>{children}</PlatformFee></div>
      <SupporterPaymentNotice className="mt-2" />
    </>
  );
}
