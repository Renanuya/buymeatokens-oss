"use client";

import { FormMessage } from "@/components/form-message";
import { usePaymentForm, type PaymentFormEvents } from "@/components/use-payment-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input } from "@/components/ui/field";
import { saveUsdcAddressAction } from "../actions";

export function UsdcAddressForm({ current, submitLabel, onSaved, onActivity }: { current: string | null; submitLabel?: string } & PaymentFormEvents) {
  const { state, action, formProps, inputProps, feedbackId } = usePaymentForm(saveUsdcAddressAction, { onSaved, onActivity, initialValue: current ?? "", requiredMessage: "Enter your wallet address on Base." });

  return (
    <form action={action} {...formProps}>
      <Field id="address" label="Your wallet address on Base">
        {(control) => (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              {...control}
              {...inputProps}
              name="address"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="0x…"
              className="min-w-0 shrink-0 font-mono sm:flex-1"
            />
            <SubmitButton look="primary" size="md" className="shrink-0" pendingText="Saving…">
              {submitLabel ?? (current ? "Update" : "Save & go live")}
            </SubmitButton>
          </div>
        )}
      </Field>
      <FormMessage state={state} id={feedbackId} className="mt-2" />
    </form>
  );
}
