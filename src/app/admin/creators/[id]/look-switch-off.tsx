"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { Button } from "@/components/ui/button";
import { Dialog, DIALOG_BODY, DialogActions } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { setLookOffAction } from "../../actions";

type Props = { userId: string; name: string; reasonMax: number };

/** Switches a creator's own colours, font and corners off, with a reason, or back on. The page stays online. */
export function LookSwitchOff({ off, ...props }: Props & { off: boolean }) {
  // Two components, so the dialog is gone for good once the look is off.
  return off ? <LookOn userId={props.userId} /> : <LookOff {...props} />;
}

function LookOn({ userId }: { userId: string }) {
  const [state, action] = useActionState(setLookOffAction, {});
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton look="secondary" size="sm" pendingText="Restoring…">Turn own look on</SubmitButton>
      {state.error && <FormMessage state={state} className="mt-2" />}
    </form>
  );
}

function LookOff({ userId, name, reasonMax }: Props) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(setLookOffAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const title = useId();
  const reason = useRef<HTMLInputElement>(null);
  // In a low window the form scrolls, and the browser would focus the form instead of its first field.
  useEffect(() => { if (open) reason.current?.focus(); }, [open]);
  return (
    <>
      <Button look="secondary" size="sm" type="button" onClick={() => setOpen(true)}>Turn own look off</Button>
      {open && (
        <Dialog onClose={() => !pending && setOpen(false)} aria-labelledby={title} className="max-w-md">
          <form action={action} onInput={onInput} className={DIALOG_BODY}>
            <Heading id={title} size="card">Turn off {name}&apos;s own look?</Heading>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              The page stays online with the site&apos;s normal colours, font and corners. The creator sees in their dashboard that it is
              off, and keeps what they picked. You can turn it back on at any time.
            </p>
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="off" value="1" />
            <div className="mt-4">
              <Field id="look-reason" label="Reason" hint="Only admins see this.">
                {(control) => <Input {...control} ref={reason} name="reason" maxLength={reasonMax} required autoComplete="off" />}
              </Field>
            </div>
            <FormMessage state={answer} className="mt-2" />
            <DialogActions>
              <Button look="ghost" size="sm" type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
              <SubmitButton look="danger" size="sm" pendingText="Turning off…">Turn off</SubmitButton>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
