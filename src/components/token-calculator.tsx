"use client";

import { useState } from "react";
import { Card, CardHead } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { TextLink } from "@/components/ui/text-link";
import {
  formatCost, parseMillions, PRICES_CHECKED, TOKEN_MODELS, tokenCost, wordsFor, type TokenKind, type TokenModelKey,
} from "@/lib/token-cost";

const KINDS: { key: TokenKind; label: string }[] = [
  { key: "input", label: "Input" },
  { key: "cached", label: "Cached" },
  { key: "output", label: "Output" },
];

/** What a number of tokens costs and how much text it is. Everything is worked out in the browser. */
export function TokenCalculator() {
  const [amount, setAmount] = useState("1");
  const [model, setModel] = useState<TokenModelKey>("opus");
  const [kind, setKind] = useState<TokenKind>("input");
  const millions = parseMillions(amount);

  return (
    <Card as="section" inset="standard" aria-label="Token cost calculator" className="@container mb-10">
      <CardHead title="Token cost calculator" />
      <div className="mt-5 grid grid-cols-1 gap-4 @md:grid-cols-2">
        <Field id="token-amount" label="Million tokens" error={millions === null ? "Enter a number above 0, such as 1 or 0.5." : undefined}>
          {(control) => (
            <Input {...control} inputMode="decimal" autoComplete="off" maxLength={12} value={amount} onChange={(e) => setAmount(e.target.value)} />
          )}
        </Field>
        <Field id="token-model" label="Model">
          {(control) => (
            <Select {...control} value={model} onChange={(e) => setModel(e.target.value as TokenModelKey)}>
              {TOKEN_MODELS.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
            </Select>
          )}
        </Field>
      </div>
      <div className="mt-4 flex">
        <Segmented label="Kind of tokens" value={kind} options={KINDS} onChange={setKind} />
      </div>
      <p aria-live="polite" className="mt-6">
        <span className="block font-display text-title font-semibold tracking-heading">{millions === null ? "–" : formatCost(tokenCost(millions, model, kind))}</span>
        <span className="mt-1 block text-sm text-muted">
          {millions === null ? "Waiting for an amount" : `About ${wordsFor(millions)} English words`}
        </span>
      </p>
      <p className="hint">
        List prices from the{" "}
        <TextLink look="inline" href="https://platform.claude.com/docs/en/about-claude/pricing" target="_blank" rel="noopener noreferrer">Claude pricing page</TextLink>,
        checked {PRICES_CHECKED}. Haiku costs more for prompts over 100,000 tokens. The word count is a rule
        of thumb; newer Claude models use about 30% more tokens for the same text.
      </p>
    </Card>
  );
}
