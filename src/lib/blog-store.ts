import { cache } from "react";
import { BLOG_SLUG_RE, readBundledPosts, withPostMetrics, type CategorySlug, type Post, type PostContent } from "./blog";
import { query, type Row } from "./db";

const IMPORT_ID = "blog-markdown-import-v1";
/**
 * Bundled posts written or updated after the first import, copied into the table once. A changed post only replaces
 * text that is still one of the versions we shipped (`from`: md5 of the old bodies), so an editor's changes stay.
 * To ship another round, edit the Markdown and add an entry with a new id. Never edit an old one.
 */
export const REFRESHES = [
  {
    id: "blog-refresh-2026-12-25",
    slugs: [
      "what-1-million-tokens-buys", "reduce-claude-code-token-usage", "how-to-fund-open-source-project",
      "claude-md-agents-md-token-efficient", "mcp-tools-token-overhead", "prompt-caching-explained",
    ],
    from: [
      "9b39aaa2e73d6731abb5bb4555fcf5b7", "53599ac3403205e806c86a84d46c43a7", "35e387b8091a0e1a0002622c0d4c7c01",
      "c7eb4647bc1c6ad4c7adbc59122202e2", "828346a8ae02787cbb9c11b75dde175b", "94ae797439480309aa09600513db8d32",
      "c56ee1cd30c0e823ac2d12c69b1c2e44", "c0c5ce5deae6f50bd8f27e6787c306e0",
    ],
  },
  { id: "blog-refresh-2026-12-26-show-hn", slugs: ["show-hn-ai-co-author-data"], from: [] },
  {
    id: "blog-refresh-2026-12-26-usdc",
    slugs: [
      "add-support-button-github-readme", "fund-your-ai-tokens", "ai-costs-open-source-maintainers",
      "buymeatokens-is-open-source",
    ],
    from: [
      "6f755c99abfc449b67a81d2aa9bcc355", "1897c87ec779f01888b5249240446906", "bc7e713cfbd2382a1851f79b6925a398",
      "8a87bccff70ee473093cbb5eae7cb2d7", "a83949a2085aba173695e8fd4b458cc9",
    ],
  },
  {
    id: "blog-refresh-2026-12-27-codex-form",
    slugs: ["codex-for-open-source"],
    from: ["e0a5d81c9abbd835a72ae85bc531ac8a"],
  },
  {
    id: "blog-refresh-2026-12-31-funding",
    slugs: [
      "how-to-fund-open-source-project", "add-support-button-github-readme", "ai-costs-open-source-maintainers",
      "fund-your-ai-tokens", "claude-for-open-source", "codex-for-open-source",
    ],
    from: [
      "8101d213317db15e20741c62276bef1a", "0197a3e287a5cf6f1c2ce145d533d8f0", "c7c2bbf1f6aa98b9316a8d3410a7bba7",
      "bff5b2fafe5d3b18159c29586da663b0", "b146d03b121ff1971fd39bd2c8a736af", "78fd4620d7938417d5d6b51bef2701fe",
    ],
  },
];
const UTC_TODAY = "(now() AT TIME ZONE 'UTC')::date";
const COLUMNS = `slug, title, description, answer, published_on, updated_on, category, keywords, featured, draft, body`;
const SELECT_POST = `SELECT ${COLUMNS}, published_on::text AS date,
  COALESCE(updated_on, published_on)::text AS updated FROM blog_posts`;

function toRecord(post: PostContent) {
  return {
    slug: post.slug,
    title: post.title,
    description: post.description,
    answer: post.answer,
    published_on: post.date,
    updated_on: post.updated === post.date ? null : post.updated,
    category: post.category,
    keywords: post.keywords.join(", "),
    featured: post.featured,
    draft: post.draft,
    body: post.body,
  };
}

function fromRow(row: Row): Post {
  return withPostMetrics({
    slug: String(row.slug),
    title: String(row.title),
    description: String(row.description),
    answer: String(row.answer),
    date: String(row.date),
    updated: String(row.updated),
    category: row.category as CategorySlug,
    keywords: String(row.keywords).split(",").map((value) => value.trim()).filter(Boolean),
    featured: row.featured === true,
    draft: row.draft === true,
    body: String(row.body),
  });
}

const RECORDS = `FROM jsonb_to_recordset(?::text::jsonb) AS posts (
        slug text, title text, description text, answer text, published_on date, updated_on date,
        category text, keywords text, featured boolean, draft boolean, body text
      )`;

/** The posts already in the table are fine to serve, so a refresh that fails is only logged. The next server start tries again. */
async function applyRefreshes(): Promise<void> {
  try {
    await runRefreshes();
  } catch (error) {
    console.error("Updating the bundled blog posts failed", error);
  }
}

async function runRefreshes(): Promise<void> {
  const applied = await query("SELECT id FROM schema_migrations WHERE id LIKE 'blog-refresh-%'");
  const done = new Set(applied.rows.map((row) => String(row.id)));
  for (const { id, slugs, from } of REFRESHES) {
    if (done.has(id)) continue;
    const posts = readBundledPosts().filter((post) => slugs.includes(post.slug)).map(toRecord);
    if (posts.length !== slugs.length) throw new Error(`${id}: a bundled post is missing`);
    await query(`WITH first_run AS (
        INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)
        ON CONFLICT (id) DO NOTHING RETURNING id
      )
      INSERT INTO blog_posts (${COLUMNS})
      SELECT ${COLUMNS}
      ${RECORDS}
      WHERE EXISTS (SELECT 1 FROM first_run)
      ON CONFLICT (slug) DO UPDATE SET title = excluded.title, description = excluded.description,
        answer = excluded.answer, updated_on = excluded.updated_on, keywords = excluded.keywords, body = excluded.body
      WHERE md5(blog_posts.body) = ANY(string_to_array(?::text, ','))`,
      [id, Date.now(), JSON.stringify(posts), from.join(",")]);
  }
}

let importPromise: Promise<void> | undefined;

function ensureBlogImported(): Promise<void> {
  if (!importPromise) {
    importPromise = (async () => {
      const imported = await query("SELECT 1 FROM schema_migrations WHERE id = ?", [IMPORT_ID]);
      if (imported.rows.length) return applyRefreshes();

      const posts = readBundledPosts().map(toRecord);
      if (!posts.length) throw new Error("The bundled blog import is empty");
      // The ledger and the import commit together. An editor's existing row wins on a slug collision.
      await query(`WITH first_run AS (
        INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)
        ON CONFLICT (id) DO NOTHING RETURNING id
      )
      INSERT INTO blog_posts (${COLUMNS})
      SELECT ${COLUMNS}
      ${RECORDS}
      WHERE EXISTS (SELECT 1 FROM first_run)
      ON CONFLICT (slug) DO NOTHING`, [IMPORT_ID, Date.now(), JSON.stringify(posts)]);
      await applyRefreshes();
    })().catch((error) => {
      importPromise = undefined;
      throw error;
    });
  }
  return importPromise;
}

export const getPublishedPosts = cache(async (): Promise<Post[]> => {
  await ensureBlogImported();
  const { rows } = await query(`${SELECT_POST} WHERE NOT draft AND published_on <= ${UTC_TODAY}
    ORDER BY published_on DESC, featured DESC, title, slug`);
  return rows.map(fromRow);
});

export const getPublishedPost = cache(async (slug: string): Promise<Post | undefined> => {
  if (!BLOG_SLUG_RE.test(slug)) return undefined;
  await ensureBlogImported();
  const { rows } = await query(`${SELECT_POST} WHERE slug = ? AND NOT draft AND published_on <= ${UTC_TODAY}`, [slug]);
  return rows[0] && fromRow(rows[0]);
});

/** Insert only. A repeated identical request succeeds without replacing an editor's changes. */
export async function publishBlogPost(post: PostContent): Promise<"created" | "exists" | "conflict"> {
  await ensureBlogImported();
  const record = toRecord(post);
  const inserted = await query(`INSERT INTO blog_posts (${COLUMNS})
    VALUES (?, ?, ?, ?, ?::text::date, ?::text::date, ?, ?, ?::text::boolean, ?::text::boolean, ?)
    ON CONFLICT (slug) DO NOTHING RETURNING slug`, [record.slug, record.title, record.description, record.answer,
    record.published_on, record.updated_on, record.category, record.keywords, String(record.featured), String(record.draft), record.body]);
  if (inserted.rows.length) return "created";

  const { rows } = await query(`${SELECT_POST} WHERE slug = ?`, [post.slug]);
  return rows[0] && JSON.stringify(toRecord(fromRow(rows[0]))) === JSON.stringify(record) ? "exists" : "conflict";
}
