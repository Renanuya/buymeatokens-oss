import type { ReactNode } from "react";
import { lookAttributes, lookCss, type Look } from "@/lib/look";

/** Puts a creator's look around their page. With `look` null it is the site's own. `className` is for layout only. */
export function CreatorLook({ look, className = "", children }: { look: Look | null; className?: string; children: ReactNode }) {
  const css = lookCss(look);
  return (
    <div className={`creator-look ${className}`.trimEnd()} {...lookAttributes(look)}>
      {/* In the page itself, so it is there from the first paint. Only colours worked out by lookCss, nothing as typed. */}
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      {children}
    </div>
  );
}
