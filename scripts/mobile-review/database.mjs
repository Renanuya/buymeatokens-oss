// Generates a PGlite adapter and synthetic seed only in the disposable review copy.
export function reviewDatabase(schema, terms) {
  return `import { PGlite } from "@electric-sql/pglite";
${schema}
export type Row = Record<string, unknown>;
export type Arg = string | number | null;
export type Result = { rows: Row[]; rowsAffected: number };
const state = globalThis as unknown as { __mobileReviewDb?: Promise<PGlite> };
async function ready() {
  if (!state.__mobileReviewDb) state.__mobileReviewDb = (async () => {
    const db = new PGlite();
    await db.exec(SCHEMA);
    const now = Date.now(); const day = 86400000;
    const names = ["Ada Morgan", "Sam Rivera", "Lena Fischer", "Nova Park", "Alexandra Chen", "Mert Kaya"];
    const projects = ["OpenWorkbench", "Tiny Lint", "Docsmith", "Chainwatch", "Pocket Notes", "Build Kit"];
    for (let i = 0; i < names.length; i++) {
      const id = i === 0 ? "review-main" : "review-" + i;
      const handle = i === 0 ? "demo-full" : "demo-" + i;
      await db.query(
        "INSERT INTO users (id, auth_id, login, email, username, display_name, created_at, bio, token_use, thank_you, project_name, project_url, paypal_email, usdc_address, stripe_key_enc, stripe_mode, unit_price_cents, goal_units, goal_started_at, goal_period, lifetime_free_granted_at, terms_version, terms_accepted_at, age_confirmed_at, setup_progress, setup_done_at, socials, listed_at, project_category, project_language, leaderboard_opt_in) VALUES ($1,$2,NULL,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NULL,'live',300,50,$14,'monthly',$6,$15,$6,$6,8,$6,$16,$6,'Developer tools','TypeScript',true)",
        [id, "github:review-" + i, "review" + i + "@example.test", handle, names[i], now - (90 - i) * day,
          "I'm building **" + projects[i] + "**, open-source tools that make everyday development a little easier.\\n\\nYour support helps me fix bugs, write better documentation and ship the next release.",
          "AI-assisted code review and testing\\nDocumentation and practical examples\\nExploring the next open-source feature",
          "Thank you for helping me keep these tools open and available to everyone. Every bit of support makes a difference.",
          projects[i], "https://github.com/example/open-workbench", "review" + i + "@example.test", "0x1111111111111111111111111111111111111111", now - 90 * day, ${JSON.stringify(terms)},
          JSON.stringify({ github: "https://github.com/example", website: "https://example.com/open-workbench" })]);
      for (let j = 0; j < 8; j++) {
        const at = now - (j + 1) * day;
        await db.query("INSERT INTO donations (id, creator_id, stripe_mode, method, units, amount_cents, currency, supporter_name, message, status, created_at, paid_at, reply, replied_at, liked_at, visit_source) VALUES ($1,$2,'live','paypal',$3,$4,'usd',$5,$6,'paid',$7,$7,$8,$9,$9,'readme')",
          [id + "-support-" + j, id, (j % 5) + 1, ((j % 5) + 1) * 300, ["Sam", "Alexandra Chen", "Mert", "", "Lena", "Kai", "Nova", "Deniz"][j],
            j === 3 ? "" : j === 0 ? "This saved me hours this week.\\nKeep building!" : "A little fuel for the next feature. Thanks for sharing your work!", at,
            j % 3 === 0 ? "Thank you! I'm glad it helped. The next release is on its way." : null, j % 3 === 0 ? at + 3600000 : null]);
      }
    }
    await db.query("INSERT INTO users (id, auth_id, username, display_name, created_at, access_status, terms_version, terms_accepted_at, age_confirmed_at, setup_progress) VALUES ('review-setup','dev:review-setup','demo-new','New creator',$1,'approved',$2,$1,$1,8)", [now, ${JSON.stringify(terms)}]);
    const today = Math.floor(now / day) * day;
    for (let i = 0; i < 30; i++) for (const source of ["readme", "direct", "social"]) {
      await db.query("INSERT INTO page_visits (creator_id, day, source, detail, views, visitors, starts) VALUES ('review-main',$1,$2,'',$3,$4,$5)", [today - i * day, source, 20 + i * 3, 15 + i * 2, (i % 5) + 1]);
    }
    return db;
  })();
  return state.__mobileReviewDb;
}
export async function query(text: string, args: Arg[] = []): Promise<Result> {
  const db = await ready(); let index = 0;
  const result = await db.query<Row>(text.replace(/\\?/g, () => "$" + (++index)), args);
  return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
}
export function isUniqueViolation(error: unknown) { return typeof error === "object" && error !== null && (error as { code?: string }).code === "23505"; }
export function isLocalDatabaseHost(host: string) { return ["localhost", "127.0.0.1", "::1"].includes(host); }
export function str(value: unknown): string | null { return value == null ? null : String(value); }
export function num(value: unknown): number | null { return value == null ? null : Number(value); }
`;
}
