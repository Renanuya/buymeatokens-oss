"use client";

import { useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { FIELD_PREFIX } from "@/components/profile-fields/shared";
import { CUSTOM_DIGITS } from "@/components/support-controls";
import { Button, Working } from "@/components/ui/button";
import { Field, InputGroup } from "@/components/ui/field";
import { formatUsd } from "@/lib/format";
import { MAX_SUPPORT_UNITS, SUPPORT_BUNDLES, parseCustomUnits, supportCents } from "@/lib/pricing";
import { setSupportAmountsAction } from "../actions";

const LABELS = ["First", "Second", "Third"];

/** "Support amounts": the three amounts on the support card. In dollars, which are millions of tokens. Opens inside its settings row. */
export function SupportAmountsCard({ initial }: { initial: number[] }) {
  const [values, setValues] = useState(initial.map(String));
  const [answer, setAnswer] = useState<{ error?: string; saved?: boolean }>({});
  const [pending, start] = useTransition();
  const isDefault = initial.join() === SUPPORT_BUNDLES.join();
  const save = (next: string[] | null) =>
    start(async () => {
      setAnswer({});
      try {
        const result = await setSupportAmountsAction(next);
        if ("error" in result) return setAnswer(result);
        // Back from the server smallest first, the way the page shows them.
        setValues(result.amounts.map(String));
        setAnswer({ saved: true });
      } catch {
        setAnswer({ error: "Not saved. Try again." });
      }
    });
  const wrong = (value: string, at: number) =>
    Boolean(answer.error) && (parseCustomUnits(value) === null || values.some((other, i) => i < at && parseCustomUnits(other) === parseCustomUnits(value)));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save(values);
      }}
      className="space-y-4"
    >
      <p className="text-sm leading-relaxed text-muted">
        The three amounts supporters can pick on your page, from $1 to {formatUsd(supportCents(MAX_SUPPORT_UNITS))}. The smallest comes
        first and is picked to start with. Supporters can always type another amount.
      </p>
      <div>
        <div role="group" aria-label="Support amounts in dollars" className="grid grid-cols-3 gap-3 big-text:grid-cols-1">
          {values.map((value, i) => (
            <Field key={LABELS[i]} id={`support-amount-${i + 1}`} label={LABELS[i]}>
              {(control) => (
                <InputGroup invalid={wrong(value, i)}>
                  <span className={`pl-3.5 text-muted max-xs:pl-2 ${FIELD_PREFIX}`}>$</span>
                  <input
                    {...control}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={CUSTOM_DIGITS}
                    value={value}
                    disabled={pending}
                    aria-invalid={wrong(value, i) || undefined}
                    onChange={(e) => {
                      setAnswer({});
                      setValues(values.map((old, at) => (at === i ? e.target.value : old)));
                    }}
                    className="w-full min-w-0 self-stretch bg-transparent pl-1 pr-3.5 text-sm text-ink outline-none max-xs:pr-1.5"
                  />
                </InputGroup>
              )}
            </Field>
          ))}
        </div>
        {answer.error && <Message role="alert" className="mt-2">{answer.error}</Message>}
        {answer.saved && <Message tone="success" role="status" className="mt-2">Saved. Your page is updated.</Message>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" size="md" type="submit" disabled={pending}>
          {pending ? <Working>Saving…</Working> : "Save"}
        </Button>
        {!isDefault && (
          <Button look="ghost" size="md" type="button" disabled={pending} onClick={() => save(null)}>
            Use defaults
          </Button>
        )}
      </div>
    </form>
  );
}
