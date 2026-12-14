import { defineAuth } from "@aws-amplify/backend";

/**
 * Login für den Slow Running Squad.
 *
 * Es gibt keine offene Registrierung (siehe backend.ts): Neue Squad-Mitglieder
 * werden in der AWS-Konsole unter Cognito → Benutzer eingeladen und bekommen
 * dann diese E-Mail mit einem vorläufigen Passwort.
 */
export const auth = defineAuth({
  loginWith: {
    email: {
      userInvitation: {
        emailSubject: "Willkommen im Slow Running Squad",
        emailBody: (username, code) =>
          `Hallo!<br><br>` +
          `Du kannst dich jetzt für den Pacer-Dienstplan anmelden: ` +
          `<a href="https://slowrunningclub.de/squad">slowrunningclub.de/squad</a><br><br>` +
          `E-Mail: ${username()}<br>` +
          `Vorläufiges Passwort: ${code()}<br><br>` +
          `Beim ersten Login legst du ein eigenes Passwort fest.<br><br>` +
          `Bis bald beim Laufen!`,
      },
    },
  },
  userAttributes: {
    // Vorname, der im Dienstplan angezeigt wird
    givenName: { required: false, mutable: true },
  },
  // Freiwillige Zwei-Faktor-Anmeldung per Authenticator-App (TOTP).
  // Einrichten lässt sie sich im Squad-Bereich unter „Sicherheit“.
  multifactor: {
    mode: "OPTIONAL",
    totp: true,
  },
  // Mitglieder dieser Gruppe dürfen auch Einträge anderer entfernen.
  groups: ["ADMINS"],
});
