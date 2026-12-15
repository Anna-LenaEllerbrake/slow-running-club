import { defineFunction } from "@aws-amplify/backend";

/**
 * Lädt eine neue Person in den Squad ein (Mutation inviteMember, nur für ADMINS).
 * Cognito verschickt dabei die Einladungsmail aus auth/emails.ts.
 */
export const inviteMember = defineFunction({
  name: "invite-member",
  entry: "./handler.ts",
  timeoutSeconds: 15,
  resourceGroupName: "data",
});
