"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { useT } from "#language";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { Button, Working } from "@/components/ui/button";
import { Dialog, DIALOG_BODY, DialogActions } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { Select } from "@/components/ui/select";
import type { Text } from "@/lib/i18n/text";
import { REPORT_DETAILS_MAX, REPORT_EMAIL_MAX, REPORT_REASONS } from "@/lib/report-reasons";
import { reportPageAction } from "./report-action";

/** The button in the header of a creator's page, and the dialog it opens. */
export function ReportPage({ username, name }: { username: string; name: string }) {
  const t = useT();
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
      <Button look="secondary" size="sm" type="button" aria-haspopup="dialog" title={t("Report this page")} onClick={() => setOpen(true)}>
        <SolidGlyph name="flag" />
        <span aria-hidden>{t("Report")}</span>
        <span className="sr-only">{t("Report this page")}</span>
      </Button>
      {open && <ReportDialog username={username} name={name} onClose={close} />}
    </>
  );
}

export function ReportDialog({ username, name, onClose }: { username: string; name: string; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const [state, action, pending] = useActionState(async (previous: ActionState, data: FormData): Promise<ActionState> => {
    try {
      return await reportPageAction(previous, data);
    } catch (error) {
      unstable_rethrow(error);
      return { error: t("We couldn't send your report. Please try again in a moment.") };
    }
  }, {});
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
        <div className={DIALOG_BODY}>
          <Heading size="card" ref={done} tabIndex={-1} id={`${id}-title`} className="outline-none">
            {t("Thanks, we got your report.")}
          </Heading>
          <p id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">
            {t("We read every report and decide what to do. We don't tell the creator who sent it.")}
          </p>
          <DialogActions>
            <Button look="primary" size="sm" type="button" onClick={onClose}>{t("Close")}</Button>
          </DialogActions>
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
        className={DIALOG_BODY}
      >
        <input type="hidden" name="username" value={username} />
        <Heading size="card" id={`${id}-title`} className="[overflow-wrap:anywhere]">{t("Report {name}'s page", { name })}</Heading>
        <p id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">{t("Only the buymeatokens team sees this, not the creator.")}</p>
        <div className="mt-5 space-y-4">
          <Field id={`${id}-reason`} label={t("What's wrong?")}>
            {(control) => (
              <Select {...control} name="reason" required value={reason} onChange={(event) => setReason(event.target.value)}>
                <option value="" disabled>{t("Choose a reason")}</option>
                {Object.entries<Text>(REPORT_REASONS).map(([value, label]) => (
                  <option key={value} value={value}>{t(label)}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field id={`${id}-details`} label={t("Details")} optional={reason !== "other"} hint={t("Links that show the problem help us most.")}>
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
          <div>
            <Field id={`${id}-email`} label={t("Your email")} optional hint={t("Only if we may write to you about this report.")}>
              {(control) => (
                <Input {...control} name="email" type="email" autoComplete="email" maxLength={REPORT_EMAIL_MAX} />
              )}
            </Field>
            <FormMessage state={state} className="mt-2" />
          </div>
        </div>
        <DialogActions>
          <Button look="ghost" size="sm" type="button" onClick={onClose}>{t("Cancel")}</Button>
          <Button look="primary" size="sm" type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending ? <Working size="sm">{t("Sending…")}</Working> : t("Send report")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
