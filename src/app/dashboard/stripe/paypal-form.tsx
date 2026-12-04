"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { startPaypalVerificationAction } from "../actions";

export function PaypalConnectionForm({ verified, pending, canRestart, configured, result, setup }: {
  verified: boolean;
  pending: boolean;
  canRestart: boolean;
  configured: boolean;
  result?: string;
  setup?: boolean;
}) {
  const [state, action] = useActionState(startPaypalVerificationAction, {});
  const feedback = state.error || state.message ? state : !verified && result === "retry" ? { error: "We couldn't check your PayPal account. Try verification again in a moment." }
    : !verified && result === "pending" ? { error: "PayPal hasn't confirmed your account can receive payments. Check your email and account setup in PayPal, then try again." }
    : verified && result === "verified" ? { message: "PayPal verified your account. Supporters can now choose PayPal." }
    : {};

  return (
    <form action={action} className="space-y-4">
      {setup && <input type="hidden" name="from" value="setup" />}
      {pending && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          PayPal is paused until you verify an account that can receive payments.
        </p>
      )}
      {verified && (
        <p className="text-sm text-muted">Changing your PayPal account pauses checkout while the new account is verified.</p>
      )}
      <FormMessage state={feedback} variant="payment" />
      {configured ? (
        <>
          <label className="flex items-start gap-2.5 text-sm text-ink">
            <input type="checkbox" name="sharePaypalStatus" required className="mt-1 size-4 shrink-0 accent-iris" />
            <span>I agree to let PayPal share my account status with buymeatokens.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <SubmitButton pendingText="Checking PayPal…">
              {verified ? "Change PayPal account" : pending ? "Retry PayPal verification" : "Verify with PayPal"}
            </SubmitButton>
            {canRestart && (
              <button type="submit" name="intent" value="restart" className="btn-line">
                Use a different PayPal account
              </button>
            )}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">PayPal verification is unavailable right now. You can use another payment method.</p>
      )}
    </form>
  );
}
