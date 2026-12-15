import { describe, expect, it } from "vitest";
import { validateStarterRun } from "../../packages/resource-core/src/index";
import { year8Run, year9Run } from "../../packages/resource-core/src/starter-fixtures";
import { engineCard, engineSet, rerollCard } from "../../packages/resource-core/src/engine-cards";
import { addStarter, copySlotFromPrevious, copySlotToAll, fitsSlot, moveStarter, removeStarter, setSlotCards, setTemplate, familyPlaces } from "./edit";

const nine = () => validateStarterRun(structuredClone(year9Run));
const ok = <T,>(x: T | string): T => {
  if (typeof x === "string") throw Error(x);
  return x;
};

describe("starter run editing", () => {
  it("copies one starter's question to every starter, leaving the other slots alone", () => {
    const run = nine();
    const next = validateStarterRun(copySlotToAll(run, 2, 0));
    for (const s of next.document.starters) expect(s.cards[0]).toEqual(run.document.starters[2].cards[0]);
    expect(next.document.starters[0].cards[1]).toEqual(run.document.starters[0].cards[1]);
    expect(run.document.starters[0].cards[0]).not.toEqual(run.document.starters[2].cards[0]);
  });

  it("copies the previous starter's question into this one, and not before starter 1", () => {
    const run = nine();
    expect(ok(copySlotFromPrevious(run, 3, 5)).document.starters[3].cards[5]).toEqual(run.document.starters[2].cards[5]);
    expect(copySlotFromPrevious(run, 0, 0)).toMatch(/no starter before/);
  });

  it("adds a copy after a starter up to six, removes down to one, and moves starters", () => {
    expect(addStarter(nine(), 0)).toMatch(/holds 6/);
    const eight = validateStarterRun(structuredClone(year8Run));
    const two = ok(addStarter(eight, 0));
    expect(two.document.starters).toHaveLength(2);
    expect(two.document.starters[1]).toEqual(two.document.starters[0]);
    expect(removeStarter(eight, 0)).toMatch(/at least one/);
    const run = nine();
    const moved = ok(moveStarter(run, 1, 1));
    expect(moved.document.starters[2]).toEqual(run.document.starters[1]);
    expect(moveStarter(run, 0, -1)).toMatch(/already/);
  });

  it("changes template keeping questions in order, adding empty questions or dropping the last slots", () => {
    const eight = validateStarterRun(structuredClone(year8Run));
    const six = validateStarterRun(setTemplate(eight, "six"));
    expect(six.document.slots).toHaveLength(6);
    expect(six.document.starters[0].cards.slice(0, 4)).toEqual(eight.document.starters[0].cards);
    expect(six.document.starters[0].cards[5]).toEqual({ title: "", items: [{ type: "space", kind: "working", heightMm: 8 }] });
    const four = validateStarterRun(setTemplate(nine(), "four"));
    expect(four.document.starters.every((s) => s.cards.length === 4)).toBe(true);
    expect(four.document.slots.map((s) => s.icon)).toEqual(["pencil", "talk", "book", "puzzle"]);
    expect(four.document.slots[0].name).toBe("Multiply fractions");
  });

  it("puts question engine cards in a slot only when they fit it, in both copies", () => {
    const run = nine();
    const fits = fitsSlot(run, 0);
    // A booklet card with its full frame is too tall for a six-question slot; the least help fits.
    const full = ok(engineCard("a4.05-divide-powers", 1, { seed: "S" }));
    expect(fits(full)).toBe(false);
    const compact = ok(engineCard("a4.05-divide-powers", 1, { seed: "S", compact: true, fits }));
    expect(fits(compact)).toBe(true);
    expect(compact.made?.family).toBe("a4.05-divide-powers");
    expect(fits(ok(rerollCard(compact, 1, { compact: true, fits })))).toBe(true);
    // A true-size bearing drawing never fits a six-question slot, and the engine says so rather than shrink it.
    expect(engineCard("gm8.12-bearing-drawing", 1, { compact: true, fits })).toMatch(/none fits here/);
  });

  it("fills a slot in every starter from one family, keeping each starter's level", () => {
    const run = nine();
    const cards = ok(engineSet("sp3.06-not-event", [1, 1, 1, 3, 3, 3], { compact: true, fits: fitsSlot(run, 1) }));
    const next = validateStarterRun(ok(setSlotCards(run, 1, cards)));
    expect(next.document.starters.map((s) => s.cards[1].made?.level)).toEqual([1, 1, 1, 3, 3, 3]);
    expect(next.document.starters[0].cards[0]).toEqual(run.document.starters[0].cards[0]);
    expect(familyPlaces(next, 1, "sp3.06-not-event").map((p) => p.level)).toEqual([1, 1, 1, 3, 3, 3]);
    expect(familyPlaces(next, 0, "sp3.06-not-event")).toEqual([]);
    // A null leaves that starter's question alone (a hand-written question in a slot the engine fills elsewhere).
    const partial = validateStarterRun(ok(setSlotCards(run, 1, [cards[0], null, null, null, null, null])));
    expect(partial.document.starters[1].cards[1]).toEqual(run.document.starters[1].cards[1]);
    expect(setSlotCards(run, 1, cards.slice(0, 2))).toMatch(/2 questions for 6 starters/);
  });
});

describe("double slots and part (b) (Tim, 14 Dec 2026)", () => {
  it("makes a slot a double and single again, keeping the joined slot's questions", async () => {
    const { setSlotSpan } = await import("./edit");
    const { year8Run } = await import("../../packages/resource-core/src/starter-fixtures");
    const run = validateStarterRun(structuredClone(year8Run));
    const tall = setSlotSpan(run, 0, "tall");
    if (typeof tall === "string") throw Error(tall);
    expect(tall.document.slots[0].span).toBe("tall");
    expect(setSlotSpan(tall, 2, "wide")).toMatch(/joined into a double/);
    expect(setSlotSpan(run, 3, "tall")).toMatch(/bottom row/);
    const back = setSlotSpan(tall, 0, undefined);
    if (typeof back === "string") throw Error(back);
    expect(back.document.slots[0]).not.toHaveProperty("span");
    expect(back.document.starters[0].cards[2]).toEqual(run.document.starters[0].cards[2]);
  });

  it("gives a tall double a narrow ratio table on a six-question page, and a part (b) where one fits", async () => {
    const { engineCard, withPartB, rerollCard } = await import("../../packages/resource-core/src/engine-cards");
    const { year8Run, year9Run } = await import("../../packages/resource-core/src/starter-fixtures");
    const six = structuredClone(year9Run);
    six.document.template = "six";
    six.document.slots[0].span = "tall";
    const v = validateStarterRun(six);
    const density = engineCard("np17.02-density", 1, { seed: "d1", compact: true, fits: fitsSlot(v, 0) });
    if (typeof density === "string") throw Error(density);
    expect(JSON.stringify(density.items)).toContain('"narrow":true');
    // Without the double, the 73 mm table does not fit a 62 mm slot.
    expect(engineCard("np17.02-density", 1, { seed: "d1", compact: true, fits: fitsSlot(validateStarterRun(structuredClone(year9Run)), 0) })).toMatch(/none fits/);
    const four = structuredClone(year8Run);
    four.document.slots[0].span = "tall";
    const w = validateStarterRun(four);
    const round = engineCard("np3.08-rounds-to", 2, { seed: "d2", compact: true, fits: fitsSlot(w, 0) });
    if (typeof round === "string") throw Error(round);
    const two = withPartB(round, fitsSlot(w, 0));
    expect(two.made?.b).toBeTruthy();
    expect(two.items.map((i) => i.type)).toEqual(["part", "part"]);
    // New numbers keeps the part (b).
    const again = rerollCard(two, 0, { compact: true, fits: fitsSlot(w, 0) });
    if (typeof again === "string") throw Error(again);
    expect(again.made?.b).toBeTruthy();
    expect(again.items.map((i) => i.type)).toEqual(["part", "part"]);
  });
});
