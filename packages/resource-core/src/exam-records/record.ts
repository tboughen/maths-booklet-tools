/**
 * An exam record from the private bank, and how a maker fills it (see ./maker.ts and docs/content/EXAM-RECORDS.md).
 */
import { z } from "zod";
import { EngineError, makeQuestion, type QuestionFamily } from "../engine/family";
import { cardSchema, type Card } from "../schema";
import type { ExamMaker, Slots } from "./maker";

export const examRecordSchema = z
  .object({
    kind: z.literal("exam-record"),
    schemaVersion: z.literal(1),
    /** The bank question, e.g. "1MA1_JUN_2024_1H_Q5". */
    question: z.string().min(1),
    paper: z.string().min(1),
    number: z.number().int().min(1),
    /** The maker version this record was written and checked for. */
    makerVersion: z.number().int().min(1),
    marks: z.number().int().min(1),
    /** Each part as the bank labels it, its marks and the official answer for the exam's own values. */
    parts: z
      .array(z.object({ label: z.string(), marks: z.number().int().min(0), answer: z.string(), note: z.string().optional() }).strict())
      .min(1),
    /** The exam's own values, in the maker's value shape. */
    pinned: z.unknown(),
    /**
     * The card: the exam's wording and layout, with "{{slot}}" (text) and "{{#slot}}" (number) where values go. A
     * question that runs over a page on the exam is a list of cards, one a page, so no working space is cut to fit.
     */
    template: z.unknown(),
    /** Card width: 1 = full page width (most exam questions), 2 = half. */
    columns: z.union([z.literal(1), z.literal(2)]).default(1),
    /** MathsDock's own mark scheme lines for the question, with slots. Never Pearson's mark scheme text. */
    scheme: z.array(z.object({ part: z.string(), mark: z.string(), text: z.string() }).strict()).min(1),
    fixed: z.literal(true).optional(),
    /** Anything a reviewer should know: what the copy cannot show, why a part stays fixed. */
    notes: z.string().optional(),
  })
  .strict();
export type ExamRecord = z.infer<typeof examRecordSchema>;

const SLOT = /\{\{(#?)([A-Za-z0-9_]+)\}\}/g;

/** The value with every slot filled. A slot the maker does not give is an error, never left in print. */
export function fillSlots<T>(value: T, slots: Slots): T {
  const fill = (v: unknown): unknown => {
    if (typeof v === "string") {
      const whole = /^\{\{#([A-Za-z0-9_]+)\}\}$/.exec(v);
      if (whole) {
        const n = slots[whole[1]];
        if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`Slot ${whole[1]} needs a number, not ${JSON.stringify(n)}.`);
        return n;
      }
      return v.replace(SLOT, (_m, hash: string, name: string) => {
        if (hash) throw new Error(`Slot {{#${name}}} must be a whole value, not inside text.`);
        if (!(name in slots)) throw new Error(`The maker gives no slot ${name}.`);
        return String(slots[name]);
      });
    }
    if (Array.isArray(v)) return v.map(fill);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
    return v;
  };
  return fill(value) as T;
}

/** Answers compared as a mark scheme would: spaces, minus signs, {3/4} against 3/4, × against x forgiven. */
export function sameAnswer(a: string, b: string): boolean {
  const norm = (s: string) =>
    s.normalize("NFKC").replace(/[−–]/g, "-").replace(/×/g, "x").replace(/\{([^{}/]+)\/([^{}]+)\}/g, "$1/$2").replace(/[\s*]/g, "").toLowerCase();
  return norm(a) === norm(b);
}

const joinAnswers = (a: Record<string, string>) => Object.keys(a).sort().map((k) => `${k || "-"}: ${a[k]}`).join(" | ");

/** The values the record pins (the exam's own). */
export const pinnedValues = <V>(record: ExamRecord) => record.pinned as V;

/** The filled cards for some values: one, or one a page for a question that runs over a page. */
export function recordCards<V>(maker: ExamMaker<V>, record: ExamRecord, values: V): Card[] {
  const filled = fillSlots(record.template, maker.slots(values));
  return (Array.isArray(filled) ? filled : [filled]).map((c) => cardSchema.parse(c));
}

/** The first (often only) filled card. */
export const recordCard = <V>(maker: ExamMaker<V>, record: ExamRecord, values: V): Card => recordCards(maker, record, values)[0];

/** The filled mark scheme lines for some values. */
export function recordScheme<V>(maker: ExamMaker<V>, record: ExamRecord, values: V) {
  return fillSlots(record.scheme, maker.slots(values));
}

/**
 * The maker as an engine family with one level ("as the exam"), so seeds, sets, sampling and the sign-off tools all
 * work on it. Its card is always the record's card.
 */
export function recordFamily<V>(maker: ExamMaker<V>, record: ExamRecord): QuestionFamily<V> {
  const pinned = pinnedValues<V>(record);
  const want = maker.features(pinned);
  return {
    id: `exam:${maker.question}`,
    version: maker.version,
    objective: record.paper,
    title: maker.title,
    columns: record.columns,
    levels: [{ level: 1, name: "As the exam", adds: "The exam question's form, steps and help with new values." }],
    draw: (random) => (maker.fixed ? pinned : maker.draw(random)),
    problems(values) {
      const out = [...maker.problems(values)];
      if (maker.key(values) === maker.key(pinned)) out.push("These are the exam's own values: a variant must differ.");
      const got = maker.features(values);
      for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) {
        if (got[k] !== want[k]) out.push(`Feature ${k} is ${got[k]}, but the exam's is ${want[k]}: the difficulty would change.`);
      }
      return out;
    },
    answer: (values) => joinAnswers(maker.answers(values)),
    check: (values) => joinAnswers(maker.checks(values)),
    key: (values) => maker.key(values),
    features: (values) => maker.features(values),
    card: (values) => recordCard(maker, record, values),
  };
}

/** What a record check finds wrong with the faithful copy (empty when it is right). */
export function pinnedProblems<V>(maker: ExamMaker<V>, record: ExamRecord): string[] {
  const out: string[] = [];
  if (maker.question !== record.question) out.push(`The maker is for ${maker.question}, not ${record.question}.`);
  if (maker.version !== record.makerVersion) out.push(`The record was checked for maker version ${record.makerVersion}; the maker is version ${maker.version}.`);
  const v = pinnedValues<V>(record);
  out.push(...maker.problems(v).map((p) => `The exam's own values break a rule: ${p}`));
  const answers = maker.answers(v), checks = maker.checks(v);
  for (const part of record.parts) {
    if (!(part.label in answers)) { out.push(`The maker gives no answer for part "${part.label}".`); continue; }
    if (answers[part.label] !== checks[part.label]) out.push(`Part "${part.label}": the two ways disagree (${answers[part.label]} and ${checks[part.label]}).`);
    if (!sameAnswer(answers[part.label], part.answer)) out.push(`Part "${part.label}": the copy's answer ${answers[part.label]} is not the official answer ${part.answer}.`);
  }
  for (const label of Object.keys(answers)) if (!record.parts.some((p) => p.label === label)) out.push(`The maker answers a part "${label}" the record does not have.`);
  if (record.parts.reduce((s, p) => s + p.marks, 0) !== record.marks) out.push("The parts' marks do not add up to the question's marks.");
  for (const line of record.scheme) if (!record.parts.some((p) => p.label === line.part)) out.push(`A mark scheme line names part "${line.part}", which the record does not have.`);
  try { recordCards(maker, record, v); } catch (e) { out.push(`The copy's card is not valid: ${e instanceof Error ? e.message : String(e)}`); }
  try { recordScheme(maker, record, v); } catch (e) { out.push(`The copy's mark scheme cannot be filled: ${e instanceof Error ? e.message : String(e)}`); }
  return out;
}

export type RecordQuestion<V> = { seed: string | null; values: V; card: Card; cards: Card[]; answers: Record<string, string>; scheme: ExamRecord["scheme"] };

/** The faithful copy (seed null) or a variant for a seed. */
export function recordQuestion<V>(maker: ExamMaker<V>, record: ExamRecord, seed: string | null): RecordQuestion<V> {
  if (seed === null || maker.fixed) {
    const values = pinnedValues<V>(record);
    const cards = recordCards(maker, record, values);
    return { seed: null, values, card: cards[0], cards, answers: maker.answers(values), scheme: recordScheme(maker, record, values) };
  }
  const family = recordFamily(maker, record);
  try {
    const q = makeQuestion(family, 1, seed);
    return { seed, values: q.values, card: q.card, cards: recordCards(maker, record, q.values), answers: maker.answers(q.values), scheme: recordScheme(maker, record, q.values) };
  } catch (e) {
    if (e instanceof EngineError) throw new Error(`${e.message}\n${e.reasons.join("\n")}`);
    throw e;
  }
}

/** What a class set did for one question: how many different variants its pupils got, and how often each repeats. */
export type ClassSetSpread = { question: string; pupils: number; distinct: number; fixed: boolean; mostUses: number; leastUses: number };

/** How many seeds a class set tries for one pupil's question before it settles for the least-used variant. */
const CLASS_SET_TRIES = 60;

/**
 * One variant of a question for each pupil of a class set, no two the same while the maker has enough (the same
 * `key`, or the same answers, counts as the same). Pupil p tries `${seed}-${p}-Q<n>`, then `.1`, `.2` ... (the seed it
 * used is in its RecordQuestion, so that one question can be made again alone); when every try repeats a variant the
 * set already has, it takes the least-used one, so a small pool spreads its repeats evenly. The same seed and number
 * of pupils always give the same set. A fixed maker gives every pupil the faithful copy.
 */
export function classSetQuestions<V>(maker: ExamMaker<V>, record: ExamRecord, pupils: number, seed: string): { questions: RecordQuestion<V>[]; spread: ClassSetSpread } {
  const questions: RecordQuestion<V>[] = [];
  const uses = new Map<string, number>();
  const answersSeen = new Set<string>();
  for (let p = 1; p <= pupils; p++) {
    const base = `${seed}-${p}-Q${record.number}`;
    if (maker.fixed) { questions.push(recordQuestion(maker, record, base)); continue; }
    let best: { q: RecordQuestion<V>; key: string; n: number } | null = null;
    for (let i = 0; i < CLASS_SET_TRIES; i++) {
      const q = recordQuestion(maker, record, i ? `${base}.${i}` : base);
      const key = maker.key(q.values), n = uses.get(key) ?? 0;
      if (n === 0 && !answersSeen.has(joinAnswers(q.answers))) { best = { q, key, n }; break; }
      if (!best || n < best.n) best = { q, key, n };
    }
    const got = best!;
    uses.set(got.key, got.n + 1);
    answersSeen.add(joinAnswers(got.q.answers));
    questions.push(got.q);
  }
  const counts = [...uses.values()];
  const spread: ClassSetSpread = maker.fixed
    ? { question: record.question, pupils, distinct: Math.min(1, pupils), fixed: true, mostUses: pupils, leastUses: pupils }
    : { question: record.question, pupils, distinct: uses.size, fixed: false, mostUses: Math.max(0, ...counts), leastUses: counts.length ? Math.min(...counts) : 0 };
  return { questions, spread };
}
