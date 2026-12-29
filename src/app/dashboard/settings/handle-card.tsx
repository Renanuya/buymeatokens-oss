"use client";

import { useActionState, useState } from "react";
import { FormMessage, Message, type ActionState } from "@/components/form-message";
import { Spinner } from "@/components/glyph";
import { SubmitButton } from "@/components/submit-button";
import { Checkbox, Field, InputGroup } from "@/components/ui/field";
import { FIELD_PREFIX } from "@/components/profile-fields/shared";
import { AvailabilityLine, useAvailabilityCheck } from "@/components/use-availability-check";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { changeHandleAction, checkHandleAction } from "../actions";

/**
 * "Page address": moves the page to a new handle. The old one leads there for `redirectDays`, so the creator has time
 * to update their links and README badges, then anyone can take it. It opens inside its settings row.
 */
export function HandleCard({
  host,
  current,
  nextChange,
  redirectsUntil,
  cooldownDays,
  redirectDays,
}: {
  host: string;
  current: string;
  nextChange: string | null;
  redirectsUntil: string | null;
  cooldownDays: number;
  redirectDays: number;
}) {
  const [state, action] = useActionState<ActionState, FormData>(changeHandleAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const [username, setUsername] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const value = username.trim().toLowerCase();

  const { status, retry } = useAvailabilityCheck(checkHandleAction, value, !nextChange);
  const taken = Boolean(status && !status.failed && !status.available);

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-muted">
        Your page is at{" "}
        <span className="font-semibold text-ink [overflow-wrap:anywhere]">
          {host}/{current}
        </span>
        . You can change it once every {cooldownDays} days.
      </p>
      {nextChange ? (
        <>
          {/* Right after a change the page re-renders here, so the success message stays in view. */}
          <FormMessage state={state} />
          <Message tone="info">
            You changed it recently. You can change it again on {nextChange}.
            {redirectsUntil && !state.message
              ? ` Your old address sends visitors here until ${redirectsUntil}; update your links and README badges before then.`
              : null}
          </Message>
        </>
      ) : (
        <form action={action} onInput={onInput} className="space-y-4">
          <div>
            <Field id="new-username" label="New address">
              {(control) => (
                <InputGroup invalid={taken} className="gap-2 px-3.5">
                  <span className={`text-muted ${FIELD_PREFIX}`}>{host}/</span>
                  <input
                    {...control}
                    name="username"
                    required
                    minLength={3}
                    maxLength={30}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={current}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby="new-username-status"
                    aria-invalid={taken || undefined}
                    className="-ml-2 w-full min-w-0 self-stretch bg-transparent text-sm font-semibold max-md:text-base pointer-coarse:text-base text-ink outline-none placeholder:font-normal placeholder:text-placeholder"
                  />
                  {/* The line under the field says how the check went; the field only shows that it's checking. */}
                  <span className="grid size-5 shrink-0 place-items-center" aria-hidden>
                    {value && !status ? <Spinner className="size-4 text-muted" /> : null}
                  </span>
                </InputGroup>
              )}
            </Field>
            <div id="new-username-status" aria-live="polite" className="mt-2 min-h-5">
              {!value ? (
                <p className="text-xs leading-5 text-muted">Letters, numbers and dashes.</p>
              ) : (
                <AvailabilityLine status={status} retry={retry} inputId="new-username" />
              )}
            </div>
          </div>
          <div>
            <Checkbox name="confirm" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}>
              I understand my page moves to the new address. /{current} sends visitors there for {redirectDays} days,
              then anyone can take it, so I&apos;ll update my links and README badges.
            </Checkbox>
            <FormMessage state={answer} className="mt-2" />
          </div>
          <SubmitButton disabled={!confirmed || !status || status.failed || !status.available} pendingText="Changing…" look="primary" size="md">
            Change address
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
