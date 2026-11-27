const mapsSearch = (query) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

const mapsEmbed = (query) =>
  `https://maps.google.com/maps?q=${encodeURIComponent(query)}&hl=de&z=16&output=embed`;

export const runs = [
  {
    id: "monday",
    title: "Slow Monday Runs",
    day: "Montags, 18 Uhr",
    // ISO-Wochentag (1 = Montag … 7 = Sonntag) und Uhrzeiten fürs JSON-LD-Eventschema, siehe eventSchema.js
    weekday: 1,
    startTime: "18:00",
    endTime: "19:00",
    meetingPoint: "Haltestelle Europahalle/Europabad",
    mapsUrl: mapsSearch("Europahalle/Europabad Karlsruhe"),
    mapsEmbedUrl: mapsEmbed("Europahalle/Europabad Karlsruhe"),
    distance: "4 oder 5 km",
    groupsNote: "Beide Gruppen starten parallel um 18 Uhr — jede mit eigenem Guide.",
    groups: [
      {
        name: "Easy Pace Group",
        distance: "4 km",
        pace: "9:00 min/km",
      },
      {
        name: "Steady Pace Group",
        distance: "5 km",
        pace: "7:30 min/km",
      },
    ],
  },
  {
    id: "saturday",
    title: "Slow Saturday Long Run",
    day: "Samstags, 10 Uhr",
    weekday: 6,
    startTime: "10:00",
    endTime: "12:00",
    meetingPoint: "Café Nello, Karlsruhe",
    mapsUrl: mapsSearch("Café Nello Karlsruhe"),
    mapsEmbedUrl: mapsEmbed("Café Nello Karlsruhe"),
    distance: "8 km",
    pace: "08:30–09:30 min/km",
    afterRun:
      "Wir landen meist an einem Café — wer Lust hat, bleibt noch zum Quatschen. Gehen direkt danach ist natürlich auch völlig okay.",
  },
];
