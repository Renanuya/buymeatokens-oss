// Isolated before/after UI preview. No environment files, real database or payment credentials are loaded.
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawn } from "node:child_process";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Keep the harness on the source volume: webpack's Windows dev entries cannot cross drive letters.
const scratch = mkdtempSync(join(dirname(repo), ".mobile-review-"));
const modulePath = join(repo, "node_modules");
if (!existsSync(join(modulePath, "next"))) throw new Error("Run npm ci first.");
const normalized = (path) => path.replaceAll("\\", "/");
const fixture = normalized(join(repo, "docs/reviews/mobile-interface/fixture"));
const archive = join(scratch, "baseline.tar");
execFileSync("git", ["archive", "--format=tar", `--output=${archive}`, "6835ec8", "src"], { cwd: repo });

const children = [];
for (const [version, port] of [["before", 3032], ["after", 3031]]) {
  const root = join(scratch, version);
  mkdirSync(join(root, "app"), { recursive: true });
  if (version === "before") execFileSync("tar", ["-xf", archive, "-C", root]);
  const source = normalized(version === "before" ? join(root, "src") : join(repo, "src"));
  symlinkSync(modulePath, join(root, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  const write = (path, content) => writeFileSync(join(root, path), content);
  write("package.json", JSON.stringify({ name: `bmt-mobile-${version}`, private: true, version: "0.0.0", dependencies: { next: "*", react: "*", "react-dom": "*" } }));
  write("tsconfig.json", JSON.stringify({ compilerOptions: { jsx: "react-jsx", module: "esnext", moduleResolution: "bundler", target: "ES2022", esModuleInterop: true, strict: true, skipLibCheck: true, baseUrl: ".", paths: { "@/*": [`${normalized(relative(root, source))}/*`] } }, exclude: ["node_modules", "src/app"] }));
  write("postcss.config.mjs", 'export default { plugins: { "@tailwindcss/postcss": {} } };');
  write("next.config.mjs", `export default { experimental: { externalDir: true }, devIndicators: false, webpack(config) { config.resolve.alias["@"] = ${JSON.stringify(source)}; return config; } };`);
  const cssSource = normalized(relative(join(root, "app"), source));
  write("app/style.css", `@import "${cssSource}/app/globals.css";\n@source "${cssSource}";\n@source ".";`);
  write("app/layout.tsx", `
import type { ReactNode } from "react";
import { Inter, Inter_Tight } from "next/font/google";
import "./style.css";
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const display = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight" });
export const metadata = { title: "Mobile interface review", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={inter.variable + " " + display.variable}><body className="bg-paper font-sans text-ink">{children}</body></html>;
}`);
  write("app/page.tsx", `
import { CreatorPageBody } from "@/components/creator-page";
import { AppHeader } from "@/components/app-header";
import { CreatorPageCta } from "@/components/creator-page-cta";
import { SiteHeader } from "@/components/site-header";
import { LegalFooter } from "@/components/legal-footer";
import { mobileReviewPage } from "${normalized(relative(join(root, "app"), fixture))}";
export default async function Review({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  if (!query.frame) return <main className="p-6">
    <h1 className="text-2xl font-semibold">Mobile interface · ${version}</h1>
    <p className="mt-2 text-sm text-muted">Synthetic review fixtures. Payments are disabled. Compare the same scenario and width in both versions.</p>
    <nav className="my-4 flex flex-wrap gap-4 text-sm text-iris">
      <a href="http://localhost:3031">After</a><a href="http://localhost:3032">Before</a>
      {["default", "long", "empty", "disabled", "navigation"].map(s => <a key={s} href={"/?scenario=" + s}>{s}</a>)}
      <a href={"/?frame=1&scenario=" + (query.scenario || "default")}>Full-width view</a>
    </nav>
    <div className="flex items-start gap-6 overflow-x-auto pb-6">
      {[320, 360, 390, 430].map(width => <section key={width} className="shrink-0">
        <h2 className="mb-3 text-sm font-semibold">{width}px</h2>
        <iframe title={width + "px ${version}"} src={"/?frame=1&scenario=" + (query.scenario || "default")} width={width} height="1100" className="rounded-2xl border border-line" />
      </section>)}
    </div>
  </main>;
  if (query.scenario === "navigation") return <><SiteHeader /><main className="wrap py-12"><h1 className="text-2xl font-semibold">Navigation review</h1><p className="mt-3">Open the menu. Check links, Escape and tapping outside.</p></main></>;
  const page = structuredClone(mobileReviewPage);
  if (query.scenario === "long") {
    page.name = "Alexandra-Chen-OpenSource-Maintainer";
    page.projectName = "OpenWorkbench-Developer-Productivity-Toolkit";
    page.supporters[0].name = "CommunitySupporterWithAVeryLongName";
    page.supporters[0].message += " https://example.com/" + "long-path-".repeat(20);
    page.thankYou += " https://example.com/" + "long-link-".repeat(20);
  }
  if (query.scenario === "empty") { page.supporters = []; page.stats = { units: 0, supporters: 0 }; page.goal = null; page.thankYou = ""; }
  if (query.scenario === "disabled") page.payments.disabledReason = "This creator hasn't connected payments yet. Check back soon!";
  return <div className="flex min-h-dvh flex-col"><AppHeader><CreatorPageCta viewer={null} creatorId="review" /></AppHeader><main className="wrap flex-1 pb-16"><CreatorPageBody page={page} preview /></main><LegalFooter /></div>;
}`);
  const child = spawn(process.execPath, [join(modulePath, "next/dist/bin/next"), "dev", root, "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: tmpdir(), TMP: tmpdir(), NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1", POSTGRES_URL: "postgres://review:review@127.0.0.1:9/none", EMAIL_LIVE_ENABLED: "false", APP_URL: `http://localhost:${port}` },
  });
  children.push(child);
  child.stdout.on("data", data => process.stdout.write(`[${version}] ${data}`));
  child.stderr.on("data", data => process.stderr.write(`[${version}] ${data}`));
}
console.log("After: http://localhost:3031   Before: http://localhost:3032");
console.log("Review files:", scratch);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  for (const child of children) child.kill();
  process.exit(0);
});
