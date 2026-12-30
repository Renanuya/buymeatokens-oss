"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Field, Textarea } from "@/components/ui/field";
import { scanReadmesAction } from "./actions";

export function ReadmeScanForm({ repo }: { repo?: string }) {
  const [state, action] = useActionState(scanReadmesAction, {});
  return (
    <form action={action} className="space-y-4">
      {repo ? <input type="hidden" name="repo" value={`https://github.com/${repo}`} /> : (
        <Field id="repositories" label="GitHub repositories" hint="Add up to 100 public repository URLs, separated by newlines or commas. Leave empty to check the next batch.">
          {(control) => <Textarea {...control} name="repositories" rows={3} maxLength={20_000} placeholder="https://github.com/owner/repo" />}
        </Field>
      )}
      <div>
        <SubmitButton look="secondary" size={repo ? "xs" : "sm"} pendingText="Checking…">{repo ? "Recheck" : "Queue and check"}</SubmitButton>
        <FormMessage state={state} className="mt-2" />
      </div>
    </form>
  );
}
