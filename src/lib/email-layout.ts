// Shared shell for account emails. Tables and inline styles only: no images, web fonts, scripts or
// tracking, and exactly one link (the call to action). Light by default; Apple Mail, iOS Mail and
// other clients that honour prefers-color-scheme also get a matching dark theme.

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The admin preview swaps this exact query for `all` / `not all` to show either theme. */
export const DARK_MEDIA = "@media (prefers-color-scheme:dark)";

// System fonts that sit close to the site's Inter / Inter Tight. Installed copies of Inter win.
const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISPLAY = `'Inter Tight',${SANS}`;
const MONO = "'JetBrains Mono',SFMono-Regular,Menlo,Consolas,'Courier New',monospace";

const INK = "#1c1c1e";
const BODY = "#404046";
const MUTED = "#6b6b70";
const LINE = "#e3e2dc";
const PAPER = "#f6f6f1";
const LILAC = "#cdd2fb";
/** Iris for small text: the site's own accent text colour, readable on white. */
const IRIS_TEXT = "#4150cf";
const WHITE = "#ffffff";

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
.bg-page{background-color:#1a1b1e!important}
.bg-card{background-color:#242427!important;border-color:#36363c!important}
.bg-panel{background-color:#1d1e21!important;border-color:#36363c!important}
.b-line{border-color:#36363c!important}
.t-ink{color:#f4f4ef!important}
.t-body{color:#cacacf!important}
.t-muted{color:#9d9da3!important}
.t-accent{color:#aeb8fa!important}
.mark{background-color:#cdd2fb!important;color:#1c1c1e!important}
.cta-td{background-color:#cdd2fb!important}
.cta-a{color:#1c1c1e!important;border-color:#cdd2fb!important}
.dot-now{background-color:#aeb8fa!important;color:#1c1c1e!important}
}`;

/** Vertical spacing that Outlook respects (it ignores margins on tables). */
function block(html: string, top: number, bottom: number) {
  return `<table ${TABLE} width="100%"><tr><td style="padding:${top}px 0 ${bottom}px">${html}</td></tr></table>`;
}

/** A panel of rows split by hairlines, for lists such as new support or site alerts. Rows are trusted HTML. */
export function listPanel(rows: string[]) {
  const body = rows.map((row, i) => `<tr><td class="b-line" style="padding:14px 0;${i ? "border-top:1px solid #e6e5df;" : ""}">${row}</td></tr>`).join("");
  return block(`<table ${TABLE} width="100%" class="bg-panel" bgcolor="${PAPER}" style="background-color:${PAPER};border-radius:14px">
<tr><td style="padding:4px 20px"><table ${TABLE} width="100%">${body}</table></td></tr></table>`, 20, 30);
}

/** One supporter in a listPanel: initial, name, how they paid, their message and the amount. Escapes everything. */
export function supportRow(s: { name: string; meta: string; message: string; amount: string }) {
  const initial = Array.from(s.name.trim() || "?")[0].toUpperCase();
  return `<table ${TABLE} width="100%"><tr>
<td width="32" valign="top" style="width:32px"><table ${TABLE}><tr><td class="dot-now" width="32" height="32" align="center" valign="middle" bgcolor="${LILAC}" style="width:32px;height:32px;border-radius:999px;background-color:${LILAC};font-family:${DISPLAY};font-size:14px;line-height:32px;font-weight:700;color:${INK};mso-line-height-rule:exactly">${esc(initial)}</td></tr></table></td>
<td style="padding-left:12px;font-family:${SANS}">
<p class="t-ink" style="margin:0;font-size:15px;line-height:22px;font-weight:600;color:${INK};word-break:break-word">${esc(s.name)}</p>
<p class="t-muted" style="margin:0;font-size:13px;line-height:19px;color:${MUTED}">${esc(s.meta)}</p>
${s.message ? `<p class="t-body" style="margin:8px 0 0;font-size:14px;line-height:21px;color:${BODY};word-break:break-word">&ldquo;${esc(s.message)}&rdquo;</p>` : ""}
</td>
<td width="64" align="right" valign="top" class="t-ink" style="width:64px;padding-left:10px;font-family:${DISPLAY};font-size:16px;line-height:22px;font-weight:700;color:${INK};white-space:nowrap">${esc(s.amount)}</td>
</tr></table>`;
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
    `<p class="t-body" style="margin:0 0 ${last ? 0 : 14}px;font-family:${SANS};font-size:16px;line-height:26px;color:${BODY}">${esc(text)}</p>`;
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
<table ${TABLE}><tr>
<td class="mark" width="30" height="30" align="center" valign="middle" bgcolor="${INK}" style="width:30px;height:30px;border-radius:9px;background-color:${INK};font-family:${MONO};font-size:12px;line-height:30px;font-weight:700;letter-spacing:-.5px;color:${WHITE};mso-line-height-rule:exactly">&lt;/&gt;</td>
<td class="t-ink" style="padding-left:10px;font-family:${DISPLAY};font-size:18px;line-height:30px;font-weight:700;letter-spacing:-.6px;color:${INK}">buymeatokens</td>
</tr></table>
</td></tr>
<tr><td class="card bg-card" bgcolor="${WHITE}" style="padding:40px 40px 34px;border:1px solid ${LINE};border-radius:20px;background-color:${WHITE};word-wrap:break-word">
<p class="t-accent" style="margin:0 0 14px;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:${IRIS_TEXT}">${esc(e.eyebrow)}</p>
<h1 class="h1 t-ink" style="margin:0 0 22px;font-family:${DISPLAY};font-size:32px;line-height:37px;font-weight:700;letter-spacing:-.9px;color:${INK}">${noOrphan(e.heading)}</h1>
<p class="t-ink" style="margin:0 0 10px;font-family:${SANS};font-size:16px;line-height:26px;color:${INK}">${esc(e.greeting)}</p>
${e.paragraphs.map((p, i) => paragraph(p, i === e.paragraphs.length - 1)).join("\n")}
${e.visual ?? block("", 0, 26)}
<table ${TABLE} class="cta-table"><tr><td class="cta-td" align="center" bgcolor="${INK}" style="border-radius:999px;background-color:${INK};mso-padding-alt:15px 28px">
<a class="cta-a" href="${esc(e.button.url)}" target="_blank" style="display:inline-block;padding:15px 28px;border:1px solid ${INK};border-radius:999px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${WHITE};text-decoration:none;mso-padding-alt:0;mso-border-alt:none">${esc(e.button.label)}&nbsp;&nbsp;&rarr;</a>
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

export type LetterPart = string | { label: string; url: string };

/**
 * An email that reads like one person wrote it to another: text and at most one plain link, with no logo, card or
 * button. The first lines are also what the inbox shows, so there is no hidden preview text.
 */
export function renderLetter(title: string, parts: LetterPart[]): string {
  const paragraph = (html: string) =>
    `<p class="t-ink" style="margin:0 0 18px;font-family:${SANS};font-size:16px;line-height:25px;color:${INK}">${html}</p>`;
  const body = parts.map((part) => paragraph(typeof part === "string" ? esc(part)
    : `<a class="t-accent" href="${esc(part.url)}" target="_blank" style="color:${IRIS_TEXT};text-decoration:underline">${esc(part.label)}</a>`));
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(title)}</title>
<style>${DARK_MEDIA}{.letter{background-color:#111111!important}.t-ink{color:#f4f4ef!important}.t-accent{color:#aeb8fa!important}}</style></head>
<body class="letter" style="margin:0;padding:0;background-color:${WHITE}">
<table ${TABLE} width="100%" style="max-width:600px"><tr><td style="padding:20px;word-wrap:break-word">
${body.join("\n")}
</td></tr></table>
</body></html>`;
}
