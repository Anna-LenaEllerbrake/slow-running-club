import { runs } from "./runs.js";

const SITE_URL = "https://slowrunningclub.de/";
const TIME_ZONE = "Europe/Berlin";

const weekdayNames = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

function pad(n) {
  return String(n).padStart(2, "0");
}

/** Kalenderdatum und Uhrzeit in Berlin für einen gegebenen Zeitpunkt. */
export function berlinParts(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    minutes: get("hour") * 60 + get("minute"),
  };
}

// 12 Uhr UTC liegt für jedes Berliner Kalenderdatum sicher außerhalb der DST-Umstellung (nachts).
export function berlinNoonUtc({ year, month, day }) {
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function berlinOffset(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    timeZoneName: "longOffset",
  }).formatToParts(date);
  const raw = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT+01:00";
  return raw.replace("GMT", "") || "+00:00";
}

export function addDays({ year, month, day }, amount) {
  const d = new Date(Date.UTC(year, month - 1, day + amount));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function toMinutes(time) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Nächster Termin am Wochentag; ist der heutige schon vorbei (ab `cutoff`), dann
 * nächste Woche. Abgesagte Termine des Laufs `runId` werden übersprungen.
 */
function nextOccurrence(isoWeekday, referenceDate, cutoff, runId, cancellations = []) {
  const now = berlinParts(referenceDate);
  const todayWeekday = berlinNoonUtc(now).getUTCDay(); // 0 = Sonntag
  const targetWeekday = isoWeekday % 7; // ISO 7 (Sonntag) -> 0
  let diff = (targetWeekday - todayWeekday + 7) % 7;
  if (diff === 0 && now.minutes >= toMinutes(cutoff)) diff = 7;
  for (
    let i = 0;
    i < 52 && cancellationFor(cancellations, runId, formatDate(addDays(now, diff)));
    i++
  ) {
    diff += 7;
  }
  return { date: addDays(now, diff), daysAway: diff };
}

/**
 * Die Absage für einen Lauf an einem Datum (JJJJ-MM-TT), sonst null.
 * `cancellations` ist eine Liste von { runId, date, reason } aus der Datenbank.
 */
export function cancellationFor(cancellations, runId, date) {
  return cancellations.find((c) => c.runId === runId && c.date === date) ?? null;
}

const shortDateLabel = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
});

/** Kurzes Datumslabel wie „Sa., 26.12.“ für ein Datum im Format JJJJ-MM-TT. */
export function shortLabel(date) {
  const [year, month, day] = date.split("-").map(Number);
  return shortDateLabel.format(berlinNoonUtc({ year, month, day }));
}

/** Absagen eines Laufs ab heute innerhalb der nächsten `days` Tage. */
export function upcomingCancellations(cancellations, runId, referenceDate = new Date(), days = 28) {
  const today = berlinParts(referenceDate);
  const from = formatDate(today);
  const to = formatDate(addDays(today, days));
  return cancellations
    .filter((c) => c.runId === runId && c.date >= from && c.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c) => ({ ...c, label: shortLabel(c.date) }));
}

export function formatDate({ year, month, day }) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function toDateTime(dateParts, time) {
  return `${formatDate(dateParts)}T${time}:00${berlinOffset(berlinNoonUtc(dateParts))}`;
}

function durationBetween(start, end) {
  const totalMinutes = toMinutes(end) - toMinutes(start);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `PT${hours ? `${hours}H` : ""}${minutes ? `${minutes}M` : ""}`;
}

/** Der nächste anstehende Lauf, mit lesbarem Tageslabel („Heute“, „Morgen“, „Montag, 1. Dezember“). */
export function nextRun(referenceDate = new Date(), cancellations = []) {
  const upcoming = runs
    .map((run) => ({
      run,
      ...nextOccurrence(run.weekday, referenceDate, run.startTime, run.id, cancellations),
    }))
    .sort((a, b) => a.daysAway - b.daysAway)[0];

  let dayLabel;
  if (upcoming.daysAway === 0) dayLabel = "Heute";
  else if (upcoming.daysAway === 1) dayLabel = "Morgen";
  else
    dayLabel = new Intl.DateTimeFormat("de-DE", {
      timeZone: "UTC",
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(berlinNoonUtc(upcoming.date));

  return { run: upcoming.run, dayLabel };
}

/**
 * Baut SportsEvent-JSON-LD für die kommenden Termine. Das Datum wird bei jedem
 * Seitenaufruf neu aus dem aktuellen Datum berechnet, damit es nie veraltet.
 */
export function buildRunEventSchema(referenceDate = new Date(), cancellations = []) {
  return runs.map((run) => {
    const { date: occurrence } = nextOccurrence(
      run.weekday,
      referenceDate,
      run.endTime,
      run.id,
      cancellations
    );
    const scheduleEnd = addDays(occurrence, 730); // rollierender 2-Jahres-Horizont
    const exceptDates = cancellations
      .filter((c) => c.runId === run.id && c.date > formatDate(occurrence))
      .map((c) => c.date);

    return {
      "@type": "SportsEvent",
      name: run.title,
      description: `${run.dayLabel}, ${run.timeLabel}. Treffpunkt: ${run.meetingPoint}.`,
      image: `${SITE_URL}logo.png`,
      startDate: toDateTime(occurrence, run.startTime),
      endDate: toDateTime(occurrence, run.endTime),
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      eventSchedule: {
        "@type": "Schedule",
        startDate: formatDate(occurrence),
        endDate: formatDate(scheduleEnd),
        repeatFrequency: "P1W",
        byDay: `https://schema.org/${weekdayNames[run.weekday]}`,
        startTime: `${run.startTime}:00`,
        duration: durationBetween(run.startTime, run.endTime),
        ...(exceptDates.length ? { exceptDate: exceptDates } : {}),
      },
      location: {
        "@type": "Place",
        name: run.meetingPoint,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Karlsruhe",
          addressCountry: "DE",
        },
      },
      organizer: { "@type": "SportsClub", name: "Slow Running Club", url: SITE_URL },
      performer: { "@type": "SportsTeam", name: "Slow Running Club", url: SITE_URL },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
        availability: "https://schema.org/InStock",
        url: SITE_URL,
        validFrom: formatDate(occurrence),
      },
    };
  });
}
