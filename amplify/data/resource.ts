import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

const schema = a.schema({
  /**
   * Ein Pacer-Eintrag im Dienstplan. Pro Lauf, Datum und Gruppe gibt es genau
   * einen Platz: Die slotId ist der Primärschlüssel, ein zweiter Eintrag für
   * denselben Platz schlägt deshalb in der Datenbank fehl.
   */
  PacerShift: a
    .model({
      slotId: a.id().required(), // `${date}_${runId}_${group}`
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
