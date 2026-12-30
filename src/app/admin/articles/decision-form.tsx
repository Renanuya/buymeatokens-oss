"use client";

import { useActionState, useId } from "react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { ARTICLE_NOTE_MAX } from "@/lib/article-rules";
import { decideArticleAction } from "./actions";

/** Publish an article or send it back; a published one can only be taken down. `version` is the one on screen. */
export function DecisionForm({ id, version, published }: { id: string; version: number; published: boolean }) {
  const field = useId();
  const [state, action, pending] = useActionState(decideArticleAction, {});
  return (
    <form action={action} className="mt-5 border-t border-line pt-5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <Field id={field} label="Note to the author" optional={!published} hint={published ? "Say why. The author reads it, and can edit the article and send it again." : "Needed to send it back. The author reads it."}>
        {(control) => <Textarea {...control} name="note" rows={3} maxLength={ARTICLE_NOTE_MAX} autoComplete="off" />}
      </Field>
      <div className="mt-4 flex flex-wrap gap-2">
        {published ? (
          <Button look="danger" size="sm" type="submit" name="decision" value="take_down" disabled={pending}>Take down</Button>
        ) : (
          <>
            <Button look="primary" size="sm" type="submit" name="decision" value="publish" disabled={pending}>Publish</Button>
            <Button look="secondary" size="sm" type="submit" name="decision" value="return" disabled={pending}>Send back</Button>
          </>
        )}
      </div>
      <FormMessage state={state} className="mt-2" />
    </form>
  );
}
