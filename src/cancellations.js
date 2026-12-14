import { useEffect, useState } from "preact/hooks";
import { todayInBerlin } from "./roster.js";

// Zugangsdaten zur Datenbank aus dem Backend-Deployment. Fehlt die Datei (lokal
// ohne Backend), zeigt die Startseite einfach keine Absagen an.
const outputs = Object.values(
  import.meta.glob("../amplify_outputs.json", { eager: true, import: "default" })
)[0];

const QUERY = `query ($filter: ModelRunCancellationFilterInput, $nextToken: String) {
  listRunCancellations(filter: $filter, limit: 1000, nextToken: $nextToken) {
    items { date runId reason }
    nextToken
  }
}`;

/**
 * Lädt alle Absagen ab `fromDate` (JJJJ-MM-TT) mit dem öffentlichen, rein
 * lesenden API-Schlüssel. Bewusst ohne Amplify-SDK, damit die Startseite klein
 * bleibt und für Besucher*innen keine Anmeldung oder Kennung entsteht.
 */
export async function fetchCancellations(fromDate, config = outputs?.data) {
  if (!config?.url || !config?.api_key) return [];
  const items = [];
  let nextToken = null;
  do {
    const response = await fetch(config.url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": config.api_key },
      body: JSON.stringify({
        query: QUERY,
        variables: { filter: { date: { ge: fromDate } }, nextToken },
      }),
    });
    const body = await response.json();
    if (!response.ok || body.errors?.length) {
      throw new Error(body.errors?.[0]?.message ?? `HTTP ${response.status}`);
    }
    items.push(...body.data.listRunCancellations.items);
    nextToken = body.data.listRunCancellations.nextToken;
  } while (nextToken);
  return items;
}

/** Absagen ab heute; bis sie geladen sind (oder wenn das Laden scheitert) eine leere Liste. */
export function useCancellations() {
  const [cancellations, setCancellations] = useState([]);
  useEffect(() => {
    fetchCancellations(todayInBerlin())
      .then(setCancellations)
      .catch(() => {});
  }, []);
  return cancellations;
}
