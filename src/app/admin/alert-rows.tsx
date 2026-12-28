import { timeAgo } from "@/lib/format";
import type { OpsEvent } from "@/lib/ops";

/** Server errors and payment problems (src/lib/ops.ts), as rows of a card. */
export function AlertRows({ events }: { events: OpsEvent[] }) {
  return (
    <ul className="divide-y divide-line">
      {events.map((event) => (
        <li key={event.key} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6 sm:px-6">
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{event.tag}</p>
            {event.detail && <p className="mt-1 break-words font-mono text-xs leading-relaxed text-muted">{event.detail}</p>}
          </div>
          <div className="text-sm sm:text-right">
            <p className="font-semibold">{event.count.toLocaleString("en-US")}&times;</p>
            <p className="mt-1 text-xs text-muted">Last {timeAgo(event.lastAt)} · first {timeAgo(event.firstAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
