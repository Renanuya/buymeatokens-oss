// Loaded into the site's server before Next.js starts (`node --import`). It sends what the site asks of Stripe to the
// stand-in in e2e/stripe.ts and refuses every other call that would leave this machine. It lives here and not behind a
// setting in src/lib/stripe.ts, because a setting that moves Stripe's address could send creators' keys elsewhere.
const real = globalThis.fetch;
const LOCAL = new Set(["127.0.0.1", "localhost", "[::1]"]);

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin === "https://api.stripe.com") return real(process.env.E2E_STRIPE_URL + url.pathname + url.search, init);
  if (LOCAL.has(url.hostname)) return real(input, init);
  throw new Error(`The end-to-end test makes no calls to ${url.host}`);
};
