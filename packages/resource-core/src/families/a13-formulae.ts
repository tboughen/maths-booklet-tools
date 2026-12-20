/**
 * A13 families for words, shapes and formulae (Year 10, engine-first A13, 13 Dec 2026). Shared card form: A4's
 * (`help` full / frame / none, `form` card / part).
 *
 * a13.02-expression-words      A13.02 (review of A8) Expression, equation, formula or identity: four statements.
 * a13.05-shape-expressions     A13.05 Algebraic manipulation in shape problems: perimeters and areas as expressions
 *                              (pictures by the area tool, "Diagram NOT accurately drawn").
 * a13.06-change-subject        A13.06 Change the subject when more than two steps are needed (bubble method).
 * a13.16-subject-twice         A13.16 Change the subject when it appears twice (collect, then factorise).
 *
 * Second methods: a13.02 sorts each printed statement again by testing it (no "=", a formula's subject, true for
 * every value or not); a13.05 works the printed answer out at test values against the shape's own measures; a13.06 and
 * a13.16 put test values into the printed formula and the answer and must get the same subject back.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, checkA4Template, formOf, helpOf, starterOf, text, working } from "./a4-helpers";
import { evaluate } from "./a4-formulae";
import { card, diagram } from "./gm8-helpers";
import { NB, agreesAt, exprText, gcd, m, polyText, type Poly } from "./a13-helpers";

type Item = Card["items"][number];
const nz = (r: Random, lo: number, hi: number) => (r.chance(0.5) ? 1 : -1) * r.int(lo, hi);
const ev = (s: string, vars: Record<string, number>) => evaluate(s.replace(/²/g, "^2").replace(/³/g, "^3").replace(/√/g, ""), vars);
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
const part = (label: string, items: Item[]): Item => ({ type: "part", text: label, items }) as unknown as Item;

/* =================================================================================================================
 * a13.02-expression-words
 * ================================================================================================================= */

export type Word = "expression" | "equation" | "formula" | "identity";
export type WordsValues = { statements: { word: Word; text: string }[] };
const WORDS_AT: Record<number, Word[]> = { 1: ["expression", "equation"], 2: ["expression", "equation", "formula"], 3: ["expression", "equation", "formula", "identity"] };
const LOWER = ["x", "y", "a", "n", "p", "t", "m"] as const;

function statement(r: Random, word: Word): string {
  const x = r.pick(LOWER), a = r.int(2, 9), b = r.int(1, 12), s = r.int(1, 9);
  const sg = r.chance(0.5) ? "+" : "-";
  switch (word) {
    case "expression":
      return r.pick([`${a}${x} ${sg} ${b}`, `${a}(${x} ${sg} ${b})`, `${x}^2 ${sg} ${a}${x}`, `${a}${x} ${sg} ${b}${x === "y" ? "x" : "y"}`, `${a}${x}^2`]);
    case "equation": {
      const c = sg === "+" ? a * s + b : a * s - b;
      const k = r.int(2, 5);
      // Both sides: (a + k)x ± b = kx + R, true only for x = s.
      const R = a * s + (sg === "+" ? b : -b);
      return r.pick([`${a}${x} ${sg} ${b} = ${c}`, `${k}(${x} ${sg} ${b}) = ${k * (sg === "+" ? s + b : s - b)}`, `${a}${x} = ${a * s}`, `${a + k}${x} ${sg} ${b} = ${exprText([{ c: k, v: x }, { c: R, v: "" }])}`]);
    }
    case "formula": {
      const S = r.pick(["C", "T", "P", "W", "E", "D"]), t = r.pick(["n", "m", "h", "k"]);
      return r.pick([`${S} = ${a}${t} + ${b}`, `${S} = ${a * 5}${t}`, "A = lw", "v = u + at", "F = ma", "P = 2l + 2w", "V = lwh", "s = {d/t}", `${S} = {${t}/${a}}`]);
    }
    case "identity":
      return r.pick([`${a}(${x} ${sg} ${b}) = ${a}${x} ${sg} ${a * b}`, `${a}${x} + ${b}${x} = ${a + b}${x}`, `${x}(${x} ${sg} ${b}) = ${x}^2 ${sg} ${b}${x}`, `${a}${x} - ${x} = ${a - 1}${x}`]);
  }
}
/** Second method: sort a printed statement by testing it. */
function sortStatement(t: string): Word {
  if (!t.includes("=")) return "expression";
  const [lhs, rhs] = t.split(" = ");
  const letters = [...new Set(t.match(/[A-Za-z]/g) ?? [])];
  const rhsLetters = [...new Set(rhs.match(/[A-Za-z]/g) ?? [])];
  const isSubject = /^[A-Za-z]$/.test(lhs.trim()) && rhsLetters.length > 0 && !rhsLetters.includes(lhs.trim());
  const tests = [2.3, -1.7, 5.9];
  const always = tests.every((x, i) => {
    const vars = Object.fromEntries(letters.map((l, j) => [l, x + j * 1.1 + i * 0.01]));
    return close(ev(lhs, vars), ev(rhs, vars));
  });
  if (always) return "identity";
  if (isSubject && letters.length >= 2) return "formula";
  return "equation";
}
const wordsAnswer = (v: WordsValues) => v.statements.map((s, i) => `${"abcd"[i]}) ${s.word}`).join(", ");

export const expressionWords: QuestionFamily<WordsValues> = {
  id: "a13.02-expression-words",
  version: 1,
  objective: "A13.02",
  title: "Expression, equation, formula or identity",
  levels: [
    { level: 1, name: "Expression or equation", adds: "Four statements, each an expression (no =) or an equation (true for one value)." },
    { level: 2, name: "Formulae too", adds: "A formula: a rule linking letters that stand for quantities, its subject alone on one side (v = u + at)." },
    { level: 3, name: "Identities too", adds: "An identity: true for every value of the letter (3(x + 2) = 3x + 6), all four words used once." },
  ],
  draw(r, level) {
    const words = WORDS_AT[level];
    const list: Word[] = level === 3 ? r.shuffle(words) : Array.from({ length: 4 }, () => r.pick(words));
    return { statements: list.map((word) => ({ word, text: statement(r, word) })) };
  },
  problems(v, level) {
    const out: string[] = [];
    const words = new Set(v.statements.map((s) => s.word));
    if (v.statements.length !== 4) out.push("Four statements.");
    for (const w of WORDS_AT[level]) if (!words.has(w)) out.push(`Every word of level ${level} is used (${w}).`);
    for (const w of words) if (!WORDS_AT[level].includes(w)) out.push(`${w} is a later level's.`);
    if (new Set(v.statements.map((s) => s.text)).size !== 4) out.push("Four different statements.");
    if (v.statements.some((s) => /(^|[^\d.])1[A-Za-z]/.test(s.text) || /(^|[^\d.])0[A-Za-z]/.test(s.text))) out.push("No 1x or 0x.");
    for (const s of v.statements) if (sortStatement(s.text) !== s.word) out.push(`"${s.text}" tests as a ${sortStatement(s.text)}.`);
    return out;
  },
  answer: wordsAnswer,
  check: (v) => v.statements.map((s, i) => `${"abcd"[i]}) ${sortStatement(s.text)}`).join(", "),
  key: (v) => v.statements.map((s) => s.text.replace(/[a-z]/g, "?")).join("|"),
  features: (v) => ({ first: v.statements[0].word, formulae: v.statements.filter((s) => s.word === "formula").length }),
  card(v, template) {
    const help = helpOf(template);
    const box = "expression    equation    formula    identity".split("    ").slice(0, v.statements.some((s) => s.word === "identity") ? 4 : v.statements.some((s) => s.word === "formula") ? 3 : 2);
    const items: Item[] = [text(formOf(template) === "part" ? "Expression, equation, formula or identity?" : `Write down the word that describes each one: ${box.join(", ")}.`)];
    if (help === "full") {
      const say: Record<string, string> = { expression: "No = sign: expression.", equation: "True for one value: equation.", formula: "A rule linking quantities: formula.", identity: "True for every value: identity." };
      items.push(text(box.map((w) => say[w]).join(" ")));
    }
    if (help === "frame") items.push(text(`Words: ${box.join(NB.repeat(3))}`));
    for (const s of v.statements) items.push(part(m(s.text), [answerLine(s.word, "", "")]));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.05-shape-expressions
 * ================================================================================================================= */

/** Sides as linear expressions [p, q] = px + q. frame: outer rectangle with a c × d hole. */
export type ShapeValues = { kind: "perimeter" | "areaNumber" | "areaBrackets" | "triangle" | "frame"; s1: [number, number]; s2: [number, number]; hole: [number, number] };
const SHAPE_KIND: Record<number, ShapeValues["kind"]> = { 1: "perimeter", 2: "areaNumber", 3: "areaBrackets", 4: "triangle", 5: "frame" };
const sideText = ([p, q]: [number, number]) => exprText([{ c: p, v: "x" }, { c: q, v: "" }]);
function shapePoly(v: ShapeValues): Poly {
  const [a, b] = v.s1, [c, d] = v.s2;
  switch (v.kind) {
    case "perimeter": return [2 * (b + d), 2 * (a + c)];
    case "areaNumber": return [b * d, a * d + b * c, a * c].slice(0, a * c === 0 ? 2 : 3);
    case "areaBrackets": return [b * d, a * d + b * c, a * c];
    case "triangle": return [(b * d) / 2, (a * d + b * c) / 2, (a * c) / 2];
    case "frame": return [b * d - v.hole[0] * v.hole[1], a * d + b * c, a * c];
  }
}
/**
 * Full help: the working line with every length blank, so the pupil still reads the sides off the diagram (sign-off
 * 13 Dec 2026: a line with the sides filled in did the set-up for them). About 19 mm in each bracket, 8 mm for a number.
 */
function shapeLine(v: ShapeValues): string {
  const B = `(${NB.repeat(17)})`, N = NB.repeat(7);
  switch (v.kind) {
    case "perimeter": return `Perimeter = 2 × ${B} + 2 × ${B}`;
    case "areaNumber": return `Area = ${N} × ${B}`;
    case "areaBrackets": return `Area = ${B} × ${B}`;
    case "triangle": return `Area = {1/2} × ${B} × ${B}`;
    case "frame": return `Large rectangle = ${B} × ${B}`;
  }
}
/** Level 5's second full-help line: the hole, on its own line so neither line wraps. */
const holeLine = () => `Hole = ${NB.repeat(7)} × ${NB.repeat(7)}`;
/** Frame help: only what to do. */
const SHAPE_HINT: Record<ShapeValues["kind"], string> = {
  perimeter: "Add the four sides, then collect like terms.",
  areaNumber: "Area of a rectangle = length × width. Expand the bracket.",
  areaBrackets: "Area of a rectangle = length × width. Expand the brackets and simplify.",
  triangle: "Area of a triangle = {1/2} × base × perpendicular height.",
  frame: "Shaded area = area of the large rectangle − area of the hole.",
};
/** The area tool's picture: the shape's sides labelled with their expressions. */
function shapePicture(v: ShapeValues): Item {
  const lab = (id: string, t: string) => ({ id, text: t, state: "value" as const });
  const settings = { notToScale: true };
  if (v.kind === "triangle") return diagram("area", { preset: "triangle", labels: [lab("e1", sideText(v.s1)), lab("h1", sideText(v.s2))], settings });
  if (v.kind === "frame") return diagram("area", { preset: "frame", labels: [lab("e1", sideText(v.s1)), lab("e2", sideText(v.s2)), lab("hw", String(v.hole[0])), lab("hh", String(v.hole[1]))], settings: { ...settings, shaded: "shape" } });
  const second = v.kind === "areaNumber" ? String(v.s2[1]) : sideText(v.s2);
  return diagram("area", { preset: "rectangle", labels: [lab("e1", sideText(v.s1)), lab("e2", second)], settings });
}

export const shapeExpressions: QuestionFamily<ShapeValues> = {
  id: "a13.05-shape-expressions",
  version: 1,
  objective: "A13.05",
  title: "Expressions for perimeters and areas",
  levels: [
    { level: 1, name: "Perimeter of a rectangle", adds: "Add all four sides and collect: sides 2x + 3 and x + 5 give 6x + 16." },
    { level: 2, name: "Area: a number times a bracket", adds: "Length times width with one side a number: 4(3x + 2) = 12x + 8." },
    { level: 3, name: "Area: two brackets", adds: "Both sides are expressions: (x + 3)(x + 5) = x^2 + 8x + 15." },
    { level: 4, name: "Area of a triangle", adds: "A half of base times height: {1/2} × (2x + 6) × (x + 4) = x^2 + 7x + 12." },
    { level: 5, name: "A shaded area", adds: "The big rectangle's area minus the hole's: (x + 6)(x + 4) − 3 × 2 = x^2 + 10x + 18." },
  ],
  draw(r, level) {
    const kind = SHAPE_KIND[level];
    const side = (pMax: number): [number, number] => [r.int(1, pMax), r.int(1, 9)];
    if (kind === "perimeter") return { kind, s1: side(5), s2: [r.int(1, 5), nz(r, 1, 9)], hole: [0, 0] };
    if (kind === "areaNumber") return { kind, s1: side(6), s2: [0, r.int(2, 9)], hole: [0, 0] };
    if (kind === "areaBrackets") return { kind, s1: [r.int(1, 3), r.int(1, 9)], s2: [1, nz(r, 1, 9)], hole: [0, 0] };
    if (kind === "triangle") { const p = r.pick([1, 2]), q = r.int(1, 6); return { kind, s1: [2 * p, 2 * q], s2: [1, r.int(1, 9)], hole: [0, 0] }; }
    return { kind, s1: [1, r.int(3, 9)], s2: [1, r.int(2, 8)], hole: [r.int(1, 4), r.int(1, 3)] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.kind !== SHAPE_KIND[level]) out.push(`Level ${level} is ${SHAPE_KIND[level]}.`);
    const p = shapePoly(v);
    if (p.some((c) => !Number.isInteger(c))) out.push("Whole-number answer.");
    if (p[0] <= 0) out.push("The answer has a positive number term.");
    if (v.kind === "perimeter" && v.s1[0] === v.s2[0] && v.s1[1] === v.s2[1]) out.push("A rectangle, not a square.");
    if (v.kind === "areaBrackets" && v.s1[0] === v.s2[0] && v.s1[1] === v.s2[1]) out.push("Two different sides.");
    if (v.kind === "areaBrackets" && v.s1[1] + v.s2[1] === 0 && v.s1[0] === 1) out.push("The x term does not cancel.");
    if (v.kind === "frame" && (v.hole[0] >= v.s1[1] + 2 || v.hole[1] >= v.s2[1] + 2)) out.push("The hole fits inside even when x is small.");
    if (v.kind === "frame" && v.s1[1] === v.s2[1]) out.push("A rectangle, not a square.");
    if (p.some((c) => Math.abs(c) > 99)) out.push("Numbers stay small.");
    return out;
  },
  answer: (v) => m(polyText(shapePoly(v))),
  // Second way: the answer worked out at test values equals the shape's measure from its printed sides there.
  check(v) {
    const val = (s: [number, number], x: number) => s[0] * x + s[1];
    const measure = (x: number) => {
      switch (v.kind) {
        case "perimeter": return 2 * val(v.s1, x) + 2 * val(v.s2, x);
        case "areaNumber": return val(v.s1, x) * v.s2[1];
        case "areaBrackets": return val(v.s1, x) * val(v.s2, x);
        case "triangle": return (val(v.s1, x) * val(v.s2, x)) / 2;
        case "frame": return val(v.s1, x) * val(v.s2, x) - v.hole[0] * v.hole[1];
      }
    };
    return agreesAt(polyText(shapePoly(v)), "x", measure) ? m(polyText(shapePoly(v))) : "does not match the shape";
  },
  key: (v) => `${v.kind}|${v.s1}|${v.s2}|${v.hole}`,
  features: (v) => ({ kind: v.kind, minus: v.s2[1] < 0 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    const shape = v.kind === "triangle" ? "triangle" : v.kind === "frame" ? "shape" : "rectangle";
    const measure = v.kind === "perimeter" ? "the perimeter" : v.kind === "frame" ? "the area of the shaded region" : "the area";
    // "for the area of the shaded region", once; a rectangle or triangle is named after the measure.
    const whole = v.kind === "frame" ? measure : `${measure} of the ${shape}`;
    const items: Item[] = [
      text(formOf(template) === "part" ? `Find an expression for ${measure}.` : `The diagram shows a ${shape}. All measurements are in centimetres. Find an expression, in terms of ${m("x")}, for ${whole}. Give your answer in its simplest form.`),
      shapePicture(v),
    ];
    if (help === "full") items.push(text(shapeLine(v)), ...(v.kind === "frame" ? [text(holeLine())] : []));
    if (help === "frame") items.push(text(SHAPE_HINT[v.kind]));
    items.push(working(8), answerLine(m(polyText(shapePoly(v))), v.kind === "perimeter" ? "cm" : "cm²", ""));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.06-change-subject (three steps)
 * ================================================================================================================= */

/**
 * top: S = (aX ± b)/c. bracket: S = a(X ± b) ± c. square: S = aX^2 ± b. a, b, c are numbers, or (level 4, top form)
 * b and c letters.
 */
export type ThreeStepValues = { form: "top" | "bracket" | "square"; S: string; X: string; a: number; b: string; c: string; s1: 1 | -1; s2: 1 | -1 };
const SUBJ = ["y", "P", "T", "A", "V", "W"] as const;
const NEWS = ["x", "n", "t", "r", "h", "u"] as const;
const EXTRA = ["k", "m", "p", "q", "c", "d"] as const;
const sgn = (s: 1 | -1) => (s > 0 ? "+" : "-");
const flip = (s: 1 | -1) => (s > 0 ? "-" : "+");
/** k·S as written: a number first (5y), letters in alphabetical order (my, kP -> Pk is written kP: case ignored). */
const times = (k: string, S: string) => (/^\d+$/.test(k) ? `${k}${S}` : [k, S].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())).join(""));
function threeFormula(v: ThreeStepValues): string {
  const { S, X, a, b, c } = v, aX = `${a === 1 ? "" : a}${X}`;
  if (v.form === "top") return `${S} = {${aX} ${sgn(v.s1)} ${b}/${c}}`;
  if (v.form === "bracket") return `${S} = ${a}(${X} ${sgn(v.s1)} ${b}) ${sgn(v.s2)} ${c}`;
  return `${S} = ${a}${X}^2 ${sgn(v.s1)} ${b}`;
}
/** The answer's right-hand side, plain, in the form the bubbles lead to. */
function threeAnswer(v: ThreeStepValues): string {
  const { S, a, b, c } = v;
  if (v.form === "top") return a === 1 ? `${times(c, S)} ${flip(v.s1)} ${b}` : `{${times(c, S)} ${flip(v.s1)} ${b}/${a}}`;
  if (v.form === "bracket") return `{${S} ${flip(v.s2)} ${c}/${a}} ${flip(v.s1)} ${b}`;
  return `√({${S} ${flip(v.s1)} ${b}/${a}})`;
}
/** The bubble steps: inverse operation and the line it leads to (bubble tool text: fractions with a slash). */
function threeSteps(v: ThreeStepValues): { op: string; line: string }[] {
  const { S, X, a, b, c } = v, aX = `${a === 1 ? "" : a}${X}`, A = String(a);
  if (v.form === "top") {
    const cs = times(c, S);
    return [
      { op: `×${c}`, line: `${cs} = ${aX} ${sgn(v.s1)} ${b}` },
      { op: `${flip(v.s1)}${b}`, line: `${cs} ${flip(v.s1)} ${b} = ${aX}` },
      ...(a === 1 ? [] : [{ op: `÷${A}`, line: `(${cs} ${flip(v.s1)} ${b})/${A} = ${X}` }]),
    ];
  }
  if (v.form === "bracket") return [
    { op: `${flip(v.s2)}${c}`, line: `${S} ${flip(v.s2)} ${c} = ${A}(${X} ${sgn(v.s1)} ${b})` },
    { op: `÷${A}`, line: `(${S} ${flip(v.s2)} ${c})/${A} = ${X} ${sgn(v.s1)} ${b}` },
    { op: `${flip(v.s1)}${b}`, line: `(${S} ${flip(v.s2)} ${c})/${A} ${flip(v.s1)} ${b} = ${X}` },
  ];
  return [
    { op: `${flip(v.s1)}${b}`, line: `${S} ${flip(v.s1)} ${b} = ${A}${X}^2` },
    { op: `÷${A}`, line: `(${S} ${flip(v.s1)} ${b})/${A} = ${X}^2` },
    { op: "√", line: `√((${S} ${flip(v.s1)} ${b})/${A}) = ${X}` },
  ];
}
const bubOf = (plain: string) => plain.replace(/\{([^{}/]+)\/([^{}]+)\}/g, (_x, p: string, q: string) => (p.trim().includes(" ") ? `(${p.trim()})/${q.trim()}` : `${p.trim()}/${q.trim()}`)).replace(/-/g, "−");
type Bub = string | { text: string; hidden: true };
const hide = (t: string): Bub => ({ text: t.replace(/-/g, "−"), hidden: true });
const bubbles = (start: string, steps: { bubble: Bub; line: Bub }[]): Item => diagram("bubble-method", { start, steps, bubbles: "house" });

/** The second method: values into the formula give S; S and the values into the answer give X back. */
function substitutesBack(formula: string, X: string, answer: string, sqrt: boolean): boolean {
  const [S, rhs] = formula.split(" = ");
  const others = [...new Set(rhs.match(/[A-Za-z]/g) ?? [])].filter((l) => l !== X);
  return [[2, 3, 5], [7, 2, 3], [5, 11, 4]].every((set, i) => {
    const x = [3, 8, 13][i];
    const vars: Record<string, number> = { [X]: x };
    others.forEach((l, j) => (vars[l] = set[j % set.length]));
    vars[S] = ev(rhs, vars);
    const back = sqrt ? Math.sqrt(ev(answer.replace(/^√\((.*)\)$/, "$1"), { ...vars, [X]: Number.NaN })) : ev(answer, { ...vars, [X]: Number.NaN });
    return close(back, x);
  });
}
const THREE_FORM: Record<number, ThreeStepValues["form"]> = { 1: "top", 2: "bracket", 3: "square", 4: "top" };

export const changeSubjectThree: QuestionFamily<ThreeStepValues> = {
  id: "a13.06-change-subject",
  version: 1,
  objective: "A13.06",
  title: "Change the subject: more than two steps",
  levels: [
    { level: 1, name: "A fraction to clear", adds: "y = (3x + 2) over 5: multiply by 5, subtract 2, divide by 3, so x = (5y − 2) over 3." },
    { level: 2, name: "A bracket, then add", adds: "y = 4(x − 3) + 2: undo the + 2, then the × 4, then the − 3: x = (y − 2) over 4 + 3." },
    { level: 3, name: "A square", adds: "y = 3x^2 − 5: the last step is a square root: x = √((y + 5) over 3)." },
    { level: 4, name: "Letters as well as numbers", adds: "y = (2x + k) over m: the letters are undone like numbers: x = (my − k) over 2." },
  ],
  draw(r, level) {
    const form = THREE_FORM[level];
    const S = r.pick(SUBJ), X = r.pick(NEWS.filter((n) => n.toLowerCase() !== S.toLowerCase()));
    const s1: 1 | -1 = r.chance(0.6) ? 1 : -1, s2: 1 | -1 = r.chance(0.6) ? 1 : -1;
    if (level === 4) {
      const [k, mm] = r.shuffle(EXTRA.filter((l) => ![S.toLowerCase(), X].includes(l)));
      const lettersB = r.chance(0.5);
      return { form, S, X, a: r.int(2, 9), b: lettersB ? k : String(r.int(1, 12)), c: lettersB && r.chance(0.5) ? String(r.int(2, 9)) : mm, s1, s2 };
    }
    if (form === "top") return { form, S, X, a: r.int(2, 9), b: String(r.int(1, 12)), c: String(r.int(2, 9)), s1, s2 };
    if (form === "bracket") return { form, S, X, a: r.int(2, 9), b: String(r.int(1, 9)), c: String(r.int(1, 12)), s1, s2 };
    return { form, S, X, a: r.int(2, 9), b: String(r.int(1, 12)), c: "", s1, s2 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.form !== THREE_FORM[level]) out.push(`Level ${level} is the ${THREE_FORM[level]} form.`);
    const letters = (v.b + v.c).replace(/\d/g, "").split("").filter(Boolean);
    if (level < 4 && letters.length) out.push("Levels 1 to 3 use numbers only.");
    if (level === 4 && !letters.length) out.push("Level 4 has a letter.");
    const all = [v.S, v.X, ...letters].map((l) => l.toLowerCase());
    if (new Set(all).size !== all.length) out.push("Every letter is different, in either case.");
    if (v.form === "top" && /^\d+$/.test(v.c) && gcd(v.a, Number(v.c)) !== 1) out.push("The fraction does not cancel.");
    if (v.form === "top" && /^\d+$/.test(v.b) && /^\d+$/.test(v.c) && gcd(v.a, Number(v.b)) === v.a) out.push("The top has no common factor.");
    if (v.form === "bracket" && Number(v.c) % v.a === 0) out.push("The added number is not a multiple of the bracket's number (no tidy shortcut).");
    return out;
  },
  answer: (v) => m(threeAnswer(v)),
  check: (v) => (substitutesBack(threeFormula(v), v.X, threeAnswer(v), v.form === "square") ? m(threeAnswer(v)) : "does not substitute back"),
  key: (v) => `${v.form}|${v.S}|${v.X}|${v.a}|${v.b}|${v.c}|${v.s1}|${v.form === "bracket" ? v.s2 : 0}`,
  features: (v) => ({ form: v.form, sign: v.s1 > 0 ? "+" : "−" }),
  starterForm: true,
  card(v, template) {
    const help = helpOf(template);
    const formula = m(threeFormula(v));
    const items: Item[] = [text(formOf(template) === "part" ? `${formula}, make ${m(v.X)}` : `Make ${m(v.X)} the subject of ${formula}`)];
    // A silent starter: the question, a working space for the three steps, the answer line.
    if (starterOf(template)) return card([...items, working(12), answerLine(m(threeAnswer(v)), "", `${m(v.X)} =`)]);
    if (help === "none") items.push(working(20));
    else items.push(bubbles(bubOf(threeFormula(v)), threeSteps(v).map((s) => ({ bubble: help === "full" ? s.op.replace(/-/g, "−") : hide(s.op), line: hide(bubOf(s.line)) }))));
    items.push(answerLine(m(threeAnswer(v)), "", `${m(v.X)} =`));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.16-subject-twice
 * ================================================================================================================= */

/**
 * letters: kX ± b = cX + j (k, j letters).  bracket: S(X + a) = bX + c.  fraction: S = (aX + b)/(X + c).
 * Numbers a, b, c signed where the form allows.
 */
export type TwiceValues = { form: "letters" | "bracket" | "fraction"; X: string; S: string; k: string; j: string; a: number; b: number; c: number };
const TWICE_FORM: Record<number, TwiceValues["form"]> = { 1: "letters", 2: "bracket", 3: "fraction" };
function twiceEquation(v: TwiceValues): string {
  const { X, S, k, j, a, b, c } = v;
  if (v.form === "letters") return `${k}${X}${exprText([{ c: 1, v: "" }, { c: b, v: "" }]).slice(1)} = ${c}${X} + ${j}`;
  if (v.form === "bracket") return `${S}(${X}${exprText([{ c: 1, v: "" }, { c: a, v: "" }]).slice(1)}) = ${exprText([{ c: b, v: X }, { c, v: "" }])}`;
  return `${S} = {${exprText([{ c: a, v: X }, { c: b, v: "" }])}/${X}${exprText([{ c: 1, v: "" }, { c, v: "" }]).slice(1)}}`;
}
/** Terms in the usual order: positive letter terms, positive numbers, then the rest (3y + 1, 5 − 2y, 3y − 1). */
const rank = (t: { c: number; v: string }) => (t.c > 0 ? (t.v ? 0 : 1) : t.v ? 2 : 3);
const tidyTerms = (ts: { c: number; v: string }[]) => exprText([...ts].sort((a, b) => rank(a) - rank(b)));
/**
 * The factorised line X(bottom) = top, the answer's own top and bottom (plain algebra): the answer is {top/bottom}, so
 * the full and frame help's "x(____) = ____" holds the same two expressions as hidden answers.
 */
function twiceParts(v: TwiceValues): { top: string; bottom: string } {
  const { S, k, j, a, b, c } = v;
  if (v.form === "letters") return { top: tidyTerms([{ c: 1, v: j }, { c: -b, v: "" }]), bottom: `${k} - ${c}` };
  // bracket: S·X + aS = bX + c  ->  X(S − b) = c − aS.  fraction: S(X + c) = aX + b  ->  X(S − a) = b − cS.
  const top = v.form === "bracket" ? [{ c, v: "" }, { c: -a, v: S }] : [{ c: b, v: "" }, { c: -c, v: S }];
  const n = v.form === "bracket" ? b : a;
  // A top with no positive term is multiplied by −1 above and below: (10 + 5P) over (7 − P), not (−10 − 5P) over (P − 7).
  if (top.every((t) => t.c <= 0)) return { top: tidyTerms(top.map((t) => ({ c: -t.c, v: t.v }))), bottom: `${n} - ${S}` };
  return { top: tidyTerms(top), bottom: `${S} - ${n}` };
}
function twiceAnswer(v: TwiceValues): string {
  const { top, bottom } = twiceParts(v);
  return `{${top}/${bottom}}`;
}
/** Second method: the answer at test values, put back into the printed equation, makes both sides equal. */
function solvesEquation(v: TwiceValues): boolean {
  const [lhs, rhs] = twiceEquation(v).split(" = ");
  const others = [...new Set(twiceEquation(v).match(/[A-Za-z]/g) ?? [])].filter((l) => l !== v.X);
  return [[2.3, 7.1], [5.9, -3.3], [11.7, 4.4]].every((set) => {
    const vars: Record<string, number> = {};
    others.forEach((l, i) => (vars[l] = set[i % set.length] + i * 0.37));
    const x = ev(twiceAnswer(v), { ...vars, [v.X]: Number.NaN });
    if (!Number.isFinite(x)) return true;
    return close(ev(lhs, { ...vars, [v.X]: x }), ev(rhs, { ...vars, [v.X]: x }));
  });
}

export const subjectTwice: QuestionFamily<TwiceValues> = {
  id: "a13.16-subject-twice",
  version: 2,
  objective: "A13.16",
  title: "Change the subject: the subject appears twice",
  levels: [
    { level: 1, name: "Letters on both sides", adds: "kx + 5 = 3x + m: collect the x terms on one side, factorise out x, divide: x = (m − 5) over (k − 3)." },
    { level: 2, name: "A bracket", adds: "y(x + 2) = 3x − 1: expand first, then collect the x terms and factorise." },
    { level: 3, name: "A fraction", adds: "y = (2x + 1) over (x − 3): multiply by the bottom first, then expand, collect and factorise." },
  ],
  draw(r, level) {
    const form = TWICE_FORM[level];
    const S = r.pick(["y", "P", "T", "A", "w"]), X = r.pick(["x", "n", "t", "r"]);
    const [k, j] = r.shuffle(["a", "b", "k", "m", "p", "q"]);
    if (form === "letters") return { form, X, S, k, j, a: 0, b: nz(r, 1, 12), c: r.int(2, 9) };
    if (form === "bracket") return { form, X, S, k, j, a: r.int(1, 9), b: r.int(2, 9), c: nz(r, 1, 12) };
    return { form, X, S, k, j, a: r.int(2, 9), b: nz(r, 1, 12), c: nz(r, 1, 9) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.form !== TWICE_FORM[level]) out.push(`Level ${level} is the ${TWICE_FORM[level]} form.`);
    const letters = v.form === "letters" ? [v.X, v.k, v.j] : [v.X, v.S];
    if (new Set(letters.map((l) => l.toLowerCase())).size !== letters.length) out.push("Every letter is different.");
    if (v.form === "bracket" && v.c === -v.a * v.b) out.push("The two sides are not a multiple of each other.");
    if (v.form === "fraction" && v.b === v.a * v.c) out.push("The fraction does not cancel to a number.");
    if (v.form === "fraction" && gcd(v.a, Math.abs(v.b)) !== 1) out.push("The top has no common factor.");
    return out;
  },
  answer: (v) => m(twiceAnswer(v)),
  check: (v) => (solvesEquation(v) ? m(twiceAnswer(v)) : "does not solve the equation"),
  key: (v) => `${v.form}|${v.a}|${v.b}|${v.c}|${v.X}|${v.form === "letters" ? `${v.k}${v.j}` : v.S}`,
  features: (v) => ({ form: v.form, sign: (v.form === "letters" ? v.b : v.c) < 0 ? "−" : "+" }),
  starterForm: true,
  card(v, template) {
    const help = helpOf(template);
    const eq = m(twiceEquation(v));
    const items: Item[] = [text(formOf(template) === "part" ? `${eq}, make ${m(v.X)}` : `Make ${m(v.X)} the subject of ${eq}`)];
    if (starterOf(template)) return card([...items, working(12), answerLine(m(twiceAnswer(v)), "", `${m(v.X)} =`)]);
    const first = v.form === "bracket" ? "Expand the bracket. " : v.form === "fraction" ? `Multiply both sides by the bottom. ` : "";
    // An answer frame (v2): 20 mm blanks or wider (sign-off 13 Dec 2026 asked for about 19 mm and 22 mm, to write
    // w − 4 and 2 − 5w) holding the factorised line as hidden answers, so the answers copy prints it.
    const parts = twiceParts(v);
    const frame = { type: "answerLine", prefix: `${m(v.X)}(`, suffix: "", answer: "", inline: false, blanks: [{ before: "", answer: m(parts.bottom) }, { before: ") =", answer: m(parts.top) }] } as unknown as Item;
    if (help === "full") items.push(text(`${first}Get every ${m(v.X)} term on one side and the rest on the other, then factorise.`), frame);
    if (help === "frame") items.push(frame);
    items.push(working(help === "none" ? 20 : 14), answerLine(m(twiceAnswer(v)), "", `${m(v.X)} =`));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_FORMULAE = [expressionWords, shapeExpressions, changeSubjectThree, subjectTwice] as unknown as QuestionFamily<never>[];
