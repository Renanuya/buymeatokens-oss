"use client";

import { useActionState, useId, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { deleteArticleAction, takeBackArticleAction } from "./actions";

/** Makes a sent or published article a draft again. */
export function TakeBack({ id, published }: { id: string; published: boolean }) {
  const [state, action] = useActionState(takeBackArticleAction, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton look="secondary" size="sm" pendingText="One moment…">{published ? "Take offline to edit" : "Take back to edit"}</SubmitButton>
      <FormMessage state={state} className="mt-2" />
    </form>
  );
}

export function DeleteArticle({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(deleteArticleAction, {});
  const heading = useId();
  return (
    <>
      <Button look="ghost" size="sm" type="button" onClick={() => setOpen(true)}>Delete</Button>
      {open && (
        <Dialog onClose={() => !pending && setOpen(false)} aria-labelledby={heading} className="max-w-md">
          <form action={action} className="overflow-y-auto p-6">
            <h2 id={heading} className="text-lg font-semibold">Delete this article?</h2>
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
    </>
  );
}
