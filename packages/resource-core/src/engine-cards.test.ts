import { describe, expect, it } from "vitest";
import { cardFamily, cardKey, engineCard, engineSet, familyCatalogue, levelText, rerollCard, searchFamilies } from "./engine-cards";
import { cardSchema, type Card } from "./schema";
import { validateStarterRun } from "./starter";
import { year9Run } from "./starter-fixtures";

const made = (x: Card | string | Card[]): Card => {
  if (typeof x === "string" || Array.isArray(x)) throw new Error(String(x));
  return x;
};

describe("question-engine cards in the builders", () => {
  it("lists every family in scheme order and finds them by objective or words", () => {
    const all = familyCatalogue();
    expect(all.length).toBeGreaterThan(50);
    expect(searchFamilies(all, "A4.05").every((f) => f.objective.startsWith("A4.05"))).toBe(true);
    expect(searchFamilies(all, "a4.05").length).toBeGreaterThan(0);
    expect(searchFamilies(all, "gradient").map((f) => f.id)).toContain("a7.03-gradient-grid");
    expect(searchFamilies(all, "")).toHaveLength(all.length);
  });

  it("saves where a card came from, and the same seed makes the same card", () => {
    const a = made(engineCard("a4.05-divide-powers", 2, { seed: "SEED7" }));
    const b = made(engineCard("a4.05-divide-powers", 2, { seed: "SEED7" }));
    expect(a).toEqual(b);
    expect(a.made).toMatchObject({ family: "a4.05-divide-powers", level: 2, seed: "SEED7" });
    expect(a.made?.key).toBeTruthy();
    expect(cardSchema.parse(a)).toEqual(a);
    expect(levelText(cardFamily(a)!.levels, 2)).toMatch(/^Level 2 of \d: /);
  });

  it("refuses a made field that is not a ref", () => {
    const card = { title: "", items: [{ type: "text", text: "x" }] };
    expect(cardSchema.safeParse({ ...card, made: { family: "a", version: 1, level: 1, seed: "S", extra: 1 } }).success).toBe(false);
    expect(cardSchema.safeParse({ ...card, made: { family: "a", version: 0, level: 1, seed: "S" } }).success).toBe(false);
  });

  it("New numbers keeps the level and never repeats the card; Easier and Harder move one level", () => {
    const a = made(engineCard("a4.05-divide-powers", 2, { seed: "SEED7" }));
    const again = made(rerollCard(a, 0));
    expect(again.made!.level).toBe(2);
    expect(cardKey(again)).not.toBe(cardKey(a));
    expect(made(rerollCard(a, 1)).made!.level).toBe(3);
    expect(made(rerollCard(a, -1)).made!.level).toBe(1);
    const easiest = made(engineCard("a4.05-divide-powers", 1));
    expect(rerollCard(easiest, -1)).toBe("This is the family's easiest level.");
    expect(rerollCard({ title: "", items: [{ type: "text", text: "x" }] }, 0)).toMatch(/not made by the question engine/);
  });

  it("keeps the card's place on the page and a template's layout", () => {
    const a = { ...made(engineCard("a7.03-gradient-grid", 1, { seed: "S1" })), stage: "B" };
    const b = made(rerollCard(a, 0));
    expect(b.stage).toBe("B");
    expect(b.items.map((i) => i.type)).toEqual(a.items.map((i) => i.type));
  });

  it("tries other seeds when a card does not fit, and says so when none does", () => {
    let calls = 0;
    const got = engineCard("a4.05-divide-powers", 1, { fits: () => ++calls > 3 });
    expect(typeof got).not.toBe("string");
    expect(engineCard("a4.05-divide-powers", 1, { fits: () => false })).toMatch(/none fits here/);
  });

  it("fills a slot in every starter with a planned set that a starter run accepts", () => {
    const cards = engineSet("a4.04-multiply-powers", [1, 1, 2, 2, 3, 3], { seed: "RUN1" });
    if (typeof cards === "string") throw new Error(cards);
    expect(new Set(cards.map((c) => cardKey(c))).size).toBe(6);
    for (let i = 1; i < cards.length; i++) expect(JSON.stringify(cards[i].items)).not.toBe(JSON.stringify(cards[i - 1].items));
    const run = structuredClone(year9Run);
    run.document.starters.forEach((s, i) => (s.cards[0] = cards[i]));
    expect(validateStarterRun(run).document.starters[5].cards[0].made?.level).toBe(3);
  });

  it("reports an unknown family", () => {
    expect(engineCard("no-such-family", 1)).toMatch(/no family/);
    expect(cardFamily({ title: "", items: [{ type: "text", text: "x" }], made: { family: "no-such", version: 1, level: 1, seed: "S" } })).toBeNull();
  });

  it("keeps a card's own key even when its template changed the draw, so New numbers never repeats it", () => {
    // A layout template can refuse draws the family's own card would take, so the seed alone is not the question.
    const base = made(engineCard("a7.03-gradient-grid", 1, { seed: "K8" }));
    for (let i = 0; i < 20; i++) {
      const next = made(rerollCard(base, 0));
      expect(next.made!.key).not.toBe(base.made!.key);
      expect(cardKey(next)).toBe(next.made!.key);
    }
  });

  it("asks for the same help again: a no-help starter card never comes back with the full frame", () => {
    const fits = () => true;
    const compact = made(engineCard("a4.05-divide-powers", 1, { compact: true, fits }));
    expect(compact.made!.help).toBe("none");
    for (let i = 0; i < 10; i++) expect(made(rerollCard(compact, 0, { compact: true, fits })).made!.help).toBe("none");
    // A family with no help option goes straight to its own card, quickly, after its first refusal.
    const t = Date.now();
    for (let i = 0; i < 5; i++) made(engineCard("a7.03-gradient-grid", 1, { compact: true }));
    expect(Date.now() - t).toBeLessThan(1500);
  });

  it("re-draws a place that does not fit without sharing an answer with its neighbours", () => {
    let n = 0;
    const cards = engineSet("a4.04-multiply-powers", [1, 1, 1, 1, 1, 1], { seed: "R2", compact: true, fits: (_c, p) => p !== 2 || ++n > 1 });
    if (typeof cards === "string") throw new Error(cards);
    expect(new Set(cards.map((c) => cardKey(c))).size).toBe(6);
  });
});

describe("engine refs in a lesson source (Booklet builder)", () => {
  it("finds the saved refs on their cards and keeps the made list in step with New numbers", async () => {
    const { a7Booklet } = await import("./booklet-fixtures");
    const { validateBooklet } = await import("./booklet");
    const { placeRefs, syncMade, itemsKey } = await import("./engine-cards");
    const card = made(engineCard("a4.04-multiply-powers", 2, { seed: "LIB1" }));
    const { made: ref, ...plain } = card;
    const booklet = structuredClone(a7Booklet);
    const lesson = booklet.document.lessons[0];
    const si = lesson.sections.findIndex((s) => s.cards.length > 0);
    lesson.sections[si].cards[0] = plain;
    const b = validateBooklet(booklet);
    const old = { lesson: lesson.code, family: "a7.03-gradient-grid", version: 99, level: 1, seed: "OLD" };
    const saved = [{ lesson: lesson.code, family: ref!.family, version: ref!.version, level: ref!.level, seed: ref!.seed, key: ref!.key }, old];
    const placed = placeRefs(b, saved);
    expect(placed.cards.get(itemsKey(plain))).toMatchObject({ family: "a4.04-multiply-powers", seed: "LIB1" });
    // A ref never found (an older family version) is kept as it was.
    expect(syncMade(b, saved, placed)).toEqual(saved);
    // Moving the card keeps its ref: it is known by its items.
    const moved = structuredClone(b);
    moved.document.lessons[0].sections[si].cards.reverse();
    expect(syncMade(validateBooklet(moved), saved, placed)).toEqual(saved);
    // New numbers on that card: the old ref no longer prints, the card's own ref takes its place.
    const next = made(rerollCard({ ...plain, made: placed.cards.get(itemsKey(plain)) }, 0));
    const after = structuredClone(b);
    after.document.lessons[0].sections[si].cards[0] = next;
    const synced = syncMade(validateBooklet(after), saved, placed);
    expect(synced).toHaveLength(2);
    expect(synced[0]).toEqual(old);
    expect(synced[1]).toMatchObject({ family: "a4.04-multiply-powers", seed: next.made!.seed, lesson: lesson.code });
  });

  it("asks a family with a starter form for it first, saves it, and New numbers asks for it again", () => {
    // Without a size check the first try (the starter form, answer beside the sketch) is taken.
    const card = made(engineCard("gm2.01-name-triangle", 1, { seed: "S", compact: true }));
    expect(card.made?.help).toBe("starter-beside");
    expect(card.title).toBe("Name this triangle.");
    expect(made(rerollCard(card, 0)).made?.help).toBe("starter-beside");
    // A family with no starter form never saves one.
    expect(made(engineCard("a4.05-divide-powers", 1, { seed: "S", compact: true })).made?.help).toBe("none");
  });
});
