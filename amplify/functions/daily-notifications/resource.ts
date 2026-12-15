import { defineFunction } from "@aws-amplify/backend";

/**
 * Läuft jeden Morgen um 9 Uhr Berliner Zeit:
 * - Erinnerung an alle Pacer von morgen, die Erinnerungen eingeschaltet haben.
 * - Hinweis an alle Admins, wenn morgen oder übermorgen eine Gruppe keinen Pacer hat.
 * - Aufräumen: Einträge und Absagen 30 Tage nach dem Lauf löschen, ebenso alle
 *   Einträge von Konten, die gelöscht wurden.
 */
export const dailyNotifications = defineFunction({
  name: "daily-notifications",
  entry: "./handler.ts",
  schedule: { cron: "0 9 * * ? *", timezone: "Europe/Berlin" },
  timeoutSeconds: 120,
  // Im selben Stack wie die Datenbank, sonst entstehen zirkuläre Abhängigkeiten.
  resourceGroupName: "data",
});
