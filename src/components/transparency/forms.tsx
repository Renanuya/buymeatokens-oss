"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/field";

/**
 * A form that shows the action's answer under itself. It submits from onSubmit, not `action`, because React
 * empties an `action` form afterwards and a validation error would wipe what the creator typed.
 */
export function ActionForm({
  action,
  submitLabel,
  maxFileBytes,
  resetOnSuccess = false,
  children,
}: {
  action: (form: FormData) => Promise<ActionState>;
  submitLabel: string;
  /** Larger requests are refused by Next.js before the action runs, with no useful message. */
  maxFileBytes?: number;
  resetOnSuccess?: boolean;
  children: ReactNode;
}) {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  // Bumped to clear the form. form.reset() would leave controlled inputs, such as the checkbox, out of step.
  const [round, setRound] = useState(0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (maxFileBytes && [...data.values()].some((v) => v instanceof File && v.size > maxFileBytes)) {
      setState({ error: `Choose a file under ${Math.round(maxFileBytes / 1000)} KB.` });
      return;
    }
    start(async () => {
      const result = await action(data);
      setState(result);
      if (resetOnSuccess && !result.error) setRound((n) => n + 1);
    });
  }

  return (
    <form key={round} onSubmit={submit} className="space-y-4">
      {children}
      <div>
        <Button look="primary" size="sm" type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <FormMessage state={state} className="mt-2" />
      </div>
    </form>
  );
}

export function PublishCheckbox({ defaultChecked, children }: { defaultChecked: boolean; children: ReactNode }) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <Checkbox name="isPublic" checked={checked} onChange={(event) => setChecked(event.target.checked)}>
      {children}
    </Checkbox>
  );
}

export function ConfirmDelete({
  action,
  id,
  title,
  body,
}: {
  action: (form: FormData) => Promise<void>;
  id?: string;
  title: string;
  body: string;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <>
      <Button look="ghost" size="xs" type="button" onClick={() => setOpen(true)}>
        Delete
      </Button>
      {open && (
        <Dialog onClose={() => setOpen(false)} aria-labelledby={titleId} className="max-w-md">
          <div className="p-6">
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
            <p className="mt-2 text-sm text-muted">{body}</p>
            <form
              action={async (form) => {
                await action(form);
                setOpen(false);
              }}
              className="mt-6 flex justify-end gap-2"
            >
              <input type="hidden" name="id" value={id ?? ""} />
              <Button look="ghost" size="sm" type="button" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <SubmitButton look="danger" size="sm" pendingText="Deleting…">
                Delete
              </SubmitButton>
            </form>
          </div>
        </Dialog>
      )}
    </>
  );
}
