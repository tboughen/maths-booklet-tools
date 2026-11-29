import { useSyncExternalStore } from "react";

/**
 * Coloured overlays, shared by the Question Bank and Present. Teachers keep a short list of overlay colours they can
 * alter, remove and add to, as with the pens (Tim, 29 Nov 2026); the list starts with four pale colours. The chosen
 * overlay is "off" or one colour, saved on this computer ("qb-overlay"); the list is saved as "qb-overlays".
 */
export type Overlay = string;
export const DEFAULT_OVERLAYS = ["#FFF8CF", "#EDF7FB", "#EEF8ED", "#F4EFFB"];
/** Pale colours offered when altering or adding an overlay. */
export const OVERLAY_PALETTE = ["#FFF8CF", "#FFF1C2", "#FDE7D3", "#FBE3E8", "#F4EFFB", "#E8E4FA", "#EDF7FB", "#DDEFFA", "#E2F6F3", "#EEF8ED", "#E7F3D8", "#F1F1EE"];
const NAMES: Record<string, string> = { "#FFF8CF": "Yellow", "#EDF7FB": "Blue", "#EEF8ED": "Green", "#F4EFFB": "Lilac", "#FFF1C2": "Cream", "#FDE7D3": "Peach", "#FBE3E8": "Pink", "#E8E4FA": "Lavender", "#DDEFFA": "Sky", "#E2F6F3": "Aqua", "#E7F3D8": "Mint", "#F1F1EE": "Grey" };
const OLD_NAMES: Record<string, string> = { yellow: "#FFF8CF", blue: "#EDF7FB", green: "#EEF8ED", lilac: "#F4EFFB" };
const HEX = /^#[0-9A-F]{6}$/;
export const normalColour = (value: unknown): string | undefined => typeof value === "string" ? (OLD_NAMES[value] ?? (HEX.test(value.toUpperCase()) ? value.toUpperCase() : undefined)) : undefined;
export const overlayName = (o: Overlay) => o === "off" ? "Off" : NAMES[o] ?? `Colour ${o}`;
export const overlayColour = (o: Overlay | undefined): string | undefined => !o || o === "off" ? undefined : normalColour(o);

export function overlayPreference(): Overlay {
  try { const o = normalColour(localStorage.getItem("qb-overlay")); return o && snapshot().includes(o) ? o : "off"; } catch { return "off"; }
}

function readList(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem("qb-overlays") ?? "null");
    const list = Array.isArray(saved) ? [...new Set(saved.map(normalColour).filter((c): c is string => !!c))] : [];
    return list.length ? list.slice(0, 12) : DEFAULT_OVERLAYS;
  } catch { return DEFAULT_OVERLAYS; }
}

// One list for every control on the page, so the Question Bank's two palettes (inline and in the View menu) agree.
let list: string[] | undefined;
const listeners = new Set<() => void>();
const snapshot = () => (list ??= readList());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
export function setOverlayList(next: string[]) {
  list = next.length ? next : DEFAULT_OVERLAYS;
  try { localStorage.setItem("qb-overlays", JSON.stringify(list)); } catch { /* Optional device preference. */ }
  listeners.forEach(l => l());
}
export const useOverlayList = () => useSyncExternalStore(subscribe, snapshot, () => DEFAULT_OVERLAYS);
/** For tests: forget the list read from storage. */
export const resetOverlayList = () => { list = undefined; listeners.forEach(l => l()); };
