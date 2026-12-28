"use client";

import { useActionState, useId, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { setPageHiddenAction } from "../../actions";

type Props = { userId: string; name: string; reasonMax: number };

/** Hide page, with a reason, or put it back. The creator keeps their account, data and address either way. */
export function PageVisibility({ hidden, ...props }: Props & { hidden: boolean }) {
  // Two components, so the dialog is gone for good once the page is hidden.
  return hidden ? <ShowPage userId={props.userId} /> : <HidePage {...props} />;
}

function ShowPage({ userId }: { userId: string }) {
  const [state, action] = useActionState(setPageHiddenAction, {});
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton look="secondary" size="sm" pendingText="Restoring…">Put page back online</SubmitButton>
      {state.error && <FormMessage state={state} className="mt-2" />}
    </form>
  );
}

function HidePage({ userId, name, reasonMax }: Props) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(setPageHiddenAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const title = useId();
  return (
    <>
      <Button look="secondary" size="sm" type="button" onClick={() => setOpen(true)}>Hide page</Button>
      {open && (
        <Dialog onClose={() => !pending && setOpen(false)} aria-labelledby={title} className="max-w-md">
          <form action={action} onInput={onInput} className="p-6">
            <h2 id={title} className="text-lg font-semibold">Hide {name}&apos;s page?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Visitors get &quot;not found&quot; and can&apos;t pay there. It also leaves the directory, the leaderboard and the sitemap. The
              creator sees in their dashboard that it is offline. You can put it back at any time.
            </p>
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="hide" value="1" />
            <div className="mt-4">
              <Field id="hide-reason" label="Reason" hint="Only admins see this.">
                {(control) => <Input {...control} name="reason" maxLength={reasonMax} required autoComplete="off" />}
              </Field>
            </div>
            <FormMessage state={answer} className="mt-3" />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button look="ghost" size="md" type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
              <SubmitButton look="danger" size="md" pendingText="Hiding…">Hide page</SubmitButton>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
