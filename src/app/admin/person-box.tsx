import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";

/** Who a report or an article is about, inside its card, with what to open (`children`) on the right. */
export function PersonBox({ name, avatarUrl, line, children }: { name: string; avatarUrl: string | null; line: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line p-4">
      <Avatar name={name} url={avatarUrl} className="size-10 text-sm" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-semibold wrap-anywhere">{name}</p>
        <p className="text-sm text-muted wrap-anywhere">{line}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
