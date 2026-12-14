/**
 * Your version (Tim, 14 Dec 2026): a teacher who has printed or started teaching one copy of a booklet keeps opening that
 * copy, even after a newer one is published, until they choose another or "Always use the newest". The choice is a
 * site setting (libraryPins), so it follows the teacher between computers. A copy is named by its build stamp
 * (buildAt: the day it was made and its pupil file), which tells apart two copies made on one day.
 */
import { useCallback, useEffect, useState } from "react";
import { PIN_LIMIT, readSettings, rememberSetting, settingsKey, type LibraryPins } from "../site/siteSettings";
import { buildAt } from "./present/presentModel";
import type { LibraryFile, Resource } from "./model";

/** One copy of a booklet: the current one first, then each replaced one, newest first. */
export type Copy = { at: string; updated: string; files: LibraryFile[]; number?: number; note?: string; current: boolean };

export function copiesOf(r: Resource): Copy[] {
  return [
    { at: buildAt(r.updated, r.files), updated: r.updated, files: r.files, number: r.number, note: r.note, current: true },
    ...r.history.map((h) => ({ at: buildAt(h.updated, h.files), updated: h.updated, files: h.files, number: h.number, note: h.note, current: false })),
  ];
}

/** The copy this teacher chose, if it still exists; a pin to a copy that has gone falls back to the newest. */
export function pinnedCopy(r: Resource, pins: LibraryPins): Copy | undefined {
  const at = pins[r.id];
  return at ? copiesOf(r).find((c) => c.at === at) : undefined;
}

/** Sets or clears one pin, keeping the newest PIN_LIMIT choices. */
export function withPin(pins: LibraryPins, id: string, at: string | undefined): LibraryPins {
  const rest = Object.entries(pins).filter(([key]) => key !== id);
  const next = at ? [...rest, [id, at] as [string, string]] : rest;
  return Object.fromEntries(next.slice(-PIN_LIMIT));
}

/** This teacher's pins, kept in step with another tab or computer (the settings module announces each change). */
export function usePins(): [LibraryPins, (id: string, at: string | undefined) => void] {
  const [pins, setPins] = useState<LibraryPins>(() => readSettings().libraryPins ?? {});
  useEffect(() => {
    const key = settingsKey("libraryPins");
    const on = (e: StorageEvent) => { if (e.key === key) setPins(readSettings().libraryPins ?? {}); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  const pin = useCallback((id: string, at: string | undefined) => {
    const next = withPin(readSettings().libraryPins ?? {}, id, at);
    rememberSetting("libraryPins", Object.keys(next).length ? next : undefined);
    setPins(next);
  }, []);
  return [pins, pin];
}
