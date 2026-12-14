/**
 * NP3 families for NP3.01 to NP3.05 (Year 7, Checking, approximating and estimating; engine-first NP3, 12 Dec 2026;
 * renumbered to the 13-objective scheme, curriculum workbook V3.2, the same day). Objectives:
 *   NP3.01 Know the value of each digit in integers up to ten million and in decimals
 *   NP3.02 Order a set of integers, positive and negative, placing on a number line using symmetry about 0
 *   NP3.03 Order a set of decimals with the same number of decimal places, place on a number line
 *   NP3.04 Use the signs <, >, =, ≠, ≤ and ≥ to compare numbers, include negatives, decimals (ext. fractions)
 *   NP3.05 Use a compound inequality to compare three or more numbers (e.g. −1 < 0.5 < 4)
 * Levels follow the unit plan's cases (/mnt/project-files/a3-worksheets/NP3/UNIT-PLAN.md), easiest first:
 *
 * np3.01-digit-value      The value of a digit: integers to a million, to ten million, decimals to 3 dp, name the place.
 * np3.01-partition        Write the number: from parts, from place-value words, decimal parts, the missing part.
 * np3.01-wrong-step       Find the mistake: a digit given the wrong place (integers, decimals), missing place-holder zeros.
 * np3.02-order-integers   Order five integers: positives, mixed signs, all negatives, find Sam's mistake.
 * np3.02-number-line      Read arrows on a −10 to 10 line, mark integers with arrows, read with only 0 and one number labelled.
 * np3.02-symmetry         Symmetry about 0: the number opposite, which is further from 0, two numbers from how far apart they are.
 * np3.03-order-decimals   Order five decimals with the same number of places: 1 dp, 2 dp, the same digits moved about.
 * np3.03-number-line      Read tenths and hundredths at an arrow, mark decimals, intervals worth 0.2, 0.5, 0.02 or 0.05.
 * np3.04-compare          <, > or = between two numbers: whole numbers, negatives, decimals (0.5 = 0.50), fractions (extension).
 * np3.04-correct-sign     Find the wrong step: a pupil wrote the wrong sign; write the right one.
 * np3.04-signs            True or false with ≠ (0.5 ≠ 0.05) and ≤, ≥ (7 ≤ 7); which numbers are at least / at most a number.
 * np3.05-chain            A compound inequality, smallest first: three integers, negatives, decimals, four numbers.
 * np3.05-missing          The missing piece: the integer or 1 dp number in the gap, every integer in the gap, the mistake.
 *
 * Every number line is the number line tool's (packages/number-line-core). A number a pupil marks is a hidden point that
 * prints on the answers copy only; an arrow a pupil reads is the tool's arrow marker. Each check reads the line the card
 * really draws (the tool's ticks and positions) or works on the digits, never repeating the answer's arithmetic.
 *
 * Year 7 limits (unit-info "later"): no fractions but the NP3.04 extension level, no arithmetic with negative numbers,
 * no negative decimals (NP3.07), no decimals with different numbers of places except 0.5 = 0.50 (NP3.06).
 *
 * Template options, as the A4 families (./a4-helpers.ts): `help` "full" (default) / "frame" / "none" and `form`
 * "card" (default) / "part" (the instruction is left off so a section's instruction asks it). A question whose words
 * are the question (find the mistake, a word problem) prints the same in both forms. Values, key and answer never
 * change with `help` or `form`.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { create, labelKey, position, ticks, valueOf } from "../../../number-line-core/src/index";
import { checkA4Template, formOf, helpOf, starterOf, type Help } from "./a4-helpers";
import { answerLine, card, diagram, num, text as gmText } from "./gm8-helpers";

type Item = Card["items"][number];

/**
 * Words on a card. The last words are held together until they make more than 7 characters, so a wrapped line never
 * ends with a short word or number alone on the next line (booklet check P10).
 */
function text(t: string): Item {
  const words = t.split(" ");
  let n = 1;
  while (n < words.length && words.slice(-n).join(" ").length <= 7) n++;
  return gmText(n > 1 ? [...words.slice(0, -n), words.slice(-n).join("\u00a0")].join(" ") : t);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Shared pieces                                                                                                */

const MINUS = "−";
const NB = " ";
/** N47: listed answers, a comma and a wide gap. */
const LIST = ",   ";
/** The numbers a question lists, spaced as on an exam paper. */
const SPACED = `${NB}${NB}${NB}${NB}`;
/** A whole number with a true minus and thousands spaced (40 312). */
const int = (n: number) => (n < 0 ? MINUS : "") + num(Math.abs(n));
/** A decimal from whole units of 10^−dp, exact: dec(347, 2) = "3.47", dec(−5, 1) = "−0.5". */
function dec(u: number, dp: number, minus = MINUS, group = true): string {
  const a = Math.abs(u), p = 10 ** dp, whole = Math.floor(a / p), frac = a % p;
  const w = group ? num(whole) : String(whole);
  return (u < 0 ? minus : "") + (dp ? `${w}.${String(frac).padStart(dp, "0")}` : w);
}
/** The same, with trailing zeros dropped (4.30 -> 4.3, 5.0 -> 5): how a reading off a scale is written. */
function plain(u: number, dp: number): string {
  let d = dp, v = u;
  while (d > 0 && v % 10 === 0) { v /= 10; d--; }
  return dec(v, d);
}
/** A number for the number line tool: ASCII minus, no spaces. */
const spec = (u: number, dp: number) => dec(u, dp, "-", false);
const distinct = (xs: readonly number[]) => new Set(xs).size === xs.length;
const sortedUp = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);
const inOrder = (xs: readonly number[]) => xs.every((x, i) => i === 0 || xs[i - 1] < x) || xs.every((x, i) => i === 0 || xs[i - 1] > x);
const steps = (labels: string[]): Item => ({ type: "steps", steps: labels.map((t, i) => ({ label: String(i + 1), text: t })) }) as unknown as Item;
/** A short line holding a hidden answer, with words before it. */
const line = (answer: string, prefix = "", suffix = ""): Item => answerLine(answer, suffix, prefix);
/** n different whole numbers from lo to hi, in a random order. */
const pickInts = (r: Random, n: number, lo: number, hi: number) => r.shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, n);

/** A number line drawn by the number line tool. Values are whole units of 10^−dp. */
type LineSpec = {
  min: number; max: number; step: number; dp: number; labelEvery: number; widthCm?: number;
  /** Arrows a pupil reads (letter labels) or that show a number (number labels). */
  markers?: { u: number; label?: string }[];
  /** Points a pupil marks: hidden on the pupil copy, dots on the answers copy. */
  points?: number[];
  /** Only these ticks keep their number; every other label is hidden. */
  show?: number[];
};
function numberLine(o: LineSpec): Item {
  const labels: Record<string, "hidden"> = {};
  if (o.show) for (let u = o.min; u <= o.max; u += o.step) if (!o.show.includes(u)) labels[labelKey(spec(u, o.dp))] = "hidden";
  return diagram("number-line", {
    axis: { minimum: spec(o.min, o.dp), maximum: spec(o.max, o.dp), step: spec(o.step, o.dp), labelEvery: o.labelEvery, variable: "" },
    widthCm: o.widthCm ?? 8.5,
    ...(o.markers ? { markers: o.markers.map((m, i) => ({ id: `m${i}`, value: spec(m.u, o.dp), ...(m.label ? { label: m.label } : {}) })) } : {}),
    ...(o.points ? { solution: { kind: "points", id: "marked", points: o.points.map((u, i) => ({ id: `p${i}`, value: spec(u, o.dp) })) } } : {}),
    teaching: { solutionVisible: !o.points, labels },
  });
}
type LineDiagram = { diagram: { tool: string; spec: unknown } };
/** The tool's own document for the first number line on a card. */
function lineOf(c: Card) {
  const item = c.items.find((i) => i.type === "diagram" && (i as unknown as LineDiagram).diagram.tool === "number-line") as unknown as LineDiagram | undefined;
  if (!item) throw new Error("The card has no number line.");
  return create(item.diagram.spec).document;
}
/**
 * The check's way of reading a line: the tick drawn where each arrow (or marked point) sits, found by position on the
 * printed line, as a pupil reads it, then written in units of 10^−dp.
 */
function readLine(c: Card, what: "markers" | "points", dp: number): number[] {
  const d = lineOf(c);
  const at = what === "markers" ? (d.markers ?? []).map((m) => m.value) : d.solution?.kind === "points" ? d.solution.points.map((p) => p.value) : [];
  return at.map((v) => {
    const x = position(d, v);
    const tick = ticks(d).find((t) => Math.abs(position(d, t) - x) < 0.01);
    if (tick === undefined) return NaN;
    return Math.round(valueOf(tick) * 10 ** dp);
  });
}
/** Help items by the template's help: full, frame or nothing. */
const byHelp = (help: Help, full: Item[], frame: Item[]): Item[] => (help === "full" ? full : help === "frame" ? frame : []);
/** The instruction, or nothing in part form. */
const ask = (template: Card | undefined, words: string): Item[] => (formOf(template) === "part" ? [] : [text(words)]);

const NAMES = ["Sam", "Amy", "Kai", "Zara", "Ben", "Mia"] as const;

/* ------------------------------------------------------------------------------------------------------------ */
/* NP3.01 shared pieces: a number as whole units of 10^−dp, its places counted from the ones (0), tenths −1 ...    */

const PLACE: Record<number, string> = {
  6: "millions", 5: "hundred thousands", 4: "ten thousands", 3: "thousands", 2: "hundreds", 1: "tens", 0: "ones",
  [-1]: "tenths", [-2]: "hundredths", [-3]: "thousandths",
};
/** "7 hundredths", "1 tenth", "1 hundred thousand". */
const placeWords = (d: number, p: number) => `${d} ${d === 1 ? PLACE[p].replace(/s$/, "") : PLACE[p]}`;
/** The digit in place p (10^p) of u units of 10^−dp. */
const digitAt = (u: number, dp: number, p: number) => Math.floor(u / 10 ** (p + dp)) % 10;
/** What a digit is worth, written as a number: 70 000, 0.07. */
const worth = (d: number, p: number, dp: number) => (p >= 0 ? int(d * 10 ** p) : plain(d * 10 ** (p + dp), dp));
/** The places that hold a digit: from the first digit down to the last decimal place. */
function placesOf(u: number, dp: number): number[] {
  const top = String(Math.floor(u / 10 ** dp)).length - 1;
  return Array.from({ length: top + dp + 1 }, (_, i) => top - i);
}
/** The check's way of reading a number: its written figures, each with the place it stands in from the decimal point. */
function figures(u: number, dp: number): { ch: string; p: number }[] {
  const s = dec(u, dp, "-", false);
  const point = s.includes(".") ? s.indexOf(".") : s.length;
  return [...s].map((ch, i) => ({ ch, p: i < point ? point - 1 - i : point - i })).filter((f) => f.ch !== ".");
}
/** A whole number of n digits, each zero with the given chance (never the first). */
function digitsNumber(r: Random, n: number, zero: number): number {
  let u = r.int(1, 9);
  for (let i = 1; i < n; i++) u = u * 10 + (r.chance(zero) ? 0 : r.int(1, 9));
  return u;
}
/**
 * The decimal digits of a number with dp places, as whole units of 10^−dp: the last digit is never 0 and every other
 * digit (the tenths too) is 0 with the given chance, so 3.045 and 3.405 are both drawn.
 */
function decimalDigits(r: Random, dp: number, zero: number): number {
  let u = 0;
  for (let i = 1; i < dp; i++) u = u * 10 + (r.chance(zero) ? 0 : r.int(1, 9));
  return u * 10 + r.int(1, 9);
}
/** True when a decimal place (tenths and below) holds a 0: the place holder of a decimal part question. */
const decimalZero = (u: number, dp: number) => placesOf(u, dp).some((p) => p < 0 && digitAt(u, dp, p) === 0);
/** Places in the number whose digit is not 0 and appears only once (so "the 7" names one digit). */
function uniquePlaces(u: number, dp: number, from: number, to: number): number[] {
  const ds = placesOf(u, dp).map((p) => digitAt(u, dp, p));
  return placesOf(u, dp).filter((p) => p >= from && p <= to && digitAt(u, dp, p) !== 0 && ds.filter((d) => d === digitAt(u, dp, p)).length === 1);
}
type Cell = { text: string; state: "supplied" | "hidden" };
const table = (columns: string[], rows: Cell[][]): Item => ({ type: "table", columns, rows }) as unknown as Item;
/**
 * The place-value table as a card table. Up to 6 places: one column a place, headed by its value (1 000 000 is too
 * many columns, single-letter headings print as maths letters). A 7-figure whole number: three columns, Millions,
 * Thousands and Ones, each holding its group of up to three figures. hide: the figures are the pupil's to write.
 */
function placeTable(u: number, dp: number, hide: boolean): Item {
  const ps = placesOf(u, dp);
  if (ps.length <= 6) {
    return table(ps.map((p) => (p >= 0 ? num(10 ** p) : plain(1, -p))), [ps.map((p) => ({ text: String(digitAt(u, dp, p)), state: hide ? "hidden" : "supplied" }))]);
  }
  const groups = [Math.floor(u / 1e6), Math.floor(u / 1e3) % 1000, u % 1000];
  return table(["Millions", "Thousands", "Ones"], [groups.map((g, i) => ({ text: i === 0 ? String(g) : String(g).padStart(3, "0"), state: hide ? "hidden" : "supplied" }))]);
}
const groupsNote = (u: number, dp: number) => (placesOf(u, dp).length > 6 ? [text("Each group of three is hundreds, tens and ones.")] : []);

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.01-digit-value                                                                                            */

/** place: the power of 10 the asked digit stands in (−3 to 6). */
export type DigitValueV = { level: number; u: number; dp: number; place: number };

export const digitValue: QuestionFamily<DigitValueV> = {
  id: "np3.01-digit-value",
  version: 1,
  objective: "NP3.01",
  title: "The value of a digit",
  levels: [
    { level: 1, name: "Integers to a million", adds: "The value of one digit in a 4, 5 or 6 digit whole number, as a number (70 000)." },
    { level: 2, name: "Integers to ten million", adds: "The value of one digit in a 7 digit whole number, often with zeros in it." },
    { level: 3, name: "Decimals", adds: "The value of one decimal digit in a number with 2 or 3 decimal places, as a decimal (0.07)." },
    { level: 4, name: "Name the place", adds: "Write the name of the place a digit is in: whole numbers to ten million and decimals to 3 places." },
  ],
  draw(r, level) {
    const kind = level === 4 ? r.pick([1, 2, 3]) : level;
    let u: number, dp: number;
    if (kind === 1) { u = digitsNumber(r, r.int(4, 6), 0.15); dp = 0; }
    else if (kind === 2) { u = digitsNumber(r, 7, 0.25); dp = 0; }
    else { dp = r.pick([2, 3]); u = r.int(0, 30) * 10 ** dp + r.int(1, 10 ** dp - 1); }
    const [from, to] = kind === 3 ? (level === 4 ? [-3, 1] : [-3, -1]) : kind === 2 ? [1, 6] : [1, 5];
    const ps = uniquePlaces(u, dp, from, to);
    return { level, u, dp, place: ps.length ? r.pick(ps) : 99 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const len = String(Math.floor(v.u / 10 ** v.dp)).length;
    if (!placesOf(v.u, v.dp).includes(v.place) || !uniquePlaces(v.u, v.dp, -3, 6).includes(v.place)) out.push("The asked digit is in the number, not 0, and appears only once.");
    if (v.place === 0 && v.dp === 0) out.push("Never the ones digit of a whole number (its value is the digit).");
    if (placesOf(v.u, v.dp).filter((p) => digitAt(v.u, v.dp, p) !== 0).length < 3) out.push("At least three non-zero digits (8000 is too easy).");
    if (level === 1 && (v.dp !== 0 || len < 4 || len > 6)) out.push("Level 1 numbers are whole, 4 to 6 digits.");
    if (level === 2 && (v.dp !== 0 || len !== 7)) out.push("Level 2 numbers are whole, 7 digits.");
    if (level === 3 && (v.dp < 2 || v.place >= 0)) out.push("Level 3 asks a decimal digit of a number with 2 or 3 places.");
    if (v.dp > 0 && (v.u % 10 === 0 || v.u >= 31 * 10 ** v.dp)) out.push("Decimals end in a non-zero digit and are below 31.");
    if (level === 4 && v.dp === 0 && len < 4) out.push("Whole numbers have 4 to 7 digits.");
    return out;
  },
  answer: (v) => (v.level === 4 ? PLACE[v.place] : worth(digitAt(v.u, v.dp, v.place), v.place, v.dp)),
  // A second way, on the written figures: keep the asked digit, write 0 in every other place, then tidy the zeros away
  // (level 4: count the figures from the decimal point).
  check(v) {
    const fs = figures(v.u, v.dp);
    const d = String(digitAt(v.u, v.dp, v.place));
    const at = fs.find((f) => f.ch === d)!;
    if (v.level === 4) return ["thousandths", "hundredths", "tenths", "ones", "tens", "hundreds", "thousands", "ten thousands", "hundred thousands", "millions"][at.p + 3];
    if (at.p >= 0) return int(Number(fs.filter((f) => f.p >= 0).map((f) => (f === at ? f.ch : "0")).join("")));
    return `0.${"0".repeat(-at.p - 1)}${d}`;
  },
  key: (v) => `${v.level}|${v.u}|${v.dp}|${v.place}`,
  features: (v): Features => ({ place: PLACE[v.place], zeros: placesOf(v.u, v.dp).some((p) => digitAt(v.u, v.dp, p) === 0) ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    const d = digitAt(v.u, v.dp, v.place), n = dec(v.u, v.dp);
    const items: Item[] = [];
    if (v.level === 4) {
      items.push(text(`Write down the name of the place the ${d} is in, in the number ${n}.`));
      items.push(...byHelp(help, [text("Left of the decimal point: ones, tens, hundreds, thousands, ten thousands, hundred thousands, millions. Right of it: tenths, hundredths, thousandths.")], [text("Count the places from the ones digit.")]));
    } else {
      items.push(...ask(template, `Write down the value of the ${d} in ${n}${v.level === 3 ? ", as a decimal" : ""}.`));
      if (formOf(template) === "part") items.push(text(n));
      // The table's digits are the pupil's to write in (answers copy only): placing them is the skill.
      items.push(...byHelp(help, [text("Write the number in the place-value table."), placeTable(v.u, v.dp, true), ...groupsNote(v.u, v.dp)], [text(v.level === 3 ? "Count the places after the decimal point." : "Count the places from the ones digit.")]));
    }
    items.push(line(this.answer(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.01-partition                                                                                              */

/** For level 4, missing is the place whose part is left out. words: the parts in place-value words, not numbers. */
export type PartitionV = { level: number; u: number; dp: number; words: boolean; missing: number };

/** The non-zero parts, largest place first: 3 000 000, 400 000, 2 000, 50, 6. */
const partsOf = (u: number, dp: number) => placesOf(u, dp).filter((p) => digitAt(u, dp, p) !== 0).map((p) => ({ p, d: digitAt(u, dp, p) }));
function partsText(v: PartitionV, gap?: number): string {
  const ps = partsOf(v.u, v.dp);
  if (v.words) {
    const ws = ps.map(({ p, d }) => placeWords(d, p));
    return ws.length > 1 ? `${ws.slice(0, -1).join(", ")} and ${ws[ws.length - 1]}` : ws[0];
  }
  return ps.map(({ p, d }) => (p === gap ? "......" : worth(d, p, v.dp))).join(" + ");
}

export const partition: QuestionFamily<PartitionV> = {
  id: "np3.01-partition",
  version: 1,
  objective: "NP3.01",
  title: "Write a number from its place values",
  levels: [
    { level: 1, name: "Parts of an integer", adds: "Write 3 000 000 + 400 000 + 2 000 + 50 + 6 as one number: a place with no part needs a 0." },
    { level: 2, name: "Place-value words", adds: "Write in figures the number with 4 millions, 6 ten thousands and 8 ones." },
    { level: 3, name: "Parts of a decimal", adds: "Write 4 + 0.3 + 0.007, 4 + 0.03 + 0.007 or 5 + 0.07 (4 ones, 3 tenths and 7 thousandths) as one number: the empty place may be the tenths or the hundredths." },
    { level: 4, name: "The missing part", adds: "3 402 056 = 3 000 000 + ...... + 2 000 + 50 + 6: whole numbers and decimals." },
  ],
  draw(r, level) {
    const kind = level === 4 ? r.pick([1, 3]) : level;
    let u: number, dp: number;
    if (kind === 3) { dp = r.chance(0.3) ? 2 : 3; u = r.int(1, 9) * 10 ** dp + decimalDigits(r, dp, 0.4); }
    else { dp = 0; u = digitsNumber(r, kind === 2 ? 7 : r.int(5, 7), 0.35); }
    const words = level === 2 || (level === 3 && r.chance(0.5));
    const ps = partsOf(u, dp).map((x) => x.p);
    return { level, u, dp, words, missing: level === 4 ? r.pick(ps.slice(1)) : 99 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const ps = placesOf(v.u, v.dp), parts = partsOf(v.u, v.dp);
    const zeros = ps.filter((p) => digitAt(v.u, v.dp, p) === 0).length;
    if (zeros < 1) out.push("At least one place is 0, so a place holder is needed.");
    if (v.dp > 0 && !decimalZero(v.u, v.dp)) out.push("A decimal's place holder is a decimal place (tenths or hundredths).");
    if (parts.length < (v.dp > 0 ? 2 : 3)) out.push("At least three parts (two for a decimal, such as 5 + 0.07).");
    if (v.dp > 0 && (v.u % 10 === 0 || v.u < 10 ** v.dp || v.u >= 10 * 10 ** v.dp)) out.push("Decimals are 1 to 9 point something, ending in a non-zero digit.");
    if (level === 1 && (v.dp !== 0 || ps.length < 5 || ps.length > 7)) out.push("Level 1: whole numbers with 5 to 7 digits.");
    if (level === 2 && (v.dp !== 0 || ps.length !== 7 || !v.words)) out.push("Level 2: 7 digit whole numbers in place-value words.");
    if (level === 3 && v.dp < 2) out.push("Level 3: decimals with 2 or 3 places.");
    if (level === 4) {
      if (v.words) out.push("Level 4 parts are numbers.");
      if (!parts.some((x) => x.p === v.missing) || parts[0].p === v.missing) out.push("The missing part is one of the parts, never the first.");
    } else if (v.missing !== 99) out.push("Only level 4 leaves a part out.");
    return out;
  },
  answer: (v) => (v.level === 4 ? worth(digitAt(v.u, v.dp, v.missing), v.missing, v.dp) : dec(v.u, v.dp)),
  // A second way: add the parts column by column, as in a place-value table (level 4: take the given parts away).
  check(v) {
    const cols = new Map<number, number>();
    for (const { p, d } of partsOf(v.u, v.dp)) if (!(v.level === 4 && p === v.missing)) cols.set(p, d);
    if (v.level === 4) {
      const f = figures(v.u, v.dp).find((x) => !cols.has(x.p) && x.ch !== "0")!;
      return f.p >= 0 ? int(Number(f.ch) * 10 ** f.p) : `0.${"0".repeat(-f.p - 1)}${f.ch}`;
    }
    const top = Math.max(...cols.keys());
    let s = "";
    for (let p = top; p >= -v.dp; p--) { if (p === -1) s += "."; s += String(cols.get(p) ?? 0); }
    return v.dp ? dec(Math.round(Number(s) * 10 ** v.dp), v.dp) : int(Number(s));
  },
  key: (v) => `${v.level}|${v.u}|${v.dp}|${v.words ? "w" : "n"}|${v.missing}`,
  features: (v): Features => ({ form: v.words ? "words" : "parts", size: placesOf(v.u, v.dp).length }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    if (v.level === 4) {
      items.push(...ask(template, "Write down the missing number."), text(`${dec(v.u, v.dp)} = ${partsText(v, v.missing)}`));
      items.push(...byHelp(help, [text("Each part is the value of one digit.")], [text("Which digit has no part?")]));
      items.push(line(this.answer(v)));
      return card(items);
    }
    items.push(...ask(template, v.words ? "Write in figures the number that has" : "Write as one number."));
    items.push(text(v.words ? `${partsText(v)}.` : partsText(v)));
    items.push(...byHelp(help, [placeTable(v.u, v.dp, true), text("Write a 0 in any place with no part.")], [text("Write a 0 in any place with no part.")]));
    items.push(line(this.answer(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.01-wrong-step                                                                                             */

/** said: the place the pupil wrongly gave the digit (level 1 and 2). */
export type DigitMistakeV = { level: number; u: number; dp: number; place: number; said: number; name: string };

export const digitMistake: QuestionFamily<DigitMistakeV> = {
  id: "np3.01-wrong-step",
  version: 1,
  objective: "NP3.01",
  title: "Find the mistake: the value of a digit",
  levels: [
    { level: 1, name: "Integers", adds: "A pupil gave a digit of a 5 to 7 digit number the value of the place next to it, or missed a zero." },
    { level: 2, name: "Decimals", adds: "A pupil said the 7 in 0.075 is 7 tenths (skipping the 0), or mixed tenths with tens: write the value in words." },
    { level: 3, name: "Missing zeros", adds: "A pupil wrote 4 000 000 + 30 000 + 200 + 5 as 4325, or 3 + 0.04 + 0.005 as 3.45 (7 + 0.08 as 7.8): write the number correctly. About half are decimals." },
  ],
  draw(r, level) {
    const name = r.pick(NAMES);
    if (level === 3) {
      const isDec = r.chance(0.55);
      const dp = isDec ? (r.chance(0.3) ? 2 : 3) : 0;
      const u = isDec ? r.int(1, 9) * 10 ** dp + decimalDigits(r, dp, 0.4) : digitsNumber(r, r.int(5, 7), 0.4);
      return { level, u, dp, place: 99, said: 99, name };
    }
    if (level === 1) {
      const u = digitsNumber(r, r.int(5, 7), 0.3);
      const ps = uniquePlaces(u, 0, 2, 6);
      const place = ps.length ? r.pick(ps) : 99;
      // The usual slips: one place too far either way.
      return { level, u, dp: 0, place, said: place + r.pick([1, -1]), name };
    }
    const dp = r.pick([2, 3]);
    const u = r.int(0, 9) * 10 ** dp + decimalDigits(r, dp, 0.4);
    const ps = uniquePlaces(u, dp, -3, -1);
    const place = ps.length ? r.pick(ps) : 99;
    // Skipping zeros: the first non-zero decimal digit called tenths. Or tenths read as tens (hundredths as hundreds).
    const firstNonZero = placesOf(u, dp).find((p) => p < 0 && digitAt(u, dp, p) !== 0);
    const skip = place < -1 && firstNonZero === place ? -1 : place === -1 ? -2 : place + 1;
    return { level, u, dp, place, said: r.chance(0.6) ? skip : -place, name };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const ps = placesOf(v.u, v.dp);
    if (v.dp > 0 && (v.u % 10 === 0 || v.u >= 10 * 10 ** v.dp)) out.push("Decimals are below 10 and end in a non-zero digit.");
    if (level === 3) {
      if (!ps.some((p) => digitAt(v.u, v.dp, p) === 0)) out.push("At least one place is 0 (the missing zero is the mistake).");
      if (v.dp > 0 && !decimalZero(v.u, v.dp)) out.push("A decimal's missing zero is in a decimal place.");
      if (partsOf(v.u, v.dp).length < (v.dp > 0 ? 2 : 3)) out.push("At least three parts (two for a decimal, such as 7 + 0.08).");
      if (v.dp === 0 && (ps.length < 5 || ps.length > 7)) out.push("Whole numbers have 5 to 7 digits.");
      if (v.dp > 0 && v.u < 10 ** v.dp) out.push("A decimal part question starts with a whole number.");
      return out;
    }
    if (!uniquePlaces(v.u, v.dp, -3, 6).includes(v.place)) out.push("The digit is not 0 and appears only once.");
    if (placesOf(v.u, v.dp).filter((p) => digitAt(v.u, v.dp, p) !== 0).length < 3) out.push("At least three non-zero digits.");
    if (v.said === v.place || !(v.said in PLACE)) out.push("The pupil's place is a real place, and wrong.");
    if (level === 1 && (v.dp !== 0 || ps.length < 5 || v.place < 2)) out.push("Level 1: a 5 to 7 digit whole number, a digit in the hundreds or above.");
    if (level === 2 && (v.dp < 2 || v.place >= 0)) out.push("Level 2: a decimal digit of a number with 2 or 3 places.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return dec(v.u, v.dp);
    const d = digitAt(v.u, v.dp, v.place);
    return v.level === 1 ? worth(d, v.place, 0) : placeWords(d, v.place);
  },
  // A second way: from the written figures (the digit's position from the decimal point; level 3: each part's figures
  // laid in its column and the empty columns filled with 0).
  check(v) {
    if (v.level === 3) {
      const at = new Map(partsOf(v.u, v.dp).map(({ p, d }) => [p, String(d)] as const));
      const top = Math.max(...at.keys());
      const whole = Array.from({ length: top + 1 }, (_, i) => at.get(top - i) ?? "0").join("");
      const frac = Array.from({ length: v.dp }, (_, i) => at.get(-1 - i) ?? "0").join("");
      return v.dp ? `${num(Number(whole))}.${frac}` : int(Number(whole));
    }
    const d = String(digitAt(v.u, v.dp, v.place));
    const f = figures(v.u, v.dp).find((x) => x.ch === d)!;
    if (v.level === 1) return int(Number(d + "0".repeat(f.p)));
    const name = ["thousandths", "hundredths", "tenths"][f.p + 3];
    return `${d} ${d === "1" ? name.slice(0, -1) : name}`;
  },
  key: (v) => `${v.level}|${v.u}|${v.dp}|${v.place}|${v.said}`,
  features: (v): Features => (v.level === 3 ? { kind: v.dp ? "decimal" : "integer" } : { slip: v.said === -v.place ? "tens for tenths" : v.said > v.place ? "one place up" : "one place down" }),
  card(v, template) {
    const help = helpOf(template);
    if (v.level === 3) {
      const parts = partsOf(v.u, v.dp);
      const wrong = parts.map(({ d }) => d).join("");
      const shown = v.dp ? `${wrong[0]}.${wrong.slice(1)}` : num(Number(wrong));
      return card([
        text(`${v.name} writes ${parts.map(({ p, d }) => worth(d, p, v.dp)).join(" + ")} as one number.`),
        text(`${v.name} writes ${shown}. This is wrong. Write the number correctly.`),
        ...byHelp(help, [placeTable(v.u, v.dp, true), text("Write a 0 in any place with no part.")], [text("Check every place has a digit.")]),
        line(this.answer(v)),
      ]);
    }
    const d = digitAt(v.u, v.dp, v.place);
    const n = dec(v.u, v.dp);
    const claim = v.level === 1 ? worth(d, v.said, 0) : placeWords(d, v.said);
    return card([
      text(`${v.name} says the value of the ${d} in ${n} is ${claim}.`),
      text(`${v.name} is wrong. Write down the correct value of the ${d}${v.level === 2 ? `, in words as ${v.name} did` : ""}.`),
      ...byHelp(help, [text("Write the number in the place-value table."), placeTable(v.u, v.dp, true), ...groupsNote(v.u, v.dp)], [text(v.level === 2 ? "Count the places after the decimal point." : "Count the places from the ones digit.")]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.02-order-integers                                                                                         */

export type OrderIntV = { level: number; nums: number[]; way: "up" | "down"; name: string; shown?: number[] };

/** Sam's mistake: the negative numbers ordered by their digits (−1, −3, −8), the unit's main misconception. */
function digitOrder(nums: readonly number[]): number[] {
  const neg = nums.filter((n) => n < 0).sort((a, b) => b - a);
  return [...neg, ...nums.filter((n) => n >= 0).sort((a, b) => a - b)];
}
/** The line for an order question: covers every number, labelled where the numbers fit. */
function orderLine(level: number, help: Help): Item {
  if (level === 1) return numberLine({ min: 0, max: 20, step: 1, dp: 0, labelEvery: help === "full" ? 2 : 10 });
  if (level === 3) return numberLine({ min: -20, max: 0, step: 1, dp: 0, labelEvery: 5, ...(help === "frame" ? { show: [0] } : {}) });
  return numberLine({ min: -10, max: 10, step: 1, dp: 0, labelEvery: 5, ...(help === "frame" ? { show: [0] } : {}) });
}

export const orderIntegers: QuestionFamily<OrderIntV> = {
  id: "np3.02-order-integers",
  version: 1,
  objective: "NP3.02",
  title: "Order integers, positive and negative",
  levels: [
    { level: 1, name: "Positive numbers", adds: "Five whole numbers from 0 to 20, smallest or largest first." },
    { level: 2, name: "Mixed signs", adds: "Five numbers from −10 to 10, at least two negative: further left is smaller." },
    { level: 3, name: "All negative", adds: "Five numbers from −20 to −1: the bigger digit is the smaller number." },
    { level: 4, name: "Find the mistake", adds: "Sam ordered the negatives by their digits; write the correct order." },
  ],
  draw(r, level) {
    const name = r.pick(NAMES);
    if (level === 1) return { level, nums: pickInts(r, 5, 0, 20), way: r.pick(["up", "down"] as const), name };
    if (level === 3) return { level, nums: pickInts(r, 5, -20, -1), way: r.pick(["up", "down"] as const), name };
    const nums = pickInts(r, 5, -10, 10);
    if (level === 2) return { level, nums, way: r.pick(["up", "down"] as const), name };
    return { level, nums, way: "up", name, shown: digitOrder(nums) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.nums.length !== 5 || !distinct(v.nums)) out.push("Five different numbers.");
    const [lo, hi] = level === 1 ? [0, 20] : level === 3 ? [-20, -1] : [-10, 10];
    if (v.nums.some((n) => n < lo || n > hi)) out.push(`Level ${level} numbers are ${lo} to ${hi}.`);
    if (level !== 4 && inOrder(v.nums)) out.push("The numbers are not already in order.");
    if (level === 2 || level === 4) {
      if (v.nums.filter((n) => n < 0).length < 2) out.push("At least two negative numbers, so their order is tested.");
      if (!v.nums.some((n) => n > 0)) out.push("At least one positive number.");
    }
    if (level === 4 && (!v.shown || v.shown.join() === sortedUp(v.nums).join())) out.push("Sam's order is wrong.");
    return out;
  },
  answer: (v) => (v.way === "up" ? sortedUp(v.nums) : sortedUp(v.nums).reverse()).map(int).join(LIST),
  // A second way: walk along the number line from left to right and pick each number up as it is passed.
  check(v) {
    const passed: number[] = [];
    for (let k = -20; k <= 20; k++) if (v.nums.includes(k)) passed.push(k);
    return (v.way === "up" ? passed : passed.reverse()).map(int).join(LIST);
  },
  key: (v) => `${v.level}|${sortedUp(v.nums).join(",")}|${v.way}`,
  features: (v): Features => ({ way: v.way, zero: v.nums.includes(0) ? "yes" : "no", negatives: v.nums.filter((n) => n < 0).length }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    if (v.level === 4) {
      items.push(text(`${v.name} writes these numbers in order of size, smallest first.`), text(v.shown!.map(int).join(SPACED)), text(`${v.name} has made a mistake. Write the numbers in the correct order.`));
    } else {
      items.push(...ask(template, `Write these numbers in order of size. Start with the ${v.way === "up" ? "smallest" : "largest"} number.`), text(v.nums.map(int).join(SPACED)));
    }
    if (help !== "none") items.push(orderLine(v.level, help));
    items.push(line(this.answer(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.02-number-line                                                                                            */

/** lo: the line's left end (it runs 20 to the right); k: level 3's labelled number. */
export type IntLineV = { level: number; a: number; b: number; k: number; lo: number };

function intLineCard(v: IntLineV, help: Help, template?: Card): Card {
  const items: Item[] = [];
  if (v.level === 2) {
    // The tool marks a pupil's number with a dot (it has no arrow that prints on the answers copy only), so the
    // question asks for a dot and the answers copy shows what was asked.
    items.push(text(`Mark ${int(v.a)} and ${int(v.b)} on the number line with a dot.`));
    items.push(...byHelp(help, [text("Each small interval is worth 1. Count on or back from the nearest number.")], [text("Count from the nearest number.")]));
    items.push(numberLine({ min: v.lo, max: v.lo + 20, step: 1, dp: 0, labelEvery: 5, points: [v.a, v.b] }));
    return card(items);
  }
  items.push(...ask(template, "Write down the numbers the arrows A and B point to."));
  if (v.level === 1) items.push(...byHelp(help, [text("Each small interval is worth 1. Count on or back from the nearest number.")], [text("Count from the nearest number.")]));
  else items.push(...byHelp(help, [text(`Count the intervals from 0 to ${int(v.k)}: each is worth 1. The intervals on the other side of 0 are worth 1 too.`)], [text("Use the same intervals on both sides of 0.")]));
  items.push(numberLine({ min: v.lo, max: v.lo + 20, step: 1, dp: 0, labelEvery: v.level === 1 ? 5 : 1, markers: [{ u: v.a, label: "A" }, { u: v.b, label: "B" }], ...(v.level === 3 ? { show: [0, v.k] } : {}) }));
  items.push(line(int(v.a), "A ="), line(int(v.b), "B ="));
  return card(items);
}

export const integerLine: QuestionFamily<IntLineV> = {
  id: "np3.02-number-line",
  version: 1,
  objective: "NP3.02",
  title: "Read and mark integers on a number line",
  levels: [
    { level: 1, name: "Read the arrows", adds: "Two arrows on a line labelled every 5 (−20 to 0, −15 to 5, −10 to 10 or −5 to 15), at least one negative." },
    { level: 2, name: "Mark the numbers", adds: "Pupils mark two integers with dots on a line labelled every 5 (−20 to 0 up to −5 to 15), at least one negative." },
    { level: 3, name: "Use symmetry about 0", adds: "Only 0 and one number are labelled: read the arrows on the other side of 0." },
  ],
  draw(r, level) {
    if (level < 3) {
      // Two numbers from −19 to 14, then a line that holds both: −20 to 0, −15 to 5, −10 to 10 or −5 to 15.
      const notFive = Array.from({ length: 34 }, (_, i) => i - 19).filter((n) => n % 5 !== 0);
      const [a, b] = r.shuffle(notFive).slice(0, 2);
      const fits = [-20, -15, -10, -5].filter((l) => Math.min(a, b) > l && Math.max(a, b) < l + 20);
      const lo = fits.length ? r.pick(fits) : -10;
      // Level 2 lists the numbers smallest first: "mark 8 and −3" is the same question as "mark −3 and 8".
      return level === 2 ? { level, a: Math.min(a, b), b: Math.max(a, b), k: 0, lo } : { level, a, b, k: 0, lo };
    }
    const side = r.pick([1, -1]);
    const k = side * r.int(2, 9);
    const [m1, m2] = r.shuffle([-k, -side * r.int(1, 9)]);
    return { level, a: m1, b: m2, k, lo: -10 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.a === v.b) out.push("The two numbers differ.");
    if (![-20, -15, -10, -5].includes(v.lo) || (level === 3 && v.lo !== -10)) out.push("The line runs from −20, −15, −10 or −5 for 20 (level 3: −10 to 10).");
    if ([v.a, v.b].some((n) => n <= v.lo || n >= v.lo + 20)) out.push("The numbers are on the line, inside its ends.");
    if (level === 2 && v.a > v.b) out.push("Level 2 lists the numbers smallest first.");
    if (Math.abs(v.a - v.b) < 3) out.push("The arrows are at least 3 apart, so their letters never touch.");
    if (level < 3) {
      if ([v.a, v.b].some((n) => n % 5 === 0)) out.push("Never a labelled number.");
      if (!(v.a < 0 || v.b < 0)) out.push("At least one negative number.");
    } else {
      if (![v.a, v.b].includes(-v.k)) out.push("One arrow is opposite the labelled number.");
      if ([v.a, v.b].some((n) => n === 0 || n === v.k || Math.sign(n) === Math.sign(v.k))) out.push("Both arrows are on the unlabelled side of 0.");
    }
    return out;
  },
  answer: (v) => (v.level === 2 ? `Dots at ${int(v.a)} and ${int(v.b)}` : `A = ${int(v.a)}${LIST}B = ${int(v.b)}`),
  // A second way: read the line the card draws, by where each arrow or marked point sits.
  check(v) {
    const c = intLineCard(v, "full");
    if (v.level === 2) { const [a, b] = readLine(c, "points", 0); return `Dots at ${int(a)} and ${int(b)}`; }
    const [a, b] = readLine(c, "markers", 0);
    return `A = ${int(a)}${LIST}B = ${int(b)}`;
  },
  key: (v) => `${v.level}|${v.lo}|${v.a}|${v.b}|${v.k}`,
  features: (v): Features => ({ line: v.lo, side: v.level === 3 ? (v.k > 0 ? "left" : "right") : v.a < 0 && v.b < 0 ? "both negative" : "mixed" }),
  card: (v, template) => intLineCard(v, helpOf(template), template),
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.02-symmetry                                                                                               */

export type SymKind = "apart" | "difference" | "temperature" | "sea";
export type SymmetryV = { level: number; a: number; b: number; kind?: SymKind };

const SYM_LINE = (n: number) => (n <= 10 ? 10 : 15);
/** How far from 0 each kind of level 3 question goes: up to 100 apart in words, a believable fall of at most 20 °C
 * (10 °C to −10 °C), 120 m. */
const SYM_REACH: Record<SymKind, [number, number]> = { apart: [1, 50], difference: [1, 50], temperature: [1, 10], sea: [2, 60] };
/** Level 3's answer from the pair (lo below 0, hi above 0), written as the kind's answer lines ask. */
function symPair(kind: SymKind, lo: number, hi: number): string {
  if (kind === "temperature") return `Midday = ${int(hi)} °C${LIST}Midnight = ${int(lo)} °C`;
  if (kind === "sea") return `Bird = ${int(hi)} m${LIST}Fish = ${int(lo)} m`;
  return `${int(lo)}${LIST}${int(hi)}`;
}

export const symmetry: QuestionFamily<SymmetryV> = {
  id: "np3.02-symmetry",
  version: 1,
  objective: "NP3.02",
  title: "Symmetry about 0 on a number line",
  levels: [
    { level: 1, name: "The number opposite", adds: "For two numbers, the number the same distance from 0 on the other side." },
    { level: 2, name: "Further from 0", adds: "A negative and a positive number: which is further from 0?" },
    { level: 3, name: "Work backwards", adds: "Two numbers the same distance from 0 and a given distance apart (in words, temperatures or heights): find them." },
  ],
  draw(r, level) {
    if (level === 1) { const [a, b] = pickInts(r, 2, -15, 15); return { level, a, b }; }
    if (level === 2) { const n = -r.int(1, 15), p = r.int(1, 15); return r.chance(0.5) ? { level, a: n, b: p } : { level, a: p, b: n }; }
    // The distance is drawn first, as a share of the kind's reach (temperatures 1 to 10, a believable fall).
    const share = r.next();
    const kind = r.pick(["apart", "difference", "temperature", "sea"] as const);
    const [lo, hi] = SYM_REACH[kind];
    return { level, a: lo + Math.floor(share * (hi - lo + 1)), b: 0, kind };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level < 3 && (v.a === 0 || Math.abs(v.a) > 15)) out.push("The number is 1 to 15 from 0.");
    if (level === 1) {
      if (v.b === 0 || Math.abs(v.b) > 15) out.push("Both numbers are 1 to 15 from 0.");
      if (Math.abs(v.a) === Math.abs(v.b)) out.push("The two numbers are different distances from 0 (neither is the other's answer).");
      if (Math.abs(v.a - v.b) < 5) out.push("The arrows are at least 5 apart, so their labels never touch on a −15 to 15 line.");
    }
    if (level === 2) {
      if (Math.sign(v.a) === Math.sign(v.b) || v.b === 0 || Math.abs(v.b) > 15) out.push("One negative and one positive, each 1 to 15 from 0.");
      if (Math.abs(v.a) === Math.abs(v.b)) out.push("They are different distances from 0.");
      if (Math.abs(Math.abs(v.a) - Math.abs(v.b)) > 12) out.push("The distances are close enough to need thought.");
    }
    if (level === 3) {
      if (!v.kind) out.push("Level 3 says how the distance is given.");
      else if (v.a < SYM_REACH[v.kind][0] || v.a > SYM_REACH[v.kind][1]) out.push("The numbers are a Year 7 distance from 0 for the kind of question.");
    } else if (v.kind) out.push("Only level 3 has a kind.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${int(-v.a)}${LIST}${int(-v.b)}`;
    if (v.level === 2) return int(Math.abs(v.a) > Math.abs(v.b) ? v.a : v.b);
    return symPair(v.kind!, -v.a, v.a);
  },
  check(v) {
    // A second way: count steps along the line. Level 1 steps from the number to 0, then as many again past 0; level 2
    // counts each number's steps to 0; level 3 slides a gap of the given size along the line until 0 is its middle.
    if (v.level === 1) {
      const opposite = (x: number) => {
        let at = x, n = 0;
        while (at !== 0) { at -= Math.sign(at); n++; }
        for (let i = 0; i < n; i++) at -= Math.sign(x);
        return int(at);
      };
      return `${opposite(v.a)}${LIST}${opposite(v.b)}`;
    }
    if (v.level === 2) {
      const stepsTo0 = (x: number) => { let s = 0; for (let at = x; at !== 0; at -= Math.sign(at)) s++; return s; };
      return int(stepsTo0(v.a) > stepsTo0(v.b) ? v.a : v.b);
    }
    let lo = -100, hi = lo + 2 * v.a;
    while (lo + hi !== 0) { lo++; hi++; }
    return symPair(v.kind!, lo, hi);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.kind ?? ""}`,
  features: (v): Features =>
    v.level === 3 ? { kind: v.kind!, size: v.a > 12 ? "big" : "small" }
      : v.level === 2 ? { further: Math.abs(v.a) > Math.abs(v.b) === v.a < 0 ? "negative" : "positive" }
        : { signs: v.a < 0 === v.b < 0 ? "same" : "mixed", size: Math.max(Math.abs(v.a), Math.abs(v.b)) > 10 ? "big" : "small" },
  card(v, template) {
    const help = helpOf(template);
    const reach = SYM_LINE(Math.max(Math.abs(v.a), Math.abs(v.b)));
    const ln = (markers?: { u: number; label?: string }[]) => numberLine({ min: -reach, max: reach, step: 1, dp: 0, labelEvery: 5, ...(markers ? { markers } : {}) });
    if (v.level === 1) {
      return card([
        ...ask(template, "For each number, write down the number the same distance from 0, but on the other side of 0."),
        text(`${int(v.a)}${SPACED}${int(v.b)}`),
        ...byHelp(help, [ln([{ u: v.a, label: int(v.a) }, { u: v.b, label: int(v.b) }])], [ln()]),
        line(int(-v.a), `${int(v.a)} →`),
        line(int(-v.b), `${int(v.b)} →`),
      ]);
    }
    if (v.level === 2) {
      return card([
        ...ask(template, `Which number is further from 0, ${int(v.a)} or ${int(v.b)}?`),
        ...(formOf(template) === "part" ? [text(`${int(v.a)} or ${int(v.b)}`)] : []),
        ...byHelp(help, [text("Count the steps from 0 to each number."), ln()], [text("Count the steps from 0 to each number.")]),
        line(this.answer(v)),
      ]);
    }
    // Level 3 never says what to halve: at most that 0 is halfway (the reviewer's limit).
    const gap = int(2 * v.a);
    const hint = byHelp(help, [text("0 is halfway between them.")], [text("Think about where 0 must be.")]);
    if (v.kind === "temperature") {
      return card([
        text(`At midday the temperature was above 0 °C. At midnight it was the same number of degrees below 0 °C. The temperature fell by ${gap} °C from midday to midnight.`),
        text("Write down both temperatures."),
        ...hint,
        line(int(v.a), "Midday", "°C"),
        line(int(-v.a), "Midnight", "°C"),
      ]);
    }
    if (v.kind === "sea") {
      return card([
        text(`A bird is above sea level. A fish is the same distance below sea level. The bird is ${gap} m higher than the fish.`),
        text("Sea level is 0 m. Write down the height of each, using a negative number below sea level."),
        ...hint,
        line(int(v.a), "Bird", "m"),
        line(int(-v.a), "Fish", "m"),
      ]);
    }
    const words = v.kind === "apart" ? `They are ${gap} apart on the number line.` : `The difference between them is ${gap}.`;
    return card([
      text(`Two numbers are the same distance from 0, one on each side of 0. ${words} Write down the two numbers.`),
      ...hint,
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.03-order-decimals                                                                                         */

export type OrderDecV = { level: number; units: number[]; dp: 1 | 2; base: number; way: "up" | "down" };

/** Place value, digit by digit, as the check's comparison: whole parts by length then digits, then the decimal digits. */
function placeCompare(a: string, b: string): number {
  const [aw, af = ""] = a.split("."), [bw, bf = ""] = b.split(".");
  const len = Math.max(aw.length, bw.length), flen = Math.max(af.length, bf.length);
  const pa = aw.padStart(len, "0") + af.padEnd(flen, "0"), pb = bw.padStart(len, "0") + bf.padEnd(flen, "0");
  for (let i = 0; i < pa.length; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  return 0;
}

export const orderDecimals: QuestionFamily<OrderDecV> = {
  id: "np3.03-order-decimals",
  version: 1,
  objective: "NP3.03",
  title: "Order decimals with the same number of decimal places",
  starterForm: true,
  levels: [
    { level: 1, name: "One decimal place", adds: "Five 1 dp numbers either side of a whole number, with a line in tenths." },
    { level: 2, name: "Two decimal places", adds: "Five 2 dp numbers between two tenths, with a line in hundredths." },
    { level: 3, name: "The same digits", adds: "Five 2 dp numbers made of the same three digits: whole number, then tenths, then hundredths." },
  ],
  draw(r, level) {
    const way = r.pick(["up", "down"] as const);
    if (level === 1) {
      const base = r.int(0, 18) * 10;
      const pool = Array.from({ length: 19 }, (_, i) => base + 1 + i).filter((u) => u % 10 !== 0);
      return { level, units: r.shuffle(pool).slice(0, 5), dp: 1, base, way };
    }
    if (level === 2) {
      const base = r.int(1, 98) * 10;
      const pool = Array.from({ length: 19 }, (_, i) => base + 1 + i).filter((u) => u % 10 !== 0);
      return { level, units: r.shuffle(pool).slice(0, 5), dp: 2, base, way };
    }
    const [x, y, z] = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
    const perms = [[x, y, z], [x, z, y], [y, x, z], [y, z, x], [z, x, y], [z, y, x]].map(([p, q, s]) => 100 * p + 10 * q + s);
    return { level, units: r.shuffle(perms).slice(0, 5), dp: 2, base: 0, way };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.units.length !== 5 || !distinct(v.units)) out.push("Five different numbers.");
    if (inOrder(v.units)) out.push("The numbers are not already in order.");
    if (v.units.some((u) => u % 10 === 0)) out.push("No number ends in 0, so every number has the same number of places.");
    if (level < 3) {
      if (v.units.some((u) => u <= v.base || u >= v.base + 20)) out.push("Every number is on the line.");
      const mid = v.base + 10;
      if (!v.units.some((u) => u < mid) || !v.units.some((u) => u > mid)) out.push("Numbers on both sides of the middle label.");
    }
    return out;
  },
  answer: (v) => (v.way === "up" ? sortedUp(v.units) : sortedUp(v.units).reverse()).map((u) => dec(u, v.dp)).join(LIST),
  // A second way: compare the written numbers digit by digit in place value.
  check(v) {
    const words = v.units.map((u) => dec(u, v.dp)).sort(placeCompare);
    return (v.way === "up" ? words : words.reverse()).join(LIST);
  },
  key: (v) => `${v.level}|${sortedUp(v.units).join(",")}|${v.way}`,
  features: (v): Features => ({ way: v.way }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [
      ...ask(template, `Write these numbers in order of size. Start with the ${v.way === "up" ? "smallest" : "largest"} number.`),
      text(v.units.map((u) => dec(u, v.dp)).join(SPACED)),
    ];
    if (v.level < 3) {
      const ln = numberLine({ min: v.base, max: v.base + 20, step: 1, dp: v.dp, labelEvery: 10, ...(help === "frame" ? { show: [v.base, v.base + 20] } : {}) });
      if (help !== "none") items.push(ln);
    } else {
      items.push(...byHelp(help, [steps(["Compare the whole numbers first.", "Then compare the tenths.", "Then compare the hundredths."])], [text("Compare the digits from the left.")]));
    }
    // A silent starter's narrow slot: the order on two lines, three then two (read on from the first line).
    const order = this.answer(v).split(LIST);
    if (starterOf(template) && order.length > 3) items.push(line(order.slice(0, 3).join(LIST)), line(order.slice(3).join(LIST)));
    else items.push(line(this.answer(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.03-number-line                                                                                            */

/** A decimal line: from min to max in steps, in units of 10^−dp, labelled every labelEvery ticks. */
type Scale = { min: number; max: number; step: number; dp: 1 | 2; labelEvery: number };
export type DecLineV = { level: number; scale: Scale; at: number[] };

function scaleFor(r: Random, level: number): Scale {
  if (level === 1) { const w = r.int(0, 19) * 10; return { min: w, max: w + 10, step: 1, dp: 1, labelEvery: 10 }; }
  if (level === 2) { const t = r.int(0, 199) * 10; return { min: t, max: t + 10, step: 1, dp: 2, labelEvery: 10 }; }
  if (level === 3) return scaleFor(r, r.pick([1, 2]));
  const kind = r.pick(["0.2", "0.5", "0.02", "0.05"] as const);
  if (kind === "0.2") { const w = r.int(0, 18) * 10; return { min: w, max: w + 20, step: 2, dp: 1, labelEvery: 5 }; }
  if (kind === "0.5") { const w = r.int(0, 7) * 20; return { min: w, max: w + 50, step: 5, dp: 1, labelEvery: 4 }; }
  if (kind === "0.02") { const t = r.int(0, 98) * 10; return { min: t, max: t + 20, step: 2, dp: 2, labelEvery: 5 }; }
  const w = r.int(0, 9) * 100;
  return { min: w, max: w + 100, step: 5, dp: 2, labelEvery: 10 };
}
const tickUnits = (s: Scale) => Array.from({ length: (s.max - s.min) / s.step + 1 }, (_, i) => s.min + i * s.step);
const isLabelled = (s: Scale, u: number) => u % (s.step * s.labelEvery) === 0;
/** The scale's step as a pupil writes it: 0.1, 0.01, 0.2 ... */
const stepText = (s: Scale) => plain(s.step, s.dp);

function decLineCard(v: DecLineV, help: Help, template?: Card): Card {
  const s = v.scale;
  const labelled = tickUnits(s).filter((u) => isLabelled(s, u));
  const [l0, l1] = labelled;
  const n = (l1 - l0) / s.step;
  const intervals = `There are ${n} intervals from ${plain(l0, s.dp)} to ${plain(l1, s.dp)}.`;
  // Level 4's key step is what one interval is worth, so its help never says it.
  const full = v.level === 4 ? [text(`${intervals} Work out what one interval is worth.`)] : [text(`${intervals} Each interval is worth ${stepText(s)}.`)];
  const frame = [line(stepText(s), "Each interval is worth")];
  // A silent starter's slot (Tim, 13 Dec 2026): a pupil who READS the arrow counts the drawn intervals, never measures,
  // so a line of at most 10 intervals prints 6 cm long (still more than 4 mm an interval, labels at 11 pt). A line pupils
  // mark (level 3), or one of 20 intervals, keeps its true size.
  const short = starterOf(template) && v.level !== 3 && (s.max - s.min) / s.step <= 10;
  const ln = (o: Partial<LineSpec>) => numberLine({ min: s.min, max: s.max, step: s.step, dp: s.dp, labelEvery: s.labelEvery, ...(short ? { widthCm: STARTER_LINE_CM } : {}), ...o });
  if (v.level === 3) {
    return card([text(`Mark ${v.at.map((u) => plain(u, s.dp)).join(" and ")} on the number line with a dot.`), ...byHelp(help, full, frame), ln({ points: v.at })]);
  }
  // A starter asks in one line of the slot.
  return card([...ask(template, short ? "What number is at the arrow?" : "Write down the number the arrow points to."), ...byHelp(help, full, frame), ln({ markers: [{ u: v.at[0] }] }), line(plain(v.at[0], s.dp))]);
}

/** A starter's shorter number line, for reading an arrow on a line of at most 10 intervals. */
const STARTER_LINE_CM = 6;

export const decimalLine: QuestionFamily<DecLineV> = {
  id: "np3.03-number-line",
  version: 1,
  starterForm: true,
  objective: "NP3.03",
  title: "Read and mark decimals on a number line",
  levels: [
    { level: 1, name: "Read tenths", adds: "An arrow between two whole numbers on a line in tenths." },
    { level: 2, name: "Read hundredths", adds: "An arrow between two tenths on a line in hundredths." },
    { level: 3, name: "Mark the numbers", adds: "Pupils mark two decimals with arrows on a line in tenths or hundredths." },
    { level: 4, name: "Other intervals", adds: "Each interval is worth 0.2, 0.5, 0.02 or 0.05 (never said): find what one interval is worth first. The arrow is never at a whole number." },
  ],
  draw(r, level) {
    const scale = scaleFor(r, level);
    // Level 4's answer is always a decimal, never a whole number between two labels.
    const free = tickUnits(scale).filter((u) => !isLabelled(scale, u) && (level < 4 || u % 10 ** scale.dp !== 0));
    return { level, scale, at: level === 3 ? sortedUp(r.shuffle(free).slice(0, 2)) : [r.pick(free)] };
  },
  problems(v, level) {
    const out: string[] = [];
    const s = v.scale;
    if (v.level !== level) out.push("The values are for another level.");
    if (v.at.length !== (level === 3 ? 2 : 1)) out.push(level === 3 ? "Two numbers to mark." : "One arrow.");
    if (v.at.some((u) => u <= s.min || u >= s.max || (u - s.min) % s.step !== 0 || isLabelled(s, u))) out.push("Each number is on an unlabelled tick of the line.");
    if (level === 3 && v.at[1] - v.at[0] < 3 * s.step) out.push("The two numbers are at least 3 intervals apart.");
    if (level === 4 && s.step === 1) out.push("Level 4 intervals are not worth 0.1 or 0.01.");
    if (level === 4 && v.at.some((u) => u % 10 ** s.dp === 0)) out.push("A level 4 answer is a decimal, not a whole number.");
    if (level < 4 && s.step !== 1) out.push("Levels 1 to 3 are in tenths or hundredths.");
    return out;
  },
  answer: (v) => (v.level === 3 ? `Dots at ${v.at.map((u) => plain(u, v.scale.dp)).join(" and ")}` : plain(v.at[0], v.scale.dp)),
  // A second way: read the tick at the arrow (or the marked points) off the line the card draws.
  check(v) {
    const c = decLineCard(v, "full");
    if (v.level === 3) return `Dots at ${readLine(c, "points", v.scale.dp).map((u) => plain(u, v.scale.dp)).join(" and ")}`;
    return plain(readLine(c, "markers", v.scale.dp)[0], v.scale.dp);
  },
  key: (v) => `${v.level}|${v.scale.min}|${v.scale.step}|${v.scale.dp}|${v.at.join(",")}`,
  features: (v): Features => ({ interval: stepText(v.scale) }),
  card: (v, template) => decLineCard(v, helpOf(template), template),
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.04-compare                                                                                                */

/** A number: u units of 10^−dp, or the fraction n/d (the extension level only). */
export type Num = { u: number; dp: number } | { n: number; d: number };
export type CompareV = { level: number; a: Num; b: Num };

const isFrac = (x: Num): x is { n: number; d: number } => "d" in x;
const numText = (x: Num) => (isFrac(x) ? `{${x.n}/${x.d}}` : dec(x.u, x.dp));
/** Exact comparison by cross-multiplying: −1, 0 or 1. */
function exact(a: Num, b: Num): number {
  const [an, ad] = isFrac(a) ? [a.n, a.d] : [a.u, 10 ** a.dp];
  const [bn, bd] = isFrac(b) ? [b.n, b.d] : [b.u, 10 ** b.dp];
  return Math.sign(an * bd - bn * ad);
}
const SIGN: Record<number, string> = { [-1]: "<", 0: "=", 1: ">" };
/** The check's way: write each number as a decimal (a fraction by short division), then compare by place value,
 * signs first; for two negatives the one with the larger digits is smaller. */
function longDivide(n: number, d: number): string {
  let out = `${Math.floor(n / d)}.`, rem = n % d;
  for (let i = 0; i < 4; i++) { rem *= 10; out += String(Math.floor(rem / d)); rem %= d; }
  return out;
}
function digitsCompare(a: Num, b: Num): number {
  const words = (x: Num) => (isFrac(x) ? longDivide(x.n, x.d) : dec(x.u, x.dp, "-", false));
  const wa = words(a), wb = words(b);
  const na = wa.startsWith("-") && /[1-9]/.test(wa), nb = wb.startsWith("-") && /[1-9]/.test(wb);
  if (na !== nb) return na ? -1 : 1;
  const c = placeCompare(wa.replace("-", ""), wb.replace("-", ""));
  return na ? -c : c;
}
const FRACS: readonly [number, number][] = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10]];

/** A number with two of its digits swapped, so the two numbers share their digits. */
function swapDigits(r: Random, u: number): number {
  const s = String(u).split("");
  const i = r.int(0, s.length - 2), j = r.int(i + 1, s.length - 1);
  [s[i], s[j]] = [s[j], s[i]];
  return Number(s.join(""));
}

/** reach: how far from 0 level 2's integers go (15: the help line runs from −15 to 15). */
function compareDraw(r: Random, level: number, reach = 10): CompareV {
  if (level === 1) {
    const size = r.pick([4, 5]);
    const a = r.int(10 ** (size - 1), 10 ** size - 1);
    const b = r.chance(0.5) ? swapDigits(r, a) : a + r.pick([1, -1]) * r.pick([1, 10, 100, 1000]) * r.int(1, 3);
    return { level, a: { u: a, dp: 0 }, b: { u: b, dp: 0 } };
  }
  if (level === 2) {
    const kind = r.pick(["both", "both", "both", "posneg", "zero"] as const);
    let a = -r.int(1, reach), b = kind === "both" ? -r.int(1, reach) : kind === "posneg" ? r.int(1, reach) : 0;
    if (r.chance(0.5)) [a, b] = [b, a];
    return { level, a: { u: a, dp: 0 }, b: { u: b, dp: 0 } };
  }
  if (level === 3) {
    const kind = r.pick(["swap", "swap", "close", "equal"] as const);
    if (kind === "equal") { const u = r.int(0, 9) * 10 + r.int(1, 9); const x = { u, dp: 1 }, y = { u: u * 10, dp: 2 }; return r.chance(0.5) ? { level, a: x, b: y } : { level, a: y, b: x }; }
    if (kind === "close") { const dp = r.pick([1, 2]); const u = r.int(10 ** (dp - 1), 10 ** (dp + 1) - 1); return { level, a: { u, dp }, b: { u: u + r.pick([1, -1]) * r.int(1, 4), dp } }; }
    const u = r.int(100, 999);
    return { level, a: { u, dp: 2 }, b: { u: swapDigits(r, u), dp: 2 } };
  }
  const [n, d] = r.pick(FRACS);
  const exactU = (n * 100) / d;
  const kind = r.pick(["equal", "near", "near", "near"] as const);
  const u = kind === "equal" ? exactU : exactU + r.pick([1, -1]) * r.pick([1, 2, 5, 10, 20]);
  // An equal tenth is written 0.8 or 0.80; other decimals keep two places (0.75, 0.35).
  const x: Num = u % 10 === 0 && (kind === "near" || r.chance(0.5)) ? { u: u / 10, dp: 1 } : { u, dp: 2 };
  const f: Num = { n, d };
  return r.chance(0.5) ? { level, a: f, b: x } : { level, a: x, b: f };
}

function compareProblems(v: CompareV, level: number, reach: number): string[] {
  const out: string[] = [];
  if (v.level !== level) out.push("The values are for another level.");
  const { a, b } = v;
  if (level < 4 && (isFrac(a) || isFrac(b))) out.push("Fractions only at the extension level.");
  if (!isFrac(a) && !isFrac(b)) {
    if (level === 1) {
      if (a.u === b.u) out.push("The numbers differ.");
      if (String(a.u).length !== String(b.u).length || String(a.u).length < 4) out.push("Both numbers have the same number of digits, 4 or 5.");
    }
    if (level === 2) {
      if (a.u === b.u) out.push("The numbers differ.");
      if (a.u >= 0 && b.u >= 0) out.push("At least one negative number.");
      if (a.dp !== 0 || b.dp !== 0) out.push("Integers only.");
      if (Math.abs(a.u) > reach || Math.abs(b.u) > reach) out.push(`Numbers −${reach} to ${reach}, on the help line.`);
    }
    if (level === 3) {
      if (a.u <= 0 || b.u <= 0) out.push("Positive decimals only (negative decimals are NP3.07).");
      if (a.dp !== b.dp && exact(a, b) !== 0) out.push("Different numbers of places only for an equal pair (0.5 = 0.50).");
      if (a.dp !== b.dp && (a.dp === 1 ? a : b).u % 10 === 0) out.push("An equal pair is a 1 dp decimal and the same with a 0 added (6.2 = 6.20).");
      if (a.dp === b.dp && a.u === b.u) out.push("An equal pair is written two ways.");
      if ([a, b].some((x) => x.dp === 0 || x.u % 10 === 0) && a.dp === b.dp) out.push("Both are decimals with no trailing zero.");
    }
  }
  if (level === 4) {
    if (isFrac(a) === isFrac(b)) out.push("A fraction against a decimal.");
    const x = (isFrac(a) ? b : a) as { u: number; dp: number };
    if (x.u <= 0 || x.u >= 10 ** x.dp) out.push("The decimal is between 0 and 1.");
    if (x.dp === 2 && x.u % 10 === 0 && exact(a, b) !== 0) out.push("A trailing zero (0.80) only on a decimal equal to the fraction.");
  }
  return out;
}

export const compareNumbers: QuestionFamily<CompareV> = {
  id: "np3.04-compare",
  version: 1,
  objective: "NP3.04",
  title: "Compare two numbers with <, > or =",
  levels: [
    { level: 1, name: "Whole numbers", adds: "Two 4 or 5 digit numbers, often with the same digits in a different order." },
    { level: 2, name: "Negative numbers", adds: "Two negatives, or a negative with a positive or 0, from −15 to 15: further left is smaller." },
    { level: 3, name: "Decimals", adds: "Decimals with the same number of places, and equal values such as 0.5 = 0.50." },
    { level: 4, name: "Fractions (extension)", adds: "A fraction such as {3/4} against a decimal: write the fraction as a decimal first." },
  ],
  draw: (r, level) => compareDraw(r, level, 15),
  problems: (v, level) => compareProblems(v, level, 15),
  answer: (v) => SIGN[exact(v.a, v.b)],
  check: (v) => SIGN[digitsCompare(v.a, v.b)],
  key: (v) => `${v.level}|${numText(v.a)}|${numText(v.b)}`,
  features: (v): Features => {
    const s = exact(v.a, v.b);
    const kind = v.level === 2 ? ((v.a as { u: number }).u < 0 && (v.b as { u: number }).u < 0 ? "both negative" : "mixed") : v.level === 3 ? (s === 0 ? "equal" : "same places") : "plain";
    return { sign: SIGN[s], kind };
  },
  card(v, template) {
    const help = helpOf(template);
    const facing = text("The open side of the sign faces the larger number.");
    const full: Item[] =
      v.level === 1 ? [text("Compare the digits from the left, place by place."), facing]
        : v.level === 2 ? [numberLine({ min: -15, max: 15, step: 1, dp: 0, labelEvery: 5 }), text("Further right on the number line is larger."), facing]
          : v.level === 3 ? [text("Compare the whole numbers, then the tenths, then the hundredths."), facing]
            : [text("Write the fraction as a decimal first."), facing];
    return card([...ask(template, "Write <, > or = to make this true."), ...byHelp(help, full, [facing]), line(this.answer(v), numText(v.a), numText(v.b))]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.04-correct-sign                                                                                           */

export type CorrectSignV = { level: number; a: Num; b: Num; wrong: string; name: string };

export const correctSign: QuestionFamily<CorrectSignV> = {
  id: "np3.04-correct-sign",
  version: 1,
  objective: "NP3.04",
  title: "Find the wrong sign",
  levels: [
    { level: 1, name: "Negative numbers", adds: "A pupil compared two negatives (or a negative with a positive or 0, from −15 to 15) the wrong way round." },
    { level: 2, name: "Decimals", adds: "A pupil compared decimals wrongly, or said 0.5 and 0.50 are not equal." },
  ],
  draw(r, level) {
    const base = compareDraw(r, level === 1 ? 2 : 3, 15);
    const right = SIGN[exact(base.a, base.b)];
    const wrongs = ["<", ">", "="].filter((s) => s !== right);
    // The usual mistake first: the sign the wrong way round; "=" for two different numbers less often.
    const wrong = right === "=" ? r.pick(wrongs) : r.chance(0.8) ? (right === "<" ? ">" : "<") : "=";
    return { level, a: base.a, b: base.b, wrong, name: r.pick(NAMES) };
  },
  problems(v, level) {
    const out = compareProblems({ level: level === 1 ? 2 : 3, a: v.a, b: v.b }, level === 1 ? 2 : 3, 15);
    if (v.level !== level) out.push("The values are for another level.");
    if (v.wrong === SIGN[exact(v.a, v.b)]) out.push("The pupil's sign is wrong.");
    return out;
  },
  answer: (v) => SIGN[exact(v.a, v.b)],
  check: (v) => SIGN[digitsCompare(v.a, v.b)],
  key: (v) => `${v.level}|${numText(v.a)}|${numText(v.b)}|${v.wrong}`,
  features: (v): Features => ({ wrong: v.wrong, right: SIGN[exact(v.a, v.b)] }),
  card(v, template) {
    const help = helpOf(template);
    const full = v.level === 1
      ? [numberLine({ min: -15, max: 15, step: 1, dp: 0, labelEvery: 5 }), text("Further right on the number line is larger.")]
      : [text("Compare the whole numbers, then the tenths, then the hundredths.")];
    return card([
      text(`${v.name} writes ${numText(v.a)} ${v.wrong} ${numText(v.b)}.`),
      text(`${v.name} is wrong. Write the correct sign.`),
      ...byHelp(help, full, [text("The open side of the sign faces the larger number.")]),
      line(this.answer(v), numText(v.a), numText(v.b)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.04-signs                                                                                                  */

type Dec = { u: number; dp: number };
export type SignsV = { level: number; sign: "≠" | "≤" | "≥"; a: Dec; b: Dec; list: Dec[]; words: boolean };

const truth = (sign: SignsV["sign"], c: number) => (sign === "≠" ? c !== 0 : sign === "≤" ? c <= 0 : c >= 0);
const TF = (t: boolean) => (t ? "True" : "False");
const MEANS = { "≠": "≠ means “is not equal to”.", "≤": "≤ means “is less than or equal to”: at most.", "≥": "≥ means “is greater than or equal to”: at least." } as const;

export const signsTrueFalse: QuestionFamily<SignsV> = {
  id: "np3.04-signs",
  version: 1,
  objective: "NP3.04",
  title: "Use the signs ≠, ≤ and ≥",
  levels: [
    { level: 1, name: "Not equal to", adds: "True or false: 0.5 ≠ 0.05, 0.5 ≠ 0.50, 6 ≠ 6.0, −7 ≠ 7, −7 ≠ −7, −7 ≠ −4 (half the cards are false)." },
    { level: 2, name: "Or equal to", adds: "True or false with ≤ or ≥: integers from −15 to 15 and decimals, often equal (7 ≤ 7 is true)." },
    { level: 3, name: "At least, at most", adds: "Which numbers in a list are at least (≥) or at most (≤) a number? The number itself counts." },
  ],
  draw(r, level) {
    const none = { list: [] as Dec[], words: false };
    if (level === 1) {
      // Half the decimal cards are true (moved) and half false (trailing, whole); half the negative cards are true
      // (opposite, two different numbers) and half false (the same number), so neither hint gives the answer away.
      const kind = r.pick(["moved", "moved", "trailing", "whole", "opposite", "pair", "same", "same"] as const);
      const w = r.int(0, 9), d = r.int(1, 9), n = r.int(1, 30);
      let a: Dec, b: Dec;
      if (kind === "moved") { a = { u: w * 10 + d, dp: 1 }; b = { u: w * 100 + d, dp: 2 }; }
      else if (kind === "trailing") { a = { u: w * 10 + d, dp: 1 }; b = { u: w * 100 + 10 * d, dp: 2 }; }
      else if (kind === "whole") { a = { u: n, dp: 0 }; b = { u: n * 10, dp: 1 }; }
      else if (kind === "opposite") { a = { u: -n, dp: 0 }; b = { u: n, dp: 0 }; }
      else if (kind === "same") { a = { u: -n, dp: 0 }; b = { u: -n, dp: 0 }; }
      else { const m = r.pick(Array.from({ length: 30 }, (_, i) => i + 1).filter((x) => x !== n)); a = { u: -n, dp: 0 }; b = { u: r.chance(0.5) ? -m : m, dp: 0 }; }
      if (r.chance(0.5)) [a, b] = [b, a];
      return { level, sign: "≠", a, b, ...none };
    }
    const sign = r.pick(["≤", "≥"] as const);
    if (level === 2) {
      const kind = r.pick(["integers", "decimals", "equal"] as const);
      // Equal pairs are always true, so an unequal pair is false three times in four: true and false come up equally.
      const wantTrue = r.chance(0.25);
      const signFor = (x: number, y: number) => ((x < y) === wantTrue ? "≤" : "≥");
      if (kind === "integers") { const [x, y] = pickInts(r, 2, -15, 15); return { level, sign: signFor(x, y), a: { u: x, dp: 0 }, b: { u: y, dp: 0 }, ...none }; }
      if (kind === "decimals") { const dp = r.pick([1, 2]); const x = r.int(1, 10 ** (dp + 1) - 1); const y = x + r.pick([1, -1]) * r.int(1, 9); return { level, sign: signFor(x, y), a: { u: x, dp }, b: { u: y, dp }, ...none }; }
      const form = r.pick(["int", "dec", "two-ways"] as const);
      if (form === "int") { const x = r.int(-15, 15); return { level, sign, a: { u: x, dp: 0 }, b: { u: x, dp: 0 }, ...none }; }
      const x = r.int(1, 99);
      const a = { u: x, dp: 1 }, b = form === "dec" ? { u: x, dp: 1 } : { u: x * 10, dp: 2 };
      return r.chance(0.5) ? { level, sign, a, b, ...none } : { level, sign, a: b, b: a, ...none };
    }
    // Level 3: the bound, then five numbers near it written the same way, the bound itself usually among them.
    const isDec = r.chance(0.5);
    const dp = isDec ? 1 : 0;
    const bound = isDec ? r.int(11, 99) : r.int(-10, 10);
    const near = Array.from({ length: 13 }, (_, i) => bound - 6 + i).filter((u) => u !== bound && (!isDec || (u > 0 && u % 10 !== 0)));
    const others = r.shuffle(near).slice(0, r.chance(0.8) ? 4 : 5);
    const list = r.shuffle([...others, ...(others.length === 4 ? [bound] : [])]).map((u) => ({ u, dp }));
    return { level, sign, a: { u: bound, dp }, b: { u: bound, dp }, list, words: r.chance(0.5) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const all = [v.a, v.b, ...v.list];
    if (all.some((x) => x.dp > 0 && x.u < 0)) out.push("No negative decimals (NP3.07).");
    if (level === 1) {
      if (v.sign !== "≠") out.push("Level 1 uses ≠.");
      const sameDp = v.a.dp === v.b.dp;
      if (sameDp && (v.a.dp !== 0 || !(v.a.u < 0 || v.b.u < 0) || Math.abs(v.a.u) > 30 || Math.abs(v.b.u) > 30)) out.push("Numbers with the same places are integers from −30 to 30, at least one negative (−7 ≠ 7, −7 ≠ −7).");
      if (!sameDp && Math.abs(v.a.dp - v.b.dp) !== 1) out.push("The places differ by one (0.5 and 0.05, 6 and 6.0).");
      if (all.some((x) => x.dp === 2 && Math.floor(Math.abs(x.u) / 10) % 10 !== 0 && x.u % 10 !== 0)) out.push("A 2 dp number here is a 1 dp number with a 0 moved in or added.");
    }
    if (level === 2) {
      if (v.sign === "≠") out.push("Level 2 uses ≤ or ≥.");
      if (all.some((x) => Math.abs(x.u) > 15 * 10 ** x.dp && x.dp === 0)) out.push("Integers from −15 to 15.");
      if (v.a.dp !== v.b.dp && exact(v.a, v.b) !== 0) out.push("Different places only for an equal pair (0.5 ≥ 0.50).");
      if ([v.a, v.b].some((x) => x.dp > 0 && (x.u <= 0 || (x.dp === 1 && x.u % 10 === 0) || (x.dp === 2 && x.u % 10 === 0 && v.a.dp === v.b.dp)))) out.push("Decimals are positive with no trailing zero (except 0.5 written as 0.50).");
    }
    if (level === 3) {
      if (v.sign === "≠") out.push("Level 3 uses at least (≥) or at most (≤).");
      if (v.list.length !== 5 || !distinct(v.list.map((x) => x.u)) || v.list.some((x) => x.dp !== v.a.dp)) out.push("Five different numbers written like the bound.");
      const fit = v.list.filter((x) => truth(v.sign, exact(x, v.a))).length;
      if (fit === 0 || fit === 5) out.push("Some numbers fit and some do not.");
      if (all.some((x) => x.dp === 1 && x.u % 10 === 0)) out.push("No decimal ends in 0.");
    }
    return out;
  },
  answer(v) {
    if (v.level < 3) return TF(truth(v.sign, exact(v.a, v.b)));
    return v.list.filter((x) => truth(v.sign, exact(x, v.a))).map((x) => dec(x.u, x.dp)).join(LIST);
  },
  // A second way: compare the written figures by place value (signs first), as compare's check does.
  check(v) {
    if (v.level < 3) return TF(truth(v.sign, digitsCompare(v.a, v.b)));
    return v.list.filter((x) => truth(v.sign, digitsCompare(x, v.a))).map((x) => dec(x.u, x.dp)).join(LIST);
  },
  key: (v) => `${v.level}|${v.sign}|${numText(v.a)}|${numText(v.b)}|${v.list.map(numText).join(",")}|${v.words ? "w" : "s"}`,
  features: (v): Features => (v.level === 3 ? { sign: v.sign, words: v.words ? "words" : "sign", bound: v.list.some((x) => x.u === v.a.u) ? "listed" : "not listed" } : { sign: v.sign, equal: exact(v.a, v.b) === 0 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    if (v.level < 3) {
      const t = truth(v.sign, exact(v.a, v.b));
      // −8 ≠ 8 is about sides of 0, not decimal places.
      const places = v.a.dp === v.b.dp ? "Think about where each number is on a number line." : "Write both numbers with the same number of decimal places.";
      const full = v.level === 1 ? [text(MEANS["≠"]), text(places)] : [text(MEANS[v.sign])];
      const frame = v.level === 1 ? [text(places)] : [text("Does “or equal to” matter here?")];
      return card([
        ...ask(template, "Is this statement true or false? Circle your answer."),
        text(`${numText(v.a)} ${v.sign} ${numText(v.b)}`),
        ...byHelp(help, full, frame),
        { type: "choice", mode: "circle", options: ["True", "False"], answer: t ? 0 : 1 } as unknown as Item,
      ]);
    }
    const rule = v.words ? `at ${v.sign === "≥" ? "least" : "most"} ${numText(v.a)}` : `${v.sign} ${numText(v.a)}`;
    return card([
      ...ask(template, `Write down all the numbers in the list that are ${rule}.`),
      ...(formOf(template) === "part" ? [text(`Numbers that are ${rule}`)] : []),
      text(v.list.map(numText).join(SPACED)),
      ...byHelp(help, [text(MEANS[v.sign])], [text(`Is ${numText(v.a)} itself ${rule}?`)]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.05-chain                                                                                                  */

/** Numbers in tenths (u/10), so integers and 1 dp decimals share one scale. */
export type ChainV = { level: number; tenths: number[] };

const tenthsText = (u: number) => (u % 10 === 0 ? int(u / 10) : dec(u, 1));

export const compoundChain: QuestionFamily<ChainV> = {
  id: "np3.05-chain",
  version: 1,
  objective: "NP3.05",
  title: "Write a compound inequality",
  levels: [
    { level: 1, name: "Three whole numbers", adds: "Three whole numbers from 1 to 50." },
    { level: 2, name: "With negatives", adds: "Three integers from −10 to 10, at least one negative." },
    { level: 3, name: "With decimals", adds: "Integers and positive 1 dp decimals, such as −1 < 0.5 < 4." },
    { level: 4, name: "Four numbers", adds: "Four numbers: negatives, decimals and whole numbers in one chain." },
  ],
  draw(r, level) {
    if (level === 1) return { level, tenths: pickInts(r, 3, 1, 50).map((n) => n * 10) };
    if (level === 2) return { level, tenths: pickInts(r, 3, -10, 10).map((n) => n * 10) };
    const count = level === 3 ? 3 : 4;
    const decimals = r.int(1, count - 2);
    const ints = pickInts(r, count - decimals, -10, 10).map((n) => n * 10);
    const decs = Array.from({ length: decimals }, () => r.int(1, 99)).filter((u) => u % 10 !== 0);
    return { level, tenths: r.shuffle([...ints, ...decs]) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const t = v.tenths;
    if (t.length !== (level === 4 ? 4 : 3) || !distinct(t)) out.push(`${level === 4 ? "Four" : "Three"} different numbers.`);
    if (inOrder(t)) out.push("The numbers are not already in order.");
    if (level === 1 && t.some((u) => u < 10 || u > 500 || u % 10 !== 0)) out.push("Whole numbers from 1 to 50.");
    if (level === 2 && (t.some((u) => u % 10 !== 0 || Math.abs(u) > 100) || !t.some((u) => u < 0))) out.push("Integers from −10 to 10, at least one negative.");
    if (level >= 3) {
      if (!t.some((u) => u % 10 !== 0)) out.push("At least one decimal.");
      if (t.some((u) => u % 10 !== 0 && u < 0)) out.push("No negative decimals (NP3.07).");
      if (!t.some((u) => u < 0)) out.push("At least one negative number.");
    }
    return out;
  },
  answer: (v) => sortedUp(v.tenths).map(tenthsText).join(" < "),
  // A second way: walk along the line in tenths from −20 to 50 and write each number down as it is passed.
  check(v) {
    const passed: string[] = [];
    for (let u = -200; u <= 500; u++) if (v.tenths.includes(u)) passed.push(tenthsText(u));
    return passed.join(" < ");
  },
  key: (v) => `${v.level}|${sortedUp(v.tenths).join(",")}`,
  features: (v): Features => ({ negatives: v.tenths.filter((u) => u < 0).length, decimals: v.tenths.filter((u) => u % 10 !== 0).length }),
  card(v, template) {
    const help = helpOf(template);
    const ln = v.level === 1 ? numberLine({ min: 0, max: 50, step: 5, dp: 0, labelEvery: 2 }) : v.level === 2 ? numberLine({ min: -10, max: 10, step: 1, dp: 0, labelEvery: 5 }) : numberLine({ min: -10, max: 10, step: 1, dp: 0, labelEvery: 5 });
    return card([
      ...ask(template, "Write these numbers as a compound inequality. Start with the smallest number."),
      text(v.tenths.map(tenthsText).join(SPACED)),
      ...byHelp(help, [ln, steps(["Put the numbers in order, smallest first.", "Write < between each pair."])], [steps(["Put the numbers in order, smallest first.", "Write < between each pair."])]),
      line(this.answer(v)),
    ]);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np3.05-missing                                                                                                */

/** lo and hi are the ends of the gap in units of 10^−dp; for level 4, shown is the pupil's wrong chain. */
export type MissingV = { level: number; lo: number; hi: number; dp: 0 | 1; nums: number[]; shown: string; name: string; down?: boolean };

export const missingPiece: QuestionFamily<MissingV> = {
  id: "np3.05-missing",
  version: 1,
  objective: "NP3.05",
  title: "Complete a compound inequality",
  levels: [
    { level: 1, name: "The integer in the gap", adds: "One integer fits between two others, such as −3 < ...... < −1 or −1 > ...... > −3." },
    { level: 2, name: "The decimal in the gap", adds: "One 1 dp number fits between two others, such as 3.9 < ...... < 4.1 or 4.1 > ...... > 3.9." },
    { level: 3, name: "Every integer in the gap", adds: "List all the integers that fit between two others." },
    { level: 4, name: "Find the mistake", adds: "A pupil mixed up the order of negatives or mixed < and >: write the chain correctly." },
  ],
  draw(r, level) {
    const name = r.pick(NAMES);
    // Levels 1 and 2 are written smallest first (−3 < ...... < −1) or largest first (−1 > ...... > −3).
    if (level === 1) { const lo = r.int(-40, 38); return { level, lo, hi: lo + 2, dp: 0, nums: [], shown: "", name, down: r.chance(0.4) }; }
    if (level === 2) { const lo = r.int(1, 198); return { level, lo, hi: lo + 2, dp: 1, nums: [], shown: "", name, down: r.chance(0.4) }; }
    if (level === 3) { const lo = r.int(-12, 6); return { level, lo, hi: lo + r.int(3, 6), dp: 0, nums: [], shown: "", name }; }
    const nums = sortedUp(pickInts(r, 3, -10, 10));
    // The mistakes: the negatives ordered by their digits, or one sign turned round.
    const byDigits = digitOrder(nums);
    let shown: string;
    if (byDigits.join() !== nums.join() && r.chance(0.6)) shown = byDigits.map(int).join(" < ");
    else { const flip = r.int(0, 1); shown = `${int(nums[0])} ${flip === 0 ? ">" : "<"} ${int(nums[1])} ${flip === 1 ? ">" : "<"} ${int(nums[2])}`; }
    return { level, lo: 0, hi: 0, dp: 0, nums, shown, name };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && (v.hi - v.lo !== 2 || v.lo < -40 || v.hi > 40)) out.push("Exactly one integer in the gap, ends from −40 to 40.");
    if (level === 2) {
      if (v.hi - v.lo !== 2 || v.lo < 1) out.push("Exactly one 1 dp number in the gap, all positive.");
      if (v.lo % 10 === 0 || v.hi % 10 === 0) out.push("The ends are written with one decimal place, never a trailing zero.");
    }
    if (level === 3 && (v.hi - v.lo < 3 || v.hi - v.lo > 6 || !(v.lo < 0))) out.push("Two to five integers in the gap, starting below 0.");
    if (level > 2 && v.down) out.push("Only levels 1 and 2 are written largest first.");
    if (level === 4) {
      if (v.nums.length !== 3 || !distinct(v.nums) || !v.nums.some((n) => n < 0)) out.push("Three different integers, at least one negative.");
      if (v.shown === v.nums.map(int).join(" < ")) out.push("The pupil's chain is wrong.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 4) return v.nums.map(int).join(" < ");
    const inside: number[] = [];
    for (let u = v.lo + 1; u < v.hi; u++) inside.push(u);
    return inside.map((u) => (v.dp ? dec(u, 1) : int(u))).join(LIST);
  },
  check(v) {
    // A second way: the number line tool's own ticks strictly between the ends (level 4: the three numbers placed on
    // a −10 to 10 line, read left to right).
    if (v.level === 4) {
      const d = create({ axis: { minimum: "-10", maximum: "10", step: "1", labelEvery: 5, variable: "" }, widthCm: 8.5, solution: { kind: "points", id: "p", points: v.nums.map((n, i) => ({ id: `p${i}`, value: String(n) })) } }).document;
      const pts = d.solution?.kind === "points" ? d.solution.points : [];
      return [...pts].sort((a, b) => position(d, a.value) - position(d, b.value)).map((p) => int(Math.round(valueOf(p.value)))).join(" < ");
    }
    const sp = (u: number) => spec(u, v.dp);
    const d = create({ axis: { minimum: sp(v.lo), maximum: sp(v.hi), step: sp(1), variable: "" } }).document;
    const inside = ticks(d).slice(1, -1).map((t) => Math.round(valueOf(t) * 10 ** v.dp));
    return inside.map((u) => (v.dp ? dec(u, 1) : int(u))).join(LIST);
  },
  key: (v) => (v.level === 4 ? `4|${v.nums.join(",")}|${v.shown}` : `${v.level}|${v.lo}|${v.hi}|${v.down ? "down" : "up"}`),
  features: (v): Features => (v.level === 4 ? { mistake: v.shown.includes(">") ? "mixed signs" : "digit order" } : { sign: v.lo < 0 ? "negative" : "positive", way: v.down ? "largest first" : "smallest first" }),
  card(v, template) {
    const help = helpOf(template);
    const gap = (u: number) => (v.dp ? dec(u, 1) : int(u));
    if (v.level === 4) {
      return card([
        text(`${v.name} writes ${v.shown}.`),
        text(`${v.name} has made a mistake. Write the compound inequality correctly, smallest first.`),
        ...byHelp(help, [numberLine({ min: -10, max: 10, step: 1, dp: 0, labelEvery: 5 }), text("Order the numbers first. Then write < between each pair.")], [text("Order the numbers first.")]),
        line(this.answer(v)),
      ]);
    }
    const words = v.level === 1 ? "Write down the integer that makes this true." : v.level === 2 ? "Write down the number with one decimal place that makes this true." : "Write down all the integers that make this true.";
    const lo5 = Math.floor((v.lo - 1) / 5) * 5, hi5 = Math.max(lo5 + 10, Math.ceil((v.hi + 1) / 5) * 5);
    const ln = !v.dp ? numberLine({ min: lo5, max: hi5, step: 1, dp: 0, labelEvery: 5 }) : numberLine({ min: Math.floor(v.lo / 10) * 10, max: Math.floor(v.lo / 10) * 10 + 10 * (Math.ceil(v.hi / 10) - Math.floor(v.lo / 10)), step: 1, dp: 1, labelEvery: 10 });
    const items: Item[] = [...ask(template, words)];
    if (v.level === 3) items.push(text(`${gap(v.lo)} < ...... < ${gap(v.hi)}`));
    items.push(...byHelp(help, [ln], [text(v.level === 3 ? "Count along from the smaller number." : "Count on from the smaller number.")]));
    items.push(v.level === 3 ? line(this.answer(v)) : v.down ? line(this.answer(v), `${gap(v.hi)} >`, `> ${gap(v.lo)}`) : line(this.answer(v), `${gap(v.lo)} <`, `< ${gap(v.hi)}`));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

export const NP3_ORDER: QuestionFamily<never>[] = [
  digitValue,
  partition,
  digitMistake,
  orderIntegers,
  integerLine,
  symmetry,
  orderDecimals,
  decimalLine,
  compareNumbers,
  correctSign,
  signsTrueFalse,
  compoundChain,
  missingPiece,
] as unknown as QuestionFamily<never>[];
