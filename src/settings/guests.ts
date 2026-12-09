/**
 * Settings > Guests (Tim, 9 Dec 2026; docs/release/STAFF-SIGN-IN.md, Guests): the site admins give a teacher from
 * another school access until a last day. The site keeps the list and lets the guest through sign-in by itself.
 */
import { siteBase } from "../site/routes";

export type Guest = { email: string; until: string; addedBy: string; added: string; note?: string; papers?: boolean };
/** The list as the site gives it. `access` says whether the site can let guests through sign-in yet. */
export type GuestList = { guests: Guest[]; ended: Guest[]; version: string | null; today: string; defaultUntil: string; latestUntil: string; access?: "ready" | "synced" | "not-set-up" | "failed" };
export type GuestAnswer = { ok: true; list: GuestList } | { ok: false; error: string; stale?: boolean };

const endpoint = () => `${siteBase()}api/guests`;

async function answer(response: Response): Promise<GuestAnswer> {
  const body = await response.json().catch(() => ({})) as GuestList & { error?: string };
  if (response.ok && Array.isArray(body.guests)) return { ok: true, list: body };
  return { ok: false, error: body.error || "The guest list could not be reached just now.", stale: response.status === 409 };
}

export async function loadGuests(fetcher: typeof fetch = fetch): Promise<GuestAnswer> {
  try { return await answer(await fetcher(endpoint(), { cache: "no-store" })); } catch { return { ok: false, error: "The guest list could not be reached just now." }; }
}

/** Adds a guest, or changes their last day. */
export async function saveGuest(guest: { email: string; until: string; note?: string; papers?: boolean }, version: string | null, fetcher: typeof fetch = fetch): Promise<GuestAnswer> {
  try { return await answer(await fetcher(endpoint(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...guest, version }) })); } catch { return { ok: false, error: "The guest could not be saved just now." }; }
}

/** Ends a guest's access now and signs them out. */
/** `undo` takes back a guest just added by mistake, so they are not listed as ended. */
export async function endGuest(email: string, version: string | null, fetcher: typeof fetch = fetch, undo = false): Promise<GuestAnswer> {
  try { return await answer(await fetcher(endpoint(), { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, version, ...(undo ? { undo: true } : {}) }) })); } catch { return { ok: false, error: "The guest could not be removed just now." }; }
}

/** "Fri 8 Jan 2027" for a day "2027-01-08". */
export const dayName = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace(",", "");

/** What the page says about letting guests through sign-in. */
export function accessWords(access: GuestList["access"]): string {
  if (access === "not-set-up") return "Guests are listed here, but cannot sign in until guest sign-in is set up in Cloudflare (docs/release/STAFF-SIGN-IN.md).";
  if (access === "failed") return "Saved here, but Cloudflare did not take the change. It is tried again tonight; ask Claude if it keeps happening.";
  return "Guest sign-in is set up: each guest can sign in with a one-time code sent to their email.";
}
