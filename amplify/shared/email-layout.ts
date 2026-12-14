/**
 * Gemeinsames Layout für alle Mails des Slow Running Club: Login-Mails von
 * Cognito und Benachrichtigungen aus den Backend-Funktionen.
 *
 * Mail-Programme können kaum CSS, deshalb steht alles als Inline-Style in
 * einer Tabelle. Werte, die von Nutzer*innen stammen (Namen, Absagegründe),
 * immer mit `escapeHtml` einsetzen. Die Vorschauzeile (preheader) ist reiner
 * Text und wird hier automatisch maskiert.
 */

export const SITE = "https://slowrunningclub.de";
export const CONTACT = "anna@slowrunningclub.de";

export const color = {
  bg: "#fefae1",
  card: "#fffdf4",
  text: "#8a3510",
  accent: "#ed6b39",
  muted: "#b8693f",
  pink: "#fdecf3",
};

const font = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function layout({
  preheader,
  heading,
  body,
}: {
  preheader: string;
  heading: string;
  body: string;
}): string {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
<body style="margin:0;padding:0;background:${color.bg};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${color.bg};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td align="center" style="padding-bottom:24px;">
<img src="${SITE}/logo.png" width="200" height="105" alt="Slow Running Club Karlsruhe" style="display:block;width:200px;max-width:100%;height:auto;border:0;">
</td></tr>
<tr><td style="background:${color.card};border-radius:24px;padding:32px 28px;font-family:${font};font-size:16px;line-height:1.6;color:${color.text};">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:${color.accent};">${heading}</h1>
${body}
</td></tr>
<tr><td align="center" style="padding:24px 8px 0;font-family:${font};font-size:13px;line-height:1.5;color:${color.muted};">
Slow Running Club Karlsruhe · <a href="${SITE}" style="color:${color.muted};">slowrunningclub.de</a><br>
Fragen? Antworte einfach auf diese Mail oder schreib an <a href="mailto:${CONTACT}" style="color:${color.muted};">${CONTACT}</a>.
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

export const p = (html: string) => `<p style="margin:0 0 16px;">${html}</p>`;

export const small = (html: string) =>
  `<p style="margin:0;font-size:14px;color:${color.muted};">${html}</p>`;

export const box = (label: string, value: string) =>
  `<p style="margin:0 0 4px;font-size:13px;color:${color.muted};">${label}</p>` +
  `<p style="margin:0 0 16px;padding:10px 14px;background:${color.pink};border-radius:12px;font-family:Menlo,Consolas,monospace;font-size:17px;word-break:break-all;">${value}</p>`;

/** Hervorgehobener Block mit mehreren Zeilen, z. B. für Termin-Details. */
export const details = (rows: [label: string, value: string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;background:${color.pink};border-radius:12px;">` +
  rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 14px 0;font-size:13px;color:${color.muted};">${label}</td></tr>` +
        `<tr><td style="padding:0 14px 8px;font-weight:bold;">${value}</td></tr>`
    )
    .join("") +
  `</table>`;

export const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr>` +
  `<td style="background:${color.accent};border-radius:999px;">` +
  `<a href="${href}" style="display:inline-block;padding:12px 24px;font-family:${font};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">${label}</a>` +
  `</td></tr></table>`;
