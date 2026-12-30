"use client";

import { useId } from "react";
import { FormMessage } from "@/components/form-message";
import { usePaymentForm, type PaymentFormEvents } from "@/components/use-payment-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input } from "@/components/ui/field";
import { saveStripeKeyAction } from "../actions";

export function StripeKeyForm({ connected, submitLabel, onSaved, onActivity }: { connected: boolean; submitLabel?: string } & PaymentFormEvents) {
  const { state, action, formProps, inputProps, feedbackId } = usePaymentForm(saveStripeKeyAction, { onSaved, onActivity, clearOnSuccess: true, requiredMessage: "Enter your Stripe restricted key." });
  const safetyId = useId();

  return (
    <form action={action} {...formProps}>
      <Field id="key" label={connected ? "New restricted key" : "Restricted key"}>
        {(control) => (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              {...control}
              {...inputProps}
              aria-describedby={[inputProps["aria-describedby"], safetyId].filter(Boolean).join(" ")}
              name="key"
              type="password"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="rk_live_… or rk_test_…"
              className="min-w-0 shrink-0 font-mono sm:flex-1"
            />
            {/* It keeps its width while it checks. */}
            <SubmitButton look="primary" size="md" className="shrink-0 sm:min-w-33" pendingText="Checking…">
              {submitLabel ?? "Verify & save"}
            </SubmitButton>
          </div>
        )}
      </Field>
      <FormMessage state={state} id={feedbackId} className="mt-2" />
      <p id={safetyId} className="hint">
        We only use the key to create checkouts and check payments and refunds. It&apos;s encrypted (AES-256-GCM), we only ever show its last four
        characters, and you can revoke it in Stripe at any time. Secret keys (sk_) are refused.
      </p>
    </form>
  );
}
