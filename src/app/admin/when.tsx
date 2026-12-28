import { timeAgo } from "@/lib/format";

/** How long ago, with the exact time on hover. */
export function When({ at }: { at: number }) {
  const iso = new Date(at).toISOString();
  return <time dateTime={iso} title={`${iso.slice(0, 16).replace("T", " ")} UTC`}>{timeAgo(at)}</time>;
}
