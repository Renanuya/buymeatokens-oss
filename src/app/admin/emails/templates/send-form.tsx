"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import type { CreatorEmailKind } from "@/lib/creator-emails";
import { sendCreatorEmailTestAction } from "../../actions";

/** Sends this template to the operator's test inbox, never to a creator. */
export function TestSendForm({ userId, testTo, kind }: { userId: string; testTo: string; kind: CreatorEmailKind }) {
  const [state, action] = useActionState(sendCreatorEmailTestAction, {});
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="kind" value={kind} />
      <SubmitButton pendingText="Sending…" look="secondary" size="md">Send me a test</SubmitButton>
      <p className="mt-2 text-sm text-muted wrap-anywhere">Goes to {testTo}, once per template and design.</p>
      <FormMessage state={state} className="mt-2" />
    </form>
  );
}
