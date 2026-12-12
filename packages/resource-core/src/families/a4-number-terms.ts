/**
 * A4 families a4.00, a4.01, a4.02 and a4.03 (engine-first A4, 11 Dec 2026). Shared card form: ./a4-helpers.ts.
 *
 * Levels follow each lesson's own drill cards (Your turn, check-in, retrieval) in the lesson's order:
 * - a4.00-negatives-powers (A4.00): powers with and without brackets (a × b^2 and (a × b)^2 on the podium), powers in
 *   the order of operations, then add and subtract, multiply, and square negative numbers (counters). No −3^2 against
 *   (−3)^2: that contrast is A4.07's (A4.00 spine).
 * - a4.01-index-form, a4.01-squared-not-doubled, a4.01-division-fraction (A4.01's three stages): products in index
 *   form (Numbers, Letters, Index form), a^2 against 2a and 3a^2 against (3a)^2 by substituting a positive whole
 *   number, and a division or a decimal coefficient written as a fraction.
 * - a4.02-collect-terms (A4.02, and A4.00's like terms): one letter, two letters and numbers, ab and ba, squared
 *   terms, a^2b and ab^2, with the lessons' tile sort as help.
 * - a4.03-factorise (A4.03): number common factors only (Tim, 16 Nov: never a letter), on the school's factorising
 *   grid: × row with the bracket's terms, then the HCF row with the expression's terms.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { frac } from "../engine/fraction";
import type { Card } from "../schema";
import { NB, a4Card, alg, answerLine, checkA4Template, exprText, formOf, gcd, gcdAll, helpOf, termText, text, working, type Help } from "./a4-helpers";

type Item = Card["items"][number];
type Cell = { text: string; state: "supplied" | "hidden" };

const MINUS = "−";
const given = (s: string): Cell => ({ text: s, state: "supplied" });
const hidden = (s: string): Cell => ({ text: s, state: "hidden" });
const table = (columns: string[] | null, rows: Cell[][]): Item => ({ type: "table", ...(columns ? { columns } : {}), rows }) as unknown as Item;
/** A short inline answer line: prefix, then the hidden answer. */
const ans = (prefix: string, answer: string): Item => answerLine(answer, "", prefix);
const part = (label: string, items: Item[]): Item => ({ type: "part", text: label, items }) as unknown as Item;
/** −5 with a true minus. */
const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));
/** A negative number in brackets, as the lessons write it: (−5). */
const br = (n: number) => (n < 0 ? `(${MINUS}${-n})` : String(n));
/** b to the n by repeated multiplication (the check's way, never **). */
function repeated(b: number, n: number): number {
  let v = 1;
  for (let i = 0; i < n; i++) v *= b;
  return v;
}
/** The question text in card or part form, with any lead-in words. */
const question = (template: Card | undefined, full: string, partText: string): Item => text(formOf(template) === "part" ? partText : full);

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.00-negatives-powers                                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */

const ROWS = ["Brackets", "Indices", "÷ and ×", "+ and −"] as const;
const NONE = "none";
type OrderForm = "subPow" | "powBracket" | "sqPlusProd" | "sumSq" | "timesCube" | "sqMinusCube";
const ORDER_FORMS: readonly OrderForm[] = ["subPow", "powBracket", "sqPlusProd", "sumSq", "timesCube", "sqMinusCube"];
type AddForm = "negPlus" | "minusBig" | "minusNeg";
type MulForm = "posNeg" | "negNeg";

export type NegPowValues =
  | { kind: "pair"; a: number; b: number }
  | { kind: "order"; form: OrderForm; p: number[] }
  | { kind: "add"; form: AddForm; a: number; b: number }
  | { kind: "mul"; form: MulForm; a: number; b: number }
  | { kind: "square"; n: number };
const KIND_LEVEL = { pair: 1, order: 2, add: 3, mul: 4, square: 5 } as const;

/** Powers a Year 8 pupil works out by hand: squares to 10^2, cubes to 5^3, 2^4, 3^4 and 2^5. */
const POWERS: readonly [number, number][] = [
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((b) => [b, 2] as [number, number]),
  ...[2, 3, 4, 5].map((b) => [b, 3] as [number, number]),
  [2, 4], [3, 4], [2, 5],
];
const isPower = (b: number, n: number) => POWERS.some(([x, m]) => x === b && m === n);

/** One expression of the order level: its text, podium rows and value (worked with **). */
function orderParts(form: OrderForm, p: number[]): { expr: string; rows: string[]; value: number } {
  const [x, y, z] = p;
  switch (form) {
    case "subPow": { const v = y ** z; return { expr: `${x} − ${y}^${z}`, rows: [NONE, `${y}^${z} = ${v}`, NONE, `${x} − ${v} = ${x - v}`], value: x - v }; }
    case "powBracket": { const d = x - y, v = d ** z; return { expr: `(${x} − ${y})^${z}`, rows: [`${x} − ${y} = ${d}`, `${d}^${z} = ${v}`, NONE, NONE], value: v }; }
    case "sqPlusProd": { const s = x * x, m = y * z; return { expr: `${x}^2 + ${y} × ${z}`, rows: [NONE, `${x}^2 = ${s}`, `${y} × ${z} = ${m}`, `${s} + ${m} = ${s + m}`], value: s + m }; }
    case "sumSq": { const s = x + y; return { expr: `(${x} + ${y})^2`, rows: [`${x} + ${y} = ${s}`, `${s}^2 = ${s * s}`, NONE, NONE], value: s * s }; }
    case "timesCube": { const c = y ** 3; return { expr: `${x} × ${y}^3`, rows: [NONE, `${y}^3 = ${c}`, `${x} × ${c} = ${x * c}`, NONE], value: x * c }; }
    case "sqMinusCube": { const s = x * x, c = y ** 3; return { expr: `${x}^2 − ${y}^3`, rows: [NONE, `${x}^2 = ${s}, ${y}^3 = ${c}`, NONE, `${s} − ${c} = ${s - c}`], value: s - c }; }
  }
}
/** The same value worked the second way: each podium row in turn, powers by repeated multiplication. */
function orderCheck(form: OrderForm, p: number[]): number {
  const [x, y, z] = p;
  if (form === "subPow") return x - repeated(y, z);
  if (form === "powBracket") return repeated(x - y, z);
  if (form === "sqPlusProd") return repeated(x, 2) + y * z;
  if (form === "sumSq") return repeated(x + y, 2);
  if (form === "timesCube") return x * repeated(y, 3);
  return repeated(x, 2) - repeated(y, 3);
}
const pairText = (a: number, b: number) => [`${a} × ${b}^2`, `(${a} × ${b})^2`] as const;

/**
 * The podium (A4.00 METHODS): a row for each operation, a column for each expression. "full" prints the "none" rows
 * and every step but the last of each column (as the lesson's first Your turn card); "frame" prints only the "none"
 * rows (its second card).
 */
function podium(heads: string[], cols: string[][], help: Help): Item {
  const rows = ROWS.map((name, r) => [given(name), ...cols.map((col) => {
    const last = col.reduce((k, v, i) => (v === NONE ? k : i), -1);
    const show = col[r] === NONE || (help === "full" && r !== last);
    return show ? given(col[r]) : hidden(col[r]);
  })]);
  return table(["Row", ...heads], rows);
}

export const negativesPowers: QuestionFamily<NegPowValues> = {
  id: "a4.00-negatives-powers",
  version: 1,
  objective: "A4.00",
  title: "Powers, order of operations and negative numbers",
  levels: [
    { level: 1, name: "Powers with and without brackets", adds: "Work out a × b^2 and (a × b)^2 on the podium: the bracket changes what is squared." },
    { level: 2, name: "Powers in the order of operations", adds: "One calculation with a power, an add or subtract, and sometimes a bracket or a multiply, row by row." },
    { level: 3, name: "Add and subtract negatives", adds: "Add to a negative, take away past zero, or take away a negative, with zero pairs." },
    { level: 4, name: "Multiply with negatives", adds: "Groups of red counters, or a negative times a negative (same signs give a positive)." },
    { level: 5, name: "Square a negative number", adds: "(−n)^2 is (−n) × (−n): same signs give a positive." },
  ],

  draw(r, level) {
    if (level === 1) return { kind: "pair", a: r.int(2, 6), b: r.int(2, 7) };
    if (level === 2) {
      const form = r.pick(ORDER_FORMS);
      if (form === "subPow") { const [b, n] = r.pick(POWERS); const v = b ** n; return { kind: "order", form, p: [r.int(v + 2, Math.min(100, v + 30)), b, n] }; }
      if (form === "powBracket") { const [d, n] = r.pick(POWERS.filter(([b, m]) => m === 2 ? b <= 9 : b <= 3)); const y = r.int(1, 9); return { kind: "order", form, p: [d + y, y, n] }; }
      if (form === "sqPlusProd") return { kind: "order", form, p: [r.int(2, 9), r.int(2, 9), r.int(2, 9)] };
      if (form === "sumSq") return { kind: "order", form, p: [r.int(1, 9), r.int(1, 9)] };
      if (form === "timesCube") return { kind: "order", form, p: [r.int(2, 5), r.int(2, 5)] };
      return { kind: "order", form, p: [r.int(3, 10), r.int(2, 4)] };
    }
    if (level === 3) {
      const form = r.pick(["negPlus", "minusBig", "minusNeg"] as const);
      if (form === "minusBig") { const d = r.int(2, 9), a = r.int(1, 12 - d); return { kind: "add", form, a, b: a + d }; }
      return { kind: "add", form, a: r.int(1, 12), b: r.int(1, form === "minusNeg" ? 9 : 12) };
    }
    if (level === 4) return { kind: "mul", form: r.pick(["posNeg", "negNeg"] as const), a: r.int(2, 10), b: r.int(2, 10) };
    return { kind: "square", n: r.int(2, 12) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (KIND_LEVEL[v.kind] !== level) out.push("The question type belongs to another level.");
    const value = (x: number, what = "The answer") => {
      if (x === 0 || x === 1) out.push(`${what} is not 0 or 1.`);
    };
    if (v.kind === "pair") {
      if (v.a === v.b) out.push("a and b differ, so the two answers are not mixed up.");
      if (v.a < 2 || v.a > 6 || v.b < 2 || v.b > 7) out.push("a is 2 to 6 and b is 2 to 7.");
      const ab = v.a * v.b;
      if (ab > 15 && ab !== 20) out.push("(a × b)^2 is a square a pupil knows: a × b is at most 15, or 20.");
    } else if (v.kind === "order") {
      const { value: x } = orderParts(v.form, v.p);
      value(x);
      if (x < 2 || x > 300) out.push("The answer is a whole number from 2 to 300.");
      const [a, b, n] = v.p;
      if (v.form === "subPow" && (!isPower(b, n) || a > 100)) out.push("The power is one a pupil works out by hand and the first number is at most 100.");
      if (v.form === "powBracket" && (!isPower(a - b, n) || a > 15 || b < 1)) out.push("The bracket is a small whole number to a power worked out by hand.");
      if (v.form === "sumSq" && a + b > 12) out.push("The bracket is at most 12, so its square is known.");
      if (v.form === "timesCube" && a * b ** 3 > 250) out.push("The product is at most 250.");
      if (v.form === "sqPlusProd" && (a > 9 || b > 9 || n > 9)) out.push("The numbers are 2 to 9.");
    } else if (v.kind === "add") {
      const x = addValue(v.form, v.a, v.b);
      if (Math.abs(x) < 2) out.push("The answer is not 0, 1 or −1.");
      if (v.form === "negPlus" && v.a === v.b) out.push("−a + a is 0.");
      if (v.form === "minusBig" && v.b <= v.a) out.push("The number taken away is bigger, so the answer goes past zero.");
      if (v.a < 1 || v.a > 12 || v.b < 1 || v.b > 12) out.push("The numbers are 1 to 12.");
    } else if (v.kind === "mul") {
      if (v.a < 2 || v.a > 10 || v.b < 2 || v.b > 10) out.push("The numbers are from the times tables, 2 to 10.");
    } else if (v.n < 2 || v.n > 12) out.push("The number squared is 2 to 12.");
    return out;
  },

  answer(v) {
    if (v.kind === "pair") return `${v.a * v.b ** 2}, ${(v.a * v.b) ** 2}`;
    if (v.kind === "order") return signed(orderParts(v.form, v.p).value);
    if (v.kind === "add") return signed(addValue(v.form, v.a, v.b));
    if (v.kind === "mul") return signed(v.form === "posNeg" ? -(v.a * v.b) : v.a * v.b);
    return String(v.n * v.n);
  },

  check(v) {
    // Counters for negatives (yellow +1, red −1, zero pairs cancel; groups added one at a time); the podium's rows,
    // powers by repeated multiplication, for powers.
    if (v.kind === "pair") return `${v.a * repeated(v.b, 2)}, ${repeated(v.a * v.b, 2)}`;
    if (v.kind === "order") return signed(orderCheck(v.form, v.p));
    if (v.kind === "add") {
      let yellow = 0, red = 0;
      if (v.form === "negPlus") { red = v.a; yellow = v.b; }
      if (v.form === "minusBig") { yellow = v.a + (v.b - v.a); red = v.b - v.a; yellow -= v.b; }
      if (v.form === "minusNeg") { yellow = v.a + v.b; red = v.b; red -= v.b; }
      return signed(yellow - red);
    }
    if (v.kind === "mul") {
      let total = 0;
      for (let g = 0; g < v.a; g++) total += v.form === "posNeg" ? -v.b : v.b; // (−a) × (−b): take away a groups of b red
      return signed(total);
    }
    let sq = 0;
    for (let g = 0; g < v.n; g++) sq -= -v.n; // n groups of −n taken away
    return String(sq);
  },

  key(v) {
    if (v.kind === "pair") return `pair:${v.a}:${v.b}`;
    if (v.kind === "order") return `order:${v.form}:${v.p.join(":")}`;
    if (v.kind === "add" || v.kind === "mul") return `${v.kind}:${v.form}:${v.a}:${v.b}`;
    return `square:${v.n}`;
  },

  features(v): Features {
    if (v.kind === "pair") return { type: "pair", big: v.a * v.b > 12 ? "yes" : "no" };
    if (v.kind === "order") return { type: "order", form: v.form };
    if (v.kind === "add") return { type: "add", form: v.form, sign: addValue(v.form, v.a, v.b) < 0 ? "negative" : "positive" };
    if (v.kind === "mul") return { type: "mul", form: v.form };
    return { type: "square", big: v.n > 9 ? "yes" : "no" };
  },

  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    if (v.kind === "pair") {
      const [e1, e2] = pairText(v.a, v.b);
      const b2 = v.b * v.b, ab = v.a * v.b;
      items.push(question(template, `Work out ${e1} and ${e2}`, `${e1} and ${e2}`));
      if (help !== "none") items.push(podium([e1, e2], [[NONE, `${v.b}^2 = ${b2}`, `${v.a} × ${b2} = ${v.a * b2}`, NONE], [`${v.a} × ${v.b} = ${ab}`, `${ab}^2 = ${ab * ab}`, NONE, NONE]], help));
      items.push(working(8), ans(`${e1} =`, String(v.a * b2)), ans(`${e2} =`, String(ab * ab)));
      return a4Card(items);
    }
    if (v.kind === "order") {
      const o = orderParts(v.form, v.p);
      items.push(question(template, `Work out ${o.expr}`, o.expr));
      if (help !== "none") items.push(podium(["Working"], [o.rows], help));
      items.push(working(8), ans("", signed(o.value)));
      return a4Card(items);
    }
    const expr = negText(v);
    items.push(question(template, `Work out ${expr}`, expr));
    if (help === "full") items.push(...negFull(v).map(text));
    if (help === "frame") items.push(...negFrame(v));
    items.push(working(8), ans("", this.answer(v)));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

function addValue(form: AddForm, a: number, b: number): number {
  if (form === "negPlus") return -a + b;
  if (form === "minusBig") return a - b;
  return a + b;
}
function negText(v: NegPowValues): string {
  if (v.kind === "add") return v.form === "negPlus" ? `${MINUS}${v.a} + ${v.b}` : v.form === "minusBig" ? `${v.a} − ${v.b}` : `${v.a} − ${br(-v.b)}`;
  if (v.kind === "mul") return v.form === "posNeg" ? `${v.a} × ${br(-v.b)}` : `${br(-v.a)} × ${br(-v.b)}`;
  if (v.kind === "square") return `${br(-v.n)}^2`;
  return "";
}
/** The lesson's Your turn hint for the type (A4.00 Q9 to Q11), or the Our turn's zero-pairs line where it has none. */
function negFull(v: NegPowValues): string[] {
  if (v.kind === "add") {
    if (v.form === "negPlus") return [`${v.a} red and ${v.b} yellow: make zero pairs.`];
    if (v.form === "minusBig") return [`${v.a} yellow: add ${v.b - v.a} zero pairs first.`];
    return [`Add ${v.b} zero pairs, then take away ${v.b} red.`];
  }
  if (v.kind === "mul") return v.form === "posNeg" ? [`${v.a} groups of ${v.b} red.`] : [`Start with ${v.a * v.b} zero pairs.`, `Take away ${v.a} groups of ${v.b} red.`];
  if (v.kind === "square") return [`${br(-v.n)}^2 = ${br(-v.n)} × ${br(-v.n)}`, "Same signs give a positive."];
  return [];
}
/** The Our turn's lines with their answers hidden. */
function negFrame(v: NegPowValues): Item[] {
  if (v.kind === "add") {
    if (v.form === "negPlus") return [ans("Zero pairs:", `${Math.min(v.a, v.b)} pairs make 0`)];
    if (v.form === "minusBig") return [ans("Zero pairs:", `add ${v.b - v.a}, take away ${v.b} yellow`)];
    return [ans("Zero pairs:", `add ${v.b}, take away ${v.b} red`)];
  }
  if (v.kind === "mul") return v.form === "posNeg" ? [ans("Counters:", `${v.a} groups of ${v.b} red`)] : [ans("Zero pairs: start with", `${v.a * v.b} zero pairs`), ans("Take away:", `${v.a} groups of ${v.b} red`)];
  if (v.kind === "square") return [ans(`${br(-v.n)}^2 =`, `${br(-v.n)} × ${br(-v.n)}`)];
  return [];
}

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.01-index-form                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

/** Letters the A4 lessons use: never i, j, l or o (they read as 1, 0), never e (it reads as a number). */
const LETTERS = ["a", "b", "c", "d", "g", "h", "k", "m", "n", "p", "q", "r", "s", "t", "w", "x", "y", "z"] as const;
const TIMES = ["once", "two times", "three times", "four times", "five times", "six times"] as const;
/** With three letters the lesson shortens the counts (A4.01 Q6: "a three, b two, c once"). */
const SHORT_TIMES = ["once", "two", "three"] as const;

export type IndexFormValues = {
  /** The product as written, in order: numbers and single letters. */
  factors: (number | string)[];
  /** The planned coefficient (1 for none) and each letter's count. */
  coef: number;
  counts: Record<string, number>;
};
const sortedLetters = (counts: Record<string, number>) => Object.keys(counts).sort();
const indexText = (coef: number, counts: Record<string, number>) =>
  (coef > 1 ? String(coef) : "") + sortedLetters(counts).map((l) => (counts[l] > 1 ? `${l}^${counts[l]}` : l)).join("");
const factorText = (f: (number | string)[]) => f.map((x) => (typeof x === "number" ? String(x) : `*${x}*`)).join(" × ");
const numbersOf = (f: (number | string)[]) => f.filter((x): x is number => typeof x === "number");

function buildFactors(r: Random, numbers: number[], counts: Record<string, number>, numberFirst: boolean): (number | string)[] {
  const letters = Object.entries(counts).flatMap(([l, n]) => Array.from({ length: n }, () => l));
  if (numberFirst) return [...numbers, ...r.shuffle(letters)];
  return r.shuffle([...numbers, ...letters]);
}
const pickLetters = (r: Random, n: number) => r.shuffle([...LETTERS]).slice(0, n);

export const indexForm: QuestionFamily<IndexFormValues> = {
  id: "a4.01-index-form",
  version: 1,
  objective: "A4.01",
  title: "Products in index form",
  levels: [
    { level: 1, name: "One letter repeated", adds: "One letter multiplied by itself, sometimes with a number in front: 4 × r × r × r = 4r^3." },
    { level: 2, name: "Two letters", adds: "Two letters out of order, sometimes with one number: count each letter and write them in ABC order." },
    { level: 3, name: "Multiply the numbers", adds: "Two numbers to multiply as well as two letters: 5 × p × 2 × q × q = 10pq^2." },
    { level: 4, name: "Three letters", adds: "Three letters out of order, each with its own power: a^3b^2c." },
  ],

  draw(r, level) {
    if (level === 1) {
      const [l] = pickLetters(r, 1);
      const withNumber = r.chance(0.6);
      const coef = withNumber ? r.int(2, 9) : 1;
      const counts = { [l]: r.int(withNumber ? 2 : 3, 6) };
      return { factors: buildFactors(r, withNumber ? [coef] : [], counts, true), coef, counts };
    }
    if (level === 2 || level === 4) {
      const ls = pickLetters(r, level === 2 ? 2 : 3);
      const counts = Object.fromEntries(ls.map((l) => [l, r.int(1, level === 2 ? 4 : 3)]));
      const withNumber = r.chance(level === 2 ? 0.5 : 0.4);
      const coef = withNumber ? r.int(2, 9) : 1;
      return { factors: buildFactors(r, withNumber ? [coef] : [], counts, false), coef, counts };
    }
    const ls = pickLetters(r, 2);
    const counts = Object.fromEntries(ls.map((l) => [l, r.int(1, 3)]));
    const nums = [r.int(2, 6), r.int(2, 6)];
    return { factors: buildFactors(r, nums, counts, false), coef: nums[0] * nums[1], counts };
  },

  problems(v, level) {
    const out: string[] = [];
    const letters = sortedLetters(v.counts);
    const nums = numbersOf(v.factors);
    const total = Object.values(v.counts).reduce((a, b) => a + b, 0);
    const wantLetters = level === 4 ? 3 : level === 1 ? 1 : 2;
    if (letters.length !== wantLetters) out.push(`This level has ${wantLetters} letter(s).`);
    if (level === 3 ? nums.length !== 2 : nums.length > 1) out.push(level === 3 ? "Level 3 has two numbers to multiply." : "At most one number.");
    if (v.coef > 12) out.push("The coefficient is at most 12.");
    if (v.factors.length > 8) out.push("At most 8 factors, so the product reads on one line.");
    if (level > 1 && total < 3) out.push("At least three letters to count.");
    if (level > 1 && Object.values(v.counts).every((n) => n === 1)) out.push("At least one letter is repeated, so a power appears.");
    if (level === 1 && v.counts[letters[0]] < 2) out.push("The letter is repeated.");
    // Out of order: written as it would be answered (letters already grouped in ABC order) teaches nothing.
    const lettersWritten = v.factors.filter((x) => typeof x === "string").join("");
    if (level > 1 && lettersWritten === letters.map((l) => l.repeat(v.counts[l])).join("")) out.push("The letters are mixed up, not already in index-form order.");
    return out;
  },

  answer(v) {
    return alg(indexText(v.coef, v.counts));
  },

  check(v) {
    // Read the product again: multiply every number, count every letter.
    let coef = 1;
    const counts: Record<string, number> = {};
    for (const x of v.factors) {
      if (typeof x === "number") coef *= x;
      else counts[x] = (counts[x] ?? 0) + 1;
    }
    return alg(indexText(coef, counts));
  },

  key(v) {
    // Letters renamed in the order they first appear, so the same product with other letters is the same question.
    const names = new Map<string, string>();
    return v.factors.map((x) => (typeof x === "number" ? String(x) : (names.get(x) ?? names.set(x, "abc"[names.size]).get(x)))).join("×");
  },

  features(v) {
    const nums = numbersOf(v.factors);
    return { numbers: nums.length, highest: Math.max(...Object.values(v.counts)), numberFirst: typeof v.factors[0] === "number" ? "yes" : "no" };
  },

  card(v, template) {
    const help = helpOf(template);
    const expr = factorText(v.factors);
    const nums = numbersOf(v.factors);
    const numbers = nums.length === 0 ? "none" : nums.length === 1 ? String(nums[0]) : `${nums.join(" × ")} = ${v.coef}`;
    const names = sortedLetters(v.counts);
    const letters = names.map((l) => `*${l}* ${(names.length > 2 ? SHORT_TIMES : TIMES)[v.counts[l] - 1]}`).join(", ");
    const items: Item[] = [question(template, `Write ${expr} in index form.`, expr)];
    if (help === "full") items.push(text(`1  Numbers: ${numbers}`), text(`2  Letters: ${letters}`));
    if (help === "frame") items.push(ans("1  Numbers:", numbers), { ...ans("2  Letters:", letters), inline: false } as Item);
    if (help === "none") items.push(working(8));
    items.push(ans(help === "none" ? "" : "3  Index form:", this.answer(v)));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.01-squared-not-doubled                                                                                    */
/* ------------------------------------------------------------------------------------------------------------ */

export type SquaredValues = { letter: string; k: number; x: number };

export const squaredNotDoubled: QuestionFamily<SquaredValues> = {
  id: "a4.01-squared-not-doubled",
  version: 1,
  objective: "A4.01",
  title: "Squared is not doubled",
  levels: [
    { level: 1, name: "Squared or doubled", adds: "Work out a^2 and 2a for a positive whole number: write in full, substitute, work out." },
    { level: 2, name: "A number in front", adds: "Work out 3a^2 and (3a)^2: only the letter is squared, unless there is a bracket." },
  ],

  draw(r, level) {
    const letter = r.pick(LETTERS);
    if (level === 1) return { letter, k: 1, x: r.int(3, 12) };
    const k = r.int(2, 5);
    return { letter, k, x: r.chance(0.15) ? 10 : r.int(2, 6) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.k !== 1) out.push("Level 1 has no number in front.");
    if (level === 1 && (v.x < 3 || v.x > 12)) out.push("The value is 3 to 12 (2 makes a^2 and 2a equal).");
    if (level === 2) {
      if (v.k < 2 || v.k > 5) out.push("The number in front is 2 to 5.");
      if (v.x < 2) out.push("The value is at least 2.");
      if (v.k * v.x > 12 && v.x !== 10) out.push("The bracket's value is at most 12, or a multiple of 10, so its square is known.");
    }
    return out;
  },

  answer(v) {
    return v.k === 1 ? `${v.x * v.x}, ${2 * v.x}` : `${v.k * v.x * v.x}, ${(v.k * v.x) ** 2}`;
  },

  check(v) {
    // Repeated addition: x lots of x; x + x; k lots of x lots of x; (kx) lots of kx.
    const lots = (n: number, of: number) => { let s = 0; for (let i = 0; i < n; i++) s += of; return s; };
    if (v.k === 1) return `${lots(v.x, v.x)}, ${v.x + v.x}`;
    return `${lots(v.k, lots(v.x, v.x))}, ${lots(v.k * v.x, v.k * v.x)}`;
  },

  key(v) {
    return `${v.k}:${v.x}`;
  },

  features(v) {
    return { k: v.k, ten: v.x === 10 ? "yes" : "no" };
  },

  card(v, template) {
    const help = helpOf(template);
    const L = `*${v.letter}*`;
    const k = v.k;
    const pieces = k === 1
      ? [
        { label: `${L}^2`, full: `${L} × ${L}`, sub: `${v.x} × ${v.x}`, val: v.x * v.x },
        { label: `2${L}`, full: `2 × ${L}`, sub: `2 × ${v.x}`, val: 2 * v.x },
      ]
      : [
        { label: `${k}${L}^2`, full: `${k} × ${L} × ${L}`, sub: `${k} × ${v.x} × ${v.x}`, val: k * v.x * v.x },
        { label: `(${k}${L})^2`, full: `${k}${L} × ${k}${L}`, sub: `${k * v.x} × ${k * v.x}`, val: (k * v.x) ** 2 },
      ];
    const items: Item[] = [question(template, `When ${L} = ${v.x}, work out`, `When ${L} = ${v.x}:`)];
    for (const p of pieces) {
      const inner: Item[] = [];
      if (help === "full") inner.push(text(`Write in full: ${p.full}`), ans("Substitute:", p.sub));
      if (help === "frame") inner.push(ans("Write in full:", p.full), ans("Substitute:", p.sub));
      if (help === "none") inner.push(working(8));
      inner.push(ans(help === "none" ? "" : "Work out:", String(p.val)));
      items.push(part(p.label, inner));
    }
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.01-division-fraction                                                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

type DivForm = "letter" | "term" | "sumLetters" | "sumNumber" | "diffNumber" | "decimal";
export type DivisionValues = {
  form: DivForm;
  letter: string;
  /** A second letter (sumLetters). */
  other?: string;
  /** The coefficient (term), the number added or taken away (sum, diff), or the decimal in hundredths (decimal). */
  c: number;
  /** What it is divided by (not used by decimal). */
  n: number;
};
const DECIMALS = [10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90] as const;
const decimalText = (hundredths: number) => (hundredths % 10 === 0 ? `0.${hundredths / 10}` : `0.${hundredths}`);
const DIV_LEVEL: Record<DivForm, number> = { letter: 1, term: 1, sumLetters: 2, sumNumber: 2, diffNumber: 2, decimal: 3 };

/** The top of the fraction in plain algebra ("2y", "p + q"). */
function divTop(v: DivisionValues): string {
  if (v.form === "letter") return v.letter;
  if (v.form === "term") return `${v.c}${v.letter}`;
  if (v.form === "sumLetters") return `${v.letter} + ${v.other}`;
  if (v.form === "sumNumber") return `${v.letter} + ${v.c}`;
  return `${v.letter} - ${v.c}`;
}
/** The division as the question writes it. */
function divQuestion(v: DivisionValues): string {
  if (v.form === "decimal") return `${decimalText(v.c)}*${v.letter}*`;
  const top = alg(divTop(v));
  return `${v.form === "letter" || v.form === "term" ? top : `(${top})`} ÷ ${v.n}`;
}
/** A stacked fraction in booklet markup: letters stay plain inside braces, minus true. */
const stacked = (top: string, bottom: number | string) => `{${top.replace(/-/g, MINUS)}/${bottom}}`;
/** The decimal's fraction in its simplest form, by the highest common factor of the hundredths and 100. */
function decimalFraction(h: number): [number, number] {
  const g = gcd(h, 100);
  return [h / g, 100 / g];
}

export const divisionFraction: QuestionFamily<DivisionValues> = {
  id: "a4.01-division-fraction",
  version: 1,
  objective: "A4.01",
  title: "Division as a fraction",
  levels: [
    { level: 1, name: "Divide a letter", adds: "Write x ÷ 8 or 2y ÷ 7 as a fraction: what you divide by goes on the bottom." },
    { level: 2, name: "Divide a bracket", adds: "Write (p + q) ÷ 4 as a fraction: all of the bracket goes on top." },
    { level: 3, name: "Decimal coefficients", adds: "Write 0.2t without a decimal: change the decimal to a fraction, then put the letter on top." },
  ],

  draw(r, level) {
    const letter = r.pick(LETTERS);
    if (level === 1) {
      const form = r.pick(["letter", "term"] as const);
      return { form, letter, c: form === "term" ? r.int(2, 9) : 1, n: r.int(2, 12) };
    }
    if (level === 2) {
      const form = r.pick(["sumLetters", "sumNumber", "diffNumber"] as const);
      const other = r.pick(LETTERS.filter((l) => l !== letter));
      return { form, letter, ...(form === "sumLetters" ? { other } : {}), c: form === "sumLetters" ? 1 : r.int(1, 9), n: r.int(2, 12) };
    }
    return { form: "decimal", letter, c: r.pick(DECIMALS), n: 1 };
  },

  problems(v, level) {
    const out: string[] = [];
    if (DIV_LEVEL[v.form] !== level) out.push("The question type belongs to another level.");
    if (v.form !== "decimal" && (v.n < 2 || v.n > 12)) out.push("It is divided by 2 to 12.");
    if (v.form === "term" && gcd(v.c, v.n) !== 1) out.push("The fraction does not cancel (that is a later lesson).");
    if (v.form === "sumLetters" && (!v.other || v.other === v.letter)) out.push("Two different letters.");
    if (v.form === "decimal" && !DECIMALS.includes(v.c as (typeof DECIMALS)[number])) out.push("The decimal is a tenth or a quarter.");
    return out;
  },

  answer(v) {
    if (v.form === "decimal") {
      const [top, bottom] = decimalFraction(v.c);
      return stacked(top === 1 ? v.letter : `${top}${v.letter}`, bottom);
    }
    return stacked(divTop(v).replace(/ - /, " − "), v.n);
  },

  check(v) {
    if (v.form === "decimal") {
      // The decimal read digit by digit as tenths or hundredths, simplified by the engine's exact fractions.
      const s = decimalText(v.c).slice(2);
      const f = frac(Number(s), 10 ** s.length);
      return stacked(f.n === 1 ? v.letter : `${f.n}${v.letter}`, f.d);
    }
    // Read the question back: everything before ÷ goes on top (without its bracket), the divisor on the bottom.
    const [before, after] = divQuestion(v).split(" ÷ ");
    const top = before.replace(/^\((.*)\)$/, "$1").replace(/\*/g, "");
    return stacked(top, Number(after));
  },

  key(v) {
    return `${v.form}:${v.c}:${v.n}`;
  },

  features(v) {
    return { form: v.form, divisor: v.form === "decimal" ? decimalText(v.c) : v.n };
  },

  card(v, template) {
    const help = helpOf(template);
    const q = divQuestion(v);
    const answer = this.answer(v);
    const items: Item[] = [];
    if (v.form === "decimal") {
      const [top, bottom] = decimalFraction(v.c);
      const tenths = v.c % 10 === 0 ? `{${v.c / 10}/10}` : `{${v.c}/100}`;
      const first = tenths === `{${top}/${bottom}}` ? tenths : `${tenths} = {${top}/${bottom}}`;
      items.push(question(template, `Write ${q} without a decimal.`, q));
      if (help === "full") items.push(text(`${decimalText(v.c)} = ${first}`));
      if (help === "frame") items.push(ans(`${decimalText(v.c)} =`, `{${top}/${bottom}}`));
    } else {
      items.push(question(template, `Write ${q} as a fraction.`, q));
      if (help === "full") items.push(text(DIV_LEVEL[v.form] === 1 ? "What you divide by goes on the bottom." : `All of ${alg(divTop(v))} goes on top.`));
      if (help === "frame") items.push({ type: "answerLine", prefix: "Top:", suffix: "", answer: "", inline: false, blanks: [{ before: "", answer: alg(divTop(v)) }, { before: "Bottom:", answer: String(v.n) }] } as unknown as Item);
    }
    items.push(working(8), ans(`${q} =`, answer));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.02-collect-terms                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

/** A term: its coefficient, its kind in canonical letters ("a^2b", "" for a number) and how the question writes it. */
type Term = { c: number; kind: string; written: string };
export type CollectValues = { letters: [string, string]; terms: Term[] };

/** Kinds in plain algebra with letters a and b, renamed per question. */
const COLLECT_KINDS: Record<number, { required: string[]; optional: string[][]; terms: [number, number]; cancel: boolean }> = {
  1: { required: ["a"], optional: [[]], terms: [3, 4], cancel: false },
  2: { required: ["a"], optional: [["b"], [""], ["b", ""]], terms: [3, 5], cancel: false },
  3: { required: ["ab"], optional: [[], ["a"], ["b"]], terms: [2, 4], cancel: false },
  4: { required: ["a^2", "a"], optional: [[], [""]], terms: [3, 6], cancel: true },
  5: { required: ["a^2b", "ab^2"], optional: [[], ["a^2"], ["ab"]], terms: [3, 5], cancel: false },
};
/** Other ways a kind may be written (the lessons' ba and ba^2). */
const WRITTEN: Record<string, string[]> = { ab: ["ab", "ba"], "a^2b": ["a^2b", "ba^2"] };
const LETTER_PAIRS: readonly [string, string][] = [["a", "b"], ["x", "y"], ["m", "n"], ["p", "q"], ["c", "d"], ["g", "h"], ["s", "t"]];
const rename = (s: string, [p, q]: [string, string]) => s.replace(/[ab]/g, (ch) => (ch === "a" ? p : q));

/** Letters and their powers read from a written term ("ba^2" -> a^2b), the check's own reading. */
function readKind(written: string): string {
  const counts: Record<string, number> = {};
  for (const m of written.matchAll(/([a-z])(?:\^(\d+))?/g)) counts[m[1]] = (counts[m[1]] ?? 0) + Number(m[2] ?? 1);
  return Object.keys(counts).sort().map((l) => (counts[l] > 1 ? `${l}^${counts[l]}` : l)).join("");
}
/** Like terms collected: kinds in the order they first appear, numbers last, zero totals dropped. */
function collected(terms: readonly { c: number; kind: string }[]): { c: number; v: string }[] {
  const order: string[] = [];
  const total = new Map<string, number>();
  for (const t of terms) {
    if (!total.has(t.kind)) order.push(t.kind);
    total.set(t.kind, (total.get(t.kind) ?? 0) + t.c);
  }
  const letters = order.filter((k) => k !== ""), numbers = order.filter((k) => k === "");
  return [...letters, ...numbers].map((k) => ({ c: total.get(k) ?? 0, v: k }));
}
/** The tile name for a kind: A4.00 says "x tiles" and "number tiles"; A4.02 names strips, squares and blocks. */
function tileName(kind: string, level: number): string {
  const k = alg(kind);
  if (level <= 2) return kind === "" ? "number tiles" : `${k} tiles`;
  if (kind === "") return "ones";
  if (/^[a-z]$/.test(kind)) return `${k} strips`;
  if (/^[a-z]\^2$/.test(kind)) return `${k} squares`;
  if (/^[a-z]{2}$/.test(kind)) return `${k} tiles`;
  return `${k} blocks`;
}
const listJoin = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export const collectTerms: QuestionFamily<CollectValues> = {
  id: "a4.02-collect-terms",
  version: 1,
  objective: "A4.02",
  title: "Collect like terms",
  levels: [
    { level: 1, name: "One letter", adds: "Add and take away terms in one letter: 3m + 5m − 2m (A4.00)." },
    { level: 2, name: "Two letters and numbers", adds: "Two kinds of term, or a letter and numbers, mixed up with minus signs (A4.00)." },
    { level: 3, name: "ab and ba", adds: "ab and ba are the same tile turned round, so they are like terms." },
    { level: 4, name: "Squared terms", adds: "a^2 and a are unlike: squares and strips are counted apart; a kind may cancel to nothing." },
    { level: 5, name: "a^2b and ab^2", adds: "a^2b and ab^2 are different blocks: which letter is squared?" },
  ],

  draw(r, level) {
    const spec = COLLECT_KINDS[level];
    const kinds = [...spec.required, ...r.pick(spec.optional)];
    const n = r.int(Math.max(spec.terms[0], kinds.length + 1), spec.terms[1]);
    const list = [...kinds, ...Array.from({ length: n - kinds.length }, () => r.pick(kinds))];
    const letters = level <= 2 ? (pickLetters(r, 2) as [string, string]) : r.pick(LETTER_PAIRS);
    const terms = r.shuffle(list).map((kind, i) => {
      const c = (i > 0 && r.chance(0.4) ? -1 : 1) * (r.chance(0.2) ? 1 : r.int(2, 9));
      const written = r.pick(WRITTEN[kind] ?? [kind]);
      return { c, kind: rename(kind, letters), written: rename(written, letters) };
    });
    return { letters, terms };
  },

  problems(v, level) {
    const out: string[] = [];
    const spec = COLLECT_KINDS[level];
    const kinds = new Set(v.terms.map((t) => t.kind));
    const plain = new Set([...kinds].map((k) => k.replace(new RegExp(`[${v.letters.join("")}]`, "g"), (ch) => (ch === v.letters[0] ? "a" : "b"))));
    for (const k of spec.required) if (!plain.has(k)) out.push(`The level needs ${k} terms.`);
    const allowed = new Set([...spec.required, ...spec.optional.flat()]);
    for (const k of plain) if (!allowed.has(k)) out.push(`${k} terms belong to another level.`);
    if (level === 2 && kinds.size < 2) out.push("Two kinds of term.");
    if (v.terms.length < spec.terms[0] || v.terms.length > spec.terms[1]) out.push(`${spec.terms[0]} to ${spec.terms[1]} terms.`);
    if (v.terms[0].c < 0) out.push("The first term is positive.");
    if (kinds.size === v.terms.length) out.push("Something collects: at least two like terms.");
    const counts = new Map<string, number>();
    for (const t of v.terms) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
    if (level === 3 && !v.terms.some((t) => t.written !== t.kind)) out.push("At least one ba is written, so ab = ba is met.");
    if (level === 3 && (counts.get(v.terms.find((t) => t.kind.length === 2)?.kind ?? "") ?? 0) < 2) out.push("At least two ab terms to collect.");
    const result = collected(v.terms);
    if (result.some((t) => Math.abs(t.c) > 12)) out.push("Every total is at most 12.");
    const kept = result.filter((t) => t.c !== 0);
    if (!kept.length) out.push("The answer is not 0.");
    else if (kept[0].c < 0) out.push("The answer starts with a positive term.");
    if (!spec.cancel && kept.length !== result.length) out.push("No kind cancels to nothing at this level.");
    if (spec.cancel && result.length - kept.length > 1) out.push("At most one kind cancels.");
    if (kept.length === 1 && kept[0].v === "") out.push("The answer is not a number alone.");
    return out;
  },

  answer(v) {
    return alg(exprText(collected(v.terms)));
  },

  check(v) {
    // Read each written term's letters and powers again (ba^2 is a^2b) and collect from those.
    return alg(exprText(collected(v.terms.map((t) => ({ c: t.c, kind: readKind(t.written) })))));
  },

  key(v) {
    const plain = (s: string) => s.replace(/[a-z]/g, (ch) => (ch === v.letters[0] ? "a" : ch === v.letters[1] ? "b" : ch));
    return v.terms.map((t) => `${t.c}${plain(t.written)}`).join("|");
  },

  features(v) {
    const kinds = new Set(v.terms.map((t) => t.kind));
    return { terms: v.terms.length, kinds: kinds.size, numbers: kinds.has("") ? "yes" : "no", minus: v.terms.some((t) => t.c < 0) ? "yes" : "no" };
  },

  card(v, template) {
    const help = helpOf(template);
    const level = levelOfCollect(v);
    const expr = alg(exprText(v.terms.map((t) => ({ c: t.c, v: t.written }))));
    const items: Item[] = [ask0(template, "Simplify", expr)];
    const order = collected(v.terms).map((t) => t.v);
    if (help === "full") {
      const sorts = order.map((k) => {
        const cs = v.terms.filter((t) => t.kind === k).map((t) => t.c);
        return `${tileName(k, level)} ${cs.map((c, i) => (i === 0 ? signed(c) : c < 0 ? `− ${-c}` : `+ ${c}`)).join(" ")}`;
      });
      items.push(text(`Sort: ${sorts.join(".   ")}.`));
    }
    if (help === "frame") items.push(text(`Sort into ${listJoin(order.map((k) => tileName(k, level)))}.`));
    items.push(working(10), ans("", this.answer(v)));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/** The level a question's kinds belong to (the card names tiles in that lesson's words). */
function levelOfCollect(v: CollectValues): number {
  const plain = v.terms.map((t) => t.kind.replace(/[a-z]/g, (ch) => (ch === v.letters[0] ? "a" : "b")));
  if (plain.some((k) => k === "a^2b" || k === "ab^2")) return 5;
  if (plain.some((k) => k === "a^2")) return 4;
  if (plain.some((k) => k === "ab")) return 3;
  return new Set(plain).size > 1 ? 2 : 1;
}
const ask0 = (template: Card | undefined, instruction: string, expression: string) => question(template, `${instruction} ${expression}`, expression);

/* ------------------------------------------------------------------------------------------------------------ */
/* a4.03-factorise                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

export type FactoriseValues = {
  /** The planned HCF; the bracket's terms are the expression's terms divided by it. */
  hcf: number;
  /** The expression's terms, in order ({c, v}: v "" for a number). */
  terms: { c: number; v: string }[];
};
const PRIME_HCF = [2, 3, 5, 7] as const;
const FULL_HCF = [4, 6, 8, 9, 10, 12] as const;

/** A grid cell as a4lib fgrid writes it: padded, letters italic, true minus. */
const gridCell = (s: string) => `${NB.repeat(3)}${alg(s.replace(/ /g, ""))}${NB.repeat(3)}`;
const signedTerm = (c: number, v: string, first: boolean) => termText(c, v, first);

/** HCF of the numbers, found the second way: try each number from the smallest coefficient down. */
function hcfByTrial(cs: readonly number[]): number {
  const sizes = cs.map(Math.abs);
  for (let d = Math.min(...sizes); d > 1; d--) if (sizes.every((c) => c % d === 0)) return d;
  return 1;
}

export const factorise: QuestionFamily<FactoriseValues> = {
  id: "a4.03-factorise",
  version: 1,
  objective: "A4.03",
  title: "Factorise: take out a number common factor",
  levels: [
    { level: 1, name: "Take out a common factor", adds: "Two terms whose only common factor is a prime number: 3x + 12 = 3(x + 4)." },
    { level: 2, name: "Factorise fully", adds: "Take out the highest common factor, not just any common factor: 12x + 30 = 6(2x + 5)." },
    { level: 3, name: "Three terms", adds: "Three terms, often one equal to the HCF, so the bracket ends in 1." },
  ],

  draw(r, level) {
    const [p, q] = pickLetters(r, 2);
    const hcf = level === 1 ? r.pick(PRIME_HCF) : level === 2 ? r.pick(FULL_HCF) : r.int(2, 10);
    const sign = () => (r.chance(0.35) ? -1 : 1);
    let inside: { c: number; v: string }[];
    if (level < 3) {
      const second = r.chance(0.25) ? { c: sign() * r.int(1, 6), v: q } : { c: sign() * r.int(2, 9), v: "" };
      inside = [{ c: r.int(1, 6), v: p }, second];
    } else {
      inside = [{ c: r.int(1, 5), v: p }, { c: sign() * r.int(1, 5), v: q }, { c: sign() * (r.chance(0.4) ? 1 : r.int(2, 5)), v: "" }];
    }
    return { hcf, terms: inside.map((t) => ({ c: t.c * hcf, v: t.v })) };
  },

  problems(v, level) {
    const out: string[] = [];
    const cs = v.terms.map((t) => t.c);
    if (gcdAll(cs) !== v.hcf) out.push("The planned HCF is the highest common factor.");
    if (level === 1 && !PRIME_HCF.includes(v.hcf as (typeof PRIME_HCF)[number])) out.push("Level 1's HCF is prime, so any common factor is the highest.");
    if (level === 2 && !FULL_HCF.includes(v.hcf as (typeof FULL_HCF)[number])) out.push("Level 2's HCF has smaller common factors to tempt a pupil.");
    if (level === 3 && (v.hcf < 2 || v.hcf > 10)) out.push("The HCF is 2 to 10.");
    if (v.terms.length !== (level === 3 ? 3 : 2)) out.push(level === 3 ? "Three terms." : "Two terms.");
    if (v.terms[0].c <= 0 || !v.terms[0].v) out.push("The first term is a positive letter term.");
    if (cs.some((c) => Math.abs(c) > 40)) out.push("Every number is at most 40.");
    const letters = v.terms.filter((t) => t.v).map((t) => t.v);
    if (new Set(letters).size !== letters.length) out.push("No two like terms (they would be collected first).");
    if (level < 3 && v.terms.some((t) => !t.v && Math.abs(t.c) === v.hcf)) out.push("The leftover 1 is level 3's.");
    if (level === 3 && !v.terms.some((t) => !t.v)) out.push("The last term is a number.");
    // No letter common factor (Tim, 16 Nov): a number term or two different letters guarantee it.
    if (!v.terms.some((t) => !t.v) && letters.length < 2) out.push("No letter is common to every term.");
    return out;
  },

  answer(v) {
    const g = gcdAll(v.terms.map((t) => t.c));
    return alg(`${g}(${exprText(v.terms.map((t) => ({ c: t.c / g, v: t.v })))})`);
  },

  check(v) {
    // The HCF found by trial, then the bracket expanded again to make sure it gives back every term.
    const g = hcfByTrial(v.terms.map((t) => t.c));
    const inside = v.terms.map((t) => ({ c: Math.trunc(t.c / g), v: t.v }));
    const expanded = inside.map((t) => ({ c: g * t.c, v: t.v }));
    if (expanded.some((t, i) => t.c !== v.terms[i].c || t.v !== v.terms[i].v)) return "the bracket does not expand back";
    return alg(`${g}(${exprText(inside)})`);
  },

  key(v) {
    const names = new Map<string, string>();
    return v.terms.map((t) => `${t.c}${t.v ? (names.get(t.v) ?? names.set(t.v, "ab"[names.size]).get(t.v)) : ""}`).join("|");
  },

  features(v) {
    const inside = v.terms.map((t) => t.c / v.hcf);
    return {
      hcf: v.hcf,
      second: v.terms[1].v ? "letter" : "number",
      minus: v.terms.some((t) => t.c < 0) ? "yes" : "no",
      one: v.terms.some((t, i) => !t.v && Math.abs(inside[i]) === 1) ? "yes" : "no",
    };
  },

  card(v, template, level) {
    const help = helpOf(template);
    const lv = level ?? (v.terms.length === 3 ? 3 : PRIME_HCF.includes(v.hcf as (typeof PRIME_HCF)[number]) ? 1 : 2);
    const expr = alg(exprText(v.terms));
    const items: Item[] = [ask0(template, lv === 1 ? "Factorise" : "Factorise fully", expr)];
    if (help !== "none") {
      const inside = v.terms.map((t, i) => gridCell(signedTerm(t.c / v.hcf, t.v, i === 0)));
      const outside = v.terms.map((t, i) => gridCell(signedTerm(t.c, t.v, i === 0)));
      const hcfCell = gridCell(String(v.hcf));
      items.push(table(null, [[given("×"), ...inside.map(hidden)], [help === "full" ? given(hcfCell) : hidden(hcfCell), ...outside.map(given)]]));
    }
    items.push(working(10), ans("", this.answer(v)));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A4_NUMBER_TERMS = [negativesPowers, indexForm, squaredNotDoubled, divisionFraction, collectTerms, factorise] as unknown as QuestionFamily<never>[];
