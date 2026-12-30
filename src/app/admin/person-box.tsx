import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";

/** Who a report or an article is about, inside its card, with what to open (`children`) on the right. */
export function PersonBox({ name, avatarUrl, line, children }: { name: string; avatarUrl: string | null; line: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-2.5">
      <Avatar name={name} url={avatarUrl} size="sm" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-sm font-semibold wrap-anywhere">{name}</p>
        <p className="text-note leading-5 text-muted wrap-anywhere">{line}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
