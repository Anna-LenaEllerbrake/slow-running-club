/**
 * E-Mail-Vorlagen für den Login des Slow Running Squad.
 *
 * Cognito ersetzt die Platzhalter für E-Mail-Adresse, Passwort und Code beim
 * Versand. Mail-Programme können kaum CSS, deshalb steht alles als
 * Inline-Style in einer Tabelle. Cognito erlaubt höchstens 20.000 Zeichen.
 */

const SITE = "https://slowrunningclub.de";
const CONTACT = "anna@slowrunningclub.de";

const color = {
  bg: "#fefae1",
  card: "#fffdf4",
  text: "#8a3510",
  accent: "#ed6b39",
  muted: "#b8693f",
  pink: "#fdecf3",
};

const font = "'Helvetica Neue', Helvetica, Arial, sans-serif";

function layout({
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
<div style="display:none;max-height:0;overflow:hidden;">${preheader}</div>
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

const p = (html: string) => `<p style="margin:0 0 16px;">${html}</p>`;

const box = (label: string, value: string) =>
  `<p style="margin:0 0 4px;font-size:13px;color:${color.muted};">${label}</p>` +
  `<p style="margin:0 0 16px;padding:10px 14px;background:${color.pink};border-radius:12px;font-family:Menlo,Consolas,monospace;font-size:17px;word-break:break-all;">${value}</p>`;

const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr>` +
  `<td style="background:${color.accent};border-radius:999px;">` +
  `<a href="${href}" style="display:inline-block;padding:12px 24px;font-family:${font};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">${label}</a>` +
  `</td></tr></table>`;

export const invitationSubject = "Deine Einladung zum Pacer-Dienstplan";

export function invitationBody(username: string, password: string): string {
  return layout({
    preheader: "Du bist jetzt im Slow Running Squad. So meldest du dich an.",
    heading: "Willkommen im Slow Running Squad!",
    body:
      p("Schön, dass du unsere Läufe als Pacer begleitest. Im Dienstplan trägst du dich für die Termine ein, an denen du eine Gruppe führen möchtest.") +
      p("Für deinen ersten Login brauchst du diese Daten:") +
      box("E-Mail", username) +
      box("Vorläufiges Passwort", password) +
      button(`${SITE}/squad`, "Zum Dienstplan") +
      p("Beim ersten Login legst du ein eigenes Passwort fest. Das vorläufige Passwort gilt 7 Tage.") +
      `<p style="margin:0;font-size:14px;color:${color.muted};">Du hast diese Mail bekommen, weil Anna dich in den Squad eingeladen hat. Wenn du damit nichts anfangen kannst, ignoriere sie einfach.</p>`,
  });
}

export const verificationSubject = "Dein Code für den Pacer-Dienstplan";

export function verificationBody(code: string): string {
  return layout({
    preheader: "Dein Code, um ein neues Passwort festzulegen.",
    heading: "Neues Passwort festlegen",
    body:
      p("Du möchtest ein neues Passwort für den Pacer-Dienstplan festlegen. Gib dafür diesen Code auf der Seite ein:") +
      box("Dein Code", code) +
      `<p style="margin:0;font-size:14px;color:${color.muted};">Du hast das nicht angefordert? Dann ignoriere diese Mail. Dein Passwort bleibt unverändert.</p>`,
  });
}
