"use client";

import { useActionState } from "react";
import { FormMessage, type ActionState } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { saveIyzicoKeysAction } from "../actions";

export function IyzicoKeyForm({ connected }: { connected: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(saveIyzicoKeysAction, {});

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="iyzico-api-key" className="label">
          {connected ? "Replace API key" : "API key"}
        </label>
        <input
          id="iyzico-api-key"
          name="apiKey"
          required
          autoComplete="off"
          spellCheck={false}
          placeholder="Your live iyzico API key"
          className="field font-mono"
        />
      </div>
      <div>
        <label htmlFor="iyzico-secret-key" className="label">
          {connected ? "Replace secret key" : "Secret key"}
        </label>
        <input
          id="iyzico-secret-key"
          name="secretKey"
          type="password"
          required
          autoComplete="off"
          spellCheck={false}
          placeholder="Your live iyzico secret key"
          className="field font-mono"
        />
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Checking with iyzico…">{connected ? "Update keys" : "Connect iyzico"}</SubmitButton>
    </form>
  );
}
