/**
 * A family's sample sheet (docs/content/QUESTION-ENGINE.md): samples of every level drawn as booklet cards, answers
 * showing, each headed with its level and seed, for the automated sign-off's reviewer (signoff.ts).
 */
import type { Card } from "../schema";
import { validateBooklet, type Booklet } from "../booklet";
import { a7Booklet } from "../booklet-fixtures";
import { levelLabel, makeQuestion, type QuestionFamily } from "../engine/family";

export type SheetOptions = {
  /** Samples a level; 40 by default. */
  perLevel?: number;
  /** The card each level copies (the booklet's own question for that level), when it has one. */
  templates?: Record<number, Card>;
  /** Seeds start with this, so a sheet can be made again. */
  seedPrefix?: string;
  /** The year group on the cover ("Year 7"); the fixture's group when not given. */
  /** The year the family is taught in: the cover says "Year N" (the fixture's group otherwise). */
  year?: number;
};

/** Cards in each section of a sample sheet: 10, or 16 (a section's most) when a family has so many levels that sections
 * of 10 would pass a lesson's 20 sections (6 levels of 40 samples). */
export function sheetSectionSize(levels: number, perLevel: number): number {
  return levels * Math.ceil(perLevel / 10) > 20 ? 16 : 10;
}

/** A booklet with one section a level, its samples in two columns, ready for renderBooklet (view "answers"). */
export function sampleSheet<V>(family: QuestionFamily<V>, options: SheetOptions = {}): Booklet {
  const per = options.perLevel ?? 40;
  const lesson = a7Booklet.document.lessons[0];
  // A section holds at most 16 cards, so each level's samples go in sections of 10 (16 for many levels).
  const size = sheetSectionSize(family.levels.length, per);
  const sections = family.levels.flatMap((l) => {
    const cards = Array.from({ length: per }, (_, i) => {
      const seed = `${options.seedPrefix ?? "sheet"}-${l.level}-${i + 1}`;
      const q = makeQuestion(family, l.level, seed, { template: options.templates?.[l.level] });
      return { ...q.card, title: `Level ${l.level} · seed ${seed}` };
    });
    return Array.from({ length: Math.ceil(per / size) }, (_, k) => ({
      kind: "practice" as const,
      title: `${levelLabel(family, l.level)}: ${l.name}${per > size ? ` (${k + 1})` : ""}`,
      instruction: l.adds,
      columns: family.columns ?? 2,
      cards: cards.slice(k * size, k * size + size),
    }));
  });
  return validateBooklet({
    ...a7Booklet,
    document: {
      ...a7Booklet.document,
      ...(options.year ? { group: `Year ${options.year}` } : {}),
      group: options.year ? `Year ${options.year}` : a7Booklet.document.group,
      title: `${family.title} (${family.objective}): samples`,
      code: family.objective.split(".")[0],
      intro: undefined,
      retrieval: undefined,
      revision: undefined,
      coverNote: "Samples from the question engine.",
      lessons: [{ ...lesson, code: family.objective, objective: family.title, title: `${family.title}: ${per} samples a level`, keyIdea: "", didYouKnow: "", cover: undefined, sections }],
    },
  });
}
