/**
 * Vorlagen für die Benachrichtigungen aus den Backend-Funktionen:
 * Erinnerung an Pacer, Absage, zurückgenommene Absage und Hinweis an Admins.
 * Jede Vorlage liefert Betreff, HTML und eine Nur-Text-Fassung.
 */

import { button, details, escapeHtml, layout, p, SITE, small } from "./email-layout";

export type Mail = { subject: string; html: string; text: string };

export type RunInfo = {
  title: string;
  dateLabel: string; // „Mo., 15.12.“
  timeLabel: string; // „18 Uhr“
  meetingPoint: string;
};

export type GroupInfo = { name: string; distance?: string; pace?: string };

const PLAN_URL = `${SITE}/squad`;

const groupLabel = (g: GroupInfo) =>
  g.distance && g.pace ? `${g.name} · ${g.distance} · ${g.pace}` : g.name;

const listNames = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} und ${names.at(-1)}`;

const greeting = (name: string) => (name ? `Hallo ${name},` : "Hallo,");

const footerText = (note: string) =>
  `\n\n${note}\n\nSlow Running Club Karlsruhe · ${SITE}\nFragen? Antworte einfach auf diese Mail.`;

export function reminderMail({
  name,
  run,
  group,
}: {
  name: string;
  run: RunInfo;
  group: GroupInfo;
}): Mail {
  const when = `${run.dateLabel}, ${run.timeLabel}`;
  const note =
    "Du bekommst diese Erinnerung, weil du sie im Pacer-Plan eingeschaltet hast. Unter „Einstellungen“ kannst du sie jederzeit wieder ausschalten.";
  return {
    subject: `Erinnerung: Du pacest morgen um ${run.timeLabel}`,
    html: layout({
      preheader: `${run.title}, ${when}, ${run.meetingPoint}`,
      heading: "Morgen bist du Pacer!",
      body:
        p(`${escapeHtml(greeting(name))} danke, dass du morgen eine Gruppe führst. Hier noch einmal alles auf einen Blick:`) +
        details([
          ["Lauf", escapeHtml(run.title)],
          ["Wann", escapeHtml(when)],
          ["Treffpunkt", escapeHtml(run.meetingPoint)],
          ["Deine Gruppe", escapeHtml(groupLabel(group))],
        ]) +
        p("Du kannst doch nicht? Dann trag dich bitte im Pacer-Plan aus, damit wir Ersatz finden.") +
        button(PLAN_URL, "Zum Pacer-Plan") +
        small(note),
    }),
    text:
      `${greeting(name)}\n\ndanke, dass du morgen eine Gruppe führst.\n\n` +
      `Lauf: ${run.title}\nWann: ${when}\nTreffpunkt: ${run.meetingPoint}\nDeine Gruppe: ${groupLabel(group)}\n\n` +
      `Du kannst doch nicht? Dann trag dich bitte im Pacer-Plan aus, damit wir Ersatz finden: ${PLAN_URL}` +
      footerText(note),
  };
}

export function cancellationMail({
  name,
  run,
  groups,
  reason,
}: {
  name: string;
  run: RunInfo;
  groups: string[];
  reason?: string | null;
}): Mail {
  const when = `${run.dateLabel}, ${run.timeLabel}`;
  const groupText = `Du warst dort als Pacer für ${listNames(groups)} eingetragen. Du musst nichts weiter tun.`;
  const note = "Diese Mail bekommst du, weil du für diesen Lauf eingetragen warst.";
  return {
    subject: `Abgesagt: ${run.title} am ${run.dateLabel}`,
    html: layout({
      preheader: reason ? `Grund: ${reason}` : `${run.title}, ${when} fällt aus.`,
      heading: "Der Lauf fällt aus",
      body:
        p(`${escapeHtml(greeting(name))} der ${escapeHtml(run.title)} am ${escapeHtml(when)} fällt aus.`) +
        (reason ? details([["Grund", escapeHtml(reason)]]) : "") +
        p(escapeHtml(groupText)) +
        p("Danke, dass du dich eingetragen hattest. Bis zum nächsten Lauf!") +
        small(note),
    }),
    text:
      `${greeting(name)}\n\nder ${run.title} am ${when} fällt aus.\n` +
      (reason ? `Grund: ${reason}\n` : "") +
      `\n${groupText}\n\nDanke, dass du dich eingetragen hattest. Bis zum nächsten Lauf!` +
      footerText(note),
  };
}

export function reinstatedMail({
  name,
  run,
  groups,
}: {
  name: string;
  run: RunInfo;
  groups: string[];
}): Mail {
  const when = `${run.dateLabel}, ${run.timeLabel}`;
  const groupText = `Du bist weiterhin als Pacer für ${listNames(groups)} eingetragen.`;
  const note = "Diese Mail bekommst du, weil du für diesen Lauf eingetragen bist.";
  return {
    subject: `Findet doch statt: ${run.title} am ${run.dateLabel}`,
    html: layout({
      preheader: `Die Absage für ${when} wurde zurückgenommen.`,
      heading: "Der Lauf findet doch statt",
      body:
        p(`${escapeHtml(greeting(name))} die Absage für den ${escapeHtml(run.title)} am ${escapeHtml(when)} wurde zurückgenommen. Der Lauf findet wie geplant statt.`) +
        p(escapeHtml(groupText)) +
        p("Falls du inzwischen etwas anderes vorhast, trag dich bitte im Pacer-Plan aus.") +
        button(PLAN_URL, "Zum Pacer-Plan") +
        small(note),
    }),
    text:
      `${greeting(name)}\n\ndie Absage für den ${run.title} am ${when} wurde zurückgenommen. Der Lauf findet wie geplant statt.\n\n` +
      `${groupText}\n\nFalls du inzwischen etwas anderes vorhast, trag dich bitte im Pacer-Plan aus: ${PLAN_URL}` +
      footerText(note),
  };
}

export type OpenRun = { run: RunInfo; dayWord: string; groups: GroupInfo[] };

export function adminGapMail({ name, items }: { name: string; items: OpenRun[] }): Mail {
  const groupCount = items.reduce((sum, item) => sum + item.groups.length, 0);
  const subject =
    items.length === 1
      ? `Noch kein Pacer: ${items[0].run.title} am ${items[0].run.dateLabel}`
      : `Noch ${groupCount} Gruppen ohne Pacer`;
  const line = (item: OpenRun) =>
    `${item.run.title} ${item.dayWord} (${item.run.dateLabel}, ${item.run.timeLabel})`;
  const note =
    "Diese Mail bekommen alle Admins, wenn 2 Tage oder 1 Tag vor einem Lauf eine Gruppe noch keinen Pacer hat.";
  return {
    subject,
    html: layout({
      preheader: items.map(line).join(" · "),
      heading: groupCount === 1 ? "Eine Gruppe hat noch keinen Pacer" : `${groupCount} Gruppen haben noch keinen Pacer`,
      body:
        p(`${escapeHtml(greeting(name))} für diese Läufe ist noch nicht jede Gruppe besetzt:`) +
        items
          .map((item) =>
            details([
              [escapeHtml(line(item)), item.groups.map((g) => escapeHtml(groupLabel(g))).join("<br>")],
            ])
          )
          .join("") +
        p("Vielleicht kann jemand aus dem Squad einspringen, oder ihr legt Gruppen zusammen.") +
        button(PLAN_URL, "Zum Pacer-Plan") +
        small(note),
    }),
    text:
      `${greeting(name)}\n\nfür diese Läufe ist noch nicht jede Gruppe besetzt:\n\n` +
      items.map((item) => `${line(item)}\n${item.groups.map((g) => `- ${groupLabel(g)}`).join("\n")}`).join("\n\n") +
      `\n\nVielleicht kann jemand aus dem Squad einspringen, oder ihr legt Gruppen zusammen: ${PLAN_URL}` +
      footerText(note),
  };
}
