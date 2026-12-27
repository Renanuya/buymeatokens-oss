// Share a creator's page on X, LinkedIn and Threads. Each opens the network's own share window.

import { SocialIcon } from "@/components/social-icons";

const SHARE_TEXT = "Buy me some AI tokens:";

/** The shared link carries ?ref=<network>, so the creator's Analytics tab can credit visits from each share. */
const tagged = (url: string, ref: string) => `${url}${url.includes("?") ? "&" : "?"}ref=${ref}`;

export function shareLinks(url: string) {
  const t = encodeURIComponent(SHARE_TEXT);
  return [
    { key: "x", label: "X", href: `https://x.com/intent/post?text=${t}&url=${encodeURIComponent(tagged(url, "x"))}` },
    { key: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(tagged(url, "linkedin"))}` },
    { key: "threads", label: "Threads", href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${SHARE_TEXT} ${tagged(url, "threads")}`)}` },
  ] as const;
}

/** Three equal buttons with each network's logo. Narrow cards show just the logos. */
export function ShareButtons({ url, className = "" }: { url: string; className?: string }) {
  return (
    <div className={`@container ${className}`.trimEnd()}>
      <div className="grid grid-cols-3 gap-2">
        {shareLinks(url).map((s) => (
          <a
            key={s.key}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            title={`Share on ${s.label}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-button-edge bg-surface text-sm font-medium text-ink transition-colors hover:bg-tile focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <SocialIcon network={s.key} className="size-4 shrink-0" />
            <span className={s.key === "x" ? "sr-only" : "@max-2xs:sr-only"}>{s.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
