/**
 * Save to my library (Tim, 29 Nov 2026): a teacher sends their own starter run to the Resource library for the
 * classes they name. The site keeps it and tells Tim (scripts/cloudflare/library-edits.mjs); once built, it shows
 * in that teacher's My silent starters and opens in Present. Nothing is added to the library from the page itself.
 */
import type { StarterRun } from "../../packages/resource-core/src/index";
import { siteBase } from "../site/routes";

export async function saveStarterToLibrary(run: StarterRun, classes: string, note: string, fetcher: typeof fetch = fetch) {
  let response: Response;
  try {
    response = await fetcher(`${siteBase()}api/library/edit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "starter", classes, note, source: JSON.stringify(run) }) });
  } catch {
    throw Error("The library could not be reached. Save the editable file and try again later.");
  }
  const reply = (await response.json().catch(() => ({}))) as { error?: string; alerted?: boolean };
  if (!response.ok) throw Error(reply.error ?? "The run could not be saved to the library. Save the editable file and send it to Tim.");
  return reply.alerted
    ? "Saved to the library. Tim has been told; it shows in your silent starters once it is built."
    : "Saved to the library. It shows in your silent starters once it is built.";
}
