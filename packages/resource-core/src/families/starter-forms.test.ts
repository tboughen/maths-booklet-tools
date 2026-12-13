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
    if (typeof o.answer === "string" && o.answer) out.push(o.answer);
    Object.values(o).forEach(walk);
  };
  walk(card.items);
  return out.join(" ");
};
const withStarter = Object.values(FAMILIES).filter((f) => f.starterForm);

describe("silent-starter forms", () => {
  it("exist for the families laid out for starters so far", () => {
    expect(withStarter.map((f) => f.id).sort()).toEqual(expect.arrayContaining(["gm2.01-name-triangle", "np3.08-rounds-to", "np3.06-order-decimals"]));
  });
  for (const f of withStarter)
    it(`${f.id}: same values, key and answer as the family's own card`, () => {
      for (const { level } of familyLevels(f))
        for (let i = 0; i < 40; i++) {
          const plain = makeQuestion(f, level, `T${i}`, { template: { title: "", items: [], help: "none" } as unknown as Card });
          for (const beside of [false, true]) {
            const small = makeQuestion(f, level, `T${i}`, { template: starter(beside) });
            expect(f.key(small.values)).toBe(f.key(plain.values));
            expect(small.answer).toBe(plain.answer);
            // The form is used (not the least-help card again), saves and reopens, and keeps every hidden answer.
            expect(JSON.stringify(small.card)).not.toBe(JSON.stringify(plain.card));
            const parsed = cardSchema.safeParse(small.card);
            expect(parsed.success, `${f.id} level ${level} T${i}: ${parsed.error?.issues[0]?.message}`).toBe(true);
            expect(hidden(small.card).replace(/[\s,]/g, "")).toBe(hidden(plain.card).replace(/[\s,]/g, ""));
          }
        }
    });
});
