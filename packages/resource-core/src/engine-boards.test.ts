import { describe, expect, it } from "vitest";
import { a7Booklet } from "./booklet-fixtures";
import { launchSpots, readLaunchSource, type Launch } from "./booklet-launch";
import { validateBooklet, type Booklet } from "./booklet";
import { engineBoards, placeEngineQuestions, type MadeRef } from "./engine-boards";
import { anotherWhiteboard } from "./engine-launch";
import { makeQuestion } from "./engine/family";
import { familyById } from "./families";
import type { Card } from "./schema";

const FAMILY = "a4.04-multiply-powers";
const family = familyById(FAMILY)!;
const SECTION = a7Booklet.document.lessons[0].sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");

/** The A7 fixture with its first Your turn replaced by engine questions: whole cards, then one card of parts a) b). */
function lesson() {
  const booklet = JSON.parse(JSON.stringify(a7Booklet)) as Booklet;
  const made: MadeRef[] = [];
  const note = (level: number, seed: string, template?: unknown) => {
    const q = makeQuestion(family, level, seed, template ? { template: template as Card } : {});
    made.push({ lesson: booklet.document.lessons[0].code, ...q.ref, key: family.key(q.values), answer: q.answer });
    return q.card;
  };
  const whole = [note(1, "T-1"), note(2, "T-2"), note(3, "T-3")];
  const parts = [note(1, "T-4", { title: "", items: [], form: "part" }), note(2, "T-5", { title: "", items: [], form: "part" })];
  const partCard = { title: "", items: [{ type: "text", text: "Simplify." }, ...parts.map((c) => ({ type: "part", text: (c.items[0] as { text: string }).text, items: c.items.slice(1) }))] } as unknown as Card;
  booklet.document.lessons[0].sections[SECTION].cards = [...whole, partCard];
  // A hand-written question earlier in the lesson with the same answer but other words, and a multiple choice whose
  // right option is number 1: neither is an engine question.
  const decoy = { title: "", items: [{ type: "text", text: "Work out 2 + 3 × 4." }, { type: "answerLine", prefix: "", suffix: "", answer: made[0].answer, inline: true }] };
  const choice = { title: "", items: [{ type: "text", text: "Which is right?" }, { type: "choice", mode: "letters", options: ["a", "b", "c"], answer: 1 }] };
  booklet.document.lessons[0].sections[0].cards.unshift(decoy as unknown as Card, choice as unknown as Card);
  return { booklet: validateBooklet(booklet), made };
}

describe("whiteboards on every engine question", () => {
  it("finds every engine question on the page: whole cards and parts", () => {
    const { booklet, made } = lesson();
    expect(placeEngineQuestions(booklet, made)).toEqual([
      { lesson: 0, section: SECTION, card: 0 }, { lesson: 0, section: SECTION, card: 1 }, { lesson: 0, section: SECTION, card: 2 },
      { lesson: 0, section: SECTION, card: 3, part: 1 }, { lesson: 0, section: SECTION, card: 3, part: 2 },
    ]);
  });

  it("gives each card a whiteboards-only launch at its question's level, offering only levels taught so far", () => {
    const { booklet, made } = lesson();
    const r = engineBoards({ booklet, made });
    expect(r.missing).toEqual([]);
    expect(r.added).toBe(4);
    expect(r.launches.map((l) => [l.card, l.made?.level, l.made?.maxLevel, l.whiteboards])).toEqual([[0, 1, 1, true], [1, 2, 2, true], [2, 3, 3, true], [3, 1, 3, true]]);
    for (const l of r.launches) expect(l.youDo).toHaveLength(10);
    // No whiteboard repeats a booklet question or another board's.
    const keys = r.launches.flatMap((l) => l.made!.youDo!.map((w) => family.key(makeQuestion(family, w.level, w.seed!, l.card === 3 ? {} : { template: booklet.document.lessons[0].sections[SECTION].cards[l.card] }).values)));
    expect(new Set(keys).size).toBe(keys.length);
    for (const m of made) expect(keys).not.toContain(m.key!);
  });

  it("keeps a hand-chosen launch on its card, and adds nothing when run again", () => {
    const { booklet, made } = lesson();
    const card = booklet.document.lessons[0].sections[SECTION].cards[0];
    const own: Launch = { lesson: 0, section: SECTION, card: 0, skill: "Own", instruction: "", iDo: card, weDo: card, youDo: [card] };
    const first = engineBoards({ booklet, made, launches: [own] });
    expect(first.launches[0]).toBe(own);
    expect(first.added).toBe(3);
    const again = engineBoards({ booklet, made, launches: first.launches });
    expect(again.added).toBe(0);
    expect(again.launches).toEqual(first.launches);
  });

  it("reports a question it cannot find, and one from a family version the app no longer has", () => {
    const { booklet, made } = lesson();
    const r = engineBoards({ booklet, made: [...made, { ...made[0], seed: "NOT-ON-THE-PAGE" }, { ...made[1], version: 99 }] });
    expect(r.missing.map((m) => m.ref.seed)).toEqual(["NOT-ON-THE-PAGE", "T-2"]);
  });

  it("puts Whiteboards on the question but no Model button: the skill's own launch keeps the Model", () => {
    const { booklet, made } = lesson();
    const source = readLaunchSource({ booklet, launches: engineBoards({ booklet, made }).launches })!;
    expect(source.launches).toHaveLength(4);
    const spots = launchSpots(source);
    expect(spots).toHaveLength(4);
    for (const s of spots) expect(s.model).toBeUndefined();
  });

  it("finds a question made with template options and keeps those options on its whiteboards", () => {
    // gm8.05 level 2 with the short map: the card is found only when the ref saves the option, and every whiteboard,
    // and any whiteboard made later on the board, is a short map too.
    const maps = familyById("gm8.05-map-scale")!;
    const booklet = JSON.parse(JSON.stringify(a7Booklet)) as Booklet;
    const options = { map: "short" };
    const q = makeQuestion(maps, 2, "OPT-1", { template: { title: "", items: [], ...options } as unknown as Card });
    booklet.document.lessons[0].sections[SECTION].cards = [q.card];
    const ref: MadeRef = { lesson: booklet.document.lessons[0].code, ...q.ref, key: maps.key(q.values), answer: q.answer };
    const valid = validateBooklet(booklet);
    expect(placeEngineQuestions(valid, [{ ...ref, options }])).toEqual([{ lesson: 0, section: SECTION, card: 0 }]);
    const r = engineBoards({ booklet: valid, made: [{ ...ref, options }] });
    expect(r.missing).toEqual([]);
    const launch = r.launches[0];
    expect(launch.made?.options).toEqual(options);
    const height = (c: Card) => ((c.items.find((i) => i.type === "diagram") as unknown as { diagram: { spec: { heightCm: number } } }).diagram.spec.heightCm);
    for (const c of launch.youDo) expect(height(c)).toBeLessThanOrEqual(3);
    for (const seed of ["a", "b", "c"]) expect(height(anotherWhiteboard(launch, 2, [], seed)!.card)).toBeLessThanOrEqual(3);
  });

  describe("questions a lesson laid out for its place (Dec 2026 library backfill)", () => {
    /** The A7 fixture with these cards as its first Your turn, and the refs of the questions they print. */
    const place = (cards: unknown[], refs: MadeRef[]) => {
      const booklet = JSON.parse(JSON.stringify(a7Booklet)) as Booklet;
      booklet.document.lessons[0].sections[SECTION].cards = cards as Card[];
      return placeEngineQuestions(validateBooklet(booklet), refs);
    };
    const made = (id: string, level: number, seed: string) => {
      const f = familyById(id)!;
      const q = makeQuestion(f, level, seed);
      return { q, ref: { lesson: a7Booklet.document.lessons[0].code, ...q.ref, key: f.key(q.values), answer: q.answer } as MadeRef };
    };
    const at = (card: number) => ({ lesson: 0, section: SECTION, card });

    it("finds a drawing whose words moved to the section (a saved booklet holds the drawing as an envelope)", () => {
      const { q, ref } = made("gm2.01-name-triangle", 2, "DRAW-1");
      const card = { title: "", items: q.card.items.filter((i) => i.type !== "text") };
      expect(place([card], [ref])).toEqual([at(0)]);
    });

    it("finds a compact card with no words by its answer line, and not a look-alike with another pair", () => {
      const { q, ref } = made("np3.04-compare", 3, "LINE-1");
      const line = q.card.items.find((i) => i.type === "answerLine")!;
      const other = { ...line, prefix: "1.11", suffix: "1.12" };
      const cards = [{ title: "", items: [{ type: "space", kind: "working", heightMm: 8 }, other] }, { title: "", items: [{ type: "space", kind: "working", heightMm: 8 }, line] }];
      expect(place(cards, [ref])).toEqual([at(1)]);
    });

    it("finds two questions printed as (i) and (ii) on one check-in card", () => {
      const a = made("a4.08-change-subject", 1, "CHK-1"), b = made("a4.08-change-subject", 2, "CHK-2");
      const words = (q: typeof a.q) => (q.card.items[0] as { text: string }).text;
      const lineOf = (q: typeof a.q) => q.card.items.find((i) => i.type === "answerLine")!;
      const card = { title: "", items: [{ type: "text", text: `(i) ${words(a.q)}` }, lineOf(a.q), { type: "text", text: `(ii) ${words(b.q)}` }, lineOf(b.q)] };
      expect(place([card], [a.ref, b.ref])).toEqual([at(0), at(0)]);
    });

    it("finds a question whose help lines were cut to fit, keeping only its own answers", () => {
      const { q, ref } = made("np3.13-check-answer", 3, "CUT-1");
      const lines = q.card.items.filter((i) => i.type === "answerLine");
      const card = { title: "", items: [...q.card.items.filter((i) => i.type === "text").slice(0, 2), ...lines.slice(-2)] };
      expect(place([card], [ref])).toEqual([at(0)]);
    });
  });
});
