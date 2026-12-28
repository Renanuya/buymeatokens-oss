// Shared shells for account emails. Tables and inline styles only: no web fonts, scripts or
// tracking, and no images but the logo. Light by default; Apple Mail, iOS Mail and other clients that honour prefers-color-scheme
// also get a matching dark theme. Colours use background-color and bgcolor, never the background shorthand,
// which some mail tools drop.

import { DISCORD_URL, SOURCE_URL, appUrl } from "./config";
import { PALETTE } from "./palette";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The admin preview swaps this exact query for `all` / `not all` to show either theme. */
export const DARK_MEDIA = "@media (prefers-color-scheme:dark)";

// System fonts that sit close to the site's Inter / Inter Tight. Installed copies of Inter win.
const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISPLAY = `'Inter Tight',${SANS}`;
const MONO = "'JetBrains Mono',SFMono-Regular,Menlo,Consolas,'Courier New',monospace";

// Every colour comes from the site's theme.
const { ink: INK, muted: MUTED, line: LINE, paper: PAPER, surface: WHITE, "accent-text": ACCENT, action: ACTION, "on-action": ON_ACTION } = PALETTE.light;
const DARK = PALETTE.dark;

const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

// No global border-collapse: collapsed cells ignore border-radius, which squared off every outlined
// shape. cellspacing="0" already removes the gaps.
const STYLES = `
table{mso-table-lspace:0pt;mso-table-rspace:0pt}
body,td,a,p{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media only screen and (max-width:520px){
.outer{padding:20px 12px 32px!important}
.card{padding:30px 22px 26px!important}
.h1{font-size:27px!important;line-height:32px!important;letter-spacing:-.6px!important}
.cta-table{width:100%!important}
.cta-a{display:block!important;text-align:center!important}
}
${DARK_MEDIA}{
.bg-page{background-color:${DARK.paper}!important}
.bg-card{background-color:${DARK.surface}!important;border-color:${DARK.line}!important}
.bg-panel{background-color:${DARK.surface}!important;border-color:${DARK.line}!important}
.bg-card .bg-panel{background-color:${DARK.tile}!important}
.b-line{border-color:${DARK.line}!important}
.t-ink{color:${DARK.ink}!important}
.t-muted{color:${DARK.muted}!important}
.t-accent{color:${DARK["accent-text"]}!important}
.cta-td{background-color:${DARK.action}!important}
.cta-a{color:${DARK["on-action"]}!important;border-color:${DARK.action}!important}
}`;

/** Vertical spacing that Outlook respects (it ignores margins on tables). */
function block(html: string, top: number, bottom: number) {
  return `<table ${TABLE} width="100%"><tr><td style="padding:${top}px 0 ${bottom}px">${html}</td></tr></table>`;
}

/**
 * The logo: the site's own logo file, so a new logo also shows in emails that were already sent. It is the only image
 * in an email. Its alt text is empty because the name stands beside it, also when an email app blocks images.
 */
const logo = (size: 24 | 30) => `<table ${TABLE}><tr>
<td width="${size}" valign="middle" style="width:${size}px;font-size:0;line-height:0"><img src="${esc(appUrl())}/images/logo.png" width="${size}" height="${size}" alt="" style="display:block;width:${size}px;height:${size}px;border:0"></td>
<td class="t-ink" style="padding-left:9px;font-family:${DISPLAY};font-size:${size === 30 ? 18 : 16}px;line-height:${size}px;font-weight:700;letter-spacing:-.5px;color:${INK}">buymeatokens</td>
</tr></table>`;

/** A panel of rows split by hairlines, for site alerts. Rows are trusted HTML. */
export function listPanel(rows: string[]) {
  const body = rows.map((row, i) => `<tr><td class="b-line" style="padding:14px 0;${i ? "border-top:1px solid ${LINE};" : ""}">${row}</td></tr>`).join("");
  return block(`<table ${TABLE} width="100%" class="bg-panel" bgcolor="${PAPER}" style="background-color:${PAPER};border-radius:14px">
<tr><td style="padding:4px 20px"><table ${TABLE} width="100%">${body}</table></td></tr></table>`, 20, 30);
}

/** A small mono detail line for operator emails. */
export function monoLine(title: string, detail: string) {
  return `<p class="t-ink" style="margin:0;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:${INK}">${esc(title)}</p>
${detail ? `<p class="t-muted" style="margin:4px 0 0;font-family:${MONO};font-size:12px;line-height:18px;color:${MUTED};word-break:break-word">${esc(detail)}</p>` : ""}`;
}

export type EmailLayout = {
  title: string;
  /** Inbox preview text shown after the subject. */
  preheader: string;
  eyebrow: string;
  heading: string;
  greeting: string;
  paragraphs: string[];
  /** Trusted HTML from listPanel. */
  visual?: string;
  button: { label: string; url: string };
  /** Why the recipient got this email. */
  footer: string;
};

/** Keeps the last two words together so a heading never ends on a lone word. */
const noOrphan = (text: string) => esc(text).replace(/ (\S+)$/, "&nbsp;$1");

export function renderEmail(e: EmailLayout): string {
  const paragraph = (text: string, last: boolean) =>
    `<p class="t-ink" style="margin:0 0 ${last ? 0 : 14}px;font-family:${SANS};font-size:16px;line-height:26px;color:${INK}">${esc(text)}</p>`;
  return `<!doctype html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(e.title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style>table,td,p,a,h1,span{font-family:'Segoe UI',Arial,sans-serif!important}</style><![endif]-->
<style>${STYLES}</style></head>
<body class="bg-page" style="margin:0;padding:0;width:100%;background-color:${PAPER}">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${PAPER}">${esc(e.preheader)}${"&#847;&zwnj;&nbsp;".repeat(40)}</div>
<table ${TABLE} width="100%" class="bg-page" bgcolor="${PAPER}" style="background-color:${PAPER}"><tr><td class="outer" align="center" style="padding:40px 16px 48px">
<!--[if mso]><table ${TABLE} width="560"><tr><td><![endif]-->
<table ${TABLE} width="100%" style="max-width:560px;table-layout:fixed">
<tr><td style="padding:0 2px 22px">
${logo(30)}
</td></tr>
<tr><td class="card bg-card" bgcolor="${WHITE}" style="padding:40px 40px 34px;border:1px solid ${LINE};border-radius:20px;background-color:${WHITE};word-wrap:break-word">
<p class="t-accent" style="margin:0 0 14px;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:${ACCENT}">${esc(e.eyebrow)}</p>
<h1 class="h1 t-ink" style="margin:0 0 22px;font-family:${DISPLAY};font-size:32px;line-height:37px;font-weight:700;letter-spacing:-.9px;color:${INK}">${noOrphan(e.heading)}</h1>
<p class="t-ink" style="margin:0 0 10px;font-family:${SANS};font-size:16px;line-height:26px;color:${INK}">${esc(e.greeting)}</p>
${e.paragraphs.map((p, i) => paragraph(p, i === e.paragraphs.length - 1)).join("\n")}
${e.visual ?? block("", 0, 26)}
<table ${TABLE} class="cta-table"><tr><td class="cta-td" align="center" bgcolor="${ACTION}" style="border-radius:999px;background-color:${ACTION};mso-padding-alt:15px 28px">
<a class="cta-a" href="${esc(e.button.url)}" target="_blank" style="display:inline-block;padding:15px 28px;border:1px solid ${ACTION};border-radius:999px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${ON_ACTION};text-decoration:none;mso-padding-alt:0;mso-border-alt:none">${esc(e.button.label)}&nbsp;&nbsp;&rarr;</a>
</td></tr></table>
</td></tr>
<tr><td class="t-muted" style="padding:22px 4px 0;font-family:${SANS};font-size:12px;line-height:19px;color:${MUTED}">
${esc(e.footer)}<br>buymeatokens &middot; Coffee is nice. AI tokens ship&nbsp;code.
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
}

export type MailLink = { label: string; url: string };

/** A link inside a sentence, the email version of the site's inline TextLink. */
const inlineLink = ({ label, url }: MailLink) =>
  `<a class="t-ink" href="${esc(url)}" target="_blank" style="color:${INK};font-weight:600;text-decoration:underline">${esc(label)}</a>`;

/** One paragraph of an email to a creator: text, or text with links between it. Escapes everything. */
export const mailText = (text: string | (string | MailLink)[]) =>
  `<p class="t-ink" style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:26px;color:${INK}">${[text].flat().map((part) => (typeof part === "string" ? esc(part) : inlineLink(part))).join("")}</p>`;

/** The one button of an email to a creator. */
export const mailButton = (label: string, url: string, wide = false) =>
  block(`<table ${TABLE}${wide ? ' width="100%"' : ""}><tr><td class="cta-td" align="center" bgcolor="${ACTION}" style="border-radius:999px;background-color:${ACTION}"><a class="cta-a" href="${esc(url)}" target="_blank" style="display:block;padding:13px 26px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${ON_ACTION};text-align:center;text-decoration:none">${esc(label)}</a></td></tr></table>`, 6, wide ? 0 : 24);

export const mailSignature = `<p class="t-ink" style="margin:24px 0 0;font-family:${SANS};font-size:16px;line-height:24px;font-weight:600;color:${INK}">Renan</p>
<p class="t-muted" style="margin:0;font-family:${SANS};font-size:14px;line-height:21px;color:${MUTED}">Founder, buymeatokens</p>`;

/** The top of a support email: the amount, who it is from and, for a single payment, their message. Escapes everything. */
export function amountReceived(s: { amount: string; from: string; message?: string }) {
  const line = (text: string, bottom: number) =>
    `<p class="t-muted" style="margin:0 0 ${bottom}px;font-family:${SANS};font-size:15px;line-height:22px;color:${MUTED};word-break:break-word">${esc(text)}</p>`;
  return `${line("You received", 4)}
<p class="t-ink" style="margin:0 0 4px;font-family:${DISPLAY};font-size:40px;line-height:46px;font-weight:700;letter-spacing:-1.2px;color:${INK}">${esc(s.amount)}</p>
${line(`from ${s.from}`, 20)}
${s.message ? `<table ${TABLE} width="100%" style="table-layout:fixed"><tr><td class="bg-panel" bgcolor="${PAPER}" style="padding:14px 16px;border-radius:12px;background-color:${PAPER}"><p class="t-ink" style="margin:0;font-family:${SANS};font-size:16px;line-height:25px;color:${INK};word-break:break-word">&ldquo;${esc(s.message)}&rdquo;</p></td></tr></table>` : ""}`;
}

/** Rows split by hairlines: a label with an optional line under it, and a value on the right. Escapes everything. */
export function detailRows(rows: { label: string; value: string; note?: string; strong?: boolean }[]) {
  const row = (r: (typeof rows)[number], i: number) => {
    const cell = `padding:12px 0;${i ? `border-top:1px solid ${LINE};` : ""}font-family:${SANS};font-size:15px;line-height:22px`;
    return `<tr><td class="b-line" valign="top" style="${cell}"><p class="${r.strong ? "t-ink" : "t-muted"}" style="margin:0;${r.strong ? "font-weight:600;" : ""}color:${r.strong ? INK : MUTED};word-break:break-word">${esc(r.label)}</p>${r.note ? `
<p class="t-muted" style="margin:2px 0 0;font-size:14px;line-height:21px;color:${MUTED};word-break:break-word">${esc(r.note)}</p>` : ""}</td>
<td class="b-line t-ink" width="120" align="right" valign="top" style="width:120px;${cell};font-weight:600;color:${INK}">${esc(r.value)}</td></tr>`;
  };
  return block(`<table ${TABLE} width="100%" style="table-layout:fixed">${rows.map(row).join("")}</table>`, 12, 12);
}

/** The footer's links, the same places the site's own footer links to. */
const footerLinks = () => [["Website", appUrl()], ["GitHub", SOURCE_URL], ["Discord", DISCORD_URL],
  ["Terms", `${appUrl()}/terms`], ["Privacy", `${appUrl()}/privacy`]];

/**
 * Every email to a creator: the content on a plain page, and one footer with the logo, the site's links and why the
 * creator got it. No header bar and no card; both were tried and rejected.
 */
export function renderMail(mail: {
  title: string;
  /** Inbox preview text. Leave it out when the first lines of the email already say it. */
  preheader?: string;
  /** Trusted HTML from the mail parts above. */
  body: string;
  /** Why the creator got this email. */
  reason: string;
  /** Where to turn this email off, when it can be. */
  turnOffUrl?: string;
}): string {
  const small = (html: string, top: number) =>
    `<p class="t-muted" style="margin:${top}px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED}">${html}</p>`;
  const links = footerLinks().map(([label, url]) =>
    `<a class="t-ink" href="${esc(url)}" target="_blank" style="color:${INK};font-weight:600;text-decoration:none">${label}</a>`);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(mail.title)}</title>
<style>${STYLES}</style></head>
<body class="bg-page" style="margin:0;padding:0;background-color:${WHITE}">
${mail.preheader ? `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${WHITE}">${esc(mail.preheader)}${"&#847;&zwnj;&nbsp;".repeat(40)}</div>` : ""}
<table ${TABLE} width="100%"><tr><td align="center">
<!--[if mso]><table ${TABLE} width="600"><tr><td><![endif]-->
<table ${TABLE} width="100%" style="max-width:600px;table-layout:fixed;text-align:left">
<tr><td style="padding:28px 24px 36px;word-wrap:break-word">
${mail.body}
</td></tr>
<tr><td class="bg-panel" bgcolor="${PAPER}" style="padding:24px;border-top:1px solid ${LINE};background-color:${PAPER}">
${logo(24)}
<p class="t-muted" style="margin:14px 0 0;font-family:${SANS};font-size:14px;line-height:24px;color:${MUTED}">${links.join(" &nbsp;&middot;&nbsp; ")}</p>
${small(`${esc(mail.reason)}${mail.turnOffUrl ? ` <a class="t-muted" href="${esc(mail.turnOffUrl)}" target="_blank" style="color:${MUTED};text-decoration:underline">Turn these emails off</a>` : ""}`, 12)}
${small(`&copy; ${new Date().getFullYear()} buymeatokens. Made for builders.`, 10)}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
}
