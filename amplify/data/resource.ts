import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

const schema = a.schema({
  /**
   * Ein Pacer-Eintrag im Dienstplan. Pro Lauf, Datum und Gruppe können sich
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
    })
    .identifier(["slotId"])
    .authorization((allow) => [
      allow.authenticated().to(["read"]),
      allow.owner(),
      allow.group("ADMINS"),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
