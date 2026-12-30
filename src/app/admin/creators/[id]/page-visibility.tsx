"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { Button } from "@/components/ui/button";
import { Dialog, DIALOG_BODY, DialogActions } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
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
  const reason = useRef<HTMLInputElement>(null);
  // In a low window the form scrolls, and the browser would focus the form instead of its first field.
  useEffect(() => { if (open) reason.current?.focus(); }, [open]);
  return (
    <>
      <Button look="secondary" size="sm" type="button" onClick={() => setOpen(true)}>Hide page</Button>
      {open && (
        <Dialog onClose={() => !pending && setOpen(false)} aria-labelledby={title} className="max-w-md">
          <form action={action} onInput={onInput} className={DIALOG_BODY}>
            <Heading id={title} size="card">Hide {name}&apos;s page?</Heading>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Visitors get &quot;not found&quot; and can&apos;t pay there. It also leaves the directory, the leaderboard and the sitemap. The
              creator sees in their dashboard that it is offline. You can put it back at any time.
            </p>
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="hide" value="1" />
            <div className="mt-4">
              <Field id="hide-reason" label="Reason" hint="Only admins see this.">
                {(control) => <Input {...control} ref={reason} name="reason" maxLength={reasonMax} required autoComplete="off" />}
              </Field>
            </div>
            <FormMessage state={answer} className="mt-2" />
            <DialogActions>
              <Button look="ghost" size="sm" type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
              <SubmitButton look="danger" size="sm" pendingText="Hiding…">Hide page</SubmitButton>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
