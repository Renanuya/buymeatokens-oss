"use client";

import { useActionState } from "react";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { connectDiscordAction, disconnectDiscordAction, testDiscordAction } from "./actions";

const LINK_BUTTON = "text-[13px] font-semibold text-ink underline underline-offset-2";

/**
 * Paste, replace, test or disconnect the Discord webhook. The saved URL never comes back here; only its last four
 * characters.
 */
export function DiscordWebhookForm({ hint, stopped }: { hint: string | null; stopped: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(connectDiscordAction, {});
  const [testState, testAction] = useActionState<ActionState>(testDiscordAction, {});
  return (
    <div className="space-y-3">
      {stopped && !hint && (
        <p role="alert" className="rounded-xl border border-danger-border bg-danger-surface px-3.5 py-2.5 text-sm text-danger-strong">
          The webhook stopped working. Discord says it no longer exists, so we disconnected it. Paste a new one to start again.
        </p>
      )}
      <form action={action} className="flex flex-col gap-2 sm:flex-row">
        <input
          name="webhook"
          type="password"
          required
          autoComplete="off"
          spellCheck={false}
          aria-label="Discord webhook URL"
          placeholder={hint ? `Replace it: https://discord.com/api/webhooks/…` : "https://discord.com/api/webhooks/…"}
          className="field min-w-0 flex-1 font-mono"
        />
        <SubmitButton pendingText="Checking…">{hint ? "Replace" : "Connect"}</SubmitButton>
      </form>
      <FormMessage state={state} />
      {hint && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[13px]">Connected, webhook ending in <span className="font-mono text-ink">{hint}</span>.</span>
            <form action={testAction}>
              <SubmitButton pendingText="Sending…" className={LINK_BUTTON}>
                Send test message
              </SubmitButton>
            </form>
            <form action={disconnectDiscordAction}>
              <SubmitButton pendingText="Removing…" className={LINK_BUTTON}>
                Disconnect
              </SubmitButton>
            </form>
          </div>
          <FormMessage state={testState} />
        </div>
      )}
    </div>
  );
}
