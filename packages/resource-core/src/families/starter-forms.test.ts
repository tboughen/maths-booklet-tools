import { describe, expect, it } from "vitest";
import { FAMILIES } from "./index";
import { makeQuestion, familyLevels } from "../engine/family";
import { cardSchema, type Card } from "../schema";

// A silent-starter form only lays a card out for an A5 slot: the values, key and answer of a seed never change
// (so a family needs no new version for it), and the card still holds its hidden answers.
const starter = (beside: boolean) => ({ title: "", items: [], help: "none", starter: beside ? "beside" : true }) as unknown as Card;
/** Every hidden answer on a card, in order (answer lines, their blanks, table cells). */
const hidden = (card: Card): string => {
  const out: string[] = [];
  const walk = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    if (o.type === "diagram") return;
    // Model working in a working space (answers copy only) is not an answer: the starter form has no working space.
    if (o.type === "space") return;
    if (typeof o.answer === "string" && o.answer) out.push(o.answer);
    Object.values(o).forEach(walk);
  };
  walk(card.items);
  return out.join(" ");
};
const withStarter = Object.values(FAMILIES).filter((f) => f.starterForm);
/**
 * Levels whose starter form never changes the card: a number line pupils mark keeps its true size (Tim, 13 Dec 2026), so
 * only the family's reading levels have a form. Elsewhere a seed may keep its card (a reading line of 20 intervals stays
 * true size), but every other level uses the form for some seeds.
 */
const NO_FORM: Record<string, number[]> = {
  "np3.03-number-line": [3],
  // NP4 (19 Dec 2026): these levels' least-help card already fits a slot; the form changes only the family's other
  // levels (a list of fractions, working space, two answer rows).
  "np4.02-equivalent": [1, 2],
  "np4.07-fraction-of": [1, 2, 3],
  "np4.11-order-fractions": [2],
  "np4.12-order-fractions": [1, 2],
  "np4.13-order-mixed": [1],
  // ELC2: only the number line levels have a form (a 6.2 cm 0 to 10 line); the picture levels' cards already fit.
  "elc2.add": [1],
  "elc2.take-away": [1],
  "elc2.how-many-more": [1, 2],
  "elc2.add-or-take": [1],
  // NP15 (19 Dec 2026): level 1 circles direct or inverse for three situations; its card has no working space or help
  // to take away, so the starter form is the card itself.
  "np15.01-direct-or-inverse": [1],
  // NP5 (19 Dec 2026): every NP5 family with a form changes every level's card (question and answer lines only, no
  // working space, table or bar model). np5.11-recipe has no starter form: its recipe box alone is taller than a Year 7
  // four-question slot. np5.09-compare-ratio level 3 (two groups and a claim) has a form but fits no Year 7 slot.
};
/** Levels where only some seeds have the form (np3.03 level 4: a line worth 0.05 an interval has 20 intervals). */
const SOME_SEEDS: Record<string, number[]> = { "np3.03-number-line": [4] };

describe("silent-starter forms", () => {
  it("exist for the families laid out for starters so far", () => {
    expect(withStarter.map((f) => f.id).sort()).toEqual(expect.arrayContaining(["gm2.01-name-triangle", "np3.08-rounds-to", "np3.06-order-decimals", "np3.03-number-line"]));
  });
  for (const f of withStarter)
    it(`${f.id}: same values, key and answer as the family's own card`, () => {
      for (const { level } of familyLevels(f)) {
        let used = 0;
        for (let i = 0; i < 40; i++) {
          const plain = makeQuestion(f, level, `T${i}`, { template: { title: "", items: [], help: "none" } as unknown as Card });
          for (const beside of [false, true]) {
            const small = makeQuestion(f, level, `T${i}`, { template: starter(beside) });
            expect(f.key(small.values)).toBe(f.key(plain.values));
            expect(small.answer).toBe(plain.answer);
            // The form saves and reopens, and keeps every hidden answer.
            if (JSON.stringify(small.card) !== JSON.stringify(plain.card)) used++;
            const parsed = cardSchema.safeParse(small.card);
            expect(parsed.success, `${f.id} level ${level} T${i}: ${parsed.error?.issues[0]?.message}`).toBe(true);
            expect(hidden(small.card).replace(/[\s,]/g, "")).toBe(hidden(plain.card).replace(/[\s,]/g, ""));
          }
        }
        // The form is used (not the least-help card again): on every seed for most families, never where a level has none.
        if (NO_FORM[f.id]?.includes(level)) expect(used, `${f.id} level ${level}`).toBe(0);
        else if (SOME_SEEDS[f.id]?.includes(level)) expect(used, `${f.id} level ${level}`).toBeGreaterThan(0);
        else expect(used, `${f.id} level ${level}`).toBe(80);
      }
    });
});
