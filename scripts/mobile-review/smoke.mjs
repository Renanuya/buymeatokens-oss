// HTTP-only checks for the disposable local app; these do not claim browser/interaction coverage.
const origin = process.argv[2] || "http://127.0.0.1:3031";
const url = new URL(origin);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !["3031", "3032"].includes(url.port)) throw new Error("Only the local review servers are allowed.");
const screens = [
  ["/mobile-review", "visitor"], ["/", "visitor"], ["/demo-full", "visitor"],
  ["/directory", "visitor"], ["/directory/search?q=Open", "visitor"], ["/leaderboard", "visitor"],
  ["/roadmap", "visitor"], ["/blog", "visitor"], ["/blog/reduce-llm-api-costs", "visitor"],
  ["/about", "visitor"], ["/alternatives", "visitor"], ["/alternatives/buy-me-a-coffee", "visitor"],
  ["/ataturk", "visitor"], ["/login", "visitor"], [url.port === "3032" ? "/#faq" : "/faq", "visitor"], ["/faq/taxes", "visitor"], ["/terms", "visitor"], ["/privacy", "visitor"],
  ...["", "/analytics", "/settings", "/stripe", "/account"].map(tab => ["/dashboard" + tab, "creator"]),
  ...["name", "payments", "price", "project", "description", "tokens", "goal", "socials"].map(step => ["/onboarding/" + step, "setup"]),
];
let failed = 0;
for (let i = 0; i < screens.length; i += 3) {
  await Promise.all(screens.slice(i, i + 3).map(async ([path, persona]) => {
    try {
      const res = await fetch(new URL(path, origin), { headers: { cookie: `__review_user=${persona}` }, redirect: "manual", signal: AbortSignal.timeout(90000) });
      const html = await res.text();
      const okay = res.status === 200 && !html.includes('id="__next_error__"');
      if (!okay) failed++;
      console.log(`${okay ? "PASS" : "FAIL"} ${res.status} ${path}${res.headers.get("location") ? " -> " + res.headers.get("location") : ""}`);
    } catch (error) { failed++; console.error("FAIL", path, error.message); }
  }));
}
console.log(`${screens.length - failed}/${screens.length} local screens passed HTTP checks.`);
process.exitCode = failed ? 1 : 0;
