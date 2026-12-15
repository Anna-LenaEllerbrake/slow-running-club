import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { inviteMember } from "../functions/invite-member/resource";

const schema = a.schema({
  /**
   * Ein Pacer-Eintrag im Pacer-Plan. Pro Lauf, Datum und Gruppe können sich
   * mehrere Pacer eintragen, jede Person aber nur einmal: Die slotId enthält
   * die Person und ist der Primärschlüssel, ein doppelter Eintrag schlägt
   * deshalb in der Datenbank fehl. Zu welcher Gruppe ein Eintrag gehört,
   * steht in date, runId und group.
   */
  PacerShift: a
    .model({
      slotId: a.id().required(), // `${date}_${runId}_${group}_${userId}`
      date: a.date().required(),
      runId: a.string().required(),
      group: a.string().required(),
      pacerName: a.string().required(),
      // Wem der Eintrag gehört, setzt der Server beim Anlegen. Niemand darf das
      // Feld nachträglich ändern, sonst ließen sich Einträge (und damit
      // Erinnerungs-Mails) anderen Personen unterschieben.
      owner: a
        .string()
        .authorization((allow) => [
          allow.owner().to(["read", "delete"]),
          allow.authenticated().to(["read"]),
          allow.group("ADMINS").to(["read", "delete"]),
        ]),
    })
    .identifier(["slotId"])
    .authorization((allow) => [
      allow.authenticated().to(["read"]),
      allow.owner(),
      allow.group("ADMINS"),
    ]),

  /**
   * Ein abgesagter Lauf. Pro Lauf und Datum höchstens eine Absage, deshalb ist
   * `${date}_${runId}` der Primärschlüssel. Absagen setzen und zurücknehmen
   * dürfen nur Admins. Lesen darf jede*r, auch ohne Login, damit die Startseite
   * abgesagte Termine überspringen kann. Dafür gibt es einen API-Schlüssel, der
   * nur Lesezugriff auf dieses Modell hat.
   */
  RunCancellation: a
    .model({
      cancellationId: a.id().required(), // `${date}_${runId}`
      date: a.date().required(),
      runId: a.string().required(),
      reason: a.string(),
    })
    .identifier(["cancellationId"])
    .authorization((allow) => [
      allow.publicApiKey().to(["read"]),
      allow.authenticated().to(["read"]),
      allow.group("ADMINS"),
    ]),

  InviteResult: a.customType({
    // invited = neu eingeladen, resent = Einladung erneut verschickt,
    // exists = hat schon einen Zugang
    status: a.string().required(),
  }),

  /** Neue Person in den Squad einladen. Nur für Admins, siehe functions/invite-member. */
  inviteMember: a
    .mutation()
    .arguments({ email: a.email().required(), givenName: a.string() })
    .returns(a.ref("InviteResult"))
    .authorization((allow) => [allow.group("ADMINS")])
    .handler(a.handler.function(inviteMember)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
    // Öffentlicher Schlüssel nur zum Lesen der Absagen (siehe RunCancellation).
    // Amplify berechnet das Ablaufdatum bei jedem Deployment neu.
    apiKeyAuthorizationMode: { expiresInDays: 365 },
  },
});
