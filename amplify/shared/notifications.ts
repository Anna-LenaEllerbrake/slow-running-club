/**
 * Bausteine für die Benachrichtigungs-Funktionen: Laufkalender, Lesen der
 * Tabellen, Kontaktdaten aus Cognito und Mailversand über SES.
 *
 * Termine und Gruppen kommen aus src/runs.js, also aus derselben Quelle wie
 * Startseite und Pacer-Plan.
 */

import {
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
  ListUsersInGroupCommand,
  UserNotFoundException,
  type AttributeType,
} from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { addDays, berlinNoonUtc, berlinParts, formatDate, shortLabel } from "../../src/eventSchema.js";
import { runs } from "../../src/runs.js";
import type { GroupInfo, Mail, RunInfo } from "./notification-emails";

export const FROM = "Slow Running Club <squad@slowrunningclub.de>";
export const REPLY_TO = "anna@slowrunningclub.de";

export type Run = (typeof runs)[number];
export type Shift = { slotId: string; date: string; runId: string; group: string; pacerName: string; owner?: string };
export type Cancellation = { cancellationId: string; date: string; runId: string; reason?: string | null };
export type Person = { username: string; email: string; name: string; reminders: boolean };

/* Kalender */

/** Datum in Berlin, `offset` Tage ab heute, als JJJJ-MM-TT. */
export function berlinDate(offset = 0, now = new Date()): string {
  return formatDate(addDays(berlinParts(now), offset));
}

/** Alle Läufe, die an diesem Datum laut runs.js stattfinden würden. */
export function runsOn(date: string): Run[] {
  const [year, month, day] = date.split("-").map(Number);
  const isoWeekday = berlinNoonUtc({ year, month, day }).getUTCDay() || 7;
  return runs.filter((run) => run.weekday === isoWeekday);
}

export function findRun(runId: string): Run | undefined {
  return runs.find((run) => run.id === runId);
}

export function runInfo(run: Run, date: string): RunInfo {
  return {
    title: run.title,
    dateLabel: shortLabel(date),
    timeLabel: run.timeLabel,
    meetingPoint: run.meetingPoint,
  };
}

export function groupInfo(run: Run | undefined, groupName: string): GroupInfo {
  return run?.groups.find((g) => g.name === groupName) ?? { name: groupName };
}

/* Tabellen */

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

/** Alle Datensätze einer Tabelle mit einem der angegebenen Daten. */
export async function itemsOnDates<T>(tableName: string, dates: string[]): Promise<T[]> {
  const values = Object.fromEntries(dates.map((d, i) => [`:d${i}`, d]));
  const items: T[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await db.send(
      new ScanCommand({
        TableName: tableName,
        FilterExpression: `#date IN (${Object.keys(values).join(", ")})`,
        ExpressionAttributeNames: { "#date": "date" },
        ExpressionAttributeValues: values,
        ExclusiveStartKey: startKey,
      })
    );
    items.push(...((page.Items ?? []) as T[]));
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return items;
}

/** Alle Datensätze einer Tabelle. Die Tabellen sind klein, ein Scan reicht. */
export async function allItems<T>(tableName: string): Promise<T[]> {
  const items: T[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await db.send(new ScanCommand({ TableName: tableName, ExclusiveStartKey: startKey }));
    items.push(...((page.Items ?? []) as T[]));
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return items;
}

/** Löscht Datensätze anhand ihres Primärschlüssels und gibt die Anzahl zurück. */
export async function deleteItems(tableName: string, keyName: string, keys: string[]): Promise<number> {
  for (const key of keys) {
    await db.send(new DeleteCommand({ TableName: tableName, Key: { [keyName]: key } }));
  }
  return keys.length;
}

/* Kontaktdaten aus Cognito */

const cognito = new CognitoIdentityProviderClient({});

const attr = (attributes: AttributeType[] | undefined, name: string) =>
  attributes?.find((a) => a.Name === name)?.Value ?? "";

/** Der Owner eines Eintrags hat die Form „sub::username“. */
export function usernameOf(owner: string): string {
  const parts = owner.split("::");
  return parts[1] || parts[0];
}

/** Kontaktdaten einer Person; null, wenn das Konto nicht mehr existiert oder deaktiviert ist. */
export async function getPerson(userPoolId: string, owner: string): Promise<Person | null> {
  try {
    const user = await cognito.send(
      new AdminGetUserCommand({ UserPoolId: userPoolId, Username: usernameOf(owner) })
    );
    const email = attr(user.UserAttributes, "email");
    if (!user.Enabled || !email) return null;
    return {
      username: user.Username ?? usernameOf(owner),
      email,
      name: attr(user.UserAttributes, "given_name"),
      reminders: attr(user.UserAttributes, "custom:reminders") === "on",
    };
  } catch (error) {
    if (error instanceof UserNotFoundException) return null;
    throw error;
  }
}

/**
 * Ob das Konto hinter einem Eintrag noch existiert. Deaktivierte Konten gelten
 * als vorhanden, nur gelöschte nicht.
 */
export async function accountExists(userPoolId: string, owner: string): Promise<boolean> {
  try {
    await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: usernameOf(owner) }));
    return true;
  } catch (error) {
    if (error instanceof UserNotFoundException) return false;
    throw error;
  }
}

/** Alle aktiven Mitglieder der Gruppe ADMINS. */
export async function listAdmins(userPoolId: string): Promise<Person[]> {
  const admins: Person[] = [];
  let nextToken: string | undefined;
  do {
    const page = await cognito.send(
      new ListUsersInGroupCommand({ UserPoolId: userPoolId, GroupName: "ADMINS", NextToken: nextToken })
    );
    for (const user of page.Users ?? []) {
      const email = attr(user.Attributes, "email");
      if (user.Enabled && email) {
        admins.push({
          username: user.Username ?? "",
          email,
          name: attr(user.Attributes, "given_name"),
          reminders: false,
        });
      }
    }
    nextToken = page.NextToken;
  } while (nextToken);
  return admins;
}

/** Fasst die Einträge einer Person zusammen: eine Mail pro Person, auch bei mehreren Gruppen. */
export function groupByOwner(shifts: Shift[]): Map<string, Shift[]> {
  const byOwner = new Map<string, Shift[]>();
  for (const shift of shifts) {
    if (!shift.owner) continue;
    const key = usernameOf(shift.owner);
    byOwner.set(key, [...(byOwner.get(key) ?? []), shift]);
  }
  return byOwner;
}

/* Mailversand */

const ses = new SESv2Client({});

export async function sendMail(to: string, mail: Mail): Promise<void> {
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: FROM,
      ReplyToAddresses: [REPLY_TO],
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: { Data: mail.subject, Charset: "UTF-8" },
          Body: {
            Html: { Data: mail.html, Charset: "UTF-8" },
            Text: { Data: mail.text, Charset: "UTF-8" },
          },
        },
      },
    })
  );
}

/**
 * Verschickt alle Mails und protokolliert Fehler einzeln, statt abzubrechen.
 * So bekommt bei einem Fehler niemand eine Mail doppelt, wenn AWS die Funktion
 * erneut ausführt.
 */
export async function sendAll(jobs: { to: string; mail: Mail }[]): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const job of jobs) {
    try {
      await sendMail(job.to, job.mail);
      sent++;
    } catch (error) {
      failed++;
      console.error("Mail konnte nicht verschickt werden", { subject: job.mail.subject, error });
    }
  }
  return { sent, failed };
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Umgebungsvariable ${name} fehlt`);
  return value;
}
