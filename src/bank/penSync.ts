/**
 * The pens on the site (scripts/cloudflare/pen-settings.mjs, behind staff sign-in), so each teacher's pens and
 * highlighters follow them between computers. Every call answers undefined when the site cannot be reached or saving
 * there is not available (a preview, a local copy, or signed out), and the pen carries on with this device's copy.
 */
import { siteBase } from "../site/routes";
import type { SavedPens } from "./annotations";

const url = () => `${siteBase()}api/pens`;
async function siteJson<T>(response: Response): Promise<T | undefined> {
  if (!response.ok || !/^application\/json/i.test(response.headers.get("Content-Type") || "")) {
    // Read the unwanted body (a sign-in page, or the site's page where saving is not available) to the end: a body left
    // unread keeps the request open in the browser, so the page never settles (the release gates wait for that).
    await response.arrayBuffer().catch(() => undefined);
    return undefined;
  }
  return (await response.json().catch(() => undefined)) as T | undefined;
}

/** The site's copy: null when the teacher has none yet. */
export async function loadPensSite(fetcher: typeof fetch = fetch): Promise<SavedPens | null | undefined> {
  try {
    const body = await siteJson<{ pens: SavedPens | null }>(await fetcher(url(), { cache: "no-store" }));
    if (!body || !("pens" in body)) return undefined;
    return body.pens && body.pens.schema === 1 && typeof body.pens.updated === "string" ? body.pens : null;
  } catch { return undefined; }
}

export async function savePensSite(pens: SavedPens, fetcher: typeof fetch = fetch) {
  try {
    const response = await fetcher(url(), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pens }), keepalive: true });
    return !!(await siteJson<{ ok: boolean }>(response))?.ok;
  } catch { return false; }
}
