import type { ScheduledHandler } from "aws-lambda";
import { adminGapMail, reminderMail, type Mail, type OpenRun } from "../../shared/notification-emails";
import {
  accountExists,
  allItems,
  berlinDate,
  deleteItems,
  findRun,
  getPerson,
  groupByOwner,
  groupInfo,
  itemsOnDates,
  listAdmins,
  requireEnv,
  runInfo,
  runsOn,
  sendAll,
  type Cancellation,
  type Shift,
} from "../../shared/notifications";

export const handler: ScheduledHandler = async () => {
  const userPoolId = requireEnv("USER_POOL_ID");
  const tomorrow = berlinDate(1);
  const inTwoDays = berlinDate(2);

  const [shifts, cancellations] = await Promise.all([
    itemsOnDates<Shift>(requireEnv("PACER_SHIFT_TABLE"), [tomorrow, inTwoDays]),
    itemsOnDates<Cancellation>(requireEnv("RUN_CANCELLATION_TABLE"), [tomorrow, inTwoDays]),
  ]);
  const isCancelled = (date: string, runId: string) =>
    cancellations.some((c) => c.date === date && c.runId === runId);

  const jobs: { to: string; mail: Mail }[] = [];

  // 1. Erinnerungen für morgen, nur an Pacer mit eingeschalteter Erinnerung
  const tomorrowShifts = shifts.filter((s) => s.date === tomorrow && !isCancelled(s.date, s.runId));
  let reminders = 0;
  for (const own of groupByOwner(tomorrowShifts).values()) {
    const person = await getPerson(userPoolId, own[0].owner!);
    if (!person?.reminders) continue;
    for (const shift of own) {
      const run = findRun(shift.runId);
      if (!run) continue;
      jobs.push({
        to: person.email,
        mail: reminderMail({
          name: person.name,
          run: runInfo(run, shift.date),
          group: groupInfo(run, shift.group),
        }),
      });
      reminders++;
    }
  }

  // 2. Gruppen ohne Pacer morgen und übermorgen
  const open: OpenRun[] = [];
  for (const [date, dayWord] of [
    [tomorrow, "morgen"],
    [inTwoDays, "übermorgen"],
  ] as const) {
    for (const run of runsOn(date)) {
      if (isCancelled(date, run.id)) continue;
      const groups = run.groups.filter(
        (g) => !shifts.some((s) => s.date === date && s.runId === run.id && s.group === g.name)
      );
      if (groups.length) open.push({ run: runInfo(run, date), dayWord, groups });
    }
  }
  let adminAlerts = 0;
  if (open.length) {
    for (const admin of await listAdmins(userPoolId)) {
      jobs.push({ to: admin.email, mail: adminGapMail({ name: admin.name, items: open }) });
      adminAlerts++;
    }
  }

  const result = await sendAll(jobs);
  console.log("Tägliche Benachrichtigungen", { tomorrow, reminders, openRuns: open.length, adminAlerts, ...result });

  // 3. Aufräumen. Ein Fehler hier soll die Mails oben nicht verhindern.
  try {
    console.log("Aufräumen", await cleanUp(userPoolId));
  } catch (error) {
    console.error("Aufräumen fehlgeschlagen", error);
  }
};

/** Wie lange Einträge und Absagen nach dem Lauf gespeichert bleiben. */
export const RETENTION_DAYS = 30;

/**
 * Löscht Einträge und Absagen, deren Lauf mehr als RETENTION_DAYS Tage her ist,
 * und alle Einträge von Konten, die in Cognito gelöscht wurden.
 */
async function cleanUp(userPoolId: string) {
  const shiftTable = requireEnv("PACER_SHIFT_TABLE");
  const cancellationTable = requireEnv("RUN_CANCELLATION_TABLE");
  const cutoff = berlinDate(-RETENTION_DAYS);

  const shifts = await allItems<Shift>(shiftTable);
  const expired = shifts.filter((s) => s.date < cutoff);

  // Einträge gelöschter Konten, auch für kommende Läufe
  const orphaned: Shift[] = [];
  for (const own of groupByOwner(shifts.filter((s) => s.date >= cutoff)).values()) {
    if (!(await accountExists(userPoolId, own[0].owner!))) orphaned.push(...own);
  }

  // Absagen alter Läufe. Die Absage-Funktion verschickt für vergangene Läufe keine Mails.
  const cancellations = await allItems<Cancellation>(cancellationTable);
  const oldCancellations = cancellations.filter((c) => c.date < cutoff);

  return {
    cutoff,
    expiredShifts: await deleteItems(shiftTable, "slotId", expired.map((s) => s.slotId)),
    orphanedShifts: await deleteItems(shiftTable, "slotId", orphaned.map((s) => s.slotId)),
    oldCancellations: await deleteItems(
      cancellationTable,
      "cancellationId",
      oldCancellations.map((c) => c.cancellationId)
    ),
  };
}
