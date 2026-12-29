"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { keepInPlace } from "@/app/dashboard/stripe/keep-in-place";
import { EmailAddress, PaypalEmailForm } from "@/app/dashboard/stripe/paypal-form";
import { StripeKeyForm } from "@/app/dashboard/stripe/stripe-key-form";
import { UsdcAddressForm } from "@/app/dashboard/stripe/usdc-form";
import { AgentFillFields, useAgentFill } from "@/components/agent-fill";
import { ConsentFields, type ConsentDocuments } from "@/components/consent-fields";
import { LinkText } from "@/components/copy-field";
import { FormMessage, Message, type ActionState } from "@/components/form-message";
import { CreatorPaymentNotice } from "@/components/payment-notices";
import { AvailabilityLine, useAvailabilityCheck } from "@/components/use-availability-check";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { PaymentMark, SolidGlyph, Spinner } from "@/components/glyph";
import { CheckDot } from "@/components/icons";
import { ProjectFields } from "@/components/profile-fields/project-fields";
import { FIELD_PREFIX } from "@/components/profile-fields/shared";
import { Chip } from "@/components/ui/chip";
import { choiceClass, Field, Input, InputGroup } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { IconTile } from "@/components/ui/icon-tile";
import { Pill, Status } from "@/components/ui/status";
import type { KnownProject, PageDetails } from "@/lib/agent-fill";
import type { RepoSuggestion } from "@/lib/github";
import type { SetupSlug } from "@/lib/setup";
import { USDC_PAUSED, USDC_PAUSED_REASON } from "@/lib/usdc-status";
import paymentStyles from "@/components/payment-feedback.module.css";
import { advanceStepAction, checkUsernameAction, claimUsernameAction, fillFromAgentAction, saveProjectAction } from "./actions";
import { Button, Working } from "@/components/ui/button";

/** Shared by every step: where the step sits in the flow, and whether the creator is editing a finished setup. */
export type StepNav = { back: string | null; finished: boolean };

/**
 * The same bar under every step: a round back button on the left; "skip" and the main button on the right, all 44px
 * tall. When they don't fit on one line, the main button takes one of its own, above the other two.
 */
function StepFooter({
  step,
  nav,
  submitLabel,
  skipLabel,
  quiet = false,
  disabled = false,
}: {
  step: SetupSlug;
  nav: StepNav;
  submitLabel: string;
  skipLabel?: string;
  /** Outline main button, for when it only moves on without saving anything. */
  quiet?: boolean;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  const [skipping, setSkipping] = useState(false);
  useEffect(() => {
    if (!pending) setSkipping(false);
  }, [pending]);

  const label = nav.finished ? (step === "payments" ? "Done" : "Save") : submitLabel;
  const skip = nav.finished ? undefined : skipLabel;
  return (
    <div className="mt-8 flex flex-wrap-reverse items-center gap-x-2 gap-y-3 border-t border-line pt-6">
      <input type="hidden" name="step" value={step} />
      {/* This part takes nearly all the free room, so the main button only grows on a line of its own. */}
      <div className="flex grow-999 items-center justify-between gap-2">
        {nav.back && (
          <IconButton href={nav.back} label="Back" title="Back" size="xl" shape="round" tone="outline" className="group">
            <SolidGlyph name="arrow-left" className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
          </IconButton>
        )}
        {skip && (
          // Enter in a field presses the form's first submit button. This unseen copy of the main button comes before
          // Skip, so Enter checks and saves the step; only a click on Skip skips it.
          <button type="submit" disabled={pending || disabled} tabIndex={-1} aria-hidden className="sr-only">
            {label}
          </button>
        )}
        {skip && (
          <Button
            look="ghost"
            size="md"
            type="submit"
            formAction={advanceStepAction}
            formNoValidate
            disabled={pending}
            onClick={() => setSkipping(true)}
            className="ml-auto"
          >
            {/* The spinner takes the word's place: beside it, the row would no longer fit on a phone and jump. */}
            {pending && skipping ? (
              <>
                <Spinner />
                <span className="sr-only">{skip}</span>
              </>
            ) : (
              skip
            )}
          </Button>
        )}
      </div>
      <Button
        look={quiet ? "secondary" : "primary"}
        size="md"
        type="submit"
        disabled={pending || disabled}
        aria-busy={(pending && !skipping) || undefined}
        className="group grow sm:min-w-38"
      >
        {pending && !skipping ? (
          <Working size="md">Saving</Working>
        ) : (
          <>
            {label}
            <SolidGlyph
              name={nav.finished ? "check" : "arrow-right"}
              className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
            />
          </>
        )}
      </Button>
    </div>
  );
}

/** The step's action, its answer (gone once the form is edited again) and the form's onInput. */
function useStepAction(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, run] = useActionState<ActionState, FormData>(action, {});
  const { answer, onInput } = useFreshAnswer(state);
  return [answer, run, onInput] as const;
}

// ---------- 1. Name ----------

export function NameStep({
  host,
  claimed,
  suggestions,
  displayName,
  legalDocuments,
  nav,
}: {
  host: string;
  claimed: string | null;
  suggestions: string[];
  displayName: string;
  legalDocuments: ConsentDocuments | null;
  nav: StepNav;
}) {
  const [state, action, onInput] = useStepAction(claimUsernameAction);
  const [username, setUsername] = useState(claimed ?? "");
  const usernameInput = useRef<HTMLInputElement>(null);
  const [consentReady, setConsentReady] = useState(false);
  const [name, setName] = useState(displayName);
  const value = username.trim().toLowerCase();

  const { status, retry } = useAvailabilityCheck(checkUsernameAction, value, !claimed);
  const taken = Boolean(status && !status.failed && !status.available);

  return (
    <form action={action} onInput={onInput} className="stagger mt-8 space-y-6">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <label htmlFor="username" className="label mb-0">
            Your link
          </label>
          {!claimed && suggestions.length > 0 && (
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {suggestions.map((suggestion) => (
                <Chip
                  key={suggestion}
                  type="button"
                  aria-label={`Use ${suggestion}`}
                  onClick={() => {
                    setUsername(suggestion);
                    usernameInput.current?.focus();
                  }}
                >
                  {suggestion}
                </Chip>
              ))}
            </div>
          )}
        </div>
        {claimed ? (
          <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-paper px-3.5 text-sm">
            <SolidGlyph name="lock" className="size-4 shrink-0 text-muted" />
            <LinkText className="flex-1">
              <span className="text-muted">{host}/</span>
              <span className="font-semibold text-ink">{claimed}</span>
            </LinkText>
            <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-ink">
              <CheckDot on /> Yours
            </span>
          </div>
        ) : (
          <>
            {/* On the narrowest phones the site's address goes on a line of its own, above what's typed. */}
            <InputGroup invalid={taken} className="gap-x-2 px-3.5 max-xs:flex-wrap max-xs:py-2">
              <span className={`text-muted max-xs:basis-full max-xs:wrap-anywhere max-xs:whitespace-normal ${FIELD_PREFIX}`}>{host}/</span>
              {/* Links are saved in small letters, so the field shows what's typed that way. */}
              <input
                ref={usernameInput}
                id="username"
                name="username"
                required
                minLength={3}
                maxLength={30}
                placeholder="yourlink"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="username-status"
                aria-invalid={taken || undefined}
                className="-ml-2 w-full min-w-0 self-stretch bg-transparent text-sm font-semibold lowercase max-md:text-base pointer-coarse:text-base text-ink outline-none placeholder:font-normal placeholder:text-placeholder max-xs:ml-0 max-xs:w-0 max-xs:flex-1"
              />
              {/* The line under the field says how the check went; the field only shows that it's checking. */}
              <span className="grid size-5 shrink-0 place-items-center" aria-hidden>
                {value && !status ? <Spinner className="size-4 text-muted" /> : null}
              </span>
            </InputGroup>
            <div id="username-status" aria-live="polite" className={value ? "mt-2" : "sr-only"}>
              {value ? <AvailabilityLine status={status} retry={retry} inputId="username" /> : null}
            </div>
          </>
        )}
      </div>
      {/* The answer sits 8px under the form's last field, like every message. */}
      <div>
        <div className="space-y-6">
          <Field id="displayName" label="Display name" hint="Your name or your project's. You can change it later.">
            {(control) => (
              <Input {...control} name="displayName" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            )}
          </Field>
          {!claimed && legalDocuments && <ConsentFields documents={legalDocuments} onChange={setConsentReady} />}
        </div>
        <FormMessage state={state} className="mt-2" />
      </div>
      <StepFooter step="name" nav={nav} submitLabel={claimed ? "Continue" : "Claim my page"} disabled={!claimed && (!consentReady || !value || taken)} />
    </form>
  );
}

// ---------- 2. Project ----------

export function ProjectStep({
  defaultUrl,
  defaultName,
  repos,
  searchEnabled = false,
  reposError = null,
  nav,
}: {
  defaultUrl: string;
  defaultName: string;
  repos: RepoSuggestion[];
  searchEnabled?: boolean;
  reposError?: string | null;
  nav: StepNav;
}) {
  const [state, action, onInput] = useStepAction(saveProjectAction);
  return (
    <form action={action} onInput={onInput} className="stagger mt-8 space-y-6">
      <ProjectFields defaultUrl={defaultUrl} defaultName={defaultName} repos={repos} searchEnabled={searchEnabled} reposError={reposError} error={state.error ?? null} />
      <StepFooter step="project" nav={nav} submitLabel="Continue" skipLabel="Skip" />
    </form>
  );
}

// ---------- 3. AI agent ----------

/**
 * The page's text from the creator's own AI agent, for the project chosen in the step before: copy the prompt, paste
 * the answer, keep what should go on the page. "Skip" leaves the page as it is; everything here can be written by
 * hand later on the Page tab.
 */
export function AgentStep({ project, current, nav }: { project: KnownProject; current: PageDetails; nav: StepNav }) {
  const fill = useAgentFill(project, current);
  const [state, action, onInput] = useStepAction(async () => {
    const form = fill.form();
    return form ? fillFromAgentAction(form) : { error: "Paste your agent's answer first, or skip this step." };
  });
  return (
    <form action={action} onInput={onInput} className="stagger mt-8">
      <div>
        <AgentFillFields fill={fill} />
        <FormMessage state={state} className="mt-2" />
      </div>
      <StepFooter step="agent" nav={nav} submitLabel="Add and continue" skipLabel="Skip" disabled={fill.picked.length === 0} />
    </form>
  );
}

// ---------- 4. Payments ----------

type Method = "paypal" | "usdc" | "stripe";

const METHOD_INFO: Record<Method, { title: string; meta: string; time: string; color: string }> = {
  paypal: { title: "PayPal", meta: "PayPal balance and cards", time: "30 sec", color: "text-paypal-mark" },
  usdc: { title: "USDC on Base", meta: "Straight to your crypto wallet", time: "30 sec", color: "text-usdc-mark" },
  stripe: { title: "Stripe", meta: "Cards, Apple Pay and Google Pay", time: "2 min", color: "text-stripe-mark" },
};

export function PaymentsStep({
  paypalEmail,
  usdcAddress,
  stripeMode,
  stripeKeyLast4,
  stripeGuide,
  nav,
}: {
  paypalEmail: string | null;
  usdcAddress: string | null;
  stripeMode: "test" | "live" | null;
  /** Only the last four characters of the saved key ever reach the browser. */
  stripeKeyLast4: string | null;
  stripeGuide: ReactNode;
  nav: StepNav;
}) {
  // What people can pay with. A Stripe test key isn't one: no real money comes in with it.
  const connected: Record<Method, boolean> = {
    paypal: Boolean(paypalEmail),
    usdc: !USDC_PAUSED && Boolean(usdcAddress),
    stripe: stripeMode === "live",
  };
  /** Which account it is. */
  const account: Record<Method, ReactNode> = {
    paypal: paypalEmail && <EmailAddress email={paypalEmail} />,
    usdc: usdcAddress && `${usdcAddress.slice(0, 6)}…${usdcAddress.slice(-4)}`,
    stripe: stripeKeyLast4 && `Key ending in ${stripeKeyLast4}`,
  };
  const anyConnected = Object.values(connected).some(Boolean);
  const [open, setOpen] = useState<Method | null>(null);
  // Bumped when a panel opens: its form remounts, without the last answer.
  const [opens, setOpens] = useState<Record<Method, number>>({ paypal: 0, usdc: 0, stripe: 0 });

  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);
  const closeAfterSave = (method: Method) => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null;
      if (document.activeElement === document.body || document.getElementById(`method-${method}`)?.contains(document.activeElement)) {
        document.getElementById(`method-toggle-${method}`)?.focus({ preventScroll: true });
      }
      setOpen((current) => current === method ? null : current);
    }, 1500);
  };

  const body: Record<Method, ReactNode> = {
    paypal: (
      <>
        <p className="text-note leading-relaxed text-muted">
          Paid straight into your PayPal. Turn on <span className="font-semibold text-ink">PayPal account optional</span>{" "}
          under Website payments so people can pay by card without a PayPal account.
        </p>
        <PaypalEmailForm key={opens.paypal} current={paypalEmail} submitLabel="Save" onSaved={() => closeAfterSave("paypal")} onActivity={cancelClose} />
      </>
    ),
    usdc: USDC_PAUSED ? (
      <p className="text-note leading-relaxed text-muted">{USDC_PAUSED_REASON}</p>
    ) : (
      <>
        <p className="text-note leading-relaxed text-muted">
          USDC lands in your wallet. Use one you control (MetaMask, Coinbase Wallet, Rabby, Phantom), or an exchange
          address that accepts USDC on Base.
        </p>
        <UsdcAddressForm key={opens.usdc} current={usdcAddress} submitLabel="Save" onSaved={() => closeAfterSave("usdc")} onActivity={cancelClose} />
      </>
    ),
    stripe: (
      <>
        {stripeGuide}
        <div className="h-px bg-line" />
        <StripeKeyForm key={opens.stripe} connected={Boolean(stripeMode)} submitLabel="Save" onSaved={() => closeAfterSave("stripe")} onActivity={cancelClose} />
      </>
    ),
  };

  return (
    <div className="stagger mt-8">
      <div className="space-y-2.5">
        {(Object.keys(METHOD_INFO) as Method[]).map((key) => {
          const info = METHOD_INFO[key];
          const isOpen = open === key;
          const inactive = USDC_PAUSED && key === "usdc";
          const on = connected[key];
          const testing = key === "stripe" && stripeMode === "test";
          return (
            <div
              key={key}
              // Lilac once people can pay with it, but not while it's open: the form in it stays on the card's own colour.
              className={`has-[>button:focus-visible]:outline-2 has-[>button:focus-visible]:outline-offset-2 has-[>button:focus-visible]:outline-focus ${choiceClass(on && !isOpen)}`}
            >
              <button
                type="button"
                id={`method-toggle-${key}`}
                aria-expanded={isOpen}
                aria-controls={`method-${key}`}
                onClick={(event) => {
                  cancelClose();
                  keepInPlace(event.currentTarget);
                  if (!isOpen) setOpens((count) => ({ ...count, [key]: count[key] + 1 }));
                  setOpen(isOpen ? null : key);
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none"
              >
                <IconTile size="sm" tone="quiet">
                  <PaymentMark method={key} className={`size-4 ${inactive ? "text-muted" : info.color}`} />
                </IconTile>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-semibold leading-5 ${inactive ? "text-muted" : ""}`}>{info.title}</span>
                  <span className="mt-0.5 block text-xs text-muted wrap-anywhere">
                    {on ? (
                      <>
                        {/* On phones the tick says it, and the account gets the room. */}
                        <span className={`font-semibold text-accent-text ${account[key] ? "max-sm:sr-only" : ""}`}>Connected</span>
                        {account[key] && <span className="max-sm:hidden"> · </span>}
                        {account[key]}
                      </>
                    ) : testing ? (
                      "Test mode, no real money"
                    ) : (
                      inactive ? "Not available right now" : info.meta
                    )}
                  </span>
                </span>
                {on ? (
                  <CheckDot on className="setup-pop size-4" />
                ) : testing ? (
                  <Status state="warning" className="mx-0.75" />
                ) : (
                  <Pill tone="quiet" className="max-sm:hidden">
                    {inactive ? "Inactive" : info.time}
                  </Pill>
                )}
                <SolidGlyph
                  name="chevron-down"
                  className={`size-3 shrink-0 text-muted transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
              <div id={`method-${key}`} className={`expand ${paymentStyles.panel}`} data-open={isOpen ? "" : undefined} inert={!isOpen}>
                <div>
                  <div className="space-y-4 border-t border-line px-4 pb-5 pt-4">{body[key]}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <CreatorPaymentNotice className="mt-5" />
      <form action={advanceStepAction}>
        {/* Folds away once people can pay, instead of vanishing in one frame. */}
        <div className={`expand ${paymentStyles.panel}`} data-open={anyConnected ? undefined : ""} aria-hidden={anyConnected || undefined}>
          <div>
            <Message tone="info" className="mt-5">
              You can do this later. Your page goes up either way, but nobody can pay you until a method is connected.
            </Message>
          </div>
        </div>
        <StepFooter step="payments" nav={nav} submitLabel={anyConnected ? "Finish" : "Skip for now"} quiet={!anyConnected} />
      </form>
    </div>
  );
}
