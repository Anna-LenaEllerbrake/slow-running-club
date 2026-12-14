import { defineFunction } from "@aws-amplify/backend";

/**
 * Reagiert auf Änderungen an den Absagen (DynamoDB-Stream, siehe backend.ts):
 * Wird ein Lauf abgesagt, bekommen alle Eingetragenen eine Mail. Wird die
 * Absage zurückgenommen, bekommen sie die Nachricht, dass er doch stattfindet.
 */
export const cancellationNotifications = defineFunction({
  name: "cancellation-notifications",
  entry: "./handler.ts",
  timeoutSeconds: 60,
  resourceGroupName: "data",
});
