import { addDays, berlinNoonUtc, berlinParts, formatDate } from "./eventSchema.js";
import { runs } from "./runs.js";

/** Wie viele Wochen im Voraus man sich eintragen kann. */
export const ROSTER_WEEKS = 8;

const dateLabel = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
});

/** Schlüssel einer Pacergruppe an einem Termin. */
export function slotId(date, runId, group) {
  return `${date}_${runId}_${group}`;
}

/** Schlüssel eines Eintrags: eine Person pro Gruppe und Termin. */
export function entryId(date, runId, group, userId) {
  return `${slotId(date, runId, group)}_${userId}`;
}

/** Heutiges Datum in Berlin als YYYY-MM-DD. */
export function todayInBerlin(referenceDate = new Date()) {
  return formatDate(berlinParts(referenceDate));
}

/**
 * Alle Termine der nächsten Wochen mit ihren Pacergruppen, abgeleitet aus runs.js.
 * In jede Gruppe können sich mehrere Pacer eintragen.
 */
export function upcomingRunDates(referenceDate = new Date(), weeks = ROSTER_WEEKS) {
  const today = berlinParts(referenceDate);
  const result = [];
  for (let offset = 0; offset < weeks * 7; offset++) {
    const day = addDays(today, offset);
    const noon = berlinNoonUtc(day);
    const isoWeekday = noon.getUTCDay() || 7;
    const date = formatDate(day);
    for (const run of runs) {
      if (run.weekday !== isoWeekday) continue;
      result.push({
        key: `${date}_${run.id}`,
        date,
        label: dateLabel.format(noon),
        run,
        slots: run.groups.map((group) => ({
          id: slotId(date, run.id, group.name),
          group,
        })),
      });
    }
  }
  return result;
}
