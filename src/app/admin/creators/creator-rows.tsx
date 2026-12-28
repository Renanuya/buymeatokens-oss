import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Pill } from "@/components/ui/status";
import type { Registration } from "@/lib/creator-activity";
import { formatDate, formatUsd, timeAgo } from "@/lib/format";

const STEP = { page: "No page yet", project: "No project", payment: "No payment method" } as const;

export const creatorName = (user: Pick<Registration, "displayName" | "login" | "username">) =>
  user.displayName || user.login || user.username || "Creator";

/** Where the creator stands, in one or two words. */
export function CreatorState({ user }: { user: Pick<Registration, "hiddenAt" | "missing"> }) {
  if (user.hiddenAt !== null) return <Pill tone="accent">Page hidden</Pill>;
  return user.missing ? <Pill tone="quiet">{STEP[user.missing]}</Pill> : <span className="text-sm text-muted">Set up</span>;
}

/** Creators as rows of a card. The whole row opens the creator's admin page. */
export function CreatorRows({ users, compact = false }: { users: Registration[]; compact?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {users.map((user) => (
        <li key={user.id} className={`relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 transition hover:bg-tile sm:px-5 ${compact ? "" : "md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_7rem]"}`}>
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={creatorName(user)} url={user.avatarUrl} className="size-9 text-xs" />
            <div className="min-w-0">
              <Link href={`/admin/creators/${encodeURIComponent(user.id)}`} className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                {creatorName(user)}
              </Link>
              <p className="truncate text-xs text-muted">{user.username ? `/${user.username}` : `@${user.login ?? "unknown"}`}</p>
            </div>
          </div>
          {compact ? (
            <time dateTime={new Date(user.createdAt).toISOString()} className="text-xs text-muted">{timeAgo(user.createdAt)}</time>
          ) : (
            <>
              <div className="justify-self-end md:justify-self-start"><CreatorState user={user} /></div>
              <p className="pl-12 text-sm tabular-nums md:pl-0">{formatUsd(user.receivedCents)}<span className="text-muted md:hidden"> received</span></p>
              <time dateTime={new Date(user.createdAt).toISOString()} className="justify-self-end text-xs text-muted md:justify-self-start md:text-sm">{formatDate(user.createdAt)}</time>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
