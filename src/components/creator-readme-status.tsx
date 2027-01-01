import { Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { timeAgo } from "@/lib/format";
import type { CreatorReadmeSummary } from "@/lib/readme-status";

export function CreatorReadmeStatus({ check, setupDoneAt }: { check: CreatorReadmeSummary | null; setupDoneAt: number | null }) {
  if (setupDoneAt === null) return <p className="text-sm text-muted">Waiting for setup</p>;
  const dueAt = check?.dueAt ?? setupDoneAt + 60 * 60 * 1000;
  const label = check?.status === "integrated" ? "Added"
    : check?.status === "not_integrated" ? "Not found"
    : check?.status === "check_failed" ? (check.completedAt === null ? "Check failed · retry scheduled" : "Check failed")
    : dueAt > Date.now() ? `Check in ${Math.max(1, Math.ceil((dueAt - Date.now()) / 60_000))}m`
    : check?.phase === "recent" ? "Checking recent repositories" : "Check queued";
  return (
    <div className="space-y-1 text-sm">
      <p className="flex items-center gap-2">
        <Status state={check?.status === "integrated" ? "on" : check?.status === "check_failed" ? "warning" : "off"} />
        {label}
      </p>
      {check?.matchedRepo && <TextLink look="inline" href={`https://github.com/${check.matchedRepo}`} target="_blank" rel="noreferrer" className="block break-all">{check.matchedRepo}</TextLink>}
      {check?.completedAt !== null && check?.completedAt !== undefined && <p className="text-muted">Checked {timeAgo(check.completedAt)}</p>}
    </div>
  );
}
