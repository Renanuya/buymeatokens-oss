import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { reviewDatabase } from "./database.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export function buildReviewApp({ repo, scratch, version }) {
  const root = join(scratch, version);
  mkdirSync(root, { recursive: true });
  if (version === "before") {
    const archive = join(scratch, "baseline.tar");
    execFileSync("git", ["archive", "--format=tar", `--output=${archive}`, "1017ffa", "src", "content", "public"], { cwd: repo });
    execFileSync("tar", ["-xf", archive, "-C", root]);
  } else {
    for (const folder of ["src", "content", "public"]) cpSync(join(repo, folder), join(root, folder), { recursive: true });
  }
  symlinkSync(join(repo, "node_modules"), join(root, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  const write = (path, content) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  write("package.json", JSON.stringify({ name: `bmt-review-${version}`, private: true, version: "0.0.0" }));
  cpSync(join(repo, "tsconfig.json"), join(root, "tsconfig.json"));
  cpSync(join(repo, "postcss.config.mjs"), join(root, "postcss.config.mjs"));
  const config = readFileSync(join(repo, "next.config.ts"), "utf8").replace("const nextConfig: NextConfig = {", 'const nextConfig: NextConfig = {\n  devIndicators: false, serverExternalPackages: ["@electric-sql/pglite"],');
  write("next.config.ts", config);

  const db = readFileSync(join(root, "src/lib/db.ts"), "utf8");
  const schema = db.slice(db.indexOf("export const SCHEMA"), db.indexOf("export type Row"));
  const terms = /TERMS_VERSION = "([^"]+)"/.exec(readFileSync(join(root, "src/lib/legal/config.ts"), "utf8"))[1];
  write("src/lib/db.ts", reviewDatabase(schema, terms));

  let session = readFileSync(join(root, "src/lib/session.ts"), "utf8");
  session = session.replace('const userId = readUserId((await cookies()).get(SESSION_COOKIE)?.value);', `
  const jar = await cookies();
  const persona = jar.get("__review_user")?.value;
  if (persona === "visitor") return null;
  const userId = readUserId(jar.get(SESSION_COOKIE)?.value) ?? (persona === "setup" ? "review-setup" : "review-main");`);
  write("src/lib/session.ts", session);

  // Only payment controls use preview mode. CreatorPageBody's owner flag and the real
  // like/reply server actions remain active against the synthetic in-memory database.
  const creator = readFileSync(join(root, "src/components/creator-page.tsx"), "utf8");
  write("src/components/creator-page.tsx", creator.replace("preview={preview}", "preview={true}"));
  for (const file of ["stripe.ts", "paypal.ts"]) {
    const path = `src/lib/${file}`;
    write(path, 'const fetch = async (..._args: unknown[]): Promise<Response> => { throw new Error("Payment providers are disabled in local review."); };\n' + readFileSync(join(root, path), "utf8"));
  }

  const github = readFileSync(join(root, "src/lib/github.ts"), "utf8");
  const start = github.indexOf("async function ghFetch(");
  const end = github.indexOf("async function gh<T>");
  const ghStub = `async function ghFetch(path: string, _revalidate = 0, accept = HEADERS.Accept): Promise<Response | null> {
    const repo = { name: "open-workbench", full_name: "example/open-workbench", html_url: "https://github.com/example/open-workbench", description: "Thoughtful open-source tools for everyday development.", stargazers_count: 248, forks_count: 32, open_issues_count: 17, language: "TypeScript", fork: false, pushed_at: new Date().toISOString() };
    if (path.includes("/contributors")) return Response.json([{ login: "review", type: "User" }]);
    if (path.includes("/pulls")) return Response.json([{ number: 1 }]);
    if (path.includes("/issues?")) return Response.json([
      { number: 24, title: "Understand your support", body: "See where supporters find your work.\\n\\n- [x] **Visits** — daily totals\\n- [ ] **Sources** — links that work\\n<!-- roadmap\\ntitle: Understand your support.\\nsummary: Clear, private analytics for every creator.\\ncategory: Analytics\\nicon: chart\\n-->", state: "open", html_url: "/dashboard/analytics", labels: [{name:"roadmap: now"}] },
      { number: 31, title: "Bring your community along", body: "A supporter wall for every README.", state: "closed", state_reason: "completed", closed_at: new Date().toISOString(), html_url: "/dashboard", labels: [] }
    ]);
    if (path.includes("/readme")) return new Response("# OpenWorkbench\\n[Support](https://buymeatokens.com/demo-full)");
    if (path.includes("/users/") && path.includes("/repos")) return Response.json([repo]);
    if (path.includes("/users/")) return Response.json({ login: "review", followers: 248 });
    return Response.json(repo);
  }\n\n`;
  write("src/lib/github.ts", github.slice(0, start) + ghStub + github.slice(end));

  write("src/app/mobile-review/page.tsx", readFileSync(join(here, "toolbar.tsx"), "utf8"));
  write("src/app/mobile-review/review.css", readFileSync(join(here, "review.css"), "utf8"));
  write("src/app/mobile-review/bridge.tsx", `"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
export function ReviewBridge() { const path = usePathname(); useEffect(() => { document.documentElement.dataset.reviewPath = path; if (window.parent !== window) window.parent.postMessage({ type: "bmt-review-path", path: window.location.pathname + window.location.search + window.location.hash }, "*"); }, [path]); return null; }`);
  let layout = readFileSync(join(root, "src/app/layout.tsx"), "utf8");
  // Reuse the site's cached font files so local review does not depend on Google Fonts being reachable.
  const chunks = join(repo, ".next/static/chunks");
  if (existsSync(chunks)) {
    const faces = readdirSync(chunks).filter(file => file.endsWith(".css")).flatMap(file => readFileSync(join(chunks, file), "utf8").match(/@font-face\{[^}]+\}/g) ?? []).filter(face => face.includes("../media/"));
    if (faces.length) {
      cpSync(join(repo, ".next/static/media"), join(root, "public/review-fonts"), { recursive: true });
      write("src/app/review-fonts.css", faces.join("\n").replaceAll("../media/", "/review-fonts/") + '\n.review-fonts { --font-inter: Inter; --font-inter-tight: "Inter Tight"; --font-mono-jb: "JetBrains Mono"; }');
      layout = layout.replace(/import \{[^}]+\} from "next\/font\/google";/, 'import "./review-fonts.css";');
      layout = layout.replace(/const inter = Inter\([^;]+;/, 'const inter = { variable: "review-fonts" };').replace(/const interTight = Inter_Tight\([^;]+;/, 'const interTight = { variable: "" };').replace(/const mono = JetBrains_Mono\([^;]+;/, 'const mono = { variable: "" };');
    }
  }
  layout = 'import { ReviewBridge } from "./mobile-review/bridge";\n' + layout;
  layout = layout.replace("{children}", "{children}<ReviewBridge />");
  write("src/app/layout.tsx", layout);
  write("src/app/mobile-review/session/route.ts", `
import { NextResponse } from "next/server";
export function GET(req: Request) {
  const url = new URL(req.url);
  const host = url.searchParams.get("host") || req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host && ["localhost:3031", "127.0.0.1:3031", "localhost:3032", "127.0.0.1:3032"].includes(host)) url.host = host;
  const user = url.searchParams.get("user") || "visitor";
  const next = url.searchParams.get("next") || "/";
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const res = NextResponse.redirect(new URL(target, url.origin));
  res.cookies.set("__review_user", ["visitor", "creator", "setup"].includes(user) ? user : "visitor", { path: "/", httpOnly: true, sameSite: "lax" });
  res.cookies.delete("bmt_session");
  if (user === "visitor") res.cookies.delete("bmt_signed_in");
  else res.cookies.set("bmt_signed_in", "1", { path: "/", sameSite: "lax" });
  return res;
}`);
  write("src/app/api/auth/github/route.ts", `import { NextResponse } from "next/server";
export function GET(req: Request) { return NextResponse.redirect(new URL("/mobile-review/session?user=creator&next=/dashboard", req.url)); }`);
  return root;
}
