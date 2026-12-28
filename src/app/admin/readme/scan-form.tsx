"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { scanReadmesAction } from "./actions";

export function ReadmeScanForm({ repo }: { repo?: string }) {
  const [state, action, pending] = useActionState(scanReadmesAction, {});
  return (
    <form action={action} className="space-y-3">
      {repo ? <input type="hidden" name="repo" value={`https://github.com/${repo}`} /> : (
        <div>
          <label htmlFor="repositories" className="block text-sm font-semibold">GitHub repositories</label>
          <textarea id="repositories" name="repositories" rows={3} maxLength={20_000}
            placeholder="https://github.com/owner/repo" className="field mt-2" aria-describedby="repositories-help" />
          <p id="repositories-help" className="mt-2 text-sm text-muted">Add up to 100 public repository URLs, separated by newlines or commas. Leave empty to check the next batch.</p>
        </div>
      )}
      <div>
        <Button look="secondary" size={repo ? "sm" : "md"} type="submit" disabled={pending}>
          {pending ? "Checking…" : repo ? "Recheck" : "Queue and check"}
        </Button>
        <FormMessage state={state} className="mt-2" />
      </div>
    </form>
  );
}
