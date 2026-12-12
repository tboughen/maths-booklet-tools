/**
 * Question-engine cards for the builders (docs/content/QUESTION-ENGINE.md, "Questions in the builders"). The Starter,
 * Worksheet and Booklet builders put a family's question on a card, and on any card the engine made they offer New
 * numbers, Easier and Harder. The card keeps where it came from (`made`), so it can be made again or reported; opening a
 * saved card never makes it again. Loaded only when a teacher uses these controls (the families are large).
 */
import { EngineError, familyLevels, makeQuestion, makeQuestionAvoiding, makeSet, type FamilyLevel, type MadeQuestion, type QuestionFamily } from "./engine/family";
import { newSeed } from "./engine/random";
import { FAMILIES, familyById } from "./families";
import type { Card } from "./schema";

export type Made = NonNullable<Card["made"]>;

/** One family as a picker lists it. */
export type CatalogueFamily = { id: string; objective: string; title: string; levels: readonly FamilyLevel[] };

/** Every family, in scheme order (objective, then id). */
export function familyCatalogue(): CatalogueFamily[] {
  return Object.values(FAMILIES)
    .map((f) => ({ id: f.id, objective: f.objective, title: f.title, levels: f.levels }))
    .sort((a, b) => a.objective.localeCompare(b.objective, "en", { numeric: true }) || a.id.localeCompare(b.id));
}

/** Families whose objective, title or id holds every word of the search ("A4.05", "gradient", "gm8 bearing"). */
export function searchFamilies(catalogue: readonly CatalogueFamily[], search: string): CatalogueFamily[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...catalogue];
  return catalogue.filter((f) => {
    const hay = `${f.objective} ${f.title} ${f.id} ${f.levels.map((l) => l.name).join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** The family that made a card, its levels and the card's level; null when the app has no such family. */
export function cardFamily(card: Card): { family: QuestionFamily<unknown>; levels: readonly FamilyLevel[]; level: number; current: boolean } | null {
  if (!card.made) return null;
  const family = familyById(card.made.family);
  if (!family) return null;
  const levels = familyLevels(family);
  return { family, levels, level: Math.min(Math.max(card.made.level, 1), levels.length), current: card.made.version === family.version };
}

/** "Level 2 of 4: Fraction gradients". */
export function levelText(levels: readonly FamilyLevel[], level: number): string {
  return `Level ${level} of ${levels.length}${levels[level - 1] ? `: ${levels[level - 1].name}` : ""}`;
}

const withMade = (q: MadeQuestion<unknown>): Card => ({ ...q.card, made: { ...q.ref } });

const reason = (e: unknown) => (e instanceof EngineError ? `${e.message} ${e.reasons.slice(0, 2).join("; ")}` : e instanceof Error ? e.message : String(e));

/**
 * A card from a family at a level: the family's own card (no template), with `made` saved. `fits` can refuse a card
 * (too big for its slot, say): the engine then tries other seeds, and says so when none fits. A message on failure.
 */
/**
 * Templates that ask a family for its least help (steps, tables and frames left for the pupil), most compact first,
 * then the family's own card. Families without a `help` option ignore or refuse them. A silent starter's small slots
 * use these: retrieval, not a first lesson, so no worked frame is needed.
 */
export const COMPACT: readonly (Card | undefined)[] = [
  { title: "", items: [], help: "none" } as unknown as Card,
  { title: "", items: [], help: "frame" } as unknown as Card,
  undefined,
];

export function engineCard(familyId: string, level: number, options: { seed?: string; avoid?: Iterable<string>; template?: Card; compact?: boolean; fits?: (card: Card) => boolean } = {}): Card | string {
  const family = familyById(familyId);
  if (!family) return `The question engine has no family "${familyId}".`;
  const seed = options.seed ?? newSeed();
  const tries = options.fits ? 8 : 1;
  const templates = options.compact ? COMPACT : [options.template];
  let last = "";
  for (let i = 0; i < tries; i++) {
    for (const template of templates) {
      try {
        const q = makeQuestionAvoiding(family, level, i ? `${seed}.f${i}` : seed, { template, avoid: options.avoid });
        const card = withMade(q);
        if (!options.fits || options.fits(card)) return card;
        last = "too big";
      } catch (e) {
        last = reason(e);
      }
    }
  }
  return last === "too big" ? `${family.title}: ${tries} questions tried at level ${level} and none fits here. Try another level or family.` : `${family.title}: ${last}`;
}

/** The key of the question a card holds, when its ref still makes it (for avoiding repeats). */
export function cardKey(card: Card): string | null {
  const got = cardFamily(card);
  if (!got || !got.current) return null;
  try {
    const q = makeQuestion(got.family, card.made!.level, card.made!.seed);
    return got.family.key(q.values);
  } catch {
    return null;
  }
}

/**
 * New numbers for a card the engine made: a new seed at the same level (`by` 0), one level easier (-1) or harder (+1).
 * The card is its own template, so a card made from a booklet's Q1 keeps that layout; a template the family refuses
 * falls back to the family's own card (or, with `compact`, its least help first). `avoid` holds questions not to repeat (the card's own is always avoided).
 */
export function rerollCard(card: Card, by: -1 | 0 | 1, options: { avoid?: Iterable<string>; compact?: boolean; fits?: (card: Card) => boolean } = {}): Card | string {
  const got = cardFamily(card);
  if (!got) return "This card was not made by the question engine, or its family is no longer in the app.";
  const level = got.level + by;
  if (level < 1) return "This is the family's easiest level.";
  if (level > got.levels.length) return "This is the family's hardest level.";
  const avoid = new Set(options.avoid ?? []);
  const own = cardKey(card);
  if (own) avoid.add(own);
  const template: Card = { title: card.title, items: card.items, ...(card.wide ? { wide: true as const } : {}) };
  let made = engineCard(got.family.id, level, { avoid, template, fits: options.fits });
  if (typeof made === "string") made = engineCard(got.family.id, level, { avoid, fits: options.fits, compact: options.compact });
  if (typeof made === "string") return made;
  // A card's place on the page (its stage band, tall layout) is the teacher's, not the family's.
  const { stage, tall, tallSide, newStep } = card;
  return { ...made, ...(stage ? { stage } : {}), ...(tall ? { tall } : {}), ...(tallSide ? { tallSide } : {}), ...(newStep ? { newStep } : {}) };
}

/**
 * One family's questions for several places at once (a slot in every starter of a run): a planned set, so nothing
 * repeats and next-door questions never share an answer. `fits` is checked on each card; a card that does not fit is
 * drawn again on its own (still no repeats), and a place where nothing fits draws the set again, a few times.
 */
export function engineSet(familyId: string, levels: readonly number[], options: { seed?: string; avoid?: Iterable<string>; compact?: boolean; fits?: (card: Card, place: number) => boolean } = {}): Card[] | string {
  const family = familyById(familyId);
  if (!family) return `The question engine has no family "${familyId}".`;
  const seed = options.seed ?? newSeed();
  let last = "";
  for (let i = 0; i < (options.fits ? 6 : 1); i++) {
    for (const template of options.compact ? COMPACT : [undefined]) {
      try {
        const set = makeSet(family, { levels, seed: i ? `${seed}.f${i}` : seed, avoid: options.avoid, template });
        const cards = set.map(withMade);
        const fits = options.fits;
        if (!fits) return cards;
        // A place whose card does not fit is drawn again on its own, never repeating another question in the set.
        const keys = set.map((q) => family.key(q.values));
        let all = true;
        cards.forEach((c, p) => {
          if (!all || fits(c, p)) return;
          const again = engineCard(familyId, levels[p], { seed: `${seed}.p${p + 1}.${i}`, avoid: [...(options.avoid ?? []), ...keys], compact: options.compact, fits: (x) => fits(x, p) });
          if (typeof again === "string") { all = false; return; }
          cards[p] = again;
          keys[p] = cardKey(again) ?? keys[p];
        });
        if (all) return cards;
        last = "too big";
      } catch (e) {
        last = reason(e);
      }
    }
  }
  return last === "too big" ? `${family.title}: no set of these questions fits every place. Try another level or family.` : `${family.title}: ${last}`;
}
