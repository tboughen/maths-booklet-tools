import { describe, expect, it } from "vitest";
import { chooseRows } from "./modelLayout";

// Room for the two cards on a 1920 x 1080 screen in Present, and drawings in points (mm × 72 / 25.4).
const room = { width: 1560, height: 1054 }, pt = (mm: number) => (mm * 72) / 25.4;
const card = (w: number, h: number) => ({ width: pt(w), height: pt(h) });

describe("Model board layout (Tim, 15 Dec 2026)", () => {
  it("keeps half-page cards side by side", () => {
    expect(chooseRows(room, [card(92, 90), card(92, 112)])).toBeNull();
  });
  it("puts page-wide cards one above the other, each as tall as it needs", () => {
    const rows = chooseRows(room, [card(188, 61), card(188, 106)]);
    expect(rows).toMatch(/^minmax\(0, (\d+)fr\) minmax\(0, (\d+)fr\)$/);
    const [a, b] = [...rows!.matchAll(/(\d+)fr/g)].map((m) => Number(m[1]));
    expect(b).toBeGreaterThan(a);
  });
  it("stays side by side unless rows win clearly, and always beside the Working paper", () => {
    expect(chooseRows(room, [card(188, 96), card(188, 125)])).toBeNull();
    expect(chooseRows(room, [card(188, 61), null])).toBeNull();
    expect(chooseRows({ width: 0, height: 0 }, [card(188, 61), card(188, 61)])).toBeNull();
  });
});
