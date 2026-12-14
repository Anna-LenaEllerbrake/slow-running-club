import { defineAuth } from "@aws-amplify/backend";
import {
  invitationBody,
  invitationSubject,
  verificationBody,
  verificationSubject,
} from "./emails";

/**
 * Login für den Slow Running Squad.
 *
 * Es gibt keine offene Registrierung (siehe backend.ts): Neue Squad-Mitglieder
 * werden in der AWS-Konsole unter Cognito → Benutzer eingeladen und bekommen
 * dann eine E-Mail mit einem vorläufigen Passwort. Die Vorlagen stehen in emails.ts.
 */
export const auth = defineAuth({
  loginWith: {
    email: {
      // Code für „Passwort vergessen“
      verificationEmailStyle: "CODE",
      verificationEmailSubject: verificationSubject,
      verificationEmailBody: (createCode) => verificationBody(createCode()),
      userInvitation: {
        emailSubject: invitationSubject,
        emailBody: (username, code) => invitationBody(username(), code()),
      },
    },
  },
  userAttributes: {
    // Vorname, der im Pacer-Plan angezeigt wird
    givenName: { required: false, mutable: true },
    // Erinnerung per Mail am Tag vor dem eigenen Lauf: "on" oder "off".
    // Fehlt der Wert, gibt es keine Erinnerung.
    "custom:reminders": { dataType: "String", mutable: true, maxLen: 3 },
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
