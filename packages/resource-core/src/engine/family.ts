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
  /** The levels, easiest first, numbered from 1 with no gaps. */
  levels: readonly FamilyLevel[];
  /** Values for a level, or null to draw again. */
  draw(random: Random, level: number): V | null;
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
  card(values: V, template?: Card): Card;
}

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
  /** Keys that must not be made: the booklet's own questions, the exam question a shadow is made from. */
  avoid?: Iterable<string>;
  /** The card whose layout the question copies, e.g. the booklet's Q1. */
  template?: Card;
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
  if (!Number.isInteger(level) || level < 1 || level > family.levels.length) {
    throw new Error(`${family.id} has levels 1 to ${family.levels.length}, not ${level}.`);
  }
};

/** The values one draw makes, or every reason the draw was refused. */
function tryDraw<V>(family: QuestionFamily<V>, random: Random, level: number, avoid: Set<string>): { values: V } | { reasons: string[] } {
  const values = family.draw(random, level);
  if (values == null) return { reasons: ["The draw found no values."] };
  const reasons = [...family.problems(values, level)];
  const answer = family.answer(values), check = family.check(values);
  if (answer !== check) reasons.push(`The two ways of working out the answer disagree (${answer} and ${check}).`);
  if (avoid.has(family.key(values))) reasons.push("It is the same as a question it must avoid.");
  return reasons.length ? { reasons } : { values };
}

/**
 * The question for a family, level and seed. The same three always give the same question. Throws an EngineError
 * when no draw keeps the rules (a family that does this needs fixing; its tests should have caught it).
 */
export function makeQuestion<V>(family: QuestionFamily<V>, level: number, seed: string, options: MakeOptions = {}): MadeQuestion<V> {
  checkLevel(family, level);
  const avoid = new Set(options.avoid ?? []);
  const random = seededRandom(`${family.id}|${family.version}|${level}|${seed}`);
  const seen = new Map<string, number>();
  for (let i = 0; i < MAX_DRAWS; i++) {
    const got = tryDraw(family, random, level, avoid);
    if ("values" in got) {
      const v = got.values;
      return { ref: { family: family.id, version: family.version, level, seed }, values: v, answer: family.answer(v), card: family.card(v, options.template) };
    }
    for (const r of got.reasons) seen.set(r, (seen.get(r) ?? 0) + 1);
  }
  const reasons = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} (${n} times)`);
  throw new EngineError(`${family.id} level ${level}: no question keeps the rules after ${MAX_DRAWS} draws.`, reasons);
}

/** Makes a question again from where it came from: throws if the family is not this one or is another version. */
export function remakeQuestion<V>(family: QuestionFamily<V>, ref: QuestionRef, options: MakeOptions = {}): MadeQuestion<V> {
  if (ref.family !== family.id) throw new Error(`This question is from ${ref.family}, not ${family.id}.`);
  if (ref.version !== family.version) throw new Error(`This question was made with version ${ref.version} of ${family.id}; this is version ${family.version}. Keep its saved card.`);
  return makeQuestion(family, ref.level, ref.seed, options);
}

/** How many candidates a set looks at for each place. */
const CANDIDATES = 24;

export type SetOptions = MakeOptions & {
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
 * - across the set, every value of a feature the levels allow is used before any value repeats, where it can be.
 * Each question records its own seed, so it can be made again on its own with makeQuestion.
 */
export function makeSet<V>(family: QuestionFamily<V>, options: SetOptions): MadeQuestion<V>[] {
  const avoid = new Set(options.avoid ?? []);
  const out: MadeQuestion<V>[] = [];
  const used = new Map<string, Map<string | number, number>>();
  const note = (f: Features) => { for (const [k, v] of Object.entries(f)) { const m = used.get(k) ?? new Map(); m.set(v, (m.get(v) ?? 0) + 1); used.set(k, m); } };
  options.levels.forEach((level, place) => {
    const locked = options.locked?.get(place) as MadeQuestion<V> | undefined;
    if (locked) { out.push(locked); avoid.add(family.key(locked.values)); note(family.features(locked.values)); return; }
    const prev = out[place - 1];
    const next = options.locked?.get(place + 1) as MadeQuestion<V> | undefined;
    let best: { q: MadeQuestion<V>; score: number } | null = null;
    const reasons: string[] = [];
    for (let c = 0; c < CANDIDATES; c++) {
      let q: MadeQuestion<V>;
      try {
        q = makeQuestion(family, level, `${options.seed}.${place + 1}.${c}`, { avoid, template: options.template });
      } catch (e) {
        reasons.push(e instanceof Error ? e.message : String(e));
        continue;
      }
      const f = family.features(q.values);
      let score = 0;
      for (const near of [prev, next]) {
        if (!near) continue;
        if (near.answer === q.answer) score -= 1000;
        const d = changed(family.features(near.values), f);
        score -= d === 0 ? 50 : (d - 1) * 4;
      }
      for (const [k, v] of Object.entries(f)) score -= (used.get(k)?.get(v) ?? 0) * 6;
      if (!best || score > best.score) best = { q, score };
    }
    if (!best) throw new EngineError(`${family.id}: no question for place ${place + 1} of the set.`, reasons);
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
      for (const [k, v] of Object.entries(family.features(q.values))) { (features[k] ??= {})[String(v)] = (features[k][String(v)] ?? 0) + 1; }
    } catch (e) {
      failed.push({ seed, reason: e instanceof EngineError ? `${e.message} ${e.reasons.join("; ")}` : String(e) });
    }
  }
  const top = [...answers.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  return { samples: count, failed, distinct: keys.size, topAnswer: { answer: top[0], share: made ? top[1] / made : 0 }, features };
}
