"use client";

import { useActionState, useId } from "react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { closeReportAction } from "./actions";

/** A note and the two ways to close a report. */
export function CloseReportForm({ id, noteMax }: { id: string; noteMax: number }) {
  const field = useId();
  const [state, action, pending] = useActionState(closeReportAction, {});
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="id" value={id} />
      <Field id={field} label="Note" optional hint="What you found or did. Only admins see it.">
        {(control) => <Input {...control} name="note" maxLength={noteMax} autoComplete="off" />}
      </Field>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button look="primary" size="sm" type="submit" name="decision" value="resolved" disabled={pending}>Mark as resolved</Button>
        <Button look="secondary" size="sm" type="submit" name="decision" value="dismissed" disabled={pending}>Dismiss</Button>
      </div>
      <FormMessage state={state} className="mt-2" />
    </form>
  );
}
