/**
 * Question-engine cards for the builders (docs/content/QUESTION-ENGINE.md, "Questions in the builders"). The Starter,
 * Worksheet and Booklet builders put a family's question on a card, and on any card the engine made they offer New
 * numbers, Easier and Harder. The card keeps where it came from (`made`), so it can be made again or reported; opening a
 * saved card never makes it again. Loaded only when a teacher uses these controls (the families are large).
 */
import { EngineError, familyLevels, makeQuestion, makeQuestionAvoiding, makeSet, type FamilyLevel, type MadeQuestion, type QuestionFamily } from "./engine/family";
import { newSeed } from "./engine/random";
import { FAMILIES, familyById } from "./families";
import type { Booklet } from "./booklet";
import { placeEngineQuestions, type MadeRef } from "./engine-boards";
import { cardSchema, type Card } from "./schema";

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

export type Help = "none" | "frame" | "starter" | "starter-beside";
/** A template to try, and the help it asks for (saved on the card so New numbers asks for the same help). */
type Try = { template?: Card; help?: Help };

const helpTemplate = (help: Help) =>
  (help === "starter" ? { title: "", items: [], help: "none", starter: true } : help === "starter-beside" ? { title: "", items: [], help: "none", starter: "beside" } : { title: "", items: [], help }) as unknown as Card;
/** A starter form is tried only on a family that has one (`starterForm`); any other family would print its plain card. */
const offered = (family: QuestionFamily<unknown>, t: Try) => !t.help?.startsWith("starter") || !!family.starterForm;

/**
 * Templates that ask a family for its least help (steps, tables and frames left for the pupil), most compact first,
 * then the family's own card. Families without a `help` option ignore or refuse them. A silent starter's small slots
 * use these: retrieval, not a first lesson, so no worked frame is needed.
 */
const COMPACT: readonly Try[] = [{ template: helpTemplate("starter-beside"), help: "starter-beside" }, { template: helpTemplate("starter"), help: "starter" }, { template: helpTemplate("none"), help: "none" }, { template: helpTemplate("frame"), help: "frame" }, {}];

/**
 * Help templates a family refuses at a level (it has no `help` option and needs a layout), so they are not tried again
 * this visit. Only a refusal from the engine itself counts: a template the family checks and rejects, or every draw
 * failing because the card cannot hold it. Running out of new questions, or a card too big for its slot, does not.
 */
const refused = new Set<string>();
const refusedKey = (family: string, level: number, help: Help) => `${family}|${level}|${help}`;
const templateRefused = (e: unknown) => {
  if (!(e instanceof EngineError)) return true; // checkTemplate throws a plain Error before any draw
  if (!e.message.includes("no question keeps the rules")) return false;
  return e.reasons.length > 0 && e.reasons.every((r) => /cannot hold|code failed/.test(r));
};

/** The family's key, saved only when short enough for the card schema (a longer key falls back to the ref). */
function withMade(family: QuestionFamily<unknown>, q: MadeQuestion<unknown>, help?: Help): Card {
  const key = family.key(q.values);
  return { ...q.card, made: { ...q.ref, ...(key.length <= 300 ? { key } : {}), ...(help ? { help } : {}) } };
}

const reason = (e: unknown) => (e instanceof EngineError ? `${e.message} ${e.reasons.slice(0, 2).join("; ")}` : e instanceof Error ? e.message : String(e));

type CardOptions = {
  seed?: string;
  /** Question keys not to make. */
  avoid?: Iterable<string>;
  /** Answers not to make (next-door questions in a set). */
  avoidAnswers?: Iterable<string>;
  /** Ask for the least help first (silent starters). */
  compact?: boolean;
  /** False when a card is too big for where it goes: other seeds are tried. */
  fits?: (card: Card) => boolean;
};

function make(family: QuestionFamily<unknown>, level: number, tries: readonly Try[], options: CardOptions): Card | string {
  const seed = options.seed ?? newSeed();
  const seeds = options.fits ? 8 : 1;
  const answers = new Set(options.avoidAnswers ?? []);
  let last = "";
  for (let i = 0; i < seeds; i++) {
    for (const t of tries) {
      if (!offered(family, t)) continue;
      if (t.help && refused.has(refusedKey(family.id, level, t.help))) continue;
      let q: MadeQuestion<unknown>;
      try {
        q = makeQuestionAvoiding(family, level, i ? `${seed}.f${i}` : seed, { template: t.template, avoid: options.avoid });
      } catch (e) {
        if (t.help && templateRefused(e)) refused.add(refusedKey(family.id, level, t.help));
        last = reason(e);
        continue;
      }
      if (answers.has(q.answer)) { last = "same answer"; continue; }
      const card = withMade(family, q, t.help);
      // A card that would not reopen (a layout the schema refuses) is never put on a page.
      if (!cardSchema.safeParse(card).success) { last = "not a card the page can save"; continue; }
      if (!options.fits || options.fits(card)) return card;
      last = "too big";
    }
  }
  return last === "too big" ? `${family.title}: ${seeds} questions tried at level ${level} and none fits here. Try another level or family.` : `${family.title}: ${last === "same answer" ? "every question tried shares an answer with the one next to it." : last}`;
}

/** Leaf items only (a part cannot hold a part), with the card's instruction first when the two parts differ in it. */
function asPart(card: Card, title: boolean): Card["items"][number] | null {
  const items = [...(title && card.title.trim() ? [{ type: "text" as const, text: `**${card.title.trim()}**` }] : []), ...card.items];
  // The question's first words go beside the part's letter, as on a paper: "(a) A lorry travels ...".
  const first = items[0]?.type === "text" && !items[0].beside ? (items.shift() as { text: string }).text : "";
  if (items.length > 8 || items.some((i) => i.type === "part")) return null;
  return { type: "part", text: first, items } as unknown as Card["items"][number];
}

/** Two of a family's cards as one card in parts (a) and (b); null when they cannot be parts. */
function joinParts(a: Card, b: Card): Card | null {
  const same = a.title.trim() === b.title.trim();
  const pa = asPart(a, !same), pb = asPart(b, !same);
  if (!pa || !pb) return null;
  const card = { ...a, title: same ? a.title : "", items: [pa, pb] } as Card;
  return cardSchema.safeParse(card).success ? card : null;
}

/**
 * A double starter slot's card with a part (b) where there is room (Tim, 14 Dec 2026): a second question from the same
 * family, level and help, never the same question as (a). The card as it was when no part (b) fits.
 */
export function withPartB(card: Card, fits?: (card: Card) => boolean, avoid: Iterable<string> = []): Card {
  const got = cardFamily(card);
  if (!got || card.made!.b || card.items.some((i) => i.type === "part")) return card;
  const { family, level } = got;
  const help = card.made!.help;
  const keys = new Set(avoid);
  const own = cardKey(card);
  if (own) keys.add(own);
  for (let i = 0; i < 4; i++) {
    const seed = `${card.made!.seed}.b${i || ""}`.slice(0, 40);
    let q: MadeQuestion<unknown>;
    try {
      q = makeQuestionAvoiding(family, level, seed, { template: help ? helpTemplate(help) : undefined, avoid: keys });
    } catch {
      continue;
    }
    const joined = joinParts(card, q.card);
    if (!joined) return card;
    const next: Card = { ...joined, made: { ...card.made!, b: q.ref.seed } };
    if (!fits || fits(next)) return next;
  }
  return card;
}


/**
 * A card from a family at a level: the family's own card, or with `compact` the least help that fits, with `made`
 * saved (its ref, key and help). `fits` can refuse a card (too big for its slot, say): the engine then tries other
 * seeds, and says so when none fits. A message on failure.
 */
export function engineCard(familyId: string, level: number, options: CardOptions & { template?: Card } = {}): Card | string {
  const family = familyById(familyId);
  if (!family) return `The question engine has no family "${familyId}".`;
  return make(family, level, options.compact ? COMPACT : [{ template: options.template }], options);
}

/** The key of the question a card holds (for avoiding repeats): saved on the card, else made again from its ref. */
export function cardKey(card: Card): string | null {
  const got = cardFamily(card);
  if (!got || !got.current) return null;
  if (card.made!.key) return card.made!.key;
  try {
    return got.family.key(makeQuestion(got.family, card.made!.level, card.made!.seed).values);
  } catch {
    return null;
  }
}

/**
 * New numbers for a card the engine made: a new seed at the same level (`by` 0), one level easier (-1) or harder (+1).
 * A card made with a help option asks for the same help again. Otherwise the card is its own template, so a card made
 * from a booklet's Q1 keeps that layout; a template the family refuses falls back to the family's own card (or, with
 * `compact`, its least help first). `avoid` holds questions not to repeat (the card's own is always avoided).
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
  const help = card.made!.help;
  // A card in parts (a) and (b) is no layout for one question: ask for the family's own card (or its help).
  const first: Try = help ? { template: helpTemplate(help), help } : card.made!.b ? {} : { template: { title: card.title, items: card.items, ...(card.wide ? { wide: true as const } : {}) } };
  let made = make(got.family, level, [first], { avoid, fits: options.fits });
  if (typeof made === "string") made = make(got.family, level, options.compact ? COMPACT : [{}], { avoid, fits: options.fits });
  if (typeof made === "string") return made;
  if (card.made!.b) made = withPartB(made, options.fits, avoid);
  // A card's place on the page (its stage band, tall layout) is the teacher's, not the family's.
  // Hidden worked notes belong to the old numbers, so they go.
  const { stage, tall, tallSide, newStep, wide } = card;
  return { ...made, ...(stage ? { stage } : {}), ...(tall ? { tall } : {}), ...(tallSide ? { tallSide } : {}), ...(newStep ? { newStep } : {}), ...(wide ? { wide } : {}) };
}

/**
 * One family's questions for several places at once (a slot in every starter of a run): a planned set, so nothing
 * repeats and next-door questions never share an answer. `fits` is checked on each card; a card that does not fit is
 * drawn again on its own (still no repeats), and a place where nothing fits draws the set again, a few times.
 */
export function engineSet(familyId: string, levels: readonly number[], options: { seed?: string; avoid?: Iterable<string>; compact?: boolean; help?: Help; fits?: (card: Card, place: number) => boolean; partB?: boolean } = {}): Card[] | string {
  const set = engineSetOnly(familyId, levels, options);
  if (typeof set === "string" || !options.partB) return set;
  // A double starter slot: each card gains a part (b) where it fits, never repeating a question in the set.
  const keys = set.map((c) => cardKey(c)).filter((k): k is string => !!k);
  return set.map((c, p) => withPartB(c, options.fits ? (x) => options.fits!(x, p) : undefined, keys));
}

function engineSetOnly(familyId: string, levels: readonly number[], options: { seed?: string; avoid?: Iterable<string>; compact?: boolean; help?: Help; fits?: (card: Card, place: number) => boolean } = {}): Card[] | string {
  const family = familyById(familyId);
  if (!family) return `The question engine has no family "${familyId}".`;
  const seed = options.seed ?? newSeed();
  // A help option asked for by name (the connector) is the only one tried: a family that needs a layout refuses it,
  // and one with no help option ignores it.
  const tries: readonly Try[] = options.help ? [{ template: helpTemplate(options.help), help: options.help }] : options.compact ? COMPACT : [{}];
  let last = "";
  for (let i = 0; i < (options.fits ? 6 : 1); i++) {
    for (const t of tries) {
      if (!offered(family, t)) continue;
      if (t.help && levels.some((l) => refused.has(refusedKey(family.id, l, t.help!)))) continue;
      let set: MadeQuestion<unknown>[];
      try {
        set = makeSet(family, { levels, seed: i ? `${seed}.f${i}` : seed, avoid: options.avoid, template: t.template });
      } catch (e) {
        last = reason(e);
        continue;
      }
      {
        // A family without a help option ignores it: such a card does not claim help it never got.
        const ignored = (q: MadeQuestion<unknown>) => {
          if (!options.help) return false;
          try {
            return JSON.stringify(q.card.items) === JSON.stringify(makeQuestion(family, q.ref.level, q.ref.seed).card.items);
          } catch {
            return false;
          }
        };
        const cards = set.map((q) => withMade(family, q, ignored(q) ? undefined : t.help));
        if (cards.some((c) => !cardSchema.safeParse(c).success)) { last = "not a card the page can save"; continue; }
        const fits = options.fits;
        if (!fits) return cards;
        // A place whose card does not fit is drawn again on its own: never repeating another question in the set, and
        // never sharing an answer with the questions next to it.
        const keys = set.map((q) => family.key(q.values));
        const answers = set.map((q) => q.answer);
        let all = true;
        for (let p = 0; p < cards.length && all; p++) {
          if (fits(cards[p], p)) continue;
          const again = make(family, levels[p], tries, {
            seed: `${seed}.p${p + 1}.${i}`,
            avoid: [...(options.avoid ?? []), ...keys],
            avoidAnswers: [answers[p - 1], answers[p + 1]].filter((x): x is string => x !== undefined),
            fits: (x) => fits(x, p),
          });
          if (typeof again === "string") { all = false; break; }
          const answer = makeQuestion(family, again.made!.level, again.made!.seed, { template: again.made!.help ? helpTemplate(again.made!.help) : undefined }).answer;
          cards[p] = again;
          keys[p] = cardKey(again) ?? keys[p];
          answers[p] = answer;
        }
        if (all) return cards;
        last = "too big";
      }
    }
  }
  if (!last) return `${family.title} does not offer that help at these levels.`;
  return last === "too big" ? `${family.title}: no set of these questions fits every place. Try another level or family.` : `${family.title}: ${last}`;
}

/** A card's question as a key: its items. A card the teacher has edited by hand no longer matches its saved ref. */
export const itemsKey = (card: Card) => JSON.stringify(card.items);

/** Where a lesson source's saved refs were found when it was opened. */
export type PlacedRefs = {
  /** Whole cards holding a ref, by their items: the ref offered on that card. */
  cards: Map<string, Made>;
  /** Each ref found as a whole card, by its index in `made`: that card's items key. */
  whole: Map<number, string>;
};

/**
 * Engine refs a lesson source saves beside its booklet (`source.made`, engine.py), found on the cards that hold them as
 * whole cards (engine-boards.ts). Run once, on the booklet the source was opened with: a card is then known by its
 * items, so moving cards never mixes their refs up and nothing is searched again on each edit. The Booklet builder
 * offers New numbers on these cards too.
 */
export function placeRefs(booklet: Booklet, made: readonly MadeRef[]): PlacedRefs {
  const cards = new Map<string, Made>(), whole = new Map<number, string>();
  placeEngineQuestions(booklet, made).forEach((at, i) => {
    if (!at || at.part != null) return;
    const card = booklet.document.lessons[at.lesson]?.sections[at.section]?.cards[at.card];
    if (!card || card.made) return;
    const { family, version, level, seed, key } = made[i];
    const k = itemsKey(card);
    cards.set(k, { family, version, level, seed, ...(key && key.length <= 300 ? { key } : {}) });
    whole.set(i, k);
  });
  return { cards, whole };
}

/**
 * The source's `made` list for the booklet as it is now, so a rebuild and its Whiteboards follow the edits. A saved ref
 * is kept unless it was found on a whole card that no longer prints (New numbers replaced it, or the card was deleted
 * or rewritten); refs never found (an older family version, a part of a card) are kept as they were. Then every card's
 * own `made` (New numbers, Question from the engine), each once.
 */
export function syncMade(booklet: Booklet, made: readonly MadeRef[], placed: PlacedRefs): MadeRef[] {
  const printed = new Set<string>();
  booklet.document.lessons.forEach((l) => l.sections.forEach((s) => s.cards.forEach((c) => { if (!c.made) printed.add(itemsKey(c)); })));
  const out: MadeRef[] = made.filter((_, i) => !placed.whole.has(i) || printed.has(placed.whole.get(i)!));
  const seen = new Set(out.map((m) => `${m.family}|${m.version}|${m.level}|${m.seed}`));
  booklet.document.lessons.forEach((lesson) => lesson.sections.forEach((section) => section.cards.forEach((card) => {
    const m = card.made;
    if (!m) return;
    const id = `${m.family}|${m.version}|${m.level}|${m.seed}`;
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ ...(lesson.code ? { lesson: lesson.code } : {}), family: m.family, version: m.version, level: m.level, seed: m.seed, ...(m.key ? { key: m.key } : {}) });
  })));
  return out;
}
