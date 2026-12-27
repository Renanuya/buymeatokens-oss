"use client";

import { useActionState, useEffect, useState } from "react";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { SolidGlyph } from "@/components/glyph";
import { ArrowUpRight } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input, Textarea } from "@/components/ui/field";
import type { RepoSuggestion } from "@/lib/github";
import { submitApplicationAction, type ApplyField, type ApplyState } from "./actions";

type Defaults = {
  githubLogin?: string;
  email: string;
  projectName: string;
  projectUrl: string;
  description: string;
  tokenUse: string;
  payout: string[];
  country: string;
};

export function ApplyForm({
  defaults,
  repos,
  payoutOptions,
  askGithub = false,
}: {
  defaults: Defaults;
  repos: RepoSuggestion[];
  payoutOptions: readonly { value: string; label: string }[];
  /** Guests tell us their GitHub username instead of signing in. */
  askGithub?: boolean;
}) {
  const [state, action] = useActionState<ApplyState, FormData>(submitApplicationAction, {});
  // Only the message goes on edit; state.values still refills the fields after an error.
  const { answer, onInput } = useFreshAnswer(state);
  const [projectName, setProjectName] = useState(defaults.projectName);
  const [projectUrl, setProjectUrl] = useState(defaults.projectUrl);
  // React resets a form after its action runs. On an error the action sends back what was typed,
  // and the fields use it as their default, so nothing gets wiped.
  const v = { ...defaults, ...state.values };
  const errorOf = (field: ApplyField) => (state.field === field ? answer.error : undefined);
  // The form is long: take the person to the field the answer is about, which can be off screen.
  useEffect(() => {
    if (state.field) document.getElementById(state.field)?.focus();
  }, [state]);

  return (
    <form action={action} onInput={onInput} className="form-card form-inset space-y-6">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {askGithub && (
        <Field
          id="githubLogin"
          label="Your GitHub username"
          hint="No sign-up now. Once you're in, you log in with this account."
          error={errorOf("githubLogin")}
        >
          {(control) => (
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-muted">@</span>
              <Input
                {...control}
                name="githubLogin"
                required
                maxLength={100}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                defaultValue={v.githubLogin}
                placeholder="octocat"
                className="pl-8"
              />
            </div>
          )}
        </Field>
      )}

      <Field id="projectUrl" label="Project link" error={errorOf("projectUrl")}>
        {(control) => (
          <>
            {repos.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {repos.map((r) => (
                  <button
                    key={r.url}
                    type="button"
                    onClick={() => {
                      setProjectUrl(r.url);
                      if (!projectName) setProjectName(r.name);
                    }}
                    className={`max-w-full rounded-full border px-3 py-1.5 text-left text-xs font-medium transition [overflow-wrap:anywhere] ${
                      projectUrl === r.url ? "choice-selected text-ink" : "border-button-edge bg-surface text-muted hover:text-ink"
                    }`}
                  >
                    {r.name}
                    {r.stars > 0 && (
                      <span className="ml-1.5 inline-flex items-center gap-1 text-muted">
                        <SolidGlyph name="star" className="size-3" />
                        <span className="sr-only">Stars</span>
                        {r.stars.toLocaleString("en-US")}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <Input
              {...control}
              name="projectUrl"
              required
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              placeholder="https://github.com/you/your-project"
            />
          </>
        )}
      </Field>

      <Field id="projectName" label="Project name" error={errorOf("projectName")}>
        {(control) => (
          <Input
            {...control}
            name="projectName"
            required
            maxLength={80}
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
          />
        )}
      </Field>

      <Field id="description" label="What are you building?" error={errorOf("description")}>
        {(control) => (
          <Textarea
            {...control}
            name="description"
            required
            rows={4}
            maxLength={800}
            defaultValue={v.description}
            placeholder="A sentence or two: what it does and who uses it."
          />
        )}
      </Field>

      <Field id="tokenUse" label="What would you spend the tokens on?" optional>
        {(control) => (
          <Textarea
            {...control}
            name="tokenUse"
            rows={2}
            maxLength={500}
            defaultValue={v.tokenUse}
            placeholder="Claude for refactors, Cursor, running evals…"
          />
        )}
      </Field>

      <fieldset>
        <legend className="label">How would you like to get paid?</legend>
        <div className="flex flex-wrap gap-2">
          {payoutOptions.map((p) => (
            <label key={p.value} className="cursor-pointer">
              <input
                type="checkbox"
                name="payout"
                value={p.value}
                defaultChecked={v.payout.includes(p.value)}
                className="peer sr-only"
              />
              <span className="inline-flex rounded-full border border-button-edge bg-surface px-3.5 py-2 text-sm text-muted transition peer-checked:border-iris peer-checked:bg-lilac-soft peer-checked:text-ink peer-focus-visible:ring-4 peer-focus-visible:ring-iris/15">
                {p.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        <Field id="email" label="Email" error={errorOf("email")}>
          {(control) => <Input {...control} name="email" type="email" required defaultValue={v.email} />}
        </Field>
        <Field id="country" label="Country" optional>
          {(control) => <Input {...control} name="country" maxLength={60} defaultValue={v.country} />}
        </Field>
      </div>
      <SubmitButton pendingText="Sending…" className="btn-dark w-full justify-between py-4 pl-6 pr-5">
        Send application <ArrowUpRight />
      </SubmitButton>
    </form>
  );
}
