"use client";

import { FormMessage } from "@/components/form-message";
import { usePaymentForm, type PaymentFormEvents } from "@/components/use-payment-form";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/field";
import { savePaypalEmailAction } from "../actions";

/** An address that breaks before its @ when it needs two lines, not in the middle of a word. */
export function EmailAddress({ email }: { email: string }) {
  const at = email.lastIndexOf("@");
  return (
    <>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </>
  );
}

export function PaypalEmailForm({ current, submitLabel, onSaved, onActivity }: { current: string | null; submitLabel?: string } & PaymentFormEvents) {
  const { state, action, formProps, inputProps, feedbackId } = usePaymentForm(savePaypalEmailAction, { onSaved, onActivity, initialValue: current ?? "", requiredMessage: "Enter your PayPal email address." });

  return (
    <form action={action} {...formProps}>
      <label htmlFor="paypal-email" className="label">
        Your PayPal email
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="paypal-email"
          {...inputProps}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="field-fixed min-w-0 shrink-0 sm:flex-1"
        />
        <SubmitButton look="primary" size="md" className="shrink-0" pendingText="Saving…">
          {submitLabel ?? (current ? "Update" : "Save & go live")}
        </SubmitButton>
      </div>
      <FormMessage state={state} id={feedbackId} className="mt-2" />
    </form>
  );
}
