"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LogoMark } from "@/components/logo";
import "./review.css";

const devices = [
  { id: "small", name: "Small phone", width: 320, height: 568 },
  { id: "se", name: "iPhone SE", width: 375, height: 667 },
  { id: "mini", name: "iPhone 13 mini", width: 375, height: 812 },
  { id: "iphone", name: "iPhone 13 / 14", width: 390, height: 844 },
  { id: "pro", name: "iPhone 15 Pro", width: 393, height: 852 },
  { id: "max", name: "iPhone Pro Max", width: 430, height: 932 },
  { id: "galaxy", name: "Galaxy S24", width: 360, height: 780 },
  { id: "pixel", name: "Pixel 8", width: 412, height: 915 },
  { id: "tablet", name: "iPad", width: 768, height: 1024 },
  { id: "desktop", name: "Desktop", width: 1440, height: 900 },
];
const pages = [
  { group: "Website", id: "home", name: "Home", path: "/", user: "visitor" },
  { group: "Website", id: "profile", name: "Creator profile", path: "/demo-full", user: "visitor" },
  { group: "Website", id: "directory", name: "Directory", path: "/directory", user: "visitor" },
  { group: "Website", id: "leaderboard", name: "Leaderboard", path: "/leaderboard", user: "visitor" },
  { group: "Website", id: "roadmap", name: "Roadmap", path: "/roadmap", user: "visitor" },
  { group: "Website", id: "blog", name: "Blog", path: "/blog", user: "visitor" },
  { group: "Website", id: "article", name: "Blog article", path: "/blog/reduce-llm-api-costs", user: "visitor" },
  { group: "Website", id: "about", name: "About", path: "/about", user: "visitor" },
  { group: "Website", id: "alternatives", name: "Compare platforms", path: "/alternatives", user: "visitor" },
  { group: "Website", id: "comparison", name: "Comparison detail", path: "/alternatives/buy-me-a-coffee", user: "visitor" },
  { group: "Website", id: "ataturk", name: "Atatürk", path: "/ataturk", user: "visitor" },
  { group: "Dashboard", id: "dashboard", name: "Overview", path: "/dashboard", user: "creator" },
  { group: "Dashboard", id: "analytics", name: "Analytics", path: "/dashboard/analytics", user: "creator" },
  { group: "Dashboard", id: "settings", name: "Page settings", path: "/dashboard/settings", user: "creator" },
  { group: "Dashboard", id: "payments", name: "Payments", path: "/dashboard/stripe", user: "creator" },
  { group: "Dashboard", id: "account", name: "Account", path: "/dashboard/account", user: "creator" },
  { group: "Account & setup", id: "login", name: "Log in", path: "/login", user: "visitor" },
  ...["name", "payments", "price", "project", "description", "tokens", "goal", "socials"].map((step) => ({ group: "Account & setup", id: "setup-" + step, name: "Setup · " + step, path: "/onboarding/" + step, user: "setup" })),
  { group: "Help & legal", id: "taxes", name: "Taxes FAQ", path: "/faq/taxes", user: "visitor" },
  { group: "Help & legal", id: "faq", name: "FAQs", path: "/faq", user: "visitor" },
  { group: "Help & legal", id: "terms", name: "Terms", path: "/terms", user: "visitor" },
  { group: "Help & legal", id: "privacy", name: "Privacy", path: "/privacy", user: "visitor" },
];

export default function MobileReview() {
  const [deviceId, setDeviceId] = useState("iphone");
  const [pageId, setPageId] = useState("home");
  const [version, setVersion] = useState("after");
  const [landscape, setLandscape] = useState(false);
  const [fit, setFit] = useState(true);
  const [origin, setOrigin] = useState("");
  const [target, setTarget] = useState("/");
  const [persona, setPersona] = useState("visitor");
  const [currentPath, setCurrentPath] = useState("/");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState({ width: 1200, height: 900 });
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => setAvailable({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== "bmt-review-path") return;
      const expected = new URL(frame.current.src).origin;
      if (event.origin === expected && typeof event.data.path === "string") {
        setCurrentPath(event.data.path);
        const match = pages.find((page) => page.path === event.data.path.split(/[?#]/)[0]);
        if (match) setPageId(match.id);
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  const device = devices.find((item) => item.id === deviceId)!;
  const width = landscape ? device.height : device.width;
  const height = landscape ? device.width : device.height;
  const scale = fit ? Math.min(1, Math.max(0.1, (available.width - 32) / width), Math.max(0.1, (available.height - 32) / height)) : 1;
  const src = useMemo(() => {
    if (!origin) return undefined;
    const url = new URL("/mobile-review/session", origin);
    if (version === "before") url.port = "3032";
    url.searchParams.set("host", url.host);
    url.searchParams.set("user", persona);
    url.searchParams.set("next", version === "before" && target.split(/[?#]/)[0] === "/faq" ? "/#faq" : target);
    url.searchParams.set("refresh", String(revision));
    return url.href;
  }, [origin, version, target, persona, revision]);

  const selectPage = (id: string) => {
    const page = pages.find((item) => item.id === id)!;
    setPageId(id); setTarget(page.path); setPersona(page.user); setCurrentPath(page.path); setLoading(true); setRevision((value) => value + 1);
  };
  return (
    <main className="mobile-review-shell">
      <header className="review-toolbar">
        <a href="/mobile-review" className="review-brand" aria-label="Mobile review home"><LogoMark className="size-6" /><span>buymeatokens</span></a>
        <label className="review-select"><span>Page</span><select value={pageId} onChange={(event) => selectPage(event.target.value)}>
          {[...new Set(pages.map((page) => page.group))].map((group) => <optgroup key={group} label={group}>{pages.filter((page) => page.group === group).map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</optgroup>)}
        </select></label>
        <label className="review-select"><span>Device</span><select value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>{devices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <button type="button" className="review-tool" aria-pressed={landscape} onClick={() => setLandscape((value) => !value)} title="Rotate viewport">Rotate</button>
        <span className="review-dimensions">{width} × {height}</span>
        <div className="review-segment" aria-label="Version">{["after", "before"].map((item) => <button type="button" key={item} aria-pressed={version === item} onClick={() => { setTarget(currentPath); setVersion(item); setLoading(true); }}>{item === "after" ? "New" : "Before"}</button>)}</div>
        <button type="button" className="review-tool" aria-pressed={fit} onClick={() => setFit((value) => !value)}>{fit ? "Fit" : "100%"}</button>
        <button type="button" className="review-tool" onClick={() => { setTarget(currentPath); setRevision((value) => value + 1); setLoading(true); }}>Reload</button>
        <span className="review-local">Local demo</span>
      </header>
      <div className="review-location"><span className={`review-status ${loading ? "is-loading" : ""}`} /><span>{currentPath}</span><span className="review-zoom">{Math.round(scale * 100)}%</span></div>
      <div className={`review-stage ${fit ? "is-fit" : ""}`} ref={stage}>
        <div className="review-device" style={{ width: width * scale, height: height * scale }}>
          <iframe ref={frame} title={`${device.name} preview`} src={src} width={width} height={height} onLoad={() => setLoading(false)} style={{ width, height, transform: `scale(${scale})` }} />
        </div>
      </div>
    </main>
  );
}
