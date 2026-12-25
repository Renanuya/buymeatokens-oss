"use client";

import { useActionState, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { deleteAccountAction } from "./actions";
import { matchesConfirmation } from "./confirm";
import { SettingRow, useOpenFromHash } from "./settings-rows";

/** The typed confirmation. `onBusy` says when the deletion runs: closing the dialog then would only look like a way back. */
export function DeleteAccountForm({ confirmName, onBusy, onCancel }: { confirmName: string; onBusy?: (busy: boolean) => void; onCancel: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteAccountAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const [typed, setTyped] = useState("");
  const ready = matchesConfirmation(typed, confirmName);

  useEffect(() => onBusy?.(pending), [onBusy, pending]);

  return (
    <form action={action} onInput={onInput}>
      <Field
        id="confirm-delete"
        label={
          <>
            Type your GitHub username <span className="font-mono font-semibold wrap-anywhere">{confirmName}</span> to confirm
          </>
        }
      >
        {(control) => (
          <Input
            {...control}
            name="confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="font-mono"
          />
        )}
      </Field>
      <FormMessage state={answer} className="mt-2" />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button look="ghost" size="md" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton look="danger" size="md" disabled={!ready} pendingText="Deleting…">
          Delete my account
        </SubmitButton>
      </div>
    </form>
  );
}

/** The last row of the page. It, or #delete-account, opens the dialog with what deleting means (`children`) and the form. */
export function DeleteAccountRow({ confirmName, children }: { confirmName: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useOpenFromHash("delete-account", () => setOpen(true));

  // Opened from a link, there is no earlier focus to go back to; the row is where the visitor is.
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the button as it is when the dialog closes
    return () => trigger.current?.focus();
  }, [open]);

  const onBusy = useCallback((value: boolean) => {
    busy.current = value;
  }, []);
  const close = () => {
    if (busy.current) return;
    setOpen(false);
    // Or a reload would open it again.
    if (window.location.hash === "#delete-account") {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  };

  return (
    <SettingRow
      id="delete-account"
      heading="h2"
      title="Delete account"
      line="Your page goes offline right away. This can't be undone."
      control={
        <Button ref={trigger} look="secondary" size="xs" type="button" aria-haspopup="dialog" aria-label="Delete account" onClick={() => setOpen(true)}>
          Delete
        </Button>
      }
    >
      {open && (
        <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={close} className="max-w-lg">
          <div className="flex shrink-0 items-center justify-between gap-4 pb-2 pl-5 pr-4 pt-4 sm:pl-6">
            <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading">
              Delete your account?
            </h2>
            <IconButton label="Close" size="lg" shape="round" onClick={close}>
              <SolidGlyph name="x" className="size-3.5" />
            </IconButton>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 pt-1 sm:px-6 sm:pb-6">
            <div id={`${id}-body`}>{children}</div>
            <div className="mt-5">
              <DeleteAccountForm confirmName={confirmName} onBusy={onBusy} onCancel={close} />
            </div>
          </div>
        </Dialog>
      )}
    </SettingRow>
  );
}
