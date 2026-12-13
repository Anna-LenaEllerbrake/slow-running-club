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

export function slotId(date, runId, group) {
  return `${date}_${runId}_${group}`;
}

/** Heutiges Datum in Berlin als YYYY-MM-DD. */
export function todayInBerlin(referenceDate = new Date()) {
  return formatDate(berlinParts(referenceDate));
}

/**
 * Alle Termine der nächsten Wochen mit ihren Pacer-Plätzen, abgeleitet aus runs.js.
 * Jede Gruppe eines Laufs ist ein eigener Platz.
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
