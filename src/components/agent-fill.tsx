"use client";

import { useId, useRef, useState } from "react";
import { Message } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { answerForProject, readAgentAnswer, readAgentProject, type AgentAnswer, type AgentProblem, type AgentProject } from "@/lib/agent-fill";
import type { RepoSuggestion } from "@/lib/github";
import { githubRepo } from "@/lib/profile";

/** What the screen did with an answer. */
export type AgentFillResult =
  | { status: "filled" }
  /** Nothing to change: everything in it already reads that way. */
  | { status: "same" }
  /** It would replace these parts, typed here and not saved yet; asked again with `replace` once the creator agrees. */
  | { status: "replaces"; parts: string[] };

const listed = (parts: string[]) => new Intl.ListFormat("en-US").format(parts);

/**
 * "Fill with your AI agent": say which project the page is for, copy a prompt that names it, give it to an agent,
 * paste its answer back. The answer only fills the fields behind the dialog; the creator looks them over and saves
 * as always.
 */
export function AgentFillButton({
  project,
  repos,
  prompt,
  onFill,
  disabled = false,
}: {
  /** The project already on the page, if any: the creator can pick another before copying. */
  project: string;
  /** The creator's own repositories, offered as one-click picks. */
  repos: RepoSuggestion[];
  prompt: (project: AgentProject) => string;
  /** `answer` is already held to the picked project. */
  onFill: (answer: AgentAnswer, replace: boolean) => AgentFillResult;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Kept while the dialog is closed, so opening it again to paste doesn't ask for the project twice.
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <>
      <Button look="secondary" size="xs" type="button" aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>
        <SolidGlyph name="sparkles" className="size-3.5" />
        Fill with your AI agent
      </Button>
      {open && <AgentFillDialog project={typed ?? project} onProject={setTyped} repos={repos} prompt={prompt} onFill={onFill} onClose={() => setOpen(false)} />}
    </>
  );
}

function AgentFillDialog({
  project,
  onProject,
  repos,
  prompt,
  onFill,
  onClose,
}: {
  project: string;
  onProject: (typed: string) => void;
  repos: RepoSuggestion[];
  prompt: (project: AgentProject) => string;
  onFill: (answer: AgentAnswer, replace: boolean) => AgentFillResult;
  onClose: () => void;
}) {
  const id = useId();
  const [pasted, setPasted] = useState("");
  const picked = readAgentProject(project);
  // A project that can't be used is said once the creator leaves the field or tries to go on, not while they type.
  const [checked, setChecked] = useState(false);
  const projectError = checked && "error" in picked ? picked.error : null;
  const projectInput = useRef<HTMLInputElement>(null);
  const pickedRepo = "repo" in picked ? picked.repo.toLowerCase() : null;
  const [error, setError] = useState<string | null>(null);
  // Parts typed by hand that the answer would replace: the next press of the button goes ahead.
  const [replaces, setReplaces] = useState<string[] | null>(null);
  // Filled, but not all of it could be used.
  const [skipped, setSkipped] = useState<AgentProblem[] | null>(null);

  const fill = () => {
    if ("error" in picked) {
      setChecked(true);
      projectInput.current?.focus();
      return;
    }
    const read = readAgentAnswer(pasted);
    if ("error" in read) return setError(read.error);
    const answer = answerForProject(read, picked);
    if ("error" in answer) return setError(answer.error);
    const result = onFill(answer, replaces !== null);
    if (result.status === "replaces") return setReplaces(result.parts);
    if (result.status === "filled") return answer.problems.length ? setSkipped(answer.problems) : onClose();
    const [first] = answer.problems;
    setError(first ? `${first.field}: ${first.message}` : "There's nothing new in this answer. Your page already says it.");
  };

  return (
    <Dialog aria-labelledby={`${id}-title`} onClose={onClose} className="max-w-lg">
      <div className="flex shrink-0 items-center justify-between gap-4 pb-2 pl-5 pr-4 pt-4 sm:pl-6">
        <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading">
          {skipped ? "Filled, with a few left out" : "Fill with your AI agent"}
        </h2>
        <IconButton label="Close" size="lg" shape="round" onClick={onClose}>
          <SolidGlyph name="x" className="size-3.5" />
        </IconButton>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 pt-1 sm:px-6 sm:pb-6">
        {skipped ? (
          <>
            <p className="text-sm leading-relaxed text-muted">These couldn&apos;t be used, so they stay as they were.</p>
            <ul className="mt-4 space-y-2">
              {skipped.map((problem) => (
                <li key={problem.field}>
                  <Message>
                    <span className="font-semibold">{problem.field}:</span> {problem.message}
                  </Message>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-end">
              <Button look="primary" size="md" type="button" onClick={onClose}>
                Got it
              </Button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(event) => {
              // React sends this up to whatever holds the button, even from a dialog; a form there must not submit too.
              event.preventDefault();
              event.stopPropagation();
              fill();
            }}
          >
            <p className="text-sm leading-relaxed text-muted">
              Say which project your page is for, give the prompt to your agent, like Claude Code, Cursor or ChatGPT, then paste its answer here.
            </p>
            <div className="mt-5">
              <Field id={`${id}-project`} label="Your project" error={projectError} hint="A GitHub repository, or its name if it has none. The prompt tells your agent to work on this project only.">
                {(control) => (
                  <Input
                    {...control}
                    ref={projectInput}
                    value={project}
                    onChange={(event) => {
                      onProject(event.target.value);
                      setChecked(false);
                      setError(null);
                    }}
                    onBlur={() => setChecked(project.trim() !== "")}
                    inputMode="url"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={300}
                    placeholder="github.com/you/project"
                  />
                )}
              </Field>
              {repos.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {repos.slice(0, 3).map((repo) => {
                    const name = githubRepo(repo.url) ?? repo.name;
                    const on = name.toLowerCase() === pickedRepo;
                    return (
                      <Chip
                        key={repo.url}
                        type="button"
                        picked={on}
                        aria-pressed={on}
                        onClick={() => {
                          onProject(repo.url.replace(/^https:\/\//, ""));
                          setChecked(false);
                          setError(null);
                        }}
                      >
                        {name}
                      </Chip>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="mt-4">
              {"error" in picked ? (
                // Without a project there is no prompt to copy: an agent can't tell which project is meant.
                <Button
                  look="secondary"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setChecked(true);
                    projectInput.current?.focus();
                  }}
                >
                  Copy prompt
                </Button>
              ) : (
                <CopyButton value={prompt(picked)} label="Copy prompt" />
              )}
            </div>
            <div className="mt-5">
              <Field id={`${id}-answer`} label="Your agent's answer" error={error} hint="Nothing is saved until you check it and save.">
                {(control) => (
                  <Textarea
                    {...control}
                    rows={6}
                    value={pasted}
                    onChange={(event) => {
                      setPasted(event.target.value);
                      setError(null);
                      setReplaces(null);
                    }}
                    autoComplete="off"
                    spellCheck={false}
                  />
                )}
              </Field>
            </div>
            {replaces && (
              <Message role="alert" className="mt-2">
                This replaces what you typed and haven&apos;t saved in {listed(replaces)}.
              </Message>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button look="ghost" size="md" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button look="primary" size="md" type="submit">
                {replaces ? "Replace and fill" : "Fill in"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}
