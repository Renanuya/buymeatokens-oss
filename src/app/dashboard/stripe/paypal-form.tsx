"use client";

import { FormMessage } from "@/components/form-message";
import { usePaymentForm, type PaymentFormEvents } from "@/components/use-payment-form";
import { SubmitButton } from "@/components/submit-button";
import { savePaypalEmailAction } from "../actions";

export function PaypalEmailForm({ current, submitLabel, onSaved, onActivity }: { current: string | null; submitLabel?: string } & PaymentFormEvents) {
  const { state, action, formProps, inputProps, feedbackId } = usePaymentForm(savePaypalEmailAction, { onSaved, onActivity, initialValue: current ?? "", requiredMessage: "Enter your PayPal email address." });

  return (
    <form action={action} {...formProps} className="space-y-4">
      <div>
        <label htmlFor="paypal-email" className="label">
          {current ? "Change PayPal email" : "Your PayPal email"}
        </label>
        <input
          id="paypal-email"
          {...inputProps}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="field aria-invalid:border-danger-edge aria-invalid:focus:border-danger-focus aria-invalid:focus:ring-danger-ring"
        />
      </div>
      <FormMessage state={state} variant="payment" id={feedbackId} />
      <SubmitButton pendingText="Saving…">{submitLabel ?? (current ? "Update email" : "Save & go live")}</SubmitButton>
    </form>
  );
}
