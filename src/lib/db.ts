import { createHash } from "node:crypto";
import postgres from "postgres";
import { slowOperation } from "./slow-operation";

// Timestamps are Unix milliseconds, hence BIGINT.
// RLS is enabled with no policies so Supabase's public Data API (anon key) can't
// read these tables. The server connects as the table owner, which bypasses RLS.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  auth_id TEXT NOT NULL UNIQUE,
  login TEXT,
  email TEXT,
  username TEXT UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  unit_price_cents INTEGER NOT NULL DEFAULT 500,
  stripe_key_enc TEXT,
  stripe_mode TEXT,
  threshold_reached_at BIGINT,
  sub_id TEXT,
  sub_status TEXT,
  sub_plan TEXT,
  sub_period_end BIGINT,
  sub_event_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS users_sub_id ON users(sub_id);

-- Public repository adoption; independent of copying a badge or registering an account.
CREATE TABLE IF NOT EXISTS readme_integrations (
  repo TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'integrated', 'not_integrated', 'previously_integrated', 'check_failed')),
  usernames TEXT NOT NULL DEFAULT '[]',
  checked_at BIGINT,
  last_integrated_at BIGINT
);
ALTER TABLE readme_integrations ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS readme_integrations_due ON readme_integrations(checked_at);
-- A cross-process lease prevents overlapping scans; a provider cooldown survives server restarts.
CREATE TABLE IF NOT EXISTS readme_scan_control (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  lease TEXT,
  lease_until BIGINT NOT NULL DEFAULT 0,
  retry_at BIGINT NOT NULL DEFAULT 0
);
ALTER TABLE readme_scan_control ENABLE ROW LEVEL SECURITY;
INSERT INTO readme_scan_control (id) VALUES (1) ON CONFLICT DO NOTHING;

-- One automatic adoption check per completed GitHub signup, resumed across minute ticks.
CREATE TABLE IF NOT EXISTS creator_readme_checks (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  due_at BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'integrated', 'not_integrated', 'check_failed')),
  phase TEXT NOT NULL DEFAULT 'selected' CHECK (phase IN ('selected', 'recent')),
  selected_repo TEXT,
  matched_repo TEXT,
  window_end_at BIGINT,
  repositories TEXT NOT NULL DEFAULT '[]',
  next_page INTEGER NOT NULL DEFAULT 1,
  checked_count INTEGER NOT NULL DEFAULT 0,
  attempted_at BIGINT,
  completed_at BIGINT,
  retry_at BIGINT NOT NULL DEFAULT 0
);
ALTER TABLE creator_readme_checks ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS creator_readme_checks_due ON creator_readme_checks(due_at, retry_at) WHERE completed_at IS NULL;

-- Successful README badge copies, aggregated by creator and badge style.
CREATE TABLE IF NOT EXISTS badge_copy_stats (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  style TEXT NOT NULL CHECK (style IN ('button', 'compact')),
  copy_count BIGINT NOT NULL DEFAULT 1 CHECK (copy_count > 0),
  first_copied_at BIGINT NOT NULL,
  last_copied_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, style)
);
ALTER TABLE badge_copy_stats ENABLE ROW LEVEL SECURITY;
-- The README supporter wall (src/lib/wall.ts) counts as a badge copy too.
ALTER TABLE badge_copy_stats DROP CONSTRAINT IF EXISTS badge_copy_stats_style_check;
ALTER TABLE badge_copy_stats ADD CONSTRAINT badge_copy_stats_style_check CHECK (style IN ('button', 'compact', 'wall'));

CREATE TABLE IF NOT EXISTS creator_email_deliveries (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'unknown')),
  attempted_at BIGINT NOT NULL,
  sent_at BIGINT,
  provider_id TEXT,
  PRIMARY KEY (user_id, template)
);
ALTER TABLE creator_email_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_email_deliveries ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 1;

-- New registrations are enrolled at their first GitHub login (source 'signup'). Accounts created
-- before the flow existed are added only by scripts/backfill-creator-reminders.ts (source
-- 'backfill'): one reminder at the creator's local morning and never a welcome.
CREATE TABLE IF NOT EXISTS creator_email_flows (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  registered_at BIGINT NOT NULL,
  reminder_due_at BIGINT NOT NULL,
  reminder_kind TEXT CHECK (reminder_kind IN ('payment', 'badge')),
  reminder_completed_at BIGINT
);
ALTER TABLE creator_email_flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_email_flows ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'signup'
  CHECK (source IN ('signup', 'backfill'));
CREATE INDEX IF NOT EXISTS creator_email_flows_due ON creator_email_flows(reminder_due_at)
  WHERE reminder_completed_at IS NULL;

CREATE TABLE IF NOT EXISTS donations (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id),
  stripe_session_id TEXT UNIQUE,
  stripe_mode TEXT NOT NULL,
  units INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  supporter_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at BIGINT NOT NULL,
  paid_at BIGINT
);
CREATE INDEX IF NOT EXISTS donations_creator_status ON donations(creator_id, status);
CREATE INDEX IF NOT EXISTS donations_status_created ON donations(status, created_at);
-- Confirmed support per creator and mode, by the time it was confirmed: public pages sum it and page through it.
CREATE INDEX IF NOT EXISTS donations_paid_window
  ON donations (creator_id, stripe_mode, (COALESCE(paid_at, created_at)), id) INCLUDE (units, paid_at, created_at)
  WHERE status = 'paid';
-- Postgres keeps no statistics for an expression in a partial index; without these it misjudges a window's size.
CREATE STATISTICS IF NOT EXISTS donations_paid_at_stats ON (COALESCE(paid_at, created_at)) FROM donations;

-- USDC on Base: creators add a wallet address, supporters pay on-chain.
-- method is 'stripe' or 'usdc'; tx_hash makes each transfer count once.
ALTER TABLE users ADD COLUMN IF NOT EXISTS usdc_address TEXT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS method TEXT NOT NULL DEFAULT 'stripe';
ALTER TABLE donations ADD COLUMN IF NOT EXISTS tx_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS donations_tx_hash ON donations(tx_hash);

-- PayPal: creators add their PayPal email; tx_hash holds PayPal's txn_id for method 'paypal'.
ALTER TABLE users ADD COLUMN IF NOT EXISTS paypal_email TEXT;
-- The address this checkout sent the supporter to: the creator can change theirs before PayPal confirms the payment.
-- NULL on supports from before this column, and on other methods.
ALTER TABLE donations ADD COLUMN IF NOT EXISTS paypal_receiver TEXT;

-- From when a page needed an approved application. Nothing reads access_status or writes new applications any more;
-- the rows stay until their account is deleted (src/lib/account-deletion.ts).
ALTER TABLE users ADD COLUMN IF NOT EXISTS access_status TEXT;
UPDATE users SET access_status = 'approved' WHERE username IS NOT NULL AND access_status IS NULL;

-- This ledger prevents future schema changes from granting the legacy benefit again.
CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at BIGINT NOT NULL
);
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ADD COLUMN IF NOT EXISTS lifetime_free_granted_at BIGINT;
-- A photo the creator uploaded (src/lib/avatars.ts). While it is set, GitHub sign-ins keep their avatar_url.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_uploaded_at BIGINT;
CREATE TABLE IF NOT EXISTS user_avatars (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at BIGINT NOT NULL
);
ALTER TABLE user_avatars ENABLE ROW LEVEL SECURITY;
WITH first_run AS (
  INSERT INTO schema_migrations (id, applied_at)
  VALUES ('lifetime-free-existing-creators-v1', (EXTRACT(EPOCH FROM CURRENT_TIMESTAMP) * 1000)::bigint)
  ON CONFLICT (id) DO NOTHING
  RETURNING applied_at
)
UPDATE users SET lifetime_free_granted_at = first_run.applied_at
FROM first_run
WHERE username IS NOT NULL AND lifetime_free_granted_at IS NULL;

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  project_name TEXT NOT NULL,
  project_url TEXT NOT NULL,
  description TEXT NOT NULL,
  token_use TEXT NOT NULL DEFAULT '',
  payout TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  repo_stars INTEGER,
  github_followers INTEGER,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  reviewed_at BIGINT
);
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

-- Referrals: approved creators share /r/<username>; applicants who come through it get priority.
ALTER TABLE applications ADD COLUMN IF NOT EXISTS referred_by TEXT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS applications_referred_by ON applications(referred_by);

-- Guest applications: anyone can apply with just a GitHub username, no sign-in. The application is
-- linked to the account (user_id) the first time that GitHub user signs in. The review status lives
-- on the application so guest applications can be approved before an account exists.
ALTER TABLE applications ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS github_login TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS status TEXT;
ALTER TABLE applications ALTER COLUMN status SET DEFAULT 'pending';
UPDATE applications a SET status = u.access_status FROM users u WHERE a.user_id = u.id AND a.status IS NULL;
UPDATE applications SET status = 'pending' WHERE status IS NULL;
UPDATE applications a SET github_login = lower(u.login) FROM users u
  WHERE a.user_id = u.id AND a.github_login IS NULL AND u.login IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM applications b WHERE b.github_login = lower(u.login));
CREATE UNIQUE INDEX IF NOT EXISTS applications_github_login ON applications(github_login);

-- When the "you're in" email went out (sent automatically on approval when email is configured).
ALTER TABLE applications ADD COLUMN IF NOT EXISTS welcome_sent_at BIGINT;

-- Landing page waitlist: just an email, for visitors not ready to fill in the full application.
CREATE TABLE IF NOT EXISTS waitlist (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  referred_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at BIGINT NOT NULL
);
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;

-- Guided setup (/onboarding/<step>) and the page details it collects. The description is users.bio.
-- goal_units is in millions of tokens; progress counts payments since goal_started_at.
-- socials is a JSON object of canonical links (see src/lib/socials.ts).
ALTER TABLE users ADD COLUMN IF NOT EXISTS project_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS project_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_use TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS thank_you TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS goal_units INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS goal_started_at BIGINT;
-- goal_period is 'one-time' (counts since goal_started_at) or 'monthly' (counts the current UTC month, computed on read).
ALTER TABLE users ADD COLUMN IF NOT EXISTS goal_period TEXT NOT NULL DEFAULT 'one-time';
ALTER TABLE users ADD COLUMN IF NOT EXISTS socials TEXT NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS setup_progress INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS setup_done_at BIGINT;
-- Where a new account came from, see src/lib/signup-source.ts. NULL for accounts made before this existed.
ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_source TEXT;
-- Pages claimed before the guided setup existed are not sent through it. Runs once (ledger), so
-- creators who are halfway through the setup when a later schema change ships keep their place.
WITH first_run AS (
  INSERT INTO schema_migrations (id, applied_at)
  VALUES ('guided-setup-existing-creators-v1', (EXTRACT(EPOCH FROM CURRENT_TIMESTAMP) * 1000)::bigint)
  ON CONFLICT (id) DO NOTHING
  RETURNING applied_at
)
UPDATE users SET setup_done_at = first_run.applied_at
FROM first_run
WHERE username IS NOT NULL AND setup_done_at IS NULL;
-- The guided setup went from eight steps (name, payments, price, project, description, tokens, goal, socials) to
-- three (name, project, payments); the others moved to Settings. setup_progress counts steps by position, so this
-- runs once (ledger) and puts creators who are partway through on the new scale: past the old project step (4 or
-- more) only payments is left, otherwise the project step is next. Nobody is marked done: payments always comes up.
WITH first_run AS (
  INSERT INTO schema_migrations (id, applied_at)
  VALUES ('guided-setup-three-steps-v1', (EXTRACT(EPOCH FROM CURRENT_TIMESTAMP) * 1000)::bigint)
  ON CONFLICT (id) DO NOTHING
  RETURNING applied_at
)
UPDATE users SET setup_progress = CASE WHEN setup_progress >= 4 THEN 2 ELSE 1 END
FROM first_run
WHERE setup_done_at IS NULL AND setup_progress > 0;

-- Creators reply to and like (heart) supporters' messages. Both show under the message on their page.
ALTER TABLE donations ADD COLUMN IF NOT EXISTS reply TEXT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS replied_at BIGINT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS liked_at BIGINT;

-- Creator consent: the Terms/Privacy and tax acknowledgement and the age confirmation, ticked when the page is
-- claimed and again whenever TERMS_VERSION (src/lib/legal/config.ts) changes. Unix ms, UTC. No IP address is kept.
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS age_confirmed_at BIGINT;

-- When each account deletion was requested and finished. Deliberately holds nothing that points back to the person.
CREATE TABLE IF NOT EXISTS account_deletions (
  id TEXT PRIMARY KEY,
  requested_at BIGINT NOT NULL,
  completed_at BIGINT,
  remove_by BIGINT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('self_service', 'email_request'))
);
ALTER TABLE account_deletions ENABLE ROW LEVEL SECURITY;

-- "Write with AI" drafts of the project description. One row per draft asked for; the rows cap
-- drafts per creator and per day, since the free AI tiers behind them are shared by everyone.
CREATE TABLE IF NOT EXISTS ai_drafts (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  repo TEXT NOT NULL,
  provider TEXT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_drafts_user_created ON ai_drafts(user_id, created_at);
CREATE INDEX IF NOT EXISTS ai_drafts_created ON ai_drafts(created_at);
ALTER TABLE ai_drafts ENABLE ROW LEVEL SECURITY;

-- Page analytics (dashboard Analytics tab), counted without cookies and without keeping IP addresses.
-- page_visits holds daily totals per source only. visitor_marks lets a visitor count once a day: each mark is a
-- one-way hash of that day's random salt, the page, the IP address and the browser. Marks and salts are deleted
-- once their UTC day is over, so nothing links visits across days or back to a person.
-- day is the UTC midnight of the visit, in Unix ms. source/detail: see src/lib/visit-source.ts.
CREATE TABLE IF NOT EXISTS page_visits (
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day BIGINT NOT NULL,
  source TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (creator_id, day, source, detail)
);
ALTER TABLE page_visits ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS visitor_marks (
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day BIGINT NOT NULL,
  mark TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (creator_id, day, mark)
);
CREATE INDEX IF NOT EXISTS visitor_marks_day ON visitor_marks(day);
ALTER TABLE visitor_marks ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS visit_salts (
  day BIGINT PRIMARY KEY,
  salt TEXT NOT NULL
);
ALTER TABLE visit_salts ENABLE ROW LEVEL SECURITY;
-- Where the supporter's visit came from, for support by source. NULL for payments made before this existed.
ALTER TABLE donations ADD COLUMN IF NOT EXISTS visit_source TEXT;

-- Support emails (src/lib/support-emails.ts): the creator hears about each confirmed payment by email, unless they
-- turned it off under Account. One row per payment, claimed atomically, so a payment is announced at most once.
-- Payments confirmed before the ledger row below was written are never announced.
ALTER TABLE users ADD COLUMN IF NOT EXISTS support_emails BOOLEAN NOT NULL DEFAULT true;
CREATE TABLE IF NOT EXISTS support_notifications (
  donation_id TEXT PRIMARY KEY REFERENCES donations(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'unknown', 'skipped')),
  attempt_count INTEGER NOT NULL DEFAULT 1,
  attempted_at BIGINT NOT NULL,
  sent_at BIGINT,
  provider_id TEXT
);
CREATE INDEX IF NOT EXISTS support_notifications_creator ON support_notifications(creator_id, attempted_at);
ALTER TABLE support_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS donations_paid_at ON donations(paid_at) WHERE status = 'paid';
INSERT INTO schema_migrations (id, applied_at)
VALUES ('support-notifications-v1', (EXTRACT(EPOCH FROM CURRENT_TIMESTAMP) * 1000)::bigint)
ON CONFLICT (id) DO NOTHING;

-- Discord notifications (src/lib/discord-notifications.ts): an optional message in the creator's own Discord channel,
-- through a webhook URL they paste under Account. The URL is a credential, so it is stored encrypted and never shown.
-- discord_connected_at: only support paid after it is announced. discord_failed_at: Discord said the webhook is gone.
-- Its own claim table, so this channel can never block or duplicate the email one. One row per payment.
-- failed with retry_at set is retried at that time; failed without it is final.
ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_webhook_enc TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_connected_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_failed_at BIGINT;
CREATE TABLE IF NOT EXISTS discord_notifications (
  donation_id TEXT PRIMARY KEY REFERENCES donations(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'unknown', 'skipped')),
  attempt_count INTEGER NOT NULL DEFAULT 1,
  attempted_at BIGINT NOT NULL,
  retry_at BIGINT,
  sent_at BIGINT
);
CREATE INDEX IF NOT EXISTS discord_notifications_creator ON discord_notifications(creator_id, attempted_at);
-- The minute worker only looks at creators who connected a webhook.
CREATE INDEX IF NOT EXISTS users_discord_hooked ON users(id) INCLUDE (discord_connected_at) WHERE discord_webhook_enc IS NOT NULL;
-- Checking a pasted webhook is a request to Discord from the operator's address: a few per creator per 10 minutes.
ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_checks_since BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_checks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE discord_notifications ENABLE ROW LEVEL SECURITY;

-- Operator alerts (src/lib/ops.ts): server errors and payment problems, grouped by what went wrong. The minute email
-- worker mails new groups to the operator. Details are redacted one-line messages; rows go after 30 days.
CREATE TABLE IF NOT EXISTS ops_events (
  key TEXT PRIMARY KEY,
  tag TEXT NOT NULL,
  detail TEXT NOT NULL,
  count BIGINT NOT NULL DEFAULT 1,
  first_at BIGINT NOT NULL,
  last_at BIGINT NOT NULL,
  notified_at BIGINT,
  notified_count BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ops_events_last ON ops_events(last_at);
ALTER TABLE ops_events ENABLE ROW LEVEL SECURITY;

-- Signed webhooks (src/lib/webhooks.ts, docs/webhooks.md). A creator has up to 3 HTTPS endpoints; slot (1-3) makes the
-- limit hold under concurrent adds. Secrets are encrypted (they must be recoverable to sign); the previous one stays
-- valid until prev_expires_at after a rotation.
CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot SMALLINT NOT NULL CHECK (slot BETWEEN 1 AND 3),
  url TEXT NOT NULL,
  secret_enc TEXT NOT NULL,
  prev_secret_enc TEXT,
  prev_expires_at BIGINT,
  enabled BOOLEAN NOT NULL DEFAULT true,
  fail_streak INTEGER NOT NULL DEFAULT 0,
  disabled_at BIGINT,
  created_at BIGINT NOT NULL,
  UNIQUE (creator_id, slot)
);
ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
-- The outbox: one row per (endpoint, event), written in the same statement that confirms or reverses a payment.
-- payload is the exact JSON text that is signed and sent, snapshotted at enqueue time.
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id TEXT PRIMARY KEY,
  endpoint_id TEXT NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'delivered', 'dead')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at BIGINT NOT NULL,
  attempted_at BIGINT,
  last_status INTEGER,
  created_at BIGINT NOT NULL,
  UNIQUE (endpoint_id, event_id)
);
CREATE INDEX IF NOT EXISTS webhook_deliveries_due ON webhook_deliveries(next_attempt_at) WHERE status = 'pending';
-- Serves the claim's "left in sending by a worker that died" branch, so an idle tick doesn't scan the table.
CREATE INDEX IF NOT EXISTS webhook_deliveries_sending ON webhook_deliveries(attempted_at) WHERE status = 'sending';
CREATE INDEX IF NOT EXISTS webhook_deliveries_created ON webhook_deliveries(created_at);
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;
-- "Send a test event" rate limit: one fixed window per creator.
CREATE TABLE IF NOT EXISTS webhook_test_limits (
  creator_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_start BIGINT NOT NULL,
  count INTEGER NOT NULL
);
ALTER TABLE webhook_test_limits ENABLE ROW LEVEL SECURITY;
-- USDC payment records (src/lib/usdc-payments.ts): one row per payment: created before the transfer ('pending', no hash yet) or when a hash is submitted, written before the chain is asked,
-- so an RPC outage leaves something to re-check. status: pending -> sent -> verifying -> confirmed | failed | expired.
-- A verifying row older than its lease is taken over (the process holding it died). The counted payment is still the
-- donations row; its unique tx_hash is what keeps a transfer from counting twice.
CREATE TABLE IF NOT EXISTS usdc_payments (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  address TEXT NOT NULL,
  network TEXT NOT NULL DEFAULT 'base',
  tx_hash TEXT,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'verifying', 'confirmed', 'failed', 'expired', 'pending')),
  amount_cents INTEGER,
  reason TEXT,
  supporter_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  visit_source TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  last_checked_at BIGINT,
  confirmed_at BIGINT,
  -- Hashes are public: a record is per creator, so submitting someone's hash on another page can't block the right one.
  UNIQUE (creator_id, tx_hash)
);
CREATE INDEX IF NOT EXISTS usdc_payments_open ON usdc_payments(status, last_checked_at);
ALTER TABLE usdc_payments ALTER COLUMN tx_hash DROP NOT NULL;
ALTER TABLE usdc_payments DROP CONSTRAINT IF EXISTS usdc_payments_status_check;
ALTER TABLE usdc_payments ADD CONSTRAINT usdc_payments_status_check
  CHECK (status IN ('sent', 'verifying', 'confirmed', 'failed', 'expired', 'pending'));
ALTER TABLE usdc_payments ENABLE ROW LEVEL SECURITY;
-- Stream alerts (src/lib/stream-alerts.ts): SHA-256 of the secret in the creator's browser source URL. NULL = off.
ALTER TABLE users ADD COLUMN IF NOT EXISTS alerts_token_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_alerts_token_hash ON users(alerts_token_hash);
-- Project directory (src/lib/directory.ts): a creator opts in (listed_at, Unix ms) and picks one category and one
-- language from fixed lists. The index serves the unfiltered listing, newest first.
ALTER TABLE users ADD COLUMN IF NOT EXISTS listed_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS project_category TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS project_language TEXT;
CREATE INDEX IF NOT EXISTS users_directory ON users(listed_at DESC, id) WHERE listed_at IS NOT NULL;
-- Directory search (src/lib/directory.ts, SEARCH_DOC): word-prefix full-text search over listed creators only.
CREATE INDEX IF NOT EXISTS users_directory_search ON users USING GIN (to_tsvector('simple',
  coalesce(project_name, '') || ' ' || coalesce(display_name, '') || ' ' || coalesce(username, '') || ' ' || coalesce(bio, '')))
  WHERE listed_at IS NOT NULL;
-- Leaderboard (src/lib/leaderboard.ts): a creator appears only after turning this on under Account. The short
-- windows are range scans on the donations_paid_at index above.
ALTER TABLE users ADD COLUMN IF NOT EXISTS leaderboard_opt_in BOOLEAN NOT NULL DEFAULT false;
-- Set on the Page tab: how many supporters there are and how many tokens they sent is left out of everything public.
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_support_numbers BOOLEAN NOT NULL DEFAULT false;
-- The three amounts the creator picked for their support card, in millions of tokens ("5,50,100"), or NULL for the
-- site's (SUPPORT_BUNDLES in src/lib/pricing.ts).
ALTER TABLE users ADD COLUMN IF NOT EXISTS support_amounts TEXT;
-- The creator's own look for their page (src/lib/look.ts): a JSON object of what they changed, or NULL for the site's.
-- look_off_at (Unix ms) is when an admin switched it off; what the creator picked stays. look_intro_at (Unix ms) is when
-- they were told that it is a premium feature.
ALTER TABLE users ADD COLUMN IF NOT EXISTS look TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS look_off_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS look_intro_at BIGINT;
-- Page address changes (src/lib/users.ts, changeUsername): for 10 days an old handle still leads to its creator, so
-- they have time to update shared links and README badges, then anyone can take it. One row per handle, for whoever
-- left it last. username_changed_at limits changes to one per 90 days.
CREATE TABLE IF NOT EXISTS username_redirects (
  old_username TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS username_redirects_user ON username_redirects(user_id);
ALTER TABLE username_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_changed_at BIGINT;
-- Handles of deleted accounts (src/lib/account-deletion.ts), kept from new owners for 30 days so that links and README
-- badges still out there don't lead to someone else's payment page. Only a SHA-256 of the handle, deleted after that.
CREATE TABLE IF NOT EXISTS released_usernames (
  username_hash TEXT PRIMARY KEY,
  released_at BIGINT NOT NULL
);
ALTER TABLE released_usernames ENABLE ROW LEVEL SECURITY;

-- Reports about a creator's page, sent from the page and read only by the site's admins. status is open, resolved (the
-- admins did something about it) or dismissed. No address or account of the reporter is stored; reporter_email is
-- what they chose to type. A report goes with the reported account.
CREATE TABLE IF NOT EXISTS profile_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  reporter_email TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at BIGINT NOT NULL,
  closed_at BIGINT,
  closed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS profile_reports_status ON profile_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS profile_reports_user ON profile_reports(user_id);
ALTER TABLE profile_reports ENABLE ROW LEVEL SECURITY;

-- Discord role verification (src/lib/discord-roles.ts): the token of each private reply to the role message, kept so
-- the reply can be deleted 10 seconds after its link is opened. The token is encrypted. Discord expires interaction
-- tokens after 15 minutes, and rows older than that are deleted.
CREATE TABLE IF NOT EXISTS discord_replies (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL,
  token TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS discord_replies_created ON discord_replies(created_at);
ALTER TABLE discord_replies ENABLE ROW LEVEL SECURITY;

-- "Report message" and "Report user" in the Discord server (src/lib/discord-reports.ts): what was reported, kept while
-- the reporter fills in the form and to limit reports per member. The target is encrypted. The next
-- report or the daily cron deletes rows older than an hour.
CREATE TABLE IF NOT EXISTS discord_reports (
  id TEXT PRIMARY KEY,
  reporter TEXT NOT NULL,
  target TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  sent_at BIGINT
);
CREATE INDEX IF NOT EXISTS discord_reports_created ON discord_reports(created_at);
ALTER TABLE discord_reports ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS blog_posts (
  slug TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
  description TEXT NOT NULL CHECK (length(btrim(description)) > 0),
  answer TEXT NOT NULL DEFAULT '',
  published_on DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
  updated_on DATE CHECK (updated_on >= published_on),
  category TEXT NOT NULL CHECK (category IN ('coding-agents', 'api-costs', 'prompting', 'token-basics', 'open-source')),
  keywords TEXT NOT NULL DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT false,
  draft BOOLEAN NOT NULL DEFAULT true,
  body TEXT NOT NULL CHECK (length(btrim(body)) > 0)
);
CREATE INDEX IF NOT EXISTS blog_posts_published ON blog_posts(published_on DESC, featured DESC, title) WHERE NOT draft;
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;

-- PayPal partial refunds. amount_cents and units are what still counts; the refunded_* columns are what was taken off
-- them, so what was paid is always amount_cents + refunded_cents. One row per refund notification: its txn_id makes a
-- redelivery count once, and a refund that arrives before its payment waits here (applied_at IS NULL).
ALTER TABLE donations ADD COLUMN IF NOT EXISTS refunded_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS refunded_units INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS paypal_refunds (
  refund_txn_id TEXT PRIMARY KEY,
  parent_txn_id TEXT NOT NULL,
  cents INTEGER NOT NULL,
  created_at BIGINT NOT NULL,
  applied_at BIGINT
);
CREATE INDEX IF NOT EXISTS paypal_refunds_parent ON paypal_refunds(parent_txn_id);
ALTER TABLE paypal_refunds ENABLE ROW LEVEL SECURITY;

-- Re-checking expired Stripe checkouts: when one was last asked about, and when Stripe itself said it expired.
ALTER TABLE donations ADD COLUMN IF NOT EXISTS stripe_checked_at BIGINT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS stripe_closed_at BIGINT;

-- Refunds made in Stripe (src/lib/reconcile.ts). stripe_payment_intent is what a payment's refunds are looked up by;
-- stripe_refunds_denied_at is when Stripe last said the creator's key may not read them, NULL when that isn't known.
ALTER TABLE donations ADD COLUMN IF NOT EXISTS stripe_payment_intent TEXT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS stripe_refund_checked_at BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_refunds_denied_at BIGINT;

-- Checkouts started per client address and clock hour (src/lib/checkout-limit.ts). key is a keyed hash of the hour and
-- the address, never the address itself. The daily cron deletes the rows of past hours.
CREATE TABLE IF NOT EXISTS checkout_limits (
  key TEXT PRIMARY KEY,
  hour BIGINT NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS checkout_limits_hour ON checkout_limits(hour);
ALTER TABLE checkout_limits ENABLE ROW LEVEL SECURITY;

-- Moderation from the admin area. hidden_at (Unix ms) takes a creator's page offline without touching their account;
-- NULL = online. admin_actions records who did what to which account, and goes with that account when it is deleted.
ALTER TABLE users ADD COLUMN IF NOT EXISTS hidden_at BIGINT;
CREATE TABLE IF NOT EXISTS admin_actions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_actions_user ON admin_actions(user_id, created_at DESC);
ALTER TABLE admin_actions ENABLE ROW LEVEL SECURITY;

-- Sessions someone logged out of. The session itself is only a signed cookie, so this is what makes a copy of it stop
-- working too. session_hash is a SHA-256; no account is stored. Rows can go once expires_at (Unix ms) has passed.
CREATE TABLE IF NOT EXISTS ended_sessions (
  session_hash TEXT PRIMARY KEY,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS ended_sessions_expires ON ended_sessions(expires_at);
ALTER TABLE ended_sessions ENABLE ROW LEVEL SECURITY;

-- A creator's project that isn't in their own GitHub account (src/lib/repo-notices.ts). Both sides are told: the creator
-- who added it and, if they have an account here, its owner. repo is the lowercase owner/name from the project link; the
-- full name and the owner come from GitHub. owner_github_id is what a login's auth_id holds, so an owner who signs up
-- later is told then. owner_kind is NULL until GitHub answered; 'self' is the creator's own repository after all (a
-- renamed account, or an organization they are a public member of). A row goes with the creator who added the project.
CREATE TABLE IF NOT EXISTS repo_notices (
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  repo TEXT NOT NULL,
  full_name TEXT,
  owner_login TEXT,
  owner_github_id TEXT,
  owner_kind TEXT CHECK (owner_kind IN ('self', 'person', 'organization')),
  added_at BIGINT NOT NULL,
  removed_at BIGINT,
  checked_at BIGINT,
  creator_dismissed_at BIGINT,
  owner_dismissed_at BIGINT,
  PRIMARY KEY (creator_id, repo)
);
CREATE INDEX IF NOT EXISTS repo_notices_owner ON repo_notices(owner_github_id) WHERE removed_at IS NULL;
CREATE INDEX IF NOT EXISTS repo_notices_unchecked ON repo_notices(added_at) WHERE owner_kind IS NULL AND removed_at IS NULL;
ALTER TABLE repo_notices ENABLE ROW LEVEL SECURITY;

-- Articles creators write (src/lib/articles.ts). Only 'published' ones are public, and only an admin can publish.
-- 'returned' is one an admin sent back or took down, with a note for its author. slug is the public address: set when
-- it is first published and kept from then on. Articles go with their author's account.
CREATE TABLE IF NOT EXISTS creator_articles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published', 'returned')),
  note TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  submitted_at BIGINT,
  published_at BIGINT,
  reviewed_at BIGINT,
  CHECK (status <> 'published' OR (slug IS NOT NULL AND published_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS creator_articles_user ON creator_articles(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS creator_articles_status ON creator_articles(status, published_at DESC);
ALTER TABLE creator_articles ENABLE ROW LEVEL SECURITY;

-- Posts in the team's Discord forum about articles waiting for review (src/lib/article-notices.ts). One row per
-- post, claimed before it is sent. up_to is the article's submitted_at (Unix ms).
CREATE TABLE IF NOT EXISTS article_review_posts (
  up_to BIGINT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'unknown')),
  attempt_count INTEGER NOT NULL DEFAULT 1,
  attempted_at BIGINT NOT NULL,
  retry_at BIGINT
);
ALTER TABLE article_review_posts ENABLE ROW LEVEL SECURITY;
`;

export type Row = Record<string, unknown>;
export type Arg = string | number | null;
export type Result = { rows: Row[]; rowsAffected: number };

function connectionUrl(): string {
  const raw = process.env.POSTGRES_URL;
  if (!raw) {
    throw new Error("POSTGRES_URL is not set. Point it at a local database you can throw away (see docs/development.md).");
  }
  // Supabase adds a `supa` hint for its own clients; Postgres would reject it as a startup parameter.
  const url = new URL(raw);
  url.searchParams.delete("supa");
  return url.toString();
}

/** This machine, or a container next to it: `localhost`, `127.x`, `::1`, `host.docker.internal` or a bare service name such as `db`. */
export function isLocalDatabaseHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    host === "localhost" ||
    host === "::1" ||
    host === "host.docker.internal" ||
    /^127(\.\d{1,3}){3}$/.test(host) ||
    /^[a-z\d_-]+$/.test(host)
  );
}

/**
 * Whether this process may apply the schema to the database at `url`. Deployments on Vercel and the runtime of a
 * production server (`next start`) may. A developer machine (`next dev`, `next build`, scripts, tests) may only change
 * a local database, unless ALLOW_REMOTE_SCHEMA=1 says otherwise. Without this, checking out a branch and running it
 * with a production URL in `.env.local` would migrate production with that branch's SQL.
 */
export function mayApplySchema(url: string, env: Record<string, string | undefined> = process.env): boolean {
  if (env.ALLOW_REMOTE_SCHEMA === "1" || env.VERCEL === "1") return true;
  const productionServer = env.NODE_ENV === "production" && env.NEXT_PHASE !== "phase-production-build";
  return productionServer || isLocalDatabaseHost(new URL(url).hostname);
}

const globalForDb = globalThis as unknown as { __bmtDb?: Promise<postgres.Sql> };

// Every cold instance checks the stored schema version and only runs the DDL when it changed.
// The version lives in the users table's comment, which can be read without erroring on a fresh
// database. The DDL runs as one implicit transaction behind an advisory lock: without it,
// instances that start at the same moment deadlock on each other's ALTER TABLE locks.
const SCHEMA_VERSION = `schema ${createHash("sha256").update(SCHEMA).digest("hex").slice(0, 16)}`;
const MIGRATE = `
SELECT pg_advisory_xact_lock(727274);
${SCHEMA}
COMMENT ON TABLE users IS '${SCHEMA_VERSION}';
`;

async function applySchema(sql: postgres.Sql, url: string) {
  const [row] = await slowOperation("schema version", () => sql.unsafe<{ v: string | null }[]>(
    "SELECT obj_description(to_regclass('public.users'), 'pg_class') AS v",
  ));
  if (row?.v === SCHEMA_VERSION) return;
  if (!mayApplySchema(url)) {
    await sql.end({ timeout: 1 });
    throw new Error(
      `Refusing to apply the schema to ${new URL(url).hostname}: it isn't a local database. ` +
        "Use the local Postgres from compose.yaml, or set ALLOW_REMOTE_SCHEMA=1 if you really mean to migrate it.",
    );
  }
  await slowOperation("schema migration", () => sql.unsafe(MIGRATE).simple());
}

/** Returns a Postgres client with the schema applied (once per process). */
function getSql(): Promise<postgres.Sql> {
  if (!globalForDb.__bmtDb) {
    const ready = (async () => {
      const url = connectionUrl();
      // Supabase's pooler runs in transaction mode, which doesn't support prepared statements.
      // It can also leave a connection waiting forever when a statement is sent before the previous one is answered
      // (supabase/supavisor#1239). 0 turns that off, so extra statements wait here for a free connection. In this
      // version of the driver 1 still sends two at a time.
      // A local PGlite socket shares a single session across clients.
      const single = process.env.NODE_ENV === "development" && process.env.DEV_DB_SINGLE_CONNECTION === "true" && isLocalDatabaseHost(new URL(url).hostname);
      // Kept in a variable because the driver's types leave max_pipeline out.
      const options = { prepare: false, max_pipeline: 0, max: single ? 1 : 5, idle_timeout: 20, connect_timeout: 10 };
      const sql = postgres(url, options);
      await applySchema(sql, url);
      return sql;
    })();
    globalForDb.__bmtDb = ready;
    ready.catch(() => {
      if (globalForDb.__bmtDb === ready) globalForDb.__bmtDb = undefined;
    });
  }
  return globalForDb.__bmtDb;
}

/** Runs one statement. Write placeholders as `?`; they become `$1, $2, ...`. */
export async function query(text: string, args: Arg[] = []): Promise<Result> {
  const sql = await slowOperation("client initialization", getSql);
  let n = 0;
  const res = await slowOperation("query", () => sql.unsafe(
    text.replace(/\?/g, () => `$${++n}`),
    args as postgres.ParameterOrJSON<never>[],
  ));
  return { rows: res as unknown as Row[], rowsAffected: res.count };
}

/** Postgres unique-constraint violation. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "23505";
}

export function str(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

export function num(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}
