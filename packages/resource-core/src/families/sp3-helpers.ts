/**
 * Shared pieces for the SP3 probability families (Year 8): tables, probability objects (spinners, dice, bags) and
 * frequency trees, each drawn by its MathsDock tool exactly as the SP3 booklet sources draw them (SP3/sp3lib.py).
 */
import type { Card } from "../schema";
import { add, frac, sub, type Fraction } from "../engine/fraction";
import { RENDERER_VERSION as OBJECTS_RENDERER } from "../../../probability-objects-core/src/index";
import { RENDERER_VERSION as TREE_RENDERER } from "../../../frequency-tree-core/src/index";

type Item = Card["items"][number];

/** A table cell: printed, a pupil blank, or a hidden answer (blank for pupils, answer colour on the answers copy). */
export type Cell = { text: string; state: "supplied" | "blank" | "hidden" };
export const given = (text: string): Cell => ({ text, state: "supplied" });
export const hidden = (text: string): Cell => ({ text, state: "hidden" });

/** A table along the page (P11): no heading row, so the first row prints shaded like any row of labels. */
export const rowTable = (...rows: Cell[][]): Item => ({ type: "table", rows }) as unknown as Item;

/** One row of letter or number cards (SP3.03: "One of these cards is taken at random"). */
export const cardsRow = (labels: readonly string[]): Item => rowTable(labels.map(given));

/**
 * A two-row table: a label then the outcomes along the top, a second label then a value under each (SP3.03 "How
 * many", SP3.06 "Probability"). A value written "[x]" is a hidden answer.
 */
export function outcomeTable(label: string, outcomes: readonly string[], second: string, values: readonly string[]): Item {
  const cell = (x: string) => (x.startsWith("[") && x.endsWith("]") ? hidden(x.slice(1, -1)) : given(x));
  return rowTable([given(label), ...outcomes.map(cell)], [given(second), ...values.map(cell)]);
}

/** A label on a probability object; "[R]" is hidden. */
const value = (x: string) => (x.startsWith("[") && x.endsWith("]") ? { text: x.slice(1, -1), show: "hidden" } : { text: x, show: "show" });

/** Fills that read in black and white, by colour letter (as sp3lib.py). */
export const FILL: Record<string, "none" | "grey" | "hatched" | "dotted"> = { R: "grey", B: "none", G: "hatched", Y: "dotted" };

export type ProbObject = Record<string, unknown>;

export function spinner(labels: readonly string[], fills?: readonly string[], sizeMm = 30): ProbObject {
  return {
    id: "o", type: "spinner", shape: "circle", rotation: 0, pointer: "arrow", pointerAngle: 40, rightAngles: false, sizeMm,
    emptyLabels: "blank", caption: "",
    sectors: labels.map((l, i) => ({ label: value(l), fill: fills?.[i] ?? "none", angle: null })),
  };
}

/** groups: [label, count]; the fill follows the colour letter. */
export function bag(groups: readonly (readonly [string, number])[], perRow?: number): ProbObject {
  return {
    id: "o", type: "bag", caption: "",
    groups: groups.map(([label, count]) => ({ label: value(label), fill: FILL[label] ?? "none", count })),
    ...(perRow ? { perRow } : {}),
  };
}

/** An ordinary dice drawn as a cube with pips (front, top and right faces). */
export const ordinaryDice = (): ProbObject => ({
  id: "o", type: "dice", view: "cube", faces: ["1", "2", "3"].map(value), marks: "pips", sizeMm: 14, emptyLabels: "blank", caption: "",
});

/** The probability-objects diagram for some objects, by envelope as the SP3 sources write it. */
export function objects(...objs: ProbObject[]): Item {
  return {
    type: "diagram",
    diagram: {
      tool: "probability-objects",
      envelope: {
        kind: "probability-objects", schemaVersion: 1, rendererVersion: OBJECTS_RENDERER,
        document: { objects: objs.map((o, i) => ({ ...o, id: `o${i + 1}` })) },
      },
    },
  } as unknown as Item;
}

/**
 * A two-level frequency tree (frequency-tree tool): the total, two first branches A and B, and the same two second
 * branches X and Y under each. Every value is shown unless its place is in `hide`.
 */
export type Tree = { total: number; a: number; a1: number; a2: number; b: number; b1: number; b2: number; names: readonly [string, string, string, string] };
export type TreePlace = "total" | "a" | "a1" | "a2" | "b" | "b1" | "b2" | "names";

export function frequencyTree(t: Tree, hide: ReadonlySet<TreePlace> = new Set()): Item {
  const v = (x: string | number, place: TreePlace) => ({ text: String(x), show: hide.has(place) ? "hidden" : "show" });
  const [A, B, X, Y] = t.names;
  const nodes = [
    { id: "n1", parent: null, category: v(A, "names"), count: v(t.a, "a") },
    { id: "n2", parent: "n1", category: v(X, "names"), count: v(t.a1, "a1") },
    { id: "n3", parent: "n1", category: v(Y, "names"), count: v(t.a2, "a2") },
    { id: "n4", parent: null, category: v(B, "names"), count: v(t.b, "b") },
    { id: "n5", parent: "n4", category: v(X, "names"), count: v(t.b1, "b1") },
    { id: "n6", parent: "n4", category: v(Y, "names"), count: v(t.b2, "b2") },
  ];
  return {
    type: "diagram",
    diagram: {
      tool: "frequency-tree",
      envelope: {
        tool: "frequency-tree", schemaVersion: 1, rendererVersion: TREE_RENDERER,
        document: { total: v(t.total, "total"), nodes, linkLabels: false, labelPlace: "branch", nodeShape: "oval", questions: [], branchMm: 24, gapMm: 14 },
      },
    },
  } as unknown as Item;
}

/** N47 (booklet standard 0.4.21): every listed item is followed by a comma and a wide gap (three spaces). */
export const LIST_GAP = ",   ";
/** A list printed as the booklets print listed answers: "red,   blue,   green". */
export const list = (xs: readonly (string | number)[]) => xs.map(String).join(LIST_GAP);

/** Hundredths as a decimal, never a float: 45 -> "0.45", 5 -> "0.05", 100 -> "1". */
export function hundredths(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new Error(`Hundredths must be a whole number, not ${n}.`);
  const whole = Math.floor(n / 100), rest = n % 100;
  if (!rest) return String(whole);
  return `${whole}.${String(rest).padStart(2, "0").replace(/0$/, "")}`;
}

/** Reads a decimal written as text ("0.45") into an exact fraction, digit by digit, for a second way of working. */
export function readDecimal(s: string): Fraction {
  const [w, d = ""] = s.split(".");
  let f = frac(Number(w));
  for (let i = 0; i < d.length; i++) f = add(f, frac(Number(d[i]), 10 ** (i + 1)));
  return f;
}

/** A fraction with a fixed denominator, never simplified (N15): 4 and 10 print "{4/10}". */
export const over = (n: number, d: number) => `{${n}/${d}}`;

/** 1 − the sum of some exact fractions. */
export const restOf = (parts: readonly Fraction[]) => parts.reduce((acc, p) => sub(acc, p), frac(1));

/** An exact fraction in hundredths as a decimal ("0.45"); refuses one that is not a whole number of hundredths. */
export function decimalOf(f: Fraction): string {
  if (100 % f.d) throw new Error(`${f.n}/${f.d} is not a whole number of hundredths.`);
  return hundredths(f.n * (100 / f.d));
}

/** An exact fraction written over a chosen denominator, never simplified: (2/5, 10) -> "{4/10}". */
export function overDenominator(f: Fraction, d: number): string {
  if (d % f.d) throw new Error(`${f.n}/${f.d} cannot be written over ${d}.`);
  return over(f.n * (d / f.d), d);
}

const NB = "\u00a0";
/** Keeps "P(not late)" and "name = value" together on one line, as sp3lib.py's nb() does (P10). */
export const keepTogether = (s: string) => s.replace(/P\([^)]*\)/g, (m) => m.replace(/ /g, NB)).replace(/ = /g, `${NB}=${NB}`);
