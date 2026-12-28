"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LogoMark } from "@/components/logo";
import { Card } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { DARK_MEDIA, EMAIL_COLORS } from "@/lib/email-layout";

export function EmailDesignPreview({ html, from, subject, preheader }: {
  html: string; from: string; subject: string; preheader: string;
}) {
  const [size, setSize] = useState<"desktop" | "mobile">("desktop");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const preview = useRef<HTMLIFrameElement>(null);
  // Pin the theme instead of following this computer's setting: Apple Mail and iOS Mail apply the
  // dark rules for readers who use dark mode; most other clients always show the light version.
  const srcDoc = useMemo(() => html.replace(DARK_MEDIA, theme === "dark" ? "@media all" : "@media not all"), [html, theme]);

  useEffect(() => {
    const frame = preview.current;
    if (!frame) return;
    let observer: ResizeObserver | undefined;
    const observe = () => {
      observer?.disconnect();
      const body = frame.contentDocument?.body;
      if (!body) return;
      const resize = () => { frame.style.height = `${Math.ceil(body.getBoundingClientRect().height)}px`; };
      observer = new ResizeObserver(resize);
      observer.observe(body);
      resize();
    };
    // srcDoc can finish loading before React hydrates the server-rendered iframe.
    frame.addEventListener("load", observe);
    observe();
    return () => { frame.removeEventListener("load", observe); observer?.disconnect(); };
  }, [srcDoc]);

  return (
    <Card as="section" inset="none" aria-label="Email design preview" className="overflow-hidden">
      <div className="@container border-b border-line px-5 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* On a phone the preview is a phone's anyway. */}
          <div className="max-sm:hidden">
            <Segmented label="Preview size" value={size} onChange={setSize} options={[{ key: "desktop", label: "Computer" }, { key: "mobile", label: "Phone" }]} />
          </div>
          <div className="max-sm:w-full">
            <Segmented label="Preview theme" value={theme} onChange={setTheme} options={[{ key: "light", label: "Light" }, { key: "dark", label: "Dark" }]} />
          </div>
        </div>
      </div>
      <div className="flex gap-3 border-b border-line px-5 py-4 sm:px-6" aria-label="Inbox preview">
        <LogoMark className="mt-0.5 size-9" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-sm font-semibold">{from}</p>
            <p className="shrink-0 text-sm text-muted">now</p>
          </div>
          <p className="truncate text-sm font-medium">{subject}</p>
          <p className="truncate text-sm text-muted">{preheader}</p>
        </div>
      </div>
      <div style={{ backgroundColor: EMAIL_COLORS.paper[theme === "dark" ? 1 : 0] }}>
        <iframe
          title={`${subject} (email preview)`}
          ref={preview}
          srcDoc={srcDoc}
          sandbox="allow-same-origin"
          referrerPolicy="no-referrer"
          className={`mx-auto block w-full border-0 ${size === "mobile" ? "max-w-[375px]" : ""}`}
          style={{ height: 1000 }}
        />
      </div>
    </Card>
  );
}
