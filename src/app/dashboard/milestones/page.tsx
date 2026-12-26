import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { SolidGlyph } from "@/components/glyph";
import { PageTitle } from "@/components/page-title";
import { SubmitButton } from "@/components/submit-button";
import { ActionForm, ConfirmDelete, PublishCheckbox } from "@/components/transparency/forms";
import { Card, CardHead } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Pill } from "@/components/ui/status";
import { getFundingGoal, raisedForGoal } from "@/lib/funding";
import * as milestones from "@/lib/milestones";
import { pageMode } from "@/lib/page-mode";
import { requireCreator } from "@/lib/session";
import { dayLabel, dayValue, money } from "@/lib/transparency-input";
import {
  addUpdateAction,
  deleteFundingGoalAction,
  deleteMilestoneAction,
  deleteUpdateAction,
  moveMilestoneAction,
  saveFundingGoalAction,
  saveMilestoneAction,
} from "../transparency-actions";

export const metadata: Metadata = { title: "Milestones" };

function MilestoneFields({ milestone }: { milestone?: milestones.Milestone }) {
  const id = milestone?.id ?? "new";
  return (
    <>
      {milestone && <input type="hidden" name="id" value={milestone.id} />}
      <Field id={`title-${id}`} label="Title">
        {(control) => <Input {...control} name="title" required maxLength={100} defaultValue={milestone?.title} />}
      </Field>
      <Field id={`description-${id}`} label="Description" optional>
        {(control) => <Textarea {...control} name="description" rows={3} maxLength={1000} defaultValue={milestone?.description} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`status-${id}`} label="Status">
          {(control) => (
            <Select {...control} name="status" defaultValue={milestone?.status ?? "planned"}>
              {Object.entries(milestones.STATUSES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id={`progress-${id}`} label="Progress (%)" optional>
          {(control) => (
            <Input {...control} name="progress" type="number" min={0} max={100} defaultValue={milestone?.progress ?? ""} />
          )}
        </Field>
        <Field id={`targetDate-${id}`} label="Target date" optional>
          {(control) => <Input {...control} name="targetDate" type="date" defaultValue={dayValue(milestone?.targetDate ?? null)} />}
        </Field>
        <Field id={`completedDate-${id}`} label="Completion date" optional hint="Used when completed. Empty means today.">
          {(control) => (
            <Input {...control} name="completedDate" type="date" defaultValue={dayValue(milestone?.completedDate ?? null)} />
          )}
        </Field>
        <Field id={`githubUrl-${id}`} label="GitHub link" optional hint="Repository, release, commit or pull request.">
          {(control) => <Input {...control} name="githubUrl" type="url" defaultValue={milestone?.githubUrl ?? ""} />}
        </Field>
        <Field id={`cover-${id}`} label="Cover image" optional hint="PNG, JPEG or WebP up to 500 KB.">
          {(control) => <Input {...control} name="cover" type="file" accept="image/png,image/jpeg,image/webp" />}
        </Field>
      </div>
      {milestone?.coverAt && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="removeCover" className="size-4 accent-primary" />
          Remove the current cover
        </label>
      )}
      <PublishCheckbox defaultChecked={milestone?.isPublic ?? false}>Show on my page</PublishCheckbox>
    </>
  );
}

export default async function MilestonesPage() {
  const user = await requireCreator();
  const [list, goal] = await Promise.all([milestones.listMilestones(user.id, { publicOnly: false }), getFundingGoal(user.id)]);
  const raised = goal ? await raisedForGoal(user.id, pageMode(user), goal) : null;

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Project" title="Milestones">
        Plan what comes next and tell supporters how it&apos;s going.
      </PageTitle>

      <Card inset="standard">
        <CardHead title="Funding goal">
          {goal && raised && (
            <p className="text-sm text-muted">
              {money(raised.cents)} of {money(goal.targetCents)} raised
            </p>
          )}
        </CardHead>
        <div className="mt-4">
          <ActionForm action={saveFundingGoalAction} submitLabel="Save goal">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="target" label="Target (USD)">
                {(control) => (
                  <Input {...control} name="target" inputMode="decimal" required defaultValue={goal ? (goal.targetCents / 100).toFixed(2) : ""} />
                )}
              </Field>
              <Field id="startsOn" label="Start date">
                {(control) => (
                  <Input {...control} name="startsOn" type="date" required defaultValue={dayValue(goal?.startsOn ?? Date.now())} />
                )}
              </Field>
              <Field id="endsOn" label="End date" optional>
                {(control) => <Input {...control} name="endsOn" type="date" defaultValue={dayValue(goal?.endsOn ?? null)} />}
              </Field>
            </div>
            <PublishCheckbox defaultChecked={goal?.isPublic ?? false}>
              Show on my page, including the dollar amount raised and the number of supporters in this period.
            </PublishCheckbox>
          </ActionForm>
          {goal && (
            <div className="mt-2">
              <ConfirmDelete action={deleteFundingGoalAction} title="Delete the funding goal?" body="Your payment records stay as they are." />
            </div>
          )}
        </div>
      </Card>

      <Card inset="standard">
        <CardHead title="New milestone" />
        <div className="mt-4">
          <ActionForm action={saveMilestoneAction} submitLabel="Add milestone" maxFileBytes={milestones.COVER_MAX_BYTES} resetOnSuccess>
            <MilestoneFields />
          </ActionForm>
        </div>
      </Card>

      <Card inset="standard">
        <CardHead title="Your milestones" />
        {list.length === 0 ? (
          <EmptyState variant="inline" icon={<SolidGlyph name="flag" className="size-5" />} title="No milestones yet" hint="Add the first thing you're working towards.">
            {null}
          </EmptyState>
        ) : (
          <ol className="mt-2 divide-y divide-line">
            {list.map((milestone, index) => (
              <li key={milestone.id} className="py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-semibold [overflow-wrap:anywhere]">{milestone.title}</p>
                  <Pill tone="quiet">{milestones.STATUSES[milestone.status]}</Pill>
                  <Pill tone={milestone.isPublic ? "accent" : "quiet"}>{milestone.isPublic ? "On your page" : "Private"}</Pill>
                  {milestone.targetDate !== null && <p className="text-sm text-muted">Target {dayLabel(milestone.targetDate)}</p>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(["up", "down"] as const).map((direction) => (
                    <form key={direction} action={moveMilestoneAction}>
                      <input type="hidden" name="id" value={milestone.id} />
                      <input type="hidden" name="direction" value={direction} />
                      <SubmitButton
                        look="secondary"
                        size="xs"
                        pendingText="Moving…"
                        disabled={direction === "up" ? index === 0 : index === list.length - 1}
                      >
                        Move {direction}
                      </SubmitButton>
                    </form>
                  ))}
                  <ConfirmDelete
                    action={deleteMilestoneAction}
                    id={milestone.id}
                    title="Delete this milestone?"
                    body="Its cover image and updates are removed too. This can't be undone."
                  />
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold">Edit</summary>
                  <div className="mt-4">
                    <ActionForm action={saveMilestoneAction} submitLabel="Save changes" maxFileBytes={milestones.COVER_MAX_BYTES}>
                      <MilestoneFields milestone={milestone} />
                    </ActionForm>
                  </div>
                </details>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold">Updates ({milestone.updates.length})</summary>
                  <div className="mt-4 space-y-4">
                    <ActionForm action={addUpdateAction} submitLabel="Post update" resetOnSuccess>
                      <input type="hidden" name="id" value={milestone.id} />
                      <Field id={`body-${milestone.id}`} label="What changed?">
                        {(control) => <Textarea {...control} name="body" rows={3} required maxLength={1000} />}
                      </Field>
                    </ActionForm>
                    <ul className="space-y-3">
                      {milestone.updates.map((update) => (
                        <li key={update.id} className="flex items-start justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <p className="text-muted">{dayLabel(update.at)}</p>
                            <p className="whitespace-pre-line [overflow-wrap:anywhere]">{update.body}</p>
                          </div>
                          <ConfirmDelete
                            action={deleteUpdateAction}
                            id={update.id}
                            title="Delete this update?"
                            body="It disappears from your page. This can't be undone."
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
