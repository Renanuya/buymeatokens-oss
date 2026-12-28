"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Message } from "@/components/form-message";
import { formatTokens, formatUsd } from "@/lib/format";
import { supportCents } from "@/lib/pricing";
import { GOAL_MAX_UNITS, GOAL_PERIODS, type GoalPeriod, parseGoalUnits } from "@/lib/profile";
import { bundleTile } from "@/components/support-controls";

/** One of a row of equal options (prices, goals): lilac-soft with an iris edge when picked, like the amounts above it. */
const tile = (active: boolean) =>
  `support-card-tile ${active ? "support-card-tile-selected" : ""} grid h-12 min-w-0 place-items-center rounded-xl border text-[15px] font-semibold tabular-nums transition duration-200 ${
    active
      ? "choice-selected text-ink"
      : "border-field-edge bg-surface text-ink/65 hover:border-field-hover-edge hover:text-ink"
  }`;

/** The goal amounts offered as tiles, like the support card's; any other amount goes in Other. */
const GOAL_TILES = [10, 25, 50] as const;

/** The goal a new one starts at. */
export const GOAL_START_UNITS = 10;

/** What an amount typed in Other lacks before it can be a goal, or null when it's fine. */
export function customGoalProblem(text: string): string | null {
  if (!text) return "Type an amount, or remove the goal.";
  const parsed = parseGoalUnits(text);
  return "error" in parsed ? parsed.error : null;
}

export function GoalField({
  defaultValue,
  defaultPeriod = "one-time",
  startAt = null,
  onValueChange,
  onPeriodChange,
  onRemove,
}: {
  defaultValue: number | null;
  defaultPeriod?: GoalPeriod;
  /** For a part with no goal yet: the amount it starts at once it opens (picked for the creator, so it counts as a change). */
  startAt?: number | null;
  onValueChange?: (units: number | null) => void;
  onPeriodChange?: (period: GoalPeriod) => void;
  /** After "Remove goal": the part goes back to how it stands without one. */
  onRemove?: () => void;
}) {
  const tiles = GOAL_TILES as readonly number[];
  // Which tile is picked. Typing a preset's number in the custom tile keeps the custom tile picked.
  const [mode, setMode] = useState<"none" | "preset" | "custom">(
    defaultValue === null ? "none" : tiles.includes(defaultValue) ? "preset" : "custom",
  );
  const [text, setText] = useState(defaultValue === null ? "" : String(defaultValue));
  const [period, setPeriod] = useState<GoalPeriod>(defaultPeriod);
  const enabled = mode !== "none";
  const parsed = parseGoalUnits(text);
  const units = enabled && "units" in parsed ? parsed.units : null;
  const isCustom = mode === "custom";
  // An empty Other holds back Done and Save, but only asks for an amount once one of them is pressed: it's empty for a
  // moment whenever a new amount is typed.
  const problem = isCustom ? customGoalProblem(text) : null;
  const [asked, setAsked] = useState(false);
  const error = text || asked ? problem : null;
  const errorId = useId();
  const other = useRef<HTMLInputElement>(null);
  useEffect(() => {
    other.current?.setCustomValidity(problem ?? "");
  }, [problem]);
  // The last amount that can be a goal, which the page keeps showing while Other holds none.
  const lastUnits = useRef(defaultValue);

  const choose = (next: "none" | "preset" | "custom", value: string) => {
    setMode(next);
    setText(value);
    setAsked(false);
    const result = parseGoalUnits(value);
    if (next === "none") lastUnits.current = null;
    else if ("units" in result && result.units !== null) lastUnits.current = result.units;
    onValueChange?.(lastUnits.current);
  };

  // A new goal starts at an amount rather than at nothing. Picked after the first render, so the form first reads
  // as saved (no goal) and the goal counts as a change.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || defaultValue !== null || startAt === null) return;
    started.current = true;
    choose(tiles.includes(startAt) ? "preset" : "custom", String(startAt));
    // Once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <input type="hidden" name="goal" value={enabled ? text : ""} />
      <input type="hidden" name="goalPeriod" value={period} />
      <div>
        <p id="goal-label" className="label">
          Tokens to raise
        </p>
        <div role="group" aria-labelledby="goal-label" className="grid grid-cols-4 gap-2">
          {tiles.map((preset) => {
            const active = mode === "preset" && units === preset;
            return (
              <button key={preset} type="button" aria-pressed={active} onClick={() => choose("preset", String(preset))} className={bundleTile("regular", active)}>
                <span className="font-display text-lg font-semibold leading-none tracking-[-0.04em] text-ink">{formatTokens(preset)}</span>
                <span className={`mt-1 text-sm font-medium ${active ? "text-selected-text" : "text-muted"}`}>{formatUsd(supportCents(preset))}</span>
              </button>
            );
          })}
          <label className={`${bundleTile("regular", isCustom, Boolean(problem))} cursor-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dashed has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus`}>
            <span className="flex items-baseline justify-center font-display text-lg font-semibold leading-none tracking-[-0.04em] max-[360px]:text-base">
              {/* As wide and as tall as its own text, which stands unseen behind the field. */}
              <span className="relative">
                <span aria-hidden className="invisible whitespace-pre">
                  {(isCustom && text) || "Other"}
                </span>
                <input
                  ref={other}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={String(GOAL_MAX_UNITS).length}
                  autoComplete="off"
                  aria-label="Custom goal in millions of tokens"
                  placeholder="Other"
                  value={isCustom ? text : ""}
                  onChange={(e) => choose("custom", e.target.value.replace(/\D/g, ""))}
                  onInvalid={(e) => {
                    // The message under the tiles says what's missing; no browser bubble on top of it.
                    e.preventDefault();
                    setAsked(true);
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  className="absolute inset-0 size-full bg-transparent p-0 text-center text-ink outline-none placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:text-muted"
                />
              </span>
              {isCustom && text && "M"}
            </span>
            {isCustom && units && <span className="mt-1 text-sm font-medium text-selected-text">{formatUsd(supportCents(units))}</span>}
          </label>
        </div>
        {error ? (
          <Message id={errorId} className="mt-2">
            {error}
          </Message>
        ) : (
          <p className="mt-2 text-xs text-muted">In millions of AI tokens. Pick one or type your own.</p>
        )}
      </div>
      {enabled && (
        <div>
          <p id="goal-period-label" className="label">
            Resets
          </p>
          <div role="group" aria-labelledby="goal-period-label" className="grid grid-cols-2 gap-2">
            {GOAL_PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                onClick={() => {
                  setPeriod(p);
                  onPeriodChange?.(p);
                }}
                className={tile(period === p)}
              >
                {p === "monthly" ? "Monthly" : "Never"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            {period === "monthly"
              ? "Counts support confirmed this calendar month (UTC), then starts over on the 1st."
              : "Counts all support from the day you set it."}
          </p>
        </div>
      )}
      {enabled && (
        <button
          type="button"
          onClick={() => {
            choose("none", "");
            onRemove?.();
          }}
          className="text-[13px] font-semibold text-muted underline decoration-ink/20 underline-offset-4 transition hover:text-ink hover:decoration-ink"
        >
          Remove goal
        </button>
      )}
    </div>
  );
}
