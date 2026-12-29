"use client";

import { useActionState, useId, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SettingRow } from "../account/settings-rows";
import { deleteArticleAction, takeBackArticleAction } from "./actions";

/** The row that makes a sent or published article a draft again. */
export function TakeBackRow({ id, published }: { id: string; published: boolean }) {
  const [state, action] = useActionState(takeBackArticleAction, {});
  return (
    <SettingRow
      heading="h2"
      title="Edit article"
      line={published ? "Takes it offline until we've read the new version. It keeps its address." : "Takes it back from review, so you can change it and send it again."}
      control={
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton look="secondary" size="xs" pendingText="One moment…">{published ? "Take offline to edit" : "Take back to edit"}</SubmitButton>
        </form>
      }
      notice={(state.error || state.message) && <FormMessage state={state} />}
    />
  );
}

/** The last row of the page, as on the Account page. */
export function DeleteRow({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(deleteArticleAction, {});
  const heading = useId();
  return (
    <SettingRow
      heading="h2"
      title="Delete article"
      line="Here and on the site. This can't be undone."
      control={<Button look="secondary" size="xs" type="button" aria-haspopup="dialog" aria-label="Delete article" onClick={() => setOpen(true)}>Delete</Button>}
    >
      {open && (
        <Dialog onClose={() => !pending && setOpen(false)} aria-labelledby={heading} className="max-w-md">
          <form action={action} className="overflow-y-auto p-6">
            <h2 id={heading} className="font-display text-xl font-semibold tracking-heading">Delete this article?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted wrap-anywhere">“{title}” will be gone for good, here and on the site.</p>
            <input type="hidden" name="id" value={id} />
            <FormMessage state={state} className="mt-3" />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button look="ghost" size="md" type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
              <SubmitButton look="danger" size="md" pendingText="Deleting…">Delete article</SubmitButton>
            </div>
          </form>
        </Dialog>
      )}
    </SettingRow>
  );
}
