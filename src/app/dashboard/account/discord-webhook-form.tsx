"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input } from "@/components/ui/field";
import { connectDiscordAction, disconnectDiscordAction, testDiscordAction } from "./actions";

/**
 * Paste, replace, test or disconnect the Discord webhook. The saved URL never comes back here; only its last four
 * characters.
 */
export function DiscordWebhookForm({ hint }: { hint: string | null }) {
  const [state, action] = useActionState<ActionState, FormData>(connectDiscordAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const [testState, testAction] = useActionState<ActionState>(testDiscordAction, {});
  const field = useRef<HTMLInputElement>(null);
  const connected = useRef(hint !== null);

  // Disconnecting takes its own button away; the keyboard goes on at the field.
  useEffect(() => {
    if (connected.current && hint === null && document.activeElement === document.body) field.current?.focus();
    connected.current = hint !== null;
  }, [hint]);

  return (
    <div className="space-y-5">
      {hint && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p>
              Webhook ending in <span className="font-mono text-ink">{hint}</span>
            </p>
            <div className="flex gap-2">
              <form action={testAction}>
                <SubmitButton look="secondary" size="xs" pendingText="Sending…">
                  Send test message
                </SubmitButton>
              </form>
              <form action={disconnectDiscordAction}>
                <SubmitButton look="secondary" size="xs" pendingText="Removing…">
                  Disconnect
                </SubmitButton>
              </form>
            </div>
          </div>
          <FormMessage state={testState} className="mt-2" />
        </div>
      )}
      <div>
        <form action={action} onInput={onInput}>
          <Field
            id="discord-webhook"
            label={hint ? "Use another webhook URL" : "Webhook URL"}
            hint="Make one in your channel's settings, under Integrations. We store it encrypted and never show it again."
          >
            {(control) => (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  {...control}
                  ref={field}
                  name="webhook"
                  type="password"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://discord.com/api/webhooks/…"
                  className="field-fixed min-w-0 font-mono sm:flex-1"
                />
                <SubmitButton look={hint ? "secondary" : "primary"} size="md" pendingText="Checking…">
                  {hint ? "Replace" : "Connect"}
                </SubmitButton>
              </div>
            )}
          </Field>
        </form>
        {/* "Connected" is only true until it is disconnected again. */}
        <FormMessage state={hint ? answer : { error: answer.error }} className="mt-2" />
      </div>
    </div>
  );
}
