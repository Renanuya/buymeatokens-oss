"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SolidGlyph, Spinner } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { REPORT_DETAILS_MAX, REPORT_EMAIL_MAX, REPORT_REASONS } from "@/lib/report-reasons";
import { reportPageAction } from "./report-action";

/** The button in the header of a creator's page, and the dialog it opens. */
export function ReportPage({ username, name }: { username: string; name: string }) {
  const [open, setOpen] = useState(false);
  // A link to #report opens the form, as the notice to a repository's owner does (src/lib/repo-notices.ts).
  useEffect(() => {
    const follow = () => {
      if (window.location.hash === "#report") setOpen(true);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const close = () => {
    setOpen(false);
    // Or a reload would open it again.
    if (window.location.hash === "#report") {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  };
  return (
    <>
      <Button look="secondary" size="sm" type="button" aria-haspopup="dialog" title="Report this page" onClick={() => setOpen(true)}>
        <SolidGlyph name="flag" className="size-3.5" />
        <span>Report<span className="sr-only"> this page</span></span>
      </Button>
      {open && <ReportDialog username={username} name={name} onClose={close} />}
    </>
  );
}

export function ReportDialog({ username, name, onClose }: { username: string; name: string; onClose: () => void }) {
  const id = useId();
  const [state, action, pending] = useActionState(reportPageAction, {});
  const [reason, setReason] = useState("");
  const done = useRef<HTMLHeadingElement>(null);
  const sent = Boolean(state.message);

  // The form is gone, and the keyboard's place with it. The heading reads the outcome out.
  useEffect(() => {
    if (sent) done.current?.focus();
  }, [sent]);

  if (sent) {
    return (
      <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={onClose} className="max-w-md">
        <div className="p-5 sm:p-6">
          <h2 ref={done} tabIndex={-1} id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading outline-none">
            Thanks, we got your report.
          </h2>
          <p id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">
            We read every report and decide what to do. We don&apos;t tell the creator who sent it.
          </p>
          <div className="mt-5 flex justify-end">
            <Button look="primary" size="sm" type="button" onClick={onClose}>Close</Button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={onClose} className="max-w-md">
      <form
        // Not action={action}: React resets such a form after an error too, and the report would go out with another reason.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => action(data));
        }}
        className="overflow-y-auto p-5 sm:p-6"
      >
        <input type="hidden" name="username" value={username} />
        <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading [overflow-wrap:anywhere]">Report {name}&apos;s page</h2>
        <p id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">Only the buymeatokens team sees this, not the creator.</p>
        <div className="mt-5 space-y-4">
          <Field id={`${id}-reason`} label="What's wrong?">
            {(control) => (
              <Select {...control} name="reason" required value={reason} onChange={(event) => setReason(event.target.value)}>
                <option value="" disabled>Choose a reason</option>
                {Object.entries(REPORT_REASONS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field id={`${id}-details`} label="Details" optional={reason !== "other"} hint="Links that show the problem help us most.">
            {(control) => (
              <Textarea
                {...control}
                name="details"
                rows={4}
                maxLength={REPORT_DETAILS_MAX}
                required={reason === "other"}
              />
            )}
          </Field>
          <Field id={`${id}-email`} label="Your email" optional hint="Only if we may write to you about this report.">
            {(control) => (
              <Input {...control} name="email" type="email" autoComplete="email" maxLength={REPORT_EMAIL_MAX} />
            )}
          </Field>
        </div>
        <FormMessage state={state} className="mt-4" />
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button look="ghost" size="sm" type="button" onClick={onClose}>Cancel</Button>
          <Button look="primary" size="sm" type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending && <Spinner className="size-[1em]" />}
            {pending ? "Sending…" : "Send report"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
