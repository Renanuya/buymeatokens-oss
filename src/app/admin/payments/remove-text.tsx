"use client";

import { useActionState, useId, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextButton } from "@/components/ui/text-link";
import { removeSupporterTextAction } from "../actions";

/** "Remove name and message" on a payment, for a supporter who asked for it. Can't be undone, so it asks first. */
export function RemoveText({ paymentId, name, creator }: { paymentId: string; name: string; creator: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(removeSupporterTextAction, {});
  const title = useId();
  return (
    <>
      <TextButton look="quiet" type="button" className="whitespace-nowrap" title="Remove the name and message" aria-label={`Remove name and message from ${name || "someone"}'s payment to ${creator}`} onClick={() => setOpen(true)}>Remove text</TextButton>
      {open && (
        <Dialog onClose={() => !pending && setOpen(false)} aria-labelledby={title} className="max-w-md">
          <form action={action} className="p-6">
            <h2 id={title} className="text-lg font-semibold">Remove this name and message?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              What {name || "the supporter"} wrote to {creator} leaves the site for good. The payment stays and still counts.
              Copies already sent by email, Discord or webhooks can&apos;t be taken back.
            </p>
            <input type="hidden" name="paymentId" value={paymentId} />
            <FormMessage state={state} className="mt-3" />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button look="ghost" size="md" type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
              <SubmitButton look="danger" size="md" pendingText="Removing…">Remove</SubmitButton>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
