/**
 * The question engine (docs/content/QUESTION-ENGINE.md). A question family is one skill written once as code: how to
 * choose its values for each difficulty level, the rules the values must keep, its answer worked out two separate ways,
 * and how to fill a booklet card. The engine makes questions from a family, a level and a seed, and plans sets of
 * them (whiteboards, a starter run, a practice stage).
 *
 * Rules the engine keeps for every family:
 * - The same family version, level and seed always give the same question.
 * - A question is made only when its values keep every rule and both ways of working out the answer agree. Otherwise
 *   the engine draws again; after too many tries it stops with the reasons, never with a quietly worse question.
 * - Nothing here reveals an answer: the answer goes only where the card keeps hidden answers (answers copy).
 */
import type { Card } from "../schema";
import { seededRandom, type Random } from "./random";

/** One difficulty level of a family: what it adds, in a teacher's words. */
export type FamilyLevel = {
  /** 1, 2, 3 ... in order of difficulty. */
  level: number;
  /** A short name shown beside "Level 2 of 4", e.g. "Fraction gradients". */
  name: string;
  /** What makes this level harder than the one before, one sentence. */
  adds: string;
};

/** Where a question came from, saved beside its card so it can be made again or reported. */
export type QuestionRef = { family: string; version: number; level: number; seed: string };

/** Features of a question that a set should vary and cover, e.g. { run: 2, rise: 6 }. */
export type Features = Record<string, string | number>;

export interface QuestionFamily<V> {
  /** A stable id, e.g. "a7.03-gradient-grid". Never reused for a different skill. */
  id: string;
  /** Goes up whenever a change could alter the question a seed makes. Saved questions keep their old version. */
  version: number;
  /** The scheme objective the family teaches, e.g. "A7.03". Every level stays inside it. */
  objective: string;
  /** The skill in a few words. */
  title: string;
  /** How many booklet columns the family's own card is drawn for (2 when left out). Big true-size drawings use 1. */
  columns?: 1 | 2;
  /** The levels, easiest first, numbered from 1 with no gaps. */
  levels: readonly FamilyLevel[];
  /**
   * The family has a silent-starter form: with the template option `starter: true` (and `help: "none"`) its card is
   * laid out for an A5 starter slot (shorter answer rows, a narrower number line). The values, key and answer of a seed
   * never change with it, so a starter form needs no new version.
   */
  starterForm?: true;
  /**
   * Values for a level, or null to draw again. A family whose template option changes what fits (a smaller grid,
   * GM13's `size: "compact"`) reads the template here and keeps what it needs in the values; others ignore it.
   */
  draw(random: Random, level: number, template?: Card): V | null;
  /** Every rule the values break for that level (empty when they keep them all), in plain words. */
  problems(values: V, level: number): string[];
  /** The answer, as the booklet writes it ("2", "{3/4}"), worked out from the values. */
  answer(values: V): string;
  /** The same answer worked out a second, separate way (for example by counting squares). Must agree with answer(). */
  check(values: V): string;
  /** What makes two questions the same question: two in a set never share a key. */
  key(values: V): string;
  /** The features a set varies and covers. */
  features(values: V): Features;
  /** The card for these values: the template's layout with the values put in, or the family's own card. */
  card(values: V, template?: Card, level?: number): Card;
  /** Refuses a template the family cannot use (an unknown option), once, before any draw. */
  checkTemplate?(template?: Card): void;
  /**
   * Other card forms the sign-off checks and samples as well as the family's own card (GM13's compact cards, two to a
   * row): each a template, the section columns its cards print in, and the levels it offers.
   */
  forms?: readonly CardForm[];
}

/** A card form a family offers beside its own card (see QuestionFamily.forms). */
export type CardForm = { name: string; template: Card; columns: 1 | 2; levels: readonly number[] };

/** A question the engine made. */
export type MadeQuestion<V> = { ref: QuestionRef; values: V; answer: string; card: Card };

/** Why the engine could not make a question: every reason it met, most common first. */
export class EngineError extends Error {
  constructor(message: string, readonly reasons: string[]) {
    super(message);
    this.name = "EngineError";
  }
}

/** How many draws the engine tries for one question before it stops. */
export const MAX_DRAWS = 400;

export type MakeOptions = {
  /** The card whose layout the question copies, e.g. the booklet's Q1. */
  template?: Card;
};

export type AvoidOptions = MakeOptions & {
  /** Keys that must not be made: the booklet's own questions, the exam question a shadow is made from. */
  avoid?: Iterable<string>;
};

/** The levels a family offers, checked: numbered 1, 2, 3 ... with names. */
export function familyLevels(family: QuestionFamily<unknown>): readonly FamilyLevel[] {
  family.levels.forEach((l, i) => {
    if (l.level !== i + 1) throw new Error(`${family.id}: level ${i + 1} is numbered ${l.level}.`);
    if (!l.name.trim()) throw new Error(`${family.id}: level ${l.level} has no name.`);
  });
  return family.levels;
}

/** "Level 2 of 4", for every place a question shows its level. */
export function levelLabel(family: QuestionFamily<unknown>, level: number): string {
  return `Level ${level} of ${family.levels.length}`;
}

const checkLevel = (family: QuestionFamily<unknown>, level: number) => {
  familyLevels(family);
  if (!Number.isInteger(level) || level < 1 || level > family.levels.length) {
    throw new Error(`${family.id} has levels 1 to ${family.levels.length}, not ${level}.`);
  }
};

const keepWide = (card: Card, template?: Card): Card => (template?.wide && !card.wide ? { ...card, wide: true } : card);

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The values one draw makes, or every reason the draw was refused. A family's own code failing is a reason too. */
function tryDraw<V>(family: QuestionFamily<V>, random: Random, level: number, template?: Card): { values: V; answer: string; card: Card } | { reasons: string[] } {
  try {
    const values = family.draw(random, level, template);
    if (values == null) return { reasons: ["The draw found no values."] };
    const reasons = [...family.problems(values, level)];
    const answer = family.answer(values), check = family.check(values);
    if (answer !== check) reasons.push(`The two ways of working out the answer disagree (${answer} and ${check}).`);
    if (reasons.length) return { reasons };
    // A card that cannot hold these values (a template too narrow for them, say) is a reason to draw again.
    // A template printed full width across two columns (`wide`) keeps that on every card, so a family that draws its own
    // card still fits where the template went (GM8 boards, 10 Dec 2026: half-width cards clipped long drawings).
    try { return { values, answer, card: keepWide(family.card(values, template, level), template) }; } catch (e) { return { reasons: [`The card cannot hold these values: ${message(e)}`] }; }
  } catch (e) {
    return { reasons: [`The family's code failed: ${message(e)}`] };
  }
}

/**
 * The question for a family, level and seed. The same three always give the same question, so the question's ref
 * alone makes it again. Throws an EngineError when no draw keeps the rules (a family that does this needs fixing; its
 * tests should have caught it).
 */
export function makeQuestion<V>(family: QuestionFamily<V>, level: number, seed: string, options: MakeOptions = {}): MadeQuestion<V> {
  checkLevel(family, level);
  family.checkTemplate?.(options.template);
  const random = seededRandom(JSON.stringify([family.id, family.version, level, seed]));
  const seen = new Map<string, number>();
  for (let i = 0; i < MAX_DRAWS; i++) {
    const got = tryDraw(family, random, level, options.template);
    if ("values" in got) return { ref: { family: family.id, version: family.version, level, seed }, values: got.values, answer: got.answer, card: got.card };
    for (const r of got.reasons) seen.set(r, (seen.get(r) ?? 0) + 1);
  }
  const reasons = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} (${n} times)`);
  throw new EngineError(`${family.id} level ${level}: no question keeps the rules after ${MAX_DRAWS} draws.`, reasons);
}

/** How many seeds a search looks at before it stops. */
const SEARCH = 60;

/**
 * A question that is none of `avoid`: tries the seed, then seed.1, seed.2 ..., and records the seed it used, so the
 * question's ref alone still makes it again (an exam question's shadow, a booklet's whiteboards).
 */
export function makeQuestionAvoiding<V>(family: QuestionFamily<V>, level: number, seed: string, options: AvoidOptions = {}): MadeQuestion<V> {
  const avoid = new Set(options.avoid ?? []);
  for (let i = 0; i < SEARCH; i++) {
    const q = makeQuestion(family, level, i ? `${seed}.${i}` : seed, options);
    if (!avoid.has(family.key(q.values))) return q;
  }
  throw new EngineError(`${family.id} level ${level}: every question tried is one to avoid.`, [`${SEARCH} seeds tried from ${seed}.`]);
}

/** Makes a question again from where it came from: throws if the family is not this one or is another version. */
export function remakeQuestion<V>(family: QuestionFamily<V>, ref: QuestionRef, options: MakeOptions = {}): MadeQuestion<V> {
  if (ref.family !== family.id) throw new Error(`This question is from ${ref.family}, not ${family.id}.`);
  if (ref.version !== family.version) throw new Error(`This question was made with version ${ref.version} of ${family.id}; this is version ${family.version}. Keep its saved card.`);
  return makeQuestion(family, ref.level, ref.seed, options);
}

/** How many candidates a set looks at for each place. */
const CANDIDATES = 24;

export type SetOptions = AvoidOptions & {
  /** The level of each question in order, e.g. [1, 1, 2, 2, 2, 3]: its length is the size of the set. */
  levels: readonly number[];
  /** The set's seed. Each question's own seed is derived from it, so any one question can be made again alone. */
  seed: string;
  /** Questions to keep exactly where they are (Lock), by place. */
  locked?: ReadonlyMap<number, MadeQuestion<unknown>>;
};

const changed = (a: Features, b: Features) => Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).length;

/**
 * A planned set, not separate draws (Tim, 8 December 2026):
 * - no two questions are the same, and none is a question to avoid;
 * - next-door questions never share an answer, so copying shows;
 * - next-door questions change as few features as they can (one where possible), so the set reads as a sequence;
 * - across the set, feature values not used yet are preferred, so the set covers the cases the levels allow.
 * Each question records its own seed, so it can be made again on its own with makeQuestion.
 */
export function makeSet<V>(family: QuestionFamily<V>, options: SetOptions): MadeQuestion<V>[] {
  const avoid = new Set(options.avoid ?? []);
  const locked = (options.locked ?? new Map()) as ReadonlyMap<number, MadeQuestion<V>>;
  const used = new Map<string, Map<string | number, number>>();
  const note = (f: Features) => { for (const [k, v] of Object.entries(f)) { const m = used.get(k) ?? new Map(); m.set(v, (m.get(v) ?? 0) + 1); used.set(k, m); } };
  // Locked questions first: they must belong to this family and version, fit their place, and repeat nothing.
  const lockedKeys = new Set<string>();
  for (const [place, q] of locked) {
    if (!Number.isInteger(place) || place < 0 || place >= options.levels.length) throw new Error(`A locked question is at place ${place + 1}, outside the set of ${options.levels.length}.`);
    if (q.ref.family !== family.id || q.ref.version !== family.version) throw new Error(`The locked question at place ${place + 1} is from ${q.ref.family} version ${q.ref.version}, not ${family.id} version ${family.version}.`);
    if (q.ref.level !== options.levels[place]) throw new Error(`The locked question at place ${place + 1} is level ${q.ref.level}, but that place is level ${options.levels[place]}.`);
    const key = family.key(q.values);
    if (avoid.has(key) || lockedKeys.has(key)) throw new Error(`The locked question at place ${place + 1} repeats another question.`);
    lockedKeys.add(key);
    note(family.features(q.values));
  }
  for (const k of lockedKeys) avoid.add(k);
  const out: MadeQuestion<V>[] = [];
  options.levels.forEach((level, place) => {
    const keep = locked.get(place);
    if (keep) { out.push(keep); return; }
    const prev = out[place - 1];
    const next = locked.get(place + 1);
    let best: { q: MadeQuestion<V>; score: number } | null = null;
    const reasons = new Set<string>();
    for (let c = 0; c < CANDIDATES; c++) {
      let q: MadeQuestion<V>;
      try {
        q = makeQuestion(family, level, `${options.seed}.${place + 1}.${c}`, { template: options.template });
      } catch (e) {
        reasons.add(e instanceof EngineError ? `${e.message} ${e.reasons.join("; ")}` : message(e));
        continue;
      }
      if (avoid.has(family.key(q.values))) { reasons.add("Repeats a question already in the set or one to avoid."); continue; }
      if ((prev && prev.answer === q.answer) || (next && next.answer === q.answer)) { reasons.add("Shares its answer with the question next to it."); continue; }
      const f = family.features(q.values);
      let score = 0;
      for (const near of [prev, next]) {
        if (!near) continue;
        const d = changed(family.features(near.values), f);
        score -= d === 0 ? 50 : (d - 1) * 4;
      }
      for (const [k, v] of Object.entries(f)) score -= (used.get(k)?.get(v) ?? 0) * 6;
      if (!best || score > best.score) best = { q, score };
    }
    if (!best) throw new EngineError(`${family.id}: no question for place ${place + 1} of the set.`, [...reasons]);
    out.push(best.q);
    avoid.add(family.key(best.q.values));
    note(family.features(best.q.values));
  });
  return out;
}

/** What the engine found in a run of samples: the start of every family's tests (docs/content/QUESTION-ENGINE.md). */
export type SampleReport = {
  samples: number;
  /** Seeds that made no question, with the reason. */
  failed: { seed: string; reason: string }[];
  /** How many different questions the samples made. */
  distinct: number;
  /** The most common answer and its share of the samples, to catch answers that cluster (half the answers 4). */
  topAnswer: { answer: string; share: number };
  /** How many times each value of each feature came up. */
  features: Record<string, Record<string, number>>;
};

/** Makes `count` samples of one level and reports what they hold. */
export function sampleFamily<V>(family: QuestionFamily<V>, level: number, count: number, options: MakeOptions & { seedPrefix?: string } = {}): SampleReport {
  const failed: SampleReport["failed"] = [];
  const keys = new Set<string>(), answers = new Map<string, number>();
  const features: SampleReport["features"] = {};
  let made = 0;
  for (let i = 0; i < count; i++) {
    const seed = `${options.seedPrefix ?? "sample"}-${i}`;
    try {
      const q = makeQuestion(family, level, seed, options);
      made++;
      keys.add(family.key(q.values));
      answers.set(q.answer, (answers.get(q.answer) ?? 0) + 1);
      for (const [k, v] of Object.entries(family.features(q.values))) { const name = typeof v === "number" ? String(v) : `"${v}"`; (features[k] ??= {})[name] = (features[k][name] ?? 0) + 1; }
    } catch (e) {
      failed.push({ seed, reason: e instanceof EngineError ? `${e.message} ${e.reasons.join("; ")}` : String(e) });
    }
  }
  const top = [...answers.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  return { samples: count, failed, distinct: keys.size, topAnswer: { answer: top[0], share: made ? top[1] / made : 0 }, features };
}
