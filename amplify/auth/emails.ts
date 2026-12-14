/**
 * E-Mail-Vorlagen für den Login des Slow Running Squad.
 *
 * Cognito ersetzt die Platzhalter für E-Mail-Adresse, Passwort und Code beim
 * Versand. Cognito erlaubt höchstens 20.000 Zeichen pro Vorlage. Das Layout
 * steht in ../shared/email-layout.ts.
 */

import { box, button, layout, p, SITE, small } from "../shared/email-layout";

export const invitationSubject = "Deine Einladung zum Pacer-Plan";

export function invitationBody(username: string, password: string): string {
  return layout({
    preheader: "Du bist jetzt im Slow Running Squad. So meldest du dich an.",
    heading: "Willkommen im Slow Running Squad!",
    body:
      p("Schön, dass du unsere Läufe als Pacer begleitest. Im Pacer-Plan trägst du dich für die Termine ein, an denen du eine Gruppe führen möchtest.") +
      p("Für deinen ersten Login brauchst du diese Daten:") +
      box("E-Mail", username) +
      box("Vorläufiges Passwort", password) +
      button(`${SITE}/squad`, "Zum Pacer-Plan") +
      p("Beim ersten Login legst du ein eigenes Passwort fest. Das vorläufige Passwort gilt 7 Tage.") +
      small("Du hast diese Mail bekommen, weil Anna dich in den Squad eingeladen hat. Wenn du damit nichts anfangen kannst, ignoriere sie einfach."),
  });
}

export const verificationSubject = "Dein Code für den Pacer-Plan";

export function verificationBody(code: string): string {
  return layout({
    preheader: "Dein Code, um ein neues Passwort festzulegen.",
    heading: "Neues Passwort festlegen",
    body:
      p("Du möchtest ein neues Passwort für den Pacer-Plan festlegen. Gib dafür diesen Code auf der Seite ein:") +
      box("Dein Code", code) +
      small("Du hast das nicht angefordert? Dann ignoriere diese Mail. Dein Passwort bleibt unverändert."),
  });
}
