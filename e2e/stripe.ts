import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

/** The one key the stand-in knows. Put together here so that it doesn't look like a leaked key. */
export const KEY = ["rk", "test", "e2eOnlyInThisTest"].join("_");

type Session = { id: string; params: URLSearchParams; status: "open" | "complete" | "expired"; paid: boolean };

const text = async (req: IncomingMessage) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body;
};

/**
 * Stands in for the few parts of Stripe the site uses: Checkout Sessions, the page where people pay, and an empty list
 * of refunds. It knows only what we believe Stripe does, so it can't notice Stripe itself changing. It is strict about
 * what it is sent: whatever Stripe would turn down for a missing or wrong field gets a 400 here too.
 * It also answers for PayPal's check of a payment message, which the site lets us point elsewhere.
 */
export async function startProviders() {
  const sessions = new Map<string, Session>();
  /** Messages "PayPal" says it sent. */
  const paypalMessages = new Set<string>();
  let origin = "";

  const total = ({ params }: Session) => Number(params.get("line_items[0][price_data][unit_amount]")) * Number(params.get("line_items[0][quantity]"));
  const asJson = (session: Session) => ({
    id: session.id,
    object: "checkout.session",
    url: session.status === "open" ? `${origin}/pay/${session.id}` : null,
    status: session.status,
    payment_status: session.paid ? "paid" : "unpaid",
    amount_total: total(session),
    currency: session.params.get("line_items[0][price_data][currency]"),
    metadata: { platform: session.params.get("metadata[platform]"), donation_id: session.params.get("metadata[donation_id]") },
    payment_intent: session.paid ? session.id.replace("cs_", "pi_") : null,
  });
  const wrong = (params: URLSearchParams) => {
    if (params.get("mode") !== "payment") return "mode";
    if (!/^https?:\/\//.test(params.get("success_url") ?? "")) return "success_url";
    if (!/^[1-9]\d*$/.test(params.get("line_items[0][quantity]") ?? "")) return "line_items[0][quantity]";
    if (!/^[1-9]\d*$/.test(params.get("line_items[0][price_data][unit_amount]") ?? "")) return "line_items[0][price_data][unit_amount]";
    if (params.get("line_items[0][price_data][currency]") !== "usd") return "line_items[0][price_data][currency]";
    if (!params.get("line_items[0][price_data][product_data][name]")) return "line_items[0][price_data][product_data][name]";
    return null;
  };

  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url!, "http://local");
    const body = await text(req);
    const json = (status: number, data: object) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));

    if (pathname === "/paypal-check") {
      const [, message] = body.split(/^cmd=_notify-validate&/);
      return res.end(paypalMessages.has(message) ? "VERIFIED" : "INVALID");
    }

    // The page where the supporter pays. Paying sends them back to the site, as Stripe does.
    const [, page, id] = pathname.match(/^\/(pay|paid)\/(\w+)$/) ?? [];
    if (page) {
      const session = sessions.get(id);
      if (!session || session.status !== "open") return res.writeHead(404).end();
      if (page === "pay") {
        res.setHeader("Content-Type", "text/html");
        return res.end(`<h1>Checkout $${(total(session) / 100).toFixed(2)}</h1><form method="post" action="/paid/${id}"><button>Pay</button></form>`);
      }
      session.status = "complete";
      session.paid = true;
      return res.writeHead(303, { Location: session.params.get("success_url")!.replace("{CHECKOUT_SESSION_ID}", id) }).end();
    }

    if (req.headers.authorization !== `Bearer ${KEY}`) return json(401, { error: { message: "Invalid API Key provided" } });
    if (req.method === "POST" && pathname === "/v1/checkout/sessions") {
      const params = new URLSearchParams(body);
      const field = wrong(params);
      if (field) return json(400, { error: { message: `Invalid ${field}`, code: "parameter_invalid" } });
      const session: Session = { id: `cs_test_${sessions.size + 1}`, params, status: "open", paid: false };
      sessions.set(session.id, session);
      return json(200, asJson(session));
    }
    if (req.method === "GET" && pathname === "/v1/refunds") return json(200, { object: "list", data: [] });
    const [, found, expire] = pathname.match(/^\/v1\/checkout\/sessions\/(\w+)(\/expire)?$/) ?? [];
    const session = sessions.get(found);
    if (!session || req.method !== (expire ? "POST" : "GET")) return json(404, { error: { message: "No such session", code: "resource_missing" } });
    if (expire) session.status = "expired";
    return json(200, asJson(session));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    origin,
    paypalMessages,
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}
