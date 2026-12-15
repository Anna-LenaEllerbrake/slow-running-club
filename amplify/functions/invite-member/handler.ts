import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
  InvalidParameterException,
  UserNotFoundException,
} from "@aws-sdk/client-cognito-identity-provider";
import type { Schema } from "../../data/resource";
import { requireEnv } from "../../shared/notifications";

const cognito = new CognitoIdentityProviderClient({});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * - Neue Adresse: Konto anlegen, Cognito verschickt die Einladung.
 * - Eingeladen, aber nie angemeldet: Einladung erneut verschicken.
 * - Hat schon einen Zugang: nichts tun.
 */
export const handler: Schema["inviteMember"]["functionHandler"] = async (event) => {
  const userPoolId = requireEnv("USER_POOL_ID");
  const email = event.arguments.email.trim().toLowerCase();
  const givenName = event.arguments.givenName?.trim().slice(0, 40) || undefined;
  if (!EMAIL_PATTERN.test(email)) throw new Error("Das sieht nicht nach einer E-Mail-Adresse aus.");

  const status = await invite(userPoolId, email, givenName);
  // Bewusst ohne E-Mail-Adresse im Protokoll
  console.log("Einladung", { status });
  return { status };
};

async function invite(userPoolId: string, email: string, givenName?: string) {
  let existing;
  try {
    existing = await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: email }));
  } catch (error) {
    if (!(error instanceof UserNotFoundException)) throw error;
  }

  if (existing) {
    if (existing.UserStatus !== "FORCE_CHANGE_PASSWORD") return "exists";
    await cognito.send(
      new AdminCreateUserCommand({
        UserPoolId: userPoolId,
        Username: email,
        MessageAction: "RESEND",
        DesiredDeliveryMediums: ["EMAIL"],
      })
    );
    return "resent";
  }

  try {
    await cognito.send(
      new AdminCreateUserCommand({
        UserPoolId: userPoolId,
        Username: email,
        DesiredDeliveryMediums: ["EMAIL"],
        UserAttributes: [
          { Name: "email", Value: email },
          // Bestätigt, damit „Passwort vergessen“ von Anfang an funktioniert
          { Name: "email_verified", Value: "true" },
          ...(givenName ? [{ Name: "given_name", Value: givenName }] : []),
        ],
      })
    );
  } catch (error) {
    if (error instanceof InvalidParameterException) {
      throw new Error("Cognito hat die Angaben abgelehnt. Prüf bitte die E-Mail-Adresse.");
    }
    throw error;
  }
  return "invited";
}
