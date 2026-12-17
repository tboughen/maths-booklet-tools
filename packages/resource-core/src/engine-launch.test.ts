import { describe, expect, it } from "vitest";
import { launchSchema, type Launch } from "./booklet-launch";
import { anotherWhiteboard, launchFamily, launchLevels, whiteboardLevel } from "./engine-launch";
import { q1Template, q17Template } from "./families/a7-03-fixtures";
import { rateTemplate } from "./families/a7-10-fixtures";

const launch = (card: unknown, made?: Launch["made"]): Launch =>
  launchSchema.parse({ section: 0, card: 0, iDo: card, weDo: card, youDo: [card, card], ...(made ? { made } : {}) });

describe("whiteboards from the question engine", () => {
  it("needs a launch that names a family the app knows", () => {
    expect(launchFamily(launch(q1Template))).toBeNull();
    expect(launchFamily(launch(q1Template, { family: "no-such-family", version: 1, level: 1 }))).toBeNull();
    expect(launchFamily(launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 9 }))).toBeNull();
    expect(launchFamily(launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 2 }))?.levels).toHaveLength(4);
  });

  it("rejects a malformed made field", () => {
    expect(() => launch(q1Template, { family: "a7.03-gradient-grid", version: 0, level: 1 })).toThrow();
    expect(launchSchema.safeParse({ section: 0, card: 0, iDo: q1Template, weDo: q1Template, youDo: [q1Template], made: { family: "x", version: 1, level: 1, extra: 1 } }).success).toBe(false);
  });

  it("offers only the levels the launch's layout can hold", () => {
    const q1 = launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 1 });
    const q17 = launch(q17Template, { family: "a7.03-gradient-grid", version: 1, level: 4 });
    expect(launchLevels(q1).map((l) => l.level)).not.toContain(4);
    expect(launchLevels(q17).map((l) => l.level)).toContain(4);
    expect(anotherWhiteboard(q1, 4, [], "x")).toBeNull();
  });

  it("makes the same whiteboard from the same seed, and never one to avoid", () => {
    const l = launch(rateTemplate, { family: "a7.10-section-rate", version: 1, level: 1, youDo: [{ level: 1, seed: "A" }, { level: 2, seed: "B" }] });
    const a = anotherWhiteboard(l, 2, [], "SEED1")!, b = anotherWhiteboard(l, 2, [], "SEED1")!;
    expect(a.card).toEqual(b.card);
    expect(a.ref).toEqual({ family: "a7.10-section-rate", version: 1, level: 2, seed: "SEED1" });
    expect(anotherWhiteboard(l, 2, [a.key], "SEED1")!.key).not.toBe(a.key);
    expect(whiteboardLevel(l, 2)).toBe(2);
    expect(whiteboardLevel(l, 9)).toBe(1);
  });
});

describe("whiteboards from the question engine never repeat the launch's own", () => {
  it("avoids the saved whiteboards and drops levels made by another version", async () => {
    const { savedWhiteboardKeys } = await import("./engine-launch");
    const youDo = [{ level: 3, seed: "A" }, { level: 3, seed: "B" }];
    const l = launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 3, youDo });
    const saved = savedWhiteboardKeys(l);
    expect(saved).toHaveLength(2);
    for (let i = 0; i < 20; i++) expect(saved).not.toContain(anotherWhiteboard(l, 3, [], `S${i}`)?.key);
    const old = launch(q1Template, { family: "a7.03-gradient-grid", version: 99, level: 3, youDo });
    expect(savedWhiteboardKeys(old)).toEqual([]);
    expect(whiteboardLevel(old, 1)).toBeNull();
  });
});

describe("whiteboards written before the engine", () => {
  it("keep their cards and take a level without a seed", () => {
    const l = launch(rateTemplate, { family: "a7.10-section-rate", version: 1, level: 1, youDo: [{ level: 1 }, { level: 2 }] });
    expect(whiteboardLevel(l, 2)).toBe(2);
    expect(anotherWhiteboard(l, 2, [], "S")).not.toBeNull();
  });
});

describe("only levels taught so far", () => {
  it("never offers a level above made.maxLevel", () => {
    const l = launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 1, maxLevel: 2 });
    expect(launchLevels(l).map((x) => x.level)).toEqual([1, 2]);
    const open = launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 1 });
    expect(launchLevels(open).map((x) => x.level)).toEqual([1, 2, 3]);
  });
});

describe("Less help on a board (Tim, 17 Dec 2026)", () => {
  it("steps full help to headings only to none, keeping the numbers", async () => {
    const { launchHelps, sameWhiteboard, remadeWhiteboard } = await import("./engine-launch");
    const { makeQuestion } = await import("./engine/family");
    const { familyById } = await import("./families");
    const family = familyById("a4.04-multiply-powers")!;
    const card = makeQuestion(family, 2, "T").card;
    const l = launch(card, { family: family.id, version: family.version, level: 2, youDo: [{ level: 2, seed: "A" }, { level: 2 }] });
    expect(launchHelps(l)).toEqual({ own: "full", less: ["frame", "none"] });
    const frame = sameWhiteboard(l, 1, "frame")!, none = sameWhiteboard(l, 1, "none")!;
    const full = remadeWhiteboard(l, frame.ref, "full")!;
    expect(new Set([frame.key, none.key, full.key]).size).toBe(1);
    expect(new Set([frame.card, none.card, full.card].map((c) => JSON.stringify(c))).size).toBe(3);
    // A whiteboard with no seed cannot be made again: the board makes a new question at that help instead.
    expect(sameWhiteboard(l, 2, "none")).toBeNull();
    expect(anotherWhiteboard(l, 2, [], "S", "none")).not.toBeNull();
    // Printed with headings only, only "none" is less.
    expect(launchHelps(launch(card, { family: family.id, version: family.version, level: 2, options: { help: "frame" } }))?.less).toEqual(["none"]);
    // Printed with no help: nothing to take away, so no button.
    expect(launchHelps(launch(card, { family: family.id, version: family.version, level: 2, options: { help: "none" } }))).toBeNull();
  });

  it("is not offered where the family has no help levels", async () => {
    const { launchHelps } = await import("./engine-launch");
    expect(launchHelps(launch(q1Template, { family: "a7.03-gradient-grid", version: 1, level: 1 }))).toBeNull();
    expect(launchHelps(launch(q1Template))).toBeNull();
  });
});
