"use client";

import { useActionState, useState } from "react";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { deleteAccountAction } from "./actions";
import { matchesConfirmation } from "./confirm";

export function DeleteAccountForm({ confirmName }: { confirmName: string }) {
  const [state, action] = useActionState<ActionState, FormData>(deleteAccountAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const [typed, setTyped] = useState("");
  const ready = matchesConfirmation(typed, confirmName);

  return (
    <form action={action} onInput={onInput} className="space-y-4">
      <div>
        <label htmlFor="confirm-delete" className="label">
          Type your GitHub username <span className="font-mono font-semibold">{confirmName}</span> to confirm
        </label>
        <input
          id="confirm-delete"
          name="confirm"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={confirmName}
          className="field font-mono"
        />
        <FormMessage state={answer} className="mt-2" />
      </div>
      <SubmitButton
        disabled={!ready}
        pendingText="Deleting…"
        className="inline-flex items-center justify-center rounded-full bg-danger-action px-6 py-3.5 text-sm font-semibold text-white transition enabled:hover:bg-danger-action-hover disabled:cursor-not-allowed disabled:bg-disabled-fill disabled:text-disabled-ink disabled:inset-ring-1 disabled:inset-ring-disabled-edge"
      >
        Delete my account
      </SubmitButton>
    </form>
  );
}
