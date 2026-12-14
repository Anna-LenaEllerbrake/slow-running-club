import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";

const backend = defineBackend({ auth, data });

// Nur eingeladene Squad-Mitglieder können sich anmelden, keine Selbstregistrierung.
// Bewusst nur diese eine Eigenschaft überschreiben: Im selben Block steckt die
// Einladungsvorlage aus auth/resource.ts, die sonst verloren ginge.
backend.auth.resources.cfnResources.cfnUserPool.addPropertyOverride(
  "AdminCreateUserConfig.AllowAdminCreateUserOnly",
  true
);

// Eigener Absender über Amazon SES statt no-reply@verificationemail.com.
// Erst auf true setzen, wenn die Domain in SES verifiziert ist und das Konto
// die SES-Sandbox verlassen hat (siehe README). Sonst kommen keine Login-Mails an.
const OWN_EMAIL_SENDER = true;

if (OWN_EMAIL_SENDER) {
  backend.auth.resources.cfnResources.cfnUserPool.emailConfiguration = {
    emailSendingAccount: "DEVELOPER",
    from: "Slow Running Club <squad@slowrunningclub.de>",
    replyToEmailAddress: "anna@slowrunningclub.de",
    sourceArn: backend.auth.stack.formatArn({
      service: "ses",
      resource: "identity",
      resourceName: "slowrunningclub.de",
    }),
  };
}
