/**
 * A4 families a4.07, a4.08 and a4.09 (engine-first A4, 11 Dec 2026). Shared card form: ./a4-helpers.ts.
 *
 * a4.07-substitute                 A4.07 Substitute positive and negative numbers into formulae. Frame line as in
 *                                  the booklet's first Your turn: "y = 5 × (3) + 2" (full), "y = 5 × (     ) + 2" (frame).
 * a4.08-change-subject             A4.08 Change the subject when one step is required (bubble method, one bubble).
 * a4.09-change-subject-two-step    A4.09 Change the subject when two steps are required (two bubbles, reverse order).
 *
 * Every answer is checked a second way by substitution: a4.07 works out the printed frame line in podium order;
 * a4.08 and a4.09 put test values into the printed formula, then the answer, and must get the subject's value back.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, a4Card, checkA4Template, formOf, helpOf, text, working } from "./a4-helpers";
import { diagram } from "./gm8-helpers";

type Item = Card["items"][number];

/* ---------- Maths text ---------- */

/** Plain algebra ("y = 5x + 2", "{y - 5/2}", "(-3)^2") in booklet maths markup: letters italic outside fractions
 * (a fraction's letters print italic on their own), a true minus everywhere. */
export function mt(plain: string): string {
  if (plain.includes(" or ")) return plain.split(" or ").map(mt).join(" or ");
  return plain
    .split(/(\{[^{}]*\})/)
    .map((part) => (part.startsWith("{") ? part.replace(/-/g, "−") : part.replace(/-/g, "−").replace(/[A-Za-z]+/g, (w) => `*${w}*`)))
    .join("");
}
/** Plain algebra for the bubble tool: fractions typed with a slash ({x + 4/2} -> (x + 4)/2), minus as "-". */
export function bub(plain: string): string {
  return plain.replace(/\{([^{}/]+)\/([^{}]+)\}/g, (_m, a: string, b: string) => (a.trim().includes(" ") ? `(${a.trim()})/${b.trim()}` : `${a.trim()}/${b.trim()}`));
}
/** A number as printed: −3 with a true minus. */
const n = (x: number) => (x < 0 ? `−${-x}` : String(x));
/** A number as plain algebra: -3. */
const p = (x: number) => String(x);
const NB = "\u00a0";
const EMPTY = `(${NB.repeat(5)})`;

/* ---------- A small evaluator for the second-method checks ---------- */

/**
 * Works out booklet maths text (markup or plain) in podium order with letters' values: brackets, indices, × and ÷
 * (and a number or letter next to a letter or bracket), + and −. Stacked fractions {a/b} divide.
 */
export function evaluate(source: string, vars: Record<string, number> = {}): number {
  let s = source.replace(/\*/g, "").replace(/−/g, "-").replace(new RegExp(NB, "g"), " ");
  for (let i = 0; i < 4 && /\{/.test(s); i++) s = s.replace(/\{([^{}/]+)\/([^{}]+)\}/g, "(($1)÷($2))");
  const tokens = s.match(/\d+(?:\.\d+)?|[A-Za-z]|[-+×÷/^()]/g) ?? [];
  let at = 0;
  const peek = () => tokens[at];
  const take = () => tokens[at++];
  const atom = (): number => {
    const t = take();
    if (t === undefined) throw new Error(`"${source}" ends too soon.`);
    if (t === "(") {
      const v = expr();
      if (take() !== ")") throw new Error(`"${source}" has a bracket that is not closed.`);
      return v;
    }
    if (/^\d/.test(t)) return Number(t);
    if (/^[A-Za-z]$/.test(t)) {
      if (!(t in vars)) throw new Error(`"${source}": no value for ${t}.`);
      return vars[t];
    }
    throw new Error(`"${source}": ${t} is out of place.`);
  };
  const power = (): number => {
    const base = atom();
    if (peek() === "^") {
      take();
      return base ** factor();
    }
    return base;
  };
  const factor = (): number => {
    if (peek() === "-") {
      take();
      return -factor();
    }
    return power();
  };
  const term = (): number => {
    let v = factor();
    for (;;) {
      const t = peek();
      if (t === "×") { take(); v *= factor(); } else if (t === "÷" || t === "/") { take(); v /= factor(); } else if (t !== undefined && (/^[\dA-Za-z]/.test(t) || t === "(")) v *= factor();
      else return v;
    }
  };
  const expr = (): number => {
    let v = term();
    for (;;) {
      const t = peek();
      if (t === "+") { take(); v += term(); } else if (t === "-") { take(); v -= term(); } else return v;
    }
  };
  const v = expr();
  if (at !== tokens.length) throw new Error(`"${source}" has something left over at ${tokens[at]}.`);
  return v;
}
const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** The right-hand side of "S = ...". */
const rhs = (formula: string) => formula.slice(formula.indexOf("=") + 1);

/** Letters that appear in plain algebra, in order. */
const lettersOf = (plain: string) => [...new Set(plain.match(/[A-Za-z]/g) ?? [])];

/**
 * The second method for a rearrangement: put test values into the printed formula to find its subject, then put that
 * and the other values into the answer (each form, if it gives two), and get the new subject's value back.
 */
function substituteBack(formula: string, newSubject: string, answer: string): boolean {
  const oldSubject = formula.trim().split(/\s*=/)[0];
  const others = lettersOf(rhs(formula)).filter((l) => l !== newSubject);
  const sets = [[2, 3, 5, 7], [7, 2, 3, 11], [5, 11, 4, 3]];
  for (const set of sets) for (const x of [3, 8, 13]) {
    const vars: Record<string, number> = { [newSubject]: x };
    others.forEach((l, i) => (vars[l] = set[i % set.length]));
    vars[oldSubject] = evaluate(rhs(formula), vars);
    for (const form of answer.split(" or ")) {
      const back = evaluate(form, { ...vars, [newSubject]: Number.NaN });
      if (!same(back, x)) return false;
    }
  }
  return true;
}

/* ---------- Letters ---------- */

/** Letters for a rearranging question: none read as numbers or as each other (no l, o, i, e, s, z). */
const SUBJECTS = ["y", "m", "T", "P", "C", "V", "A", "D", "k", "w", "F", "R", "h", "W"] as const;
const LOWER = ["x", "n", "a", "b", "c", "d", "f", "g", "h", "k", "m", "p", "q", "r", "t", "u", "v", "w"] as const;
/** Distinct letters, never the same letter in two cases (P and p). */
const distinct = (letters: readonly string[]) => new Set(letters.map((l) => l.toLowerCase())).size === letters.length;
function pickLetters(r: Random, count: number): string[] {
  const s = r.pick(SUBJECTS);
  const rest = r.shuffle(LOWER.filter((l) => l !== s.toLowerCase())).slice(0, count - 1);
  return [s, ...rest];
}
/** Two letters multiplied, as written in an answer: in alphabetical order (kt, ac, qw), A4.08's way. */
const product = (a: string, b: string) => [a, b].sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase())).join("");

/* ---------- Card pieces ---------- */

/** A bubble-method diagram in the booklet's house look. Hidden parts are {text, hidden: true}. */
type Bub = string | { text: string; hidden: true };
const hide = (t: string): Bub => ({ text: t, hidden: true });
const bubbles = (start: string, steps: { bubble: Bub; line: Bub }[]): Item => diagram("bubble-method", { start, steps, bubbles: "house" });

/* =================================================================================================================
 * a4.07-substitute
 * ================================================================================================================= */

/** The formula shapes A4.07 uses. Coefficients a, b; letters' values in `vals`. */
type ShapeId = "linear" | "product" | "quotient" | "square" | "uat" | "takeAway" | "twoTerms" | "squarePlus" | "timesSquare" | "minusSquare" | "sumSquares" | "squareMinus";
export type SubValues = { shape: ShapeId; letters: string[]; a: number; b: number; vals: number[] };

type Shape = {
  /** The formula as plain algebra, the subject first. */
  formula(v: SubValues): string;
  /** The substitution line's right-hand side, each letter's place filled by fill(i). */
  line(v: SubValues, fill: (i: number) => string): string;
  /** The value, worked out directly. */
  value(v: SubValues): number;
};
const coef = (a: number, x: string) => (a === 1 ? x : `${a}${x}`);
const times = (a: number, x: string) => (a === 1 ? x : `${a} × ${x}`);

const SHAPES: Record<ShapeId, Shape> = {
  linear: { formula: (v) => `${v.letters[0]} = ${coef(v.a, v.letters[1])} + ${v.b}`, line: (v, f) => `${times(v.a, f(0))} + ${v.b}`, value: (v) => v.a * v.vals[0] + v.b },
  product: { formula: (v) => `${v.letters[0]} = ${v.letters[1]}${v.letters[2]}`, line: (_v, f) => `${f(0)} × ${f(1)}`, value: (v) => v.vals[0] * v.vals[1] },
  quotient: { formula: (v) => `${v.letters[0]} = {${v.letters[1]}/${v.letters[2]}}`, line: (_v, f) => `{${f(0)}/${f(1)}}`, value: (v) => v.vals[0] / v.vals[1] },
  square: { formula: (v) => `${v.letters[0]} = ${coef(v.a, v.letters[1])}^2 + ${v.b}`, line: (v, f) => `${times(v.a, f(0) + "^2")} + ${v.b}`, value: (v) => v.a * v.vals[0] ** 2 + v.b },
  uat: { formula: () => "v = u + at", line: (_v, f) => `${f(0)} + ${f(1)} × ${f(2)}`, value: (v) => v.vals[0] + v.vals[1] * v.vals[2] },
  takeAway: { formula: (v) => `${v.letters[0]} = ${v.b} - ${coef(v.a, v.letters[1])}`, line: (v, f) => `${v.b} - ${times(v.a, f(0))}`, value: (v) => v.b - v.a * v.vals[0] },
  twoTerms: { formula: (v) => `${v.letters[0]} = ${v.a}${v.letters[1]} - ${v.b}${v.letters[2]}`, line: (v, f) => `${v.a} × ${f(0)} - ${v.b} × ${f(1)}`, value: (v) => v.a * v.vals[0] - v.b * v.vals[1] },
  squarePlus: { formula: (v) => `${v.letters[0]} = ${v.letters[1]}^2 + ${v.b}`, line: (v, f) => `${f(0)}^2 + ${v.b}`, value: (v) => v.vals[0] ** 2 + v.b },
  timesSquare: { formula: (v) => `${v.letters[0]} = ${v.a}${v.letters[1]}^2`, line: (v, f) => `${v.a} × ${f(0)}^2`, value: (v) => v.a * v.vals[0] ** 2 },
  minusSquare: { formula: (v) => `${v.letters[0]} = ${v.b} - ${v.letters[1]}^2`, line: (v, f) => `${v.b} - ${f(0)}^2`, value: (v) => v.b - v.vals[0] ** 2 },
  sumSquares: { formula: (v) => `${v.letters[0]} = ${v.letters[1]}^2 + ${v.letters[2]}^2`, line: (_v, f) => `${f(0)}^2 + ${f(1)}^2`, value: (v) => v.vals[0] ** 2 + v.vals[1] ** 2 },
  squareMinus: { formula: (v) => `${v.letters[0]} = ${v.letters[1]}^2 - ${v.letters[2]}`, line: (_v, f) => `${f(0)}^2 - ${f(1)}`, value: (v) => v.vals[0] ** 2 - v.vals[1] },
};
/** Which shapes each level uses, and the letters each shape may take (believable formulas from the lesson). */
const SUB_SHAPES: Record<number, ShapeId[]> = {
  1: ["linear", "product", "quotient", "square", "uat"],
  2: ["linear", "takeAway", "uat", "twoTerms"],
  3: ["squarePlus", "timesSquare", "minusSquare", "sumSquares", "squareMinus"],
};
const SHAPE_LETTERS: Record<ShapeId, string[][]> = {
  linear: [["y", "x"], ["C", "n"], ["P", "k"], ["T", "m"]],
  product: [["A", "l", "w"], ["A", "b", "h"], ["F", "m", "a"]],
  quotient: [["s", "d", "t"]],
  square: [["E", "x"], ["y", "x"]],
  uat: [["v", "u", "a", "t"]],
  takeAway: [["P", "k"], ["T", "n"], ["y", "x"]],
  twoTerms: [["R", "s", "t"], ["F", "a", "b"]],
  squarePlus: [["y", "x"], ["P", "t"]],
  timesSquare: [["y", "x"], ["E", "r"]],
  minusSquare: [["K", "t"], ["y", "x"]],
  sumSquares: [["P", "a", "b"], ["d", "x", "y"]],
  squareMinus: [["E", "a", "b"], ["y", "x", "c"]],
};
const neg = (r: Random, lo: number, hi: number) => -r.int(lo, hi);
const either = (r: Random, lo: number, hi: number) => (r.chance(0.5) ? r.int(lo, hi) : -r.int(lo, hi));

function drawSub(r: Random, level: number): SubValues {
  const shape = r.pick(SUB_SHAPES[level]);
  const letters = r.pick(SHAPE_LETTERS[shape]);
  const v: SubValues = { shape, letters, a: 1, b: 0, vals: [] };
  switch (shape) {
    case "linear": v.a = r.int(2, 9); v.b = r.int(1, 12); v.vals = [level === 1 ? r.int(2, 12) : neg(r, 1, 10)]; break;
    case "product": v.vals = [r.int(2, 12), r.int(2, 12)]; break;
    case "quotient": { const t = r.int(2, 9); v.vals = [t * r.int(2, 12), t]; break; }
    case "square": v.a = r.int(2, 5); v.b = r.int(1, 12); v.vals = [r.int(2, 6)]; break;
    case "uat":
      if (level === 1) v.vals = [r.int(1, 20), r.int(2, 9), r.int(2, 10)];
      else { const which = r.int(0, 2); v.vals = [r.int(1, 20), r.int(2, 9), r.int(2, 10)].map((x, i) => (i === which || r.chance(0.2) ? -x : x)); }
      break;
    case "takeAway": v.a = r.int(2, 6); v.b = r.int(2, 12); v.vals = [neg(r, 1, 6)]; break;
    case "twoTerms": v.a = r.int(2, 6); v.b = r.int(2, 6); v.vals = [either(r, 1, 6), either(r, 1, 6)]; break;
    case "squarePlus": v.b = r.int(1, 12); v.vals = [neg(r, 1, 9)]; break;
    case "timesSquare": v.a = r.int(2, 5); v.vals = [neg(r, 2, 6)]; break;
    case "minusSquare": v.b = r.int(5, 20); v.vals = [neg(r, 2, 6)]; break;
    case "sumSquares": v.vals = [neg(r, 1, 7), either(r, 1, 7)]; if (r.chance(0.5)) v.vals.reverse(); break;
    case "squareMinus": v.vals = [neg(r, 2, 7), either(r, 1, 9)]; break;
  }
  return v;
}
/** The letters that take a value (all but the subject). */
const inputs = (v: SubValues) => v.letters.slice(1);
const subValue = (v: SubValues) => SHAPES[v.shape].value(v);
/** The substitution line, each number in brackets. */
const fullLine = (v: SubValues) => `${v.letters[0]} = ${SHAPES[v.shape].line(v, (i) => `(${p(v.vals[i])})`)}`;
const frameLine = (v: SubValues) => `${v.letters[0]} = ${SHAPES[v.shape].line(v, () => EMPTY)}`;
const givens = (v: SubValues) => {
  const each = inputs(v).map((l, i) => `${mt(l)} = ${n(v.vals[i])}`);
  return each.length === 1 ? each[0] : `${each.slice(0, -1).join(", ")} and ${each[each.length - 1]}`;
};

export const substitute: QuestionFamily<SubValues> = {
  id: "a4.07-substitute",
  version: 1,
  objective: "A4.07",
  title: "Substitute numbers into a formula",
  levels: [
    { level: 1, name: "Substitute positive numbers", adds: "Whole numbers into y = 5x + 2, A = lw, s = d over t, E = 2x^2 + 3 and v = u + at." },
    { level: 2, name: "Substitute negative numbers", adds: "A negative number into a term with no power, added or subtracted (y = 2x + 9, P = 6 − 2k, v = u + at)." },
    { level: 3, name: "Negative numbers squared", adds: "A negative number squared, alone or with a second letter (y = x^2 + 4, y = 3x^2, K = 10 − t^2, P = a^2 + b^2)." },
  ],
  draw: drawSub,
  problems(v, level) {
    const out: string[] = [];
    if (!SUB_SHAPES[level].includes(v.shape)) out.push(`Level ${level} does not use the ${v.shape} shape.`);
    if (v.vals.length !== inputs(v).length) out.push("Every letter but the subject needs one value.");
    if (v.vals.some((x) => x === 0 || !Number.isInteger(x))) out.push("Values are whole numbers, never 0.");
    if (v.vals.some((x) => Math.abs(x) > 60)) out.push("Values stay small for Year 8.");
    if (v.a > 12 || v.b > 20) out.push("Coefficients stay at 12 or less and added numbers at 20 or less.");
    const negatives = v.vals.filter((x) => x < 0).length;
    if (level === 1 && negatives) out.push("Level 1 substitutes positive numbers only.");
    if (level > 1 && !negatives) out.push(`Level ${level} substitutes at least one negative number.`);
    if (level === 3 && v.vals[0] >= 0) out.push("Level 3 squares a negative number.");
    const ans = subValue(v);
    if (!Number.isInteger(ans)) out.push("The answer is a whole number.");
    if (ans === 0 || ans === 1) out.push("No answer of 0 or 1.");
    if (Math.abs(ans) > 200) out.push("The answer stays at 200 or less.");
    return out;
  },
  answer: (v) => n(subValue(v)),
  // Second way: work out the printed substitution line itself, in podium order.
  check: (v) => n(evaluate(rhs(mt(fullLine(v))))),
  key: (v) => `${v.shape}|${v.letters.join("")}|${v.a}|${v.b}|${v.vals.join(",")}`,
  features: (v) => ({ shape: v.shape, negatives: v.vals.filter((x) => x < 0).length }),
  card(v, template) {
    const help = helpOf(template);
    const formula = mt(SHAPES[v.shape].formula(v));
    const items: Item[] = [
      formOf(template) === "part" ? text(`${formula}\u00a0 when ${givens(v)}`) : text(`${formula}\u00a0 Find ${mt(v.letters[0])} when ${givens(v)}`),
    ];
    if (help !== "none") items.push(text(mt(help === "full" ? fullLine(v) : frameLine(v))));
    items.push(working(10), answerLine(n(subValue(v)), "", `${mt(v.letters[0])} =`));
    return a4Card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a4.08-change-subject (one step)
 * ================================================================================================================= */

/** S = X + c (or c + X), S = X − c, S = cX, S = X/c. `by` is a number, a letter, or a letter term (at). */
export type OneStepValues = { op: "add" | "sub" | "mul" | "div"; S: string; X: string; by: string; first: boolean };

const isNumber = (s: string) => /^\d+$/.test(s);
/** The formula, plain. */
function oneStepFormula(v: OneStepValues): string {
  switch (v.op) {
    case "add": return v.first ? `${v.S} = ${v.by} + ${v.X}` : `${v.S} = ${v.X} + ${v.by}`;
    case "sub": return `${v.S} = ${v.X} - ${v.by}`;
    case "mul": return `${v.S} = ${v.by}${v.X}`;
    case "div": return `${v.S} = {${v.X}/${v.by}}`;
  }
}
/** The answer's right-hand side, plain. */
function oneStepAnswer(v: OneStepValues): string {
  switch (v.op) {
    case "add": return `${v.S} - ${v.by}`;
    case "sub": return `${v.S} + ${v.by}`;
    case "mul": return `{${v.S}/${v.by}}`;
    case "div": return isNumber(v.by) ? `${v.by}${v.S}` : product(v.by, v.S);
  }
}
const INVERSE = { add: "-", sub: "+", mul: "/", div: "×" } as const;
const SAID = { add: "added to", sub: "subtracted from", mul: "multiplied by", div: "divided by" } as const;
const PRINTED_INVERSE = { add: "−", sub: "+", mul: "÷", div: "×" } as const;

function oneStepSentence(v: OneStepValues): string {
  const by = mt(v.by), x = mt(v.X);
  const done = v.op === "add" || v.op === "sub" ? `${by} is ${SAID[v.op]} ${x}.` : `${x} is ${SAID[v.op]} ${by}.`;
  return `${done} The inverse is ${PRINTED_INVERSE[v.op]} ${by}.`;
}

export const changeSubject: QuestionFamily<OneStepValues> = {
  id: "a4.08-change-subject",
  version: 1,
  objective: "A4.08",
  title: "Change the subject of a formula: one step",
  levels: [
    { level: 1, name: "Add or subtract", adds: "Undo an added or subtracted number or letter: m = n + 3 gives n = m − 3; v = u + at gives u = v − at." },
    { level: 2, name: "Multiply", adds: "Undo a multiplication by dividing: m = 4n gives n = m over 4; F = ma gives a = F over m." },
    { level: 3, name: "Divide", adds: "Undo a division by multiplying: m = n over 5 gives n = 5m; a = b over c gives b = ac." },
  ],
  draw(r, level) {
    const op = level === 1 ? r.pick(["add", "add", "sub"] as const) : level === 2 ? "mul" : "div";
    const withLetter = r.chance(0.4);
    const [S, X, c, d] = pickLetters(r, 4);
    let by: string;
    if (!withLetter) by = String(op === "add" || op === "sub" ? r.int(2, 20) : r.int(2, 12));
    else by = op === "add" && r.chance(0.3) ? `${c}${d}` : c;
    return { op, S, X, by, first: op === "add" && r.chance(0.25) };
  },
  problems(v, level) {
    const out: string[] = [];
    const ops = level === 1 ? ["add", "sub"] : level === 2 ? ["mul"] : ["div"];
    if (!ops.includes(v.op)) out.push(`Level ${level} does not ${v.op}.`);
    if (v.first && v.op !== "add") out.push("Only an addition is written number first.");
    const letters = [v.S, v.X, ...(isNumber(v.by) ? [] : v.by.split(""))];
    if (!distinct(letters)) out.push("Every letter is different, in either case.");
    if (isNumber(v.by)) {
      const k = Number(v.by);
      if (k < 2 || k > (v.op === "mul" || v.op === "div" ? 12 : 20)) out.push("Numbers are 2 to 12 (2 to 20 when added or subtracted).");
    } else if (v.by.length > 1 && v.op !== "add") out.push("A letter term (at) is only added.");
    return out;
  },
  answer: (v) => mt(oneStepAnswer(v)),
  // Second way: substitute values into the formula, then into the answer, and get the subject back.
  check: (v) => (substituteBack(oneStepFormula(v), v.X, mt(oneStepAnswer(v))) ? mt(oneStepAnswer(v)) : "does not substitute back"),
  key: (v) => `${v.op}|${v.S}|${v.X}|${v.by}|${v.first ? 1 : 0}`,
  features: (v) => ({ op: v.op, with: isNumber(v.by) ? "number" : "letter" }),
  card(v, template) {
    const help = helpOf(template);
    const formula = mt(oneStepFormula(v));
    const items: Item[] = [formOf(template) === "part" ? text(`${formula}, make ${mt(v.X)}`) : text(`Make ${mt(v.X)} the subject of ${formula}.`)];
    if (help === "full") items.push(text(oneStepSentence(v)));
    if (help === "none") items.push(working(16));
    else {
      const line = `${bub(oneStepAnswer(v))} = ${v.X}`;
      items.push(bubbles(bub(oneStepFormula(v)), [{ bubble: hide(`${INVERSE[v.op]}${v.by}`), line: hide(line) }]), working(8));
    }
    items.push(answerLine(mt(oneStepAnswer(v)), "", `${mt(v.X)} =`));
    return a4Card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a4.09-change-subject-two-step
 * ================================================================================================================= */

/**
 * mulAdd S = aX ± b (or b + aX); divAdd S = X/a ± b; addDiv S = (X ± b)/a; addMul S = a(X ± b).
 * `a` is a number or a letter; `b` a number, a letter or a term (2w).
 */
export type TwoStepValues = { form: "mulAdd" | "divAdd" | "addDiv" | "addMul"; sign: "+" | "-"; S: string; X: string; a: string; b: string; bFirst: boolean };

function twoStepFormula(v: TwoStepValues): string {
  const { S, X, a, b, sign } = v;
  switch (v.form) {
    case "mulAdd": return v.bFirst ? `${S} = ${b} + ${a}${X}` : `${S} = ${a}${X} ${sign} ${b}`;
    case "divAdd": return `${S} = {${X}/${a}} ${sign} ${b}`;
    case "addDiv": return `${S} = {${X} ${sign} ${b}/${a}}`;
    case "addMul": return `${S} = ${a}(${X} ${sign} ${b})`;
  }
}
const undo = (sign: "+" | "-") => (sign === "+" ? "-" : "+");
/** What is multiplied when a number or letter multiplies the old subject: 3y, ac. */
const times2 = (a: string, s: string) => (isNumber(a) ? `${a}${s}` : product(a, s));
/** The answer's right-hand side, plain (both forms joined by " or " when the booklet prints both). */
function twoStepAnswer(v: TwoStepValues): string {
  const { S, a, b } = v, u = undo(v.sign);
  switch (v.form) {
    case "mulAdd": return `{${S} ${u} ${b}/${a}}`;
    case "divAdd": return `${a}(${S} ${u} ${b}) or ${a}${S} ${u} ${Number(a) * Number(b)}`;
    case "addDiv": return `${times2(a, S)} ${u} ${b}`;
    case "addMul": return `{${S}/${a}} ${u} ${b}`;
  }
}
/** The two bubble steps: inverse operation and the line it leads to, plain for the bubble tool. */
function twoStepSteps(v: TwoStepValues): { op: string; line: string }[] {
  const { S, X, a, b } = v, u = undo(v.sign);
  switch (v.form) {
    case "mulAdd": return [{ op: `${u}${b}`, line: `${S} ${u} ${b} = ${a}${X}` }, { op: `/${a}`, line: `(${S} ${u} ${b})/${a} = ${X}` }];
    case "divAdd": return [{ op: `${u}${b}`, line: `${S} ${u} ${b} = ${X}/${a}` }, { op: `×${a}`, line: `${a}(${S} ${u} ${b}) = ${X}` }];
    case "addDiv": return [{ op: `×${a}`, line: `${times2(a, S)} = ${X} ${v.sign} ${b}` }, { op: `${u}${b}`, line: `${times2(a, S)} ${u} ${b} = ${X}` }];
    case "addMul": return [{ op: `/${a}`, line: `${S}/${a} = ${X} ${v.sign} ${b}` }, { op: `${u}${b}`, line: `${S}/${a} ${u} ${b} = ${X}` }];
  }
}

const TWO_FORMS: Record<number, TwoStepValues["form"][]> = { 1: ["mulAdd", "divAdd"], 2: ["addDiv", "addMul"], 3: ["mulAdd", "mulAdd", "addDiv"] };

export const changeSubjectTwoStep: QuestionFamily<TwoStepValues> = {
  id: "a4.09-change-subject-two-step",
  version: 1,
  objective: "A4.09",
  title: "Change the subject of a formula: two steps",
  levels: [
    { level: 1, name: "Multiply, then add", adds: "× or ÷ is done first, then + or −, so undo the + or − first: y = 3x + 2, T = n over 3 − 4." },
    { level: 2, name: "Add, then divide", adds: "+ or − is done first, in a bracket or on top of a fraction, so undo the × or ÷ first: y = (x + 4) over 2, y = 3(x − 4)." },
    { level: 3, name: "Letters as well as numbers", adds: "Letters multiply or are added: y = mx + c, A = 3b + h, P = 2l + 2w, y = (x + k) over 3." },
  ],
  draw(r, level) {
    const form = r.pick(TWO_FORMS[level]);
    const sign = r.chance(0.6) ? ("+" as const) : ("-" as const);
    const [S, X, c, d] = pickLetters(r, 4);
    if (level < 3) {
      const a = String(form === "divAdd" ? r.int(2, 6) : r.int(2, 12));
      return { form, sign, S, X, a, b: String(r.int(1, 12)), bFirst: false };
    }
    if (form === "addDiv") return { form, sign, S, X, a: String(r.int(2, 9)), b: c, bFirst: false };
    // mulAdd with letters: a number times X plus a letter (A = 3b + h), a letter times X plus a letter or number
    // (y = mx + c, d = e + fg), or a number times X plus a number times a letter (P = 2l + 2w).
    const kind = r.pick(["numLetter", "letterLetter", "letterNum", "numTerm"] as const);
    const a = kind === "numLetter" || kind === "numTerm" ? String(r.int(2, 9)) : c;
    const b = kind === "letterNum" ? String(r.int(1, 12)) : kind === "numTerm" ? `${r.int(2, 9)}${d}` : kind === "letterLetter" ? d : c;
    return { form, sign, S, X, a, b, bFirst: sign === "+" && r.chance(0.3) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!TWO_FORMS[level].includes(v.form)) out.push(`Level ${level} does not use the ${v.form} form.`);
    if (v.bFirst && (v.form !== "mulAdd" || v.sign !== "+")) out.push("Only an added term is written first.");
    const letterParts = (s: string) => s.replace(/\d/g, "").split("").filter(Boolean);
    const letters = [v.S, v.X, ...letterParts(v.a), ...letterParts(v.b)];
    if (!distinct(letters)) out.push("Every letter is different, in either case.");
    const extra = letters.length > 2;
    if (level < 3 && extra) out.push("Levels 1 and 2 use numbers only.");
    if (level === 3 && !extra) out.push("Level 3 has a letter as well as numbers.");
    if (isNumber(v.a) && (Number(v.a) < 2 || Number(v.a) > 12)) out.push("The number multiplying or dividing is 2 to 12.");
    if (v.form === "divAdd" && Number(v.a) > 6) out.push("A fraction's bottom number is 6 or less, so the answer's numbers stay small.");
    const bNum = v.b.match(/^\d+/)?.[0];
    if (bNum && (Number(bNum) < 1 || Number(bNum) > 12)) out.push("The number added or subtracted is 1 to 12.");
    if (v.b.length > 1 && !isNumber(v.b) && /^\d/.test(v.b) && !isNumber(v.a)) out.push("A number term (2w) goes with a number in front of the subject.");
    if ((v.form === "divAdd" || v.form === "addMul") && !isNumber(v.a)) out.push("A letter divides or multiplies a bracket only in a later lesson.");
    return out;
  },
  answer: (v) => mt(twoStepAnswer(v)),
  // Second way: substitute values into the formula, then into the answer (both forms), and get the subject back.
  check: (v) => (substituteBack(twoStepFormula(v), v.X, mt(twoStepAnswer(v))) ? mt(twoStepAnswer(v)) : "does not substitute back"),
  key: (v) => `${v.form}|${v.sign}|${v.S}|${v.X}|${v.a}|${v.b}|${v.bFirst ? 1 : 0}`,
  features: (v) => ({ form: v.form, sign: v.sign, with: /[A-Za-z]/.test(v.a + v.b) ? "letter" : "number" }),
  card(v, template) {
    const help = helpOf(template);
    const formula = mt(twoStepFormula(v));
    const items: Item[] = [formOf(template) === "part" ? text(`${formula}, make ${mt(v.X)}`) : text(`Make ${mt(v.X)} the subject of ${formula}.`)];
    if (help === "none") items.push(working(16));
    else {
      // Full: the inverses printed in the bubbles, each line hidden (the booklet's first Your turn). Frame: bubbles hidden too.
      const steps = twoStepSteps(v).map((s) => ({ bubble: help === "full" ? s.op : hide(s.op), line: hide(s.line) }));
      items.push(bubbles(bub(twoStepFormula(v)), steps));
    }
    items.push(answerLine(mt(twoStepAnswer(v)), "", `${mt(v.X)} =`));
    return a4Card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A4_FORMULAE = [substitute, changeSubject, changeSubjectTwoStep] as unknown as QuestionFamily<never>[];
