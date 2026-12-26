"use client";

import { useActionState } from "react";
import { Message } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input } from "@/components/ui/field";
import { printReceipt, type RepoFormState } from "./actions";

/** One field and one button. `start` is what the page already knows: the repository in its address and why it has no receipt. */
export function RepoForm({ start = {} }: { start?: RepoFormState }) {
  const [state, action] = useActionState<RepoFormState, FormData>(printReceipt, start);
  return (
    <form action={action}>
      <Field id="repo" label="Public GitHub repository" error={state.error}>
        {(control) => (
          <Input
            {...control}
            // The form is reset after each try; a new key keeps what was typed.
            key={state.repo}
            name="repo"
            defaultValue={state.repo}
            placeholder="owner/name"
            required
            maxLength={300}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="field-fixed"
          />
        )}
      </Field>
      <SubmitButton look="primary" size="lg" pendingText="Counting…" className="mt-4 w-full">Print receipt</SubmitButton>
      {state.notice && <Message role="alert" className="mt-2">{state.notice}</Message>}
    </form>
  );
}
