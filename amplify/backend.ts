import { defineBackend } from "@aws-amplify/backend";
import { Stack } from "aws-cdk-lib";
import { Policy, PolicyStatement } from "aws-cdk-lib/aws-iam";
import { EventSourceMapping, StartingPosition, type Function as LambdaFunction } from "aws-cdk-lib/aws-lambda";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { cancellationNotifications } from "./functions/cancellation-notifications/resource";
import { dailyNotifications } from "./functions/daily-notifications/resource";
import { inviteMember } from "./functions/invite-member/resource";

const backend = defineBackend({
  auth,
  data,
  dailyNotifications,
  cancellationNotifications,
  inviteMember,
});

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

// Benachrichtigungen: Erinnerungen, Absagen und Hinweise an Admins (siehe amplify/functions).
// Beide Funktionen dürfen die Tabellen nur lesen, zwei Cognito-Abfragen machen
// und Mails ausschließlich über die Domain slowrunningclub.de verschicken.
const { tables } = backend.data.resources;
const userPool = backend.auth.resources.userPool;

for (const fn of [backend.dailyNotifications, backend.cancellationNotifications]) {
  const lambda = fn.resources.lambda as LambdaFunction;
  lambda.addEnvironment("PACER_SHIFT_TABLE", tables.PacerShift.tableName);
  lambda.addEnvironment("RUN_CANCELLATION_TABLE", tables.RunCancellation.tableName);
  lambda.addEnvironment("USER_POOL_ID", userPool.userPoolId);
  tables.PacerShift.grantReadData(lambda);
  tables.RunCancellation.grantReadData(lambda);
  lambda.addToRolePolicy(
    new PolicyStatement({
      actions: ["cognito-idp:AdminGetUser", "cognito-idp:ListUsersInGroup"],
      resources: [userPool.userPoolArn],
    })
  );
  lambda.addToRolePolicy(
    new PolicyStatement({
      actions: ["ses:SendEmail"],
      resources: [
        Stack.of(lambda).formatArn({
          service: "ses",
          resource: "identity",
          resourceName: "slowrunningclub.de",
        }),
      ],
    })
  );
}

// Die tägliche Funktion räumt außerdem auf: Sie löscht Einträge und Absagen
// 30 Tage nach dem Lauf sowie Einträge gelöschter Konten. Dafür darf nur sie löschen.
for (const table of [tables.PacerShift, tables.RunCancellation]) {
  table.grant(backend.dailyNotifications.resources.lambda, "dynamodb:DeleteItem");
}

// Absagen lösen sofort Mails aus: Die Funktion hört auf den Änderungs-Stream der Tabelle.
// Policy und Verbindung liegen im Stack der Funktion, sonst entsteht eine zirkuläre Abhängigkeit.
const cancellationTable = tables.RunCancellation;
const cancellationLambda = backend.cancellationNotifications.resources.lambda;
const streamPolicy = new Policy(Stack.of(cancellationLambda), "CancellationStreamPolicy", {
  statements: [
    new PolicyStatement({
      actions: [
        "dynamodb:DescribeStream",
        "dynamodb:GetRecords",
        "dynamodb:GetShardIterator",
        "dynamodb:ListStreams",
      ],
      resources: [cancellationTable.tableStreamArn!],
    }),
  ],
});
cancellationLambda.role?.attachInlinePolicy(streamPolicy);
const streamMapping = new EventSourceMapping(Stack.of(cancellationLambda), "CancellationStreamMapping", {
  target: cancellationLambda,
  eventSourceArn: cancellationTable.tableStreamArn,
  startingPosition: StartingPosition.LATEST,
  batchSize: 10,
  // Fehler beim Versand fängt die Funktion selbst ab. Wiederholt wird nur bei
  // echten Ausfällen, und höchstens zweimal, damit niemand Mails mehrfach bekommt.
  retryAttempts: 2,
});
streamMapping.node.addDependency(streamPolicy);

// Einladen aus dem Pacer-Plan: Die Funktion darf nur Konten anlegen und nachsehen.
// Wer sie aufrufen darf (nur ADMINS), regelt die Mutation inviteMember in data/resource.ts.
const inviteLambda = backend.inviteMember.resources.lambda as LambdaFunction;
inviteLambda.addEnvironment("USER_POOL_ID", userPool.userPoolId);
inviteLambda.addToRolePolicy(
  new PolicyStatement({
    actions: ["cognito-idp:AdminCreateUser", "cognito-idp:AdminGetUser"],
    resources: [userPool.userPoolArn],
  })
);
