/**
 * Question families for SP3.06 (Year 8): apply the fact that the probabilities of all the outcomes sum to 1.
 * Never simplify a probability (N15): a fraction keeps the denominator it was given; fractions in one table always
 * share one denominator (Tim, 22 Nov 2026). No "or" rule and no expected outcomes (later objectives).
 *
 * - sp3.06-not-event: P(not A) = 1 − P(A), with decimals, then fractions, then backwards.
 * - sp3.06-sum-to-one: a probability table with one missing entry, then equal missing entries ("equally likely").
 */
import type { QuestionFamily } from "../engine/family";
import { div, frac, sub, type Fraction } from "../engine/fraction";
import { answerLine, card, text, working } from "./gm8-helpers";
import { decimalOf, hundredths, keepTogether, outcomeTable, over, overDenominator, readDecimal, restOf } from "./sp3-helpers";

const t = (s: string) => text(keepTogether(s));
const EVENTS = ["red", "late", "win", "rain", "blue", "pass", "snow", "green", "six", "yellow", "score", "goal"] as const;

/** A probability as printed: hundredths as a decimal, or a numerator over the denominator, never simplified. */
type Form = "decimal" | "fraction";
const printed = (n: number, d: number, form: Form) => (form === "decimal" ? hundredths(n) : over(n, d));
/** The same probability read back as an exact fraction, from its printed text. */
function read(s: string): Fraction {
  const m = s.match(/^\{(\d+)\/(\d+)\}$/);
  return m ? frac(Number(m[1]), Number(m[2])) : readDecimal(s);
}
const write = (f: Fraction, d: number, form: Form) => (form === "decimal" ? decimalOf(f) : overDenominator(f, d));

/* ------------------------------------------------------------------------------------------------------------ */

export type NotValues = {
  event: number;
  form: Form;
  /** The probability given: hundredths (decimal) or the numerator over d (fraction). */
  n: number;
  /** 100 for a decimal; the fraction's denominator otherwise. */
  d: number;
  /** Level 3: P(not A) is given and P(A) is asked. */
  backwards: boolean;
};

export const notEvent: QuestionFamily<NotValues> = {
  id: "sp3.06-not-event",
  version: 1,
  objective: "SP3.06",
  title: "The probability of “not”",
  levels: [
    { level: 1, name: "Decimals", adds: "P(not A) = 1 − P(A) with a decimal probability." },
    { level: 2, name: "Fractions", adds: "A fraction probability: write 1 over the same denominator and subtract; never simplify." },
    { level: 3, name: "Backwards", adds: "P(not A) is given: work out P(A), with a decimal or a fraction." },
  ],

  draw(r, level) {
    const event = r.int(0, EVENTS.length - 1);
    const form: Form = level === 1 ? "decimal" : level === 2 ? "fraction" : r.pick(["decimal", "fraction"] as const);
    if (form === "decimal") {
      const n = r.chance(0.5) ? 10 * r.int(1, 9) : r.int(1, 99);
      return { event, form, n, d: 100, backwards: level === 3 };
    }
    const d = r.int(3, 12);
    return { event, form, n: r.int(1, d - 1), d, backwards: level === 3 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.backwards !== (level === 3)) out.push("Only level 3 works backwards.");
    if (v.form === "decimal" && (v.n === 50 || v.n < 1 || v.n > 99)) out.push("The probability is between 0 and 1 and not 0.5 (the answer would repeat the question).");
    if (v.form === "fraction" && 2 * v.n === v.d) out.push("Not one half (the answer would repeat the question).");
    return out;
  },

  answer: (v) => printed(v.d - v.n, v.d, v.form),
  // A second way: read the printed probability back as an exact fraction, take it from 1, write it the same way.
  check: (v) => write(sub(frac(1), read(printed(v.n, v.d, v.form))), v.d, v.form),

  key: (v) => `${v.form}|${v.n}/${v.d}|${v.backwards ? "b" : ""}`, // the maths only, never the event word
  features: (v) => ({ form: v.form, places: v.form === "fraction" ? "fraction" : v.n % 10 ? 2 : 1, d: v.form === "fraction" ? v.d : 100 }),

  card(v) {
    const e = EVENTS[v.event];
    const p = printed(v.n, v.d, v.form);
    const ans = printed(v.d - v.n, v.d, v.form);
    if (v.backwards) return card([t(`P(not ${e}) = ${p}. Work out P(${e}).`), working(16), answerLine(ans, "", keepTogether(`P(${e}) =`))]);
    return card([t(`P(${e}) = ${p}. Work out P(not ${e}).`), working(16), answerLine(ans, "", keepTogether(`P(not ${e}) =`))]);
  },
};

/* ------------------------------------------------------------------------------------------------------------ */

const CONTEXTS = [
  { stem: "A spinner lands on", label: "Colour", outcomes: ["red", "blue", "green", "yellow"] },
  { stem: "A spinner lands on", label: "Number", outcomes: ["1", "2", "3", "4"] },
  { stem: "A spinner lands on", label: "Letter", outcomes: ["A", "B", "C", "D"] },
  { stem: "A bag has", label: "Colour", outcomes: ["red", "blue", "green", "yellow"] },
] as const;

export type SumValues = {
  context: number;
  /** How many outcomes (3 or 4). */
  size: number;
  form: Form;
  /** 100 for decimals; the shared denominator for fractions. */
  d: number;
  /** Each outcome's probability: hundredths or numerators over d. Missing ones hold their true value. */
  values: number[];
  /** The places left for pupils (one, or two or three that are equally likely). */
  missing: number[];
};

const orList = (xs: readonly string[]) => `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`;
const andList = (xs: readonly string[]) => (xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export const sumToOne: QuestionFamily<SumValues> = {
  id: "sp3.06-sum-to-one",
  version: 2, // 10 Dec: the bag stem reads "A bag contains only red, blue and green counters."
  objective: "SP3.06",
  title: "Probabilities add up to 1",
  levels: [
    { level: 1, name: "One missing, decimals", adds: "Add the probabilities you know and take the total from 1." },
    { level: 2, name: "One missing, fractions", adds: "Fractions over one denominator: the missing numerator makes the total over itself." },
    { level: 3, name: "Equal missing, decimals", adds: "Two or three outcomes are equally likely: share what is left equally." },
    { level: 4, name: "Equal missing, fractions", adds: "Equally likely outcomes with fractions: share the numerator left equally." },
  ],

  draw(r, level) {
    const context = r.int(0, CONTEXTS.length - 1);
    const size = r.int(3, 4);
    const form: Form = level % 2 ? "decimal" : "fraction";
    const k = level <= 2 ? 1 : r.int(2, Math.min(3, size - 1));
    const d = form === "decimal" ? 100 : r.int(5, 15);
    const unit = form === "decimal" ? (r.chance(0.5) ? 10 : 5) : 1;
    // The known total first, spread evenly over what it can be, so the missing answer is spread evenly too; then the
    // known total is split at random into positive multiples of the unit.
    const slots = size - k, steps = Math.floor(d / unit);
    const knownTotal = unit * r.int(slots, steps - 1);
    const left = d - knownTotal;
    if (left <= 0 || left % k) return null;
    const cuts = r.shuffle(Array.from({ length: knownTotal / unit - 1 }, (_, i) => i + 1)).slice(0, slots - 1).sort((a, b) => a - b);
    const known = [...cuts, knownTotal / unit].map((c, i, all) => unit * (c - (i ? all[i - 1] : 0)));
    const share = left / k;
    const places = r.shuffle(Array.from({ length: size }, (_, i) => i));
    const missing = places.slice(0, k).sort();
    const values: number[] = [];
    let next = 0;
    for (let i = 0; i < size; i++) values.push(missing.includes(i) ? share : known[next++]);
    return { context, size, form, d, values, missing };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.values.reduce((a, b) => a + b, 0) !== v.d) out.push("The probabilities add up to 1.");
    if (v.values.some((x) => x <= 0)) out.push("Every probability is more than 0.");
    if ((level <= 2) !== (v.missing.length === 1)) out.push("Levels 1 and 2 have one missing entry; levels 3 and 4 have equal ones.");
    return out;
  },

  answer: (v) => printed(v.values[v.missing[0]], v.d, v.form),

  // A second way: read the printed probabilities back as exact fractions, take their total from 1 and share it.
  check(v) {
    const known = v.values.map((x, i) => (v.missing.includes(i) ? null : read(printed(x, v.d, v.form)))).filter((x): x is Fraction => x !== null);
    return write(div(restOf(known), frac(v.missing.length)), v.d, v.form);
  },

  key: (v) => `${v.form}|${v.d}|${v.values.join(",")}|${v.missing.join("")}`, // the maths only, never the labels
  features: (v) => ({ size: v.size, form: v.form, missing: v.missing.length, context: CONTEXTS[v.context].label }),

  card(v) {
    const c = CONTEXTS[v.context];
    const outcomes = c.outcomes.slice(0, v.size);
    const cells = v.values.map((x, i) => (v.missing.includes(i) ? `[${printed(x, v.d, v.form)}]` : printed(x, v.d, v.form)));
    const opening = c.stem === "A bag has" ? `A bag contains only ${andList(outcomes)} counters. One is taken at random.` : `${c.stem} ${orList(outcomes)}.`;
    const missingNames = v.missing.map((i) => outcomes[i]);
    const names = andList(missingNames);
    const equal = v.missing.length > 1 ? ` ${names[0].toUpperCase()}${names.slice(1)} are equally likely.` : "";
    return card([
      t(`${opening}${equal} Complete the table.`),
      outcomeTable(c.label, outcomes, "Probability", cells),
      working(18),
    ]);
  },
};
