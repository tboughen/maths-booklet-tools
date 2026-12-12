import { useEffect, useState } from "react";
import { siteBase } from "./routes";

/**
 * The teal count on the top bar's Resource library link: lessons the nightly run rebuilt from your
 * comments that you have not looked at yet (docs/content/RESOURCE-LIBRARY.md). The library page
 * announces each fresh count; other pages ask the Worker at most every five minutes a tab.
 */
export const REBUILT_EVENT = "mathsdock:library-rebuilt";
const KEY = "mathsdock.libraryRebuilt";
const FRESH_MS = 5 * 60_000;

function saved(): { n: number; at: number } | null {
  try { const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); return v && Number.isInteger(v.n) && v.n >= 0 && typeof v.at === "number" ? v : null; } catch { return null; }
}
export function announceRebuilt(n: number) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ n, at: Date.now() })); } catch { /* The count is only a convenience. */ }
  window.dispatchEvent(new CustomEvent(REBUILT_EVENT, { detail: n }));
}

export function useRebuiltCount(ask: boolean) {
  const [n, setN] = useState(() => saved()?.n ?? 0);
  useEffect(() => {
    const hear = (e: Event) => setN(Number((e as CustomEvent).detail) || 0);
    window.addEventListener(REBUILT_EVENT, hear);
    const last = saved();
    if (ask && (!last || Date.now() - last.at > FRESH_MS)) {
      fetch(`${siteBase()}api/library/feedback`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => announceRebuilt(body && Array.isArray(body.rebuilt) ? body.rebuilt.filter((x: { checked?: boolean }) => !x.checked).length : 0))
        // No count when feedback is off or the site runs without the Worker; ask again in five minutes.
        .catch(() => announceRebuilt(0));
    }
    return () => window.removeEventListener(REBUILT_EVENT, hear);
  }, [ask]);
  return n;
}
