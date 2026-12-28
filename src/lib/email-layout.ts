// Shared shell for every email. It repeats the site's own look (docs/design-system.md) in what email clients can draw:
// tables and inline styles only, no images, web fonts, scripts or tracking, and one button. Light by default; Apple
// Mail, iOS Mail and other clients that honour prefers-color-scheme also get the site's dark theme.
import { initials } from "./format";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The admin preview swaps this exact query for `all` / `not all` to show either theme. */
export const DARK_MEDIA = "@media (prefers-color-scheme:dark)";

// System fonts that sit close to the site's Inter / Inter Tight. Installed copies of Inter win.
const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISPLAY = `'Inter Tight',${SANS}`;
const MONO = "'JetBrains Mono',SFMono-Regular,Menlo,Consolas,'Courier New',monospace";

/** The site's colors from src/app/theme.css, as [light, dark]. A test compares them, so the two can't drift apart. */
export const EMAIL_COLORS = {
  paper: ["#e6e6e8", "#090909"],
  surface: ["#f3f3f5", "#111111"],
  tile: ["#e6e6e8", "#1c1c1c"],
  line: ["#d1d1d5", "#1f1f1f"],
  ink: ["#1c1c1e", "#ffffff"],
  muted: ["#5a5a5f", "#919191"],
  night: ["#242427", "#111111"],
  lilac: ["#cdd2fb", "#242424"],
  "lilac-soft": ["#e9ebfc", "#1b1b1b"],
  "accent-text": ["#4150cf", "#ffffff"],
  action: ["#1c1c1e", "#ffffff"],
  "on-action": ["#fff", "#000000"],
} as const;
const light = (name: keyof typeof EMAIL_COLORS) => EMAIL_COLORS[name][0];
const dark = (name: keyof typeof EMAIL_COLORS) => EMAIL_COLORS[name][1];

const PAPER = light("paper");
const SURFACE = light("surface");
const TILE = light("tile");
const LINE = light("line");
const INK = light("ink");
const MUTED = light("muted");
const NIGHT = light("night");
const LILAC = light("lilac");
const SOFT = light("lilac-soft");
const ACCENT = light("accent-text");
// The same in both themes, or only close to the site's: its emerald and amber are oklch colors, which emails can't use.
const IRIS = "#5b6cf2";
const FUEL = "#aeb8fa";
const WHITE = "#ffffff";
const GREEN = "#007a55";
const DOTS = { on: "#009966", warning: "#e17100", off: "#a9a8a8" } as const;

const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

// No global border-collapse: collapsed cells ignore border-radius, which squared off every outlined
// shape. cellspacing="0" already removes the gaps.
const STYLES = `
table{mso-table-lspace:0pt;mso-table-rspace:0pt}
body,td,a,p{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media only screen and (max-width:520px){
.outer{padding:20px 12px 32px!important}
.card{padding:28px 20px 24px!important}
.night{padding:22px 20px 24px!important}
.h1{font-size:28px!important;line-height:32px!important}
.total{font-size:36px!important;line-height:40px!important}
.cta-table{width:100%!important}
.cta-a{display:block!important;text-align:center!important}
}
${DARK_MEDIA}{
.bg-page{background-color:${dark("paper")}!important}
.bg-card{background-color:${dark("surface")}!important;border-color:${dark("line")}!important}
.bg-night{background-color:${dark("night")}!important;border-color:${dark("line")}!important}
.bg-tile{background-color:${dark("tile")}!important}
.bg-soft{background-color:${dark("lilac-soft")}!important;color:${dark("accent-text")}!important}
.bg-lilac{background-color:${dark("lilac")}!important;color:${dark("ink")}!important}
.bg-iris{background-color:${IRIS}!important;color:${WHITE}!important}
.b-line{border-color:${dark("line")}!important}
.t-ink{color:${dark("ink")}!important}
.t-muted{color:${dark("muted")}!important}
.t-accent{color:${FUEL}!important}
.t-green{color:#8cdbb6!important}
.mark{background-color:${dark("tile")}!important;color:${WHITE}!important}
.cta-td{background-color:${dark("action")}!important}
.cta-a{color:${dark("on-action")}!important;border-color:${dark("action")}!important}
}`;

/** Vertical spacing that Outlook respects (it ignores margins on tables). */
function block(html: string, top: number, bottom: number) {
  return `<table ${TABLE} width="100%"><tr><td style="padding:${top}px 0 ${bottom}px">${html}</td></tr></table>`;
}

/** Rows between hairlines, like the lists in the site's cards. Rows are trusted HTML from the helpers below. */
export function listRows(rows: string[]) {
  return block(`<table ${TABLE} width="100%">${rows.map((row) =>
    `<tr><td class="b-line" style="padding:14px 0;border-top:1px solid ${LINE}">${row}</td></tr>`).join("")}</table>`, 22, 12);
}

const rowTitle = (text: string, muted = false) =>
  `<p class="${muted ? "t-muted" : "t-ink"}" style="margin:0;font-family:${SANS};font-size:15px;line-height:22px;font-weight:600;color:${muted ? MUTED : INK};word-break:break-word">${esc(text)}</p>`;
const rowNote = (text: string) =>
  `<p class="t-muted" style="margin:0;font-family:${SANS};font-size:14px;line-height:20px;color:${MUTED};word-break:break-word">${esc(text)}</p>`;
/** A quiet closing line in a list, or under one. */
export const noteRow = rowNote;

/** The site's square tile with a letter, number or check in it. */
function tile(text: string, look: "lilac" | "soft" | "iris", size = 36) {
  const [cls, background, color] = { lilac: ["bg-lilac", LILAC, INK], soft: ["bg-soft", SOFT, ACCENT], iris: ["bg-iris", IRIS, WHITE] }[look];
  return `<table ${TABLE}><tr><td class="${cls}" width="${size}" height="${size}" align="center" valign="middle" bgcolor="${background}" style="width:${size}px;height:${size}px;border-radius:10px;background-color:${background};font-family:${SANS};font-size:13px;line-height:${size}px;font-weight:700;color:${color};mso-line-height-rule:exactly">${text}</td></tr></table>`;
}

const pill = (text: string) =>
  `<span class="bg-soft" style="display:inline-block;padding:3px 9px;border-radius:999px;background-color:${SOFT};font-family:${SANS};font-size:12px;line-height:18px;font-weight:600;color:${ACCENT};white-space:nowrap">${esc(text)}</span>`;

export type Step = { title: string; detail: string; state: "done" | "now" | "next" };

/** The setup steps: done ones have a check, the current one is iris. */
export function stepList(steps: Step[]) {
  return listRows(steps.map((step, i) => `<table ${TABLE} width="100%"><tr>
<td width="36" valign="middle" style="width:36px">${tile(step.state === "done" ? "&#10003;" : String(i + 1), step.state === "now" ? "iris" : "soft")}</td>
<td valign="middle" style="padding-left:14px">${rowTitle(step.title, step.state === "done")}${rowNote(step.detail)}</td>
${step.state === "next" ? "" : `<td align="right" valign="middle" style="padding-left:10px">${pill(step.state === "done" ? "Done" : "Next")}</td>`}
</tr></table>`));
}

export type Method = { name: string; detail: string; status?: { state: keyof typeof DOTS; label: string } };

/** Ways to get paid, as the Payments page lists them. The dot is a character, so Outlook draws it round too. */
export function methodList(methods: Method[]) {
  return listRows(methods.map((m) => `<table ${TABLE} width="100%"><tr>
<td valign="middle">${rowTitle(m.name)}${rowNote(m.detail)}</td>
${m.status ? `<td align="right" valign="middle" class="t-ink" style="padding-left:12px;font-family:${SANS};font-size:14px;line-height:20px;color:${INK};white-space:nowrap"><span aria-hidden="true" style="color:${DOTS[m.status.state]}">&#9679;</span>&nbsp; ${esc(m.status.label)}</td>` : ""}
</tr></table>`));
}

/** The README button badge as it renders on GitHub, inside a small README frame. Not a link. */
export function readmePreview() {
  const badge = `<table ${TABLE}><tr><td bgcolor="${INK}" style="padding:6px 16px 6px 6px;border-radius:999px;background-color:${INK}">
<table ${TABLE}><tr>
<td width="24" height="24" align="center" valign="middle" bgcolor="${LILAC}" style="width:24px;height:24px;border-radius:999px;background-color:${LILAC};font-family:${MONO};font-size:9px;line-height:24px;font-weight:700;letter-spacing:-.4px;color:${INK};mso-line-height-rule:exactly">&lt;/&gt;</td>
<td style="padding-left:9px;font-family:${DISPLAY};font-size:14px;line-height:24px;font-weight:600;color:${WHITE};white-space:nowrap">Buy me AI tokens&nbsp;&#8599;&#65038;</td>
</tr></table></td></tr></table>`;
  // GitHub's own light page in both themes, like the preview in the dashboard.
  return block(`<table ${TABLE} width="100%" bgcolor="${WHITE}" style="border:1px solid #d1d9e0;border-radius:12px;background-color:${WHITE}">
<tr><td style="padding:10px 18px;border-bottom:1px solid #d1d9e0;font-family:${MONO};font-size:13px;line-height:20px;color:#59636e">README.md</td></tr>
<tr><td style="padding:18px 18px 20px">
<p style="margin:0 0 14px;font-family:${SANS};font-size:20px;line-height:26px;font-weight:600;color:#1f2328">your-project</p>
${badge}
</td></tr></table>`, 22, 26);
}

/** One supporter: initials, name, how they paid, the amount, and their message in the dashboard's bubble. Escapes everything. */
export function supportRow(s: { name: string; meta: string; message: string; amount: string }) {
  return `<table ${TABLE} width="100%"><tr>
<td width="36" valign="top" style="width:36px">${tile(esc(initials(s.name)), "lilac")}</td>
<td valign="top" style="padding-left:12px">${rowTitle(s.name)}${rowNote(s.meta)}</td>
<td align="right" valign="top" class="t-green" style="padding-left:12px;font-family:${DISPLAY};font-size:18px;line-height:22px;font-weight:600;color:${GREEN};white-space:nowrap">${esc(s.amount)}</td>
</tr>${s.message ? `<tr><td></td><td colspan="2" style="padding:8px 0 0 12px"><table ${TABLE}><tr><td class="bg-tile" bgcolor="${TILE}" style="padding:10px 14px;border-radius:6px 16px 16px 16px;background-color:${TILE}">
<p class="t-ink" style="margin:0;font-family:${SANS};font-size:15px;line-height:23px;color:${INK};word-break:break-word">${esc(s.message)}</p></td></tr></table></td></tr>` : ""}</table>`;
}

/** One group of problems in an operator email: what it is, how often, when last, and the technical line. */
export function problemRow(p: { title: string; count: string; last: string; detail: string }) {
  return `<table ${TABLE} width="100%"><tr>
<td valign="top">${rowTitle(p.title)}${rowNote(p.last)}</td>
<td align="right" valign="top" style="padding-left:12px">${pill(p.count)}</td>
</tr>${p.detail ? `<tr><td colspan="2" style="padding-top:10px"><table ${TABLE} width="100%"><tr><td class="bg-tile" bgcolor="${TILE}" style="padding:10px 14px;border-radius:12px;background-color:${TILE}">
<p class="t-ink" style="margin:0;font-family:${MONO};font-size:13px;line-height:20px;color:${INK};word-break:break-word">${esc(p.detail)}</p></td></tr></table></td></tr>` : ""}</table>`;
}

export type EmailLayout = {
  title: string;
  /** Inbox preview text shown after the subject. */
  preheader: string;
  eyebrow: string;
  heading: string;
  /** The dashboard's dark card on top, for an email about an amount. It takes the place of the eyebrow and heading. */
  total?: { amount: string; line: string };
  /** The line along the card's top edge, as in the guided setup: how many of the three steps are done. */
  progress?: { done: number; of: number };
  greeting: string;
  paragraphs: string[];
  /** Trusted HTML from the lists above or readmePreview. */
  visual?: string;
  button: { label: string; url: string };
  /** Why the recipient got this email. */
  footer: string;
  /** Where to turn this kind of email off, if it can be. */
  footerLink?: { label: string; url: string };
  /** The "just reply" line and the founder's sign-off. On by default; off for notifications. */
  signature?: boolean;
};

/** Keeps the last two words together so a heading never ends on a lone word. */
const noOrphan = (text: string) => esc(text).replace(/ (\S+)$/, "&nbsp;$1");

function progressLine({ done, of }: { done: number; of: number }) {
  const cells = Array.from({ length: of }, (_, i) =>
    `<td class="${i < done ? "bg-iris" : "bg-tile"}" height="4" bgcolor="${i < done ? IRIS : TILE}" style="height:4px;border-radius:999px;background-color:${i < done ? IRIS : TILE};font-size:0;line-height:4px;mso-line-height-rule:exactly">&nbsp;</td>`);
  return `<table ${TABLE} width="100%" aria-hidden="true" style="table-layout:fixed"><tr>${cells.join('<td width="6" style="width:6px;font-size:0;line-height:4px">&nbsp;</td>')}</tr></table>
<p style="margin:0;font-size:0;line-height:22px;mso-line-height-rule:exactly">&nbsp;</p>`;
}

function totalCard(eyebrow: string, total: { amount: string; line: string }) {
  return `<tr><td class="night bg-night" bgcolor="${NIGHT}" style="padding:26px 32px 28px;border:1px solid ${NIGHT};border-radius:16px;background-color:${NIGHT};word-wrap:break-word">
<p style="margin:0;font-family:${SANS};font-size:14px;line-height:20px;font-weight:500;color:#b4b4b8"><span aria-hidden="true" style="color:${FUEL}">&#9679;</span>&nbsp; ${esc(eyebrow)}</p>
<h1 class="total" style="margin:12px 0 0;font-family:${DISPLAY};font-size:44px;line-height:48px;font-weight:600;letter-spacing:-.04em;color:${WHITE}">${esc(total.amount)}</h1>
<p style="margin:6px 0 0;font-family:${SANS};font-size:16px;line-height:24px;color:#b4b4b8;word-break:break-word">${esc(total.line)}</p>
</td></tr>
<tr><td style="height:12px;font-size:0;line-height:12px">&nbsp;</td></tr>`;
}

export function renderEmail(e: EmailLayout): string {
  const paragraph = (text: string, last: boolean) =>
    `<p class="t-ink" style="margin:0 0 ${last ? 0 : 12}px;font-family:${SANS};font-size:16px;line-height:25px;color:${INK}">${esc(text)}</p>`;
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
<div role="article" aria-roledescription="email" aria-label="${esc(e.title)}" lang="en">
<table ${TABLE} width="100%" class="bg-page" bgcolor="${PAPER}" style="background-color:${PAPER}"><tr><td class="outer" align="center" style="padding:40px 16px 48px">
<!--[if mso]><table ${TABLE} width="560"><tr><td><![endif]-->
<table ${TABLE} width="100%" style="max-width:560px;table-layout:fixed">
<tr><td style="padding:0 2px 20px">
<table ${TABLE}><tr>
<td class="mark" aria-hidden="true" width="28" height="28" align="center" valign="middle" bgcolor="${INK}" style="width:28px;height:28px;border-radius:8px;background-color:${INK};font-family:${MONO};font-size:11px;line-height:28px;font-weight:700;letter-spacing:-.5px;color:${WHITE};mso-line-height-rule:exactly">&lt;/&gt;</td>
<td class="t-ink" style="padding-left:9px;font-family:${DISPLAY};font-size:18px;line-height:28px;font-weight:700;letter-spacing:-.035em;color:${INK}">buymeatokens</td>
</tr></table>
</td></tr>
${e.total ? totalCard(e.eyebrow, e.total) : ""}
<tr><td class="card bg-card" bgcolor="${SURFACE}" style="padding:32px;border:1px solid ${LINE};border-radius:${e.total ? 16 : 20}px;background-color:${SURFACE};word-wrap:break-word">
${e.progress ? progressLine(e.progress) : ""}
${e.total ? "" : `<p class="t-muted" style="margin:0 0 8px;font-family:${SANS};font-size:14px;line-height:20px;font-weight:500;color:${MUTED}">${esc(e.eyebrow)}</p>
<h1 class="h1 t-ink" style="margin:0 0 18px;font-family:${DISPLAY};font-size:32px;line-height:36px;font-weight:600;letter-spacing:-.035em;color:${INK}">${noOrphan(e.heading)}</h1>`}
${[e.greeting, ...e.paragraphs].map((p, i) => paragraph(p, i === e.paragraphs.length)).join("\n")}
${e.visual ?? block("", 0, 24)}
<table ${TABLE} class="cta-table"><tr><td class="cta-td" align="center" bgcolor="${INK}" style="border-radius:999px;background-color:${INK};mso-padding-alt:14px 26px">
<a class="cta-a" href="${esc(e.button.url)}" target="_blank" style="display:inline-block;padding:14px 26px;border:1px solid ${INK};border-radius:999px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${WHITE};text-decoration:none;mso-padding-alt:0;mso-border-alt:none">${esc(e.button.label)}</a>
</td></tr></table>
${e.signature === false ? "" : `<p class="t-ink" style="margin:26px 0 0;font-family:${SANS};font-size:15px;line-height:23px;color:${INK}">Stuck on anything? Just reply to this email.</p>
<p class="t-muted" style="margin:12px 0 0;font-family:${SANS};font-size:15px;line-height:23px;color:${MUTED}"><span class="t-ink" style="font-weight:600;color:${INK}">Renan</span><br>Founder, buymeatokens</p>`}
</td></tr>
<tr><td class="t-muted" style="padding:20px 4px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED}">
${esc(e.footer)}${e.footerLink ? ` <a class="t-ink" href="${esc(e.footerLink.url)}" target="_blank" style="color:${INK};text-decoration:underline;white-space:nowrap">${esc(e.footerLink.label)}</a>` : ""}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</div>
</body></html>`;
}
