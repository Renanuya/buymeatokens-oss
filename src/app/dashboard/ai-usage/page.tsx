import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { SolidGlyph } from "@/components/glyph";
import { PageTitle } from "@/components/page-title";
import { ActionForm, ConfirmDelete, PublishCheckbox } from "@/components/transparency/forms";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Pill } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import * as usage from "@/lib/ai-usage";
import { first } from "@/lib/format";
import { requireCreator } from "@/lib/session";
import { money, monthLabel, monthStart, monthValue } from "@/lib/transparency-input";
import { clampInt } from "@/lib/validation";
import { deleteUsageAction, saveBudgetAction, saveUsageAction, setUsagePublicAction } from "../transparency-actions";

export const metadata: Metadata = { title: "AI usage" };

function RecordFields({ record }: { record?: usage.UsageRecord }) {
  // Every saved record has its own copy of these fields, so ids carry the record's id.
  const id = record?.id ?? "new";
  const now = monthValue(Date.now());
  return (
    <>
      {record && <input type="hidden" name="id" value={record.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`provider-${id}`} label="Provider">
          {(control) => (
            <Select {...control} name="provider" defaultValue={record?.provider ?? "openai"}>
              {Object.entries(usage.PROVIDERS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id={`providerName-${id}`} label="Custom provider name" optional hint="Used when the provider is Other.">
          {(control) => <Input {...control} name="providerName" maxLength={60} defaultValue={record?.providerName} />}
        </Field>
        <Field id={`amount-${id}`} label="Amount">
          {(control) => (
            <Input {...control} name="amount" inputMode="decimal" required defaultValue={record && (record.amountCents / 100).toFixed(2)} />
          )}
        </Field>
        <Field id={`currency-${id}`} label="Currency">
          {(control) => (
            <Select {...control} name="currency" defaultValue={record?.currency ?? "usd"}>
              {usage.CURRENCIES.map((value) => (
                <option key={value} value={value}>
                  {value.toUpperCase()}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id={`month-${id}`} label="Reporting month">
          {(control) => (
            <Input {...control} name="month" type="month" required max={now} defaultValue={record ? monthValue(record.month) : now} />
          )}
        </Field>
        <Field id={`document-${id}`} label="Invoice or receipt" optional hint="PDF, PNG or JPEG up to 800 KB. Only you can open it.">
          {(control) => <Input {...control} name="document" type="file" accept="application/pdf,image/png,image/jpeg" />}
        </Field>
      </div>
      <Field id={`description-${id}`} label="Description" optional hint="Not shown on your public page.">
        {(control) => <Input {...control} name="description" maxLength={200} defaultValue={record?.description} />}
      </Field>
    </>
  );
}

export default async function AiUsagePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCreator();
  const page = clampInt(first((await searchParams).page), 1, Math.ceil(usage.MAX_RECORDS / usage.RECORDS_PER_PAGE), 1);
  const month = monthStart(Date.now());
  const [{ records, hasMore }, budget, isPublic] = await Promise.all([
    usage.listRecords(user.id, page),
    usage.getBudget(user.id, month),
    usage.isUsagePublic(user.id),
  ]);
  const dollars = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Transparency" title="AI usage">
        Report what you spend on AI. These figures are yours: they are shown as self-reported and aren&apos;t checked with
        any provider.
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card inset="standard">
          <CardHead title="Monthly budget and goal" />
          <div className="mt-4">
            <ActionForm action={saveBudgetAction} submitLabel="Save">
              <Field id="budget-month" label="Month">
                {(control) => <Input {...control} name="month" type="month" required defaultValue={monthValue(month)} />}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="budget" label="AI budget (USD)" optional>
                  {(control) => <Input {...control} name="budget" inputMode="decimal" defaultValue={dollars(budget.budgetCents)} />}
                </Field>
                <Field id="goal" label="Funding goal (USD)" optional>
                  {(control) => <Input {...control} name="goal" inputMode="decimal" defaultValue={dollars(budget.goalCents)} />}
                </Field>
              </div>
              <p className="hint">Saving replaces both values for that month. Leave both empty to remove them.</p>
            </ActionForm>
          </div>
        </Card>

        <Card inset="standard">
          <CardHead title="Visibility" />
          <div className="mt-4">
            <ActionForm action={setUsagePublicAction} submitLabel="Save">
              <PublishCheckbox defaultChecked={isPublic}>
                Show AI usage on my page: totals by month and provider, my budget, and, if I set a funding goal, the dollar
                amount of support received that month. Descriptions and documents stay private.
              </PublishCheckbox>
            </ActionForm>
          </div>
        </Card>
      </div>

      <Card inset="standard">
        <CardHead title="Add an expense" />
        <div className="mt-4">
          <ActionForm action={saveUsageAction} submitLabel="Add expense" maxFileBytes={usage.DOCUMENT_MAX_BYTES} resetOnSuccess>
            <RecordFields />
          </ActionForm>
        </div>
      </Card>

      <Card inset="standard">
        <CardHead title="History" />
        {records.length === 0 ? (
          <EmptyState variant="inline" icon={<SolidGlyph name="wallet" className="size-5" />} title="No expenses here" hint="Records you add show up in this list.">
            {null}
          </EmptyState>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {records.map((record) => (
              <li key={record.id} className="py-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <p className="font-semibold">{usage.providerLabel(record.provider, record.providerName)}</p>
                  <p className="tabular-nums">{money(record.amountCents, record.currency)}</p>
                  <p className="text-sm text-muted">{monthLabel(record.month)}</p>
                  <Pill tone="quiet">{usage.VERIFICATION[record.verification]}</Pill>
                  {record.hasDocument && (
                    <TextLink look="quiet" href={`/api/ai-usage/${record.id}/document`}>
                      Download document
                    </TextLink>
                  )}
                </div>
                {record.description && <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{record.description}</p>}
                <div className="mt-2 flex items-start gap-2">
                  <details className="flex-1">
                    <summary className="cursor-pointer text-sm font-semibold">Edit</summary>
                    <div className="mt-4">
                      <ActionForm action={saveUsageAction} submitLabel="Save changes" maxFileBytes={usage.DOCUMENT_MAX_BYTES}>
                        <RecordFields record={record} />
                      </ActionForm>
                    </div>
                  </details>
                  <ConfirmDelete
                    action={deleteUsageAction}
                    id={record.id}
                    title="Delete this record?"
                    body="The record and its document are removed. This can't be undone."
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        {(page > 1 || hasMore) && (
          <div className="mt-4 flex gap-2">
            {page > 1 && (
              <Button look="secondary" size="sm" href={`/dashboard/ai-usage?page=${page - 1}`}>
                Newer
              </Button>
            )}
            {hasMore && (
              <Button look="secondary" size="sm" href={`/dashboard/ai-usage?page=${page + 1}`}>
                Older
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
