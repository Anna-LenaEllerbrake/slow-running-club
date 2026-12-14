const routeUrl = (query) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export const runs = [
  {
    id: "monday",
    title: "Slow Monday Run",
    dayLabel: "Montags",
    timeLabel: "18 Uhr",
    // ISO-Wochentag (1 = Montag … 7 = Sonntag) und Uhrzeiten für „Nächster Lauf“ und das JSON-LD-Eventschema
    weekday: 1,
    startTime: "18:00",
    endTime: "19:00",
    meetingPoint: "Haltestelle Europahalle/Europabad",
    routeUrl: routeUrl("Europahalle/Europabad Karlsruhe"),
    groups: [
      { name: "Easy", distance: "4 km", pace: "9:00 min/km" },
      { name: "Steady", distance: "5 km", pace: "7:30 min/km" },
    ],
    note: "Beide Gruppen starten gemeinsam, jede mit eigenem Guide.",
  },
  {
    id: "saturday",
    title: "Slow Saturday Long Run",
    dayLabel: "Samstags",
    timeLabel: "10 Uhr",
    weekday: 6,
    startTime: "10:00",
    endTime: "12:00",
    meetingPoint: "Café Nello",
    routeUrl: routeUrl("Café Nello Karlsruhe"),
    groups: [
      { name: "Easy", distance: "8 km", pace: "9:00 min/km" },
      { name: "Steady", distance: "8 km", pace: "7:30 min/km" },
    ],
    note: "Beide Gruppen starten gemeinsam. Danach gibt's Kaffee, wer mag, bleibt noch.",
  },
];

