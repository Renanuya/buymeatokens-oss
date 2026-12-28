"use client";

import { useActionState, useId } from "react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { closeReportAction } from "./actions";

/** A note and the ways to close a report: hide the page, or keep it and say whether something was done. */
export function CloseReportForm({ id, noteMax, canHide }: { id: string; noteMax: number; canHide: boolean }) {
  const field = useId();
  const [state, action, pending] = useActionState(closeReportAction, {});
  return (
    <form action={action} className="mt-5 border-t border-line pt-5">
      <input type="hidden" name="id" value={id} />
      <Field id={field} label="Note" optional hint={canHide ? "What you found or did. Only admins see it. A hidden page can be put back at any time." : "What you found or did. Only admins see it."}>
        {/* A text area, so that Enter adds a line and never decides. */}
        {(control) => <Textarea {...control} name="note" rows={2} maxLength={noteMax} autoComplete="off" />}
      </Field>
      <div className="mt-4 flex flex-wrap gap-2">
        {canHide && <Button look="danger" size="sm" type="submit" name="decision" value="hide" disabled={pending}>Hide page</Button>}
        <Button look={canHide ? "secondary" : "primary"} size="sm" type="submit" name="decision" value="resolved" disabled={pending}>Mark as resolved</Button>
        <Button look="ghost" size="sm" type="submit" name="decision" value="dismissed" disabled={pending}>Dismiss</Button>
      </div>
      <FormMessage state={state} className="mt-2" />
    </form>
  );
}
